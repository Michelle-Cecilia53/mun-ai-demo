import os
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import Field, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .delegate import ACTIONS, LANGUAGES, PRESETS, Action, Behavior, Strict, demo_reply, identity, retrieve, tactics, validate_reply
from .llm import ChatCompletions, ProviderError
from .models import DelegateProfile, DelegateTurn
from .schemas import Locale
from .security import RateLimiter

CRITERIA = ("policy", "style", "negotiation", "accuracy", "procedure")

class Generate(Strict):
    action: Action
    text: str = Field("", max_length=3000)
    language: Locale = "en"
    notes: str = Field("", max_length=4000)
    repeat_id: str | None = Field(None, max_length=36)

class Review(Strict):
    scores: dict[Literal["policy", "style", "negotiation", "accuracy", "procedure"], Literal[1,2,3,4,5]]
    comment: str = Field("", max_length=1000)
    preferred_over: str | None = Field(None, max_length=36)

def configured_provider():
    key = os.getenv("OPENAI_API_KEY", "").strip()
    model = os.getenv("LLM_MODEL", "").strip()
    provider = os.getenv("LLM_PROVIDER", "demo").strip().lower()
    if provider == "demo":
        return None
    if provider != "openai" or not key or not model:
        raise HTTPException(503, "delegate_configuration")
    return ChatCompletions(os.getenv("LLM_BASE_URL") or "https://api.openai.com/v1", key, model)

def routes(db, current_user, member):
    router = APIRouter(prefix="/api/v1/conferences/{cid}/delegate")
    limiter = RateLimiter()

    def scoped(user, cid):
        return select(DelegateTurn).where(DelegateTurn.user_id == user.id, DelegateTurn.conference_id == cid)

    def get_turn(session, user, cid, turn_id):
        row = session.scalar(scoped(user, cid).where(DelegateTurn.id == turn_id))
        if not row:
            raise HTTPException(404, "delegate_turn_missing")
        return row

    def history(row):
        return {"id":row.id, "created_at":row.created_at, "input":row.context["input"],
                "phase":row.context["phase"], "result":row.result, "review":row.review,
                "scenario":row.context["scenario"]}

    @router.get("")
    def state(cid: str, user=Depends(current_user), session=Depends(db)):
        conference, _ = member(session, user, cid)
        config = session.get(DelegateProfile, (user.id, cid))
        turns = session.scalars(scoped(user,cid).order_by(DelegateTurn.created_at.desc(), DelegateTurn.id.desc()).limit(30)).all()
        return {"identity":identity(conference.country,conference.committee,conference.agenda),
                "behavior":config.behavior if config else Behavior().model_dump(), "presets":PRESETS,
                "actions":ACTIONS[conference.phase], "mode":"demo" if os.getenv("LLM_PROVIDER","demo").lower()=="demo" else "live",
                "history":[history(t) for t in turns]}

    @router.put("")
    def save(cid: str, behavior: Behavior, user=Depends(current_user), session=Depends(db)):
        member(session, user, cid)
        row = session.get(DelegateProfile, (user.id, cid))
        if not row:
            row = DelegateProfile(user_id=user.id,conference_id=cid)
            session.add(row)
        row.behavior = behavior.model_dump()
        try:
            session.commit()
        except IntegrityError as exc:
            session.rollback()
            raise HTTPException(409,"revision_conflict") from exc
        return row.behavior

    @router.post("/turns", status_code=201)
    def generate(cid: str, data: Generate, user=Depends(current_user), session=Depends(db)):
        import uuid
        conference, _ = member(session,user,cid)
        if data.action not in ACTIONS[conference.phase]:
            raise HTTPException(409,"delegate_phase")
        if not limiter.allow(user.id,limit=8,window=60):
            raise HTTPException(429,"delegate_rate_limit")
        profile = session.get(DelegateProfile,(user.id,cid))
        behavior = Behavior.model_validate(profile.behavior) if profile else Behavior()
        national = identity(conference.country,conference.committee,conference.agenda)
        if data.repeat_id:
            previous = get_turn(session,user,cid,data.repeat_id)
            snapshot = previous.context.copy()
            if (snapshot["identity"],snapshot["phase"],snapshot["action"]) != (national,conference.phase,data.action):
                raise HTTPException(409,"delegate_comparison")
            behavior = Behavior.model_validate(snapshot["behavior"])
        else:
            rows = session.scalars(scoped(user,cid).order_by(DelegateTurn.created_at.desc(), DelegateTurn.id.desc()).limit(6)).all()
            snapshot = {
                "scenario":str(uuid.uuid4()), "identity":national, "behavior":behavior.model_dump(),
                "phase":conference.phase, "action":data.action, "language":LANGUAGES[data.language],
                "input":data.text.strip(), "conference_notes":data.notes,
                "rules":"Follow the requested phase and action. Recommendations do not cast votes or change conference state.",
                "sources":retrieve(conference.country,conference.agenda,data.text),
                "memory":[{"input":r.context["input"][:500],"text":r.result["text"][:800],
                           "action":r.result["action"],"next_action":r.result["next_action"]} for r in reversed(rows)],
            }
        user_id = user.id
        session.rollback()  # Release the read transaction during the network call.
        provider = configured_provider()
        try:
            if provider:
                raw, usage = provider.generate({k:v for k,v in snapshot.items() if k != "scenario"} | {"tactics":tactics(behavior)})
                result = validate_reply(raw,data.action,snapshot["sources"])
            else:
                result, usage = demo_reply(snapshot,behavior,alternative=bool(data.repeat_id)), {}
        except ProviderError as exc:
            raise HTTPException(exc.status,exc.code) from exc
        except (ValidationError, ValueError) as exc:
            raise HTTPException(502,"delegate_invalid_output") from exc
        conference, _ = member(session,user,cid)
        if conference.phase != snapshot["phase"] or identity(conference.country,conference.committee,conference.agenda) != snapshot["identity"]:
            raise HTTPException(409,"delegate_phase")
        output = result.model_dump() | {"mode":"live" if provider else "demo", "model":provider.model if provider else None,
                                       "usage":usage,"sources":[s for s in snapshot["sources"] if s["id"] in result.source_ids]}
        row = DelegateTurn(user_id=user_id,conference_id=cid,context=snapshot,result=output)
        session.add(row)
        session.commit()
        return history(row)

    @router.put("/turns/{turn_id}/review")
    def review(cid: str, turn_id: str, data: Review, user=Depends(current_user), session=Depends(db)):
        member(session,user,cid)
        row = get_turn(session,user,cid,turn_id)
        if set(data.scores) != set(CRITERIA):
            raise HTTPException(422,"validation_failed")
        if data.preferred_over:
            other = get_turn(session,user,cid,data.preferred_over)
            if other.id == row.id or other.result["text"] == row.result["text"] or other.context != row.context or other.result["mode"] != row.result["mode"] or other.result["model"] != row.result["model"]:
                raise HTTPException(409,"delegate_comparison")
        row.review = data.model_dump()
        session.commit()
        return history(row)

    @router.get("/export")
    def export(cid: str, user=Depends(current_user), session=Depends(db)):
        import json
        member(session,user,cid)
        rows = session.scalars(scoped(user,cid).order_by(DelegateTurn.created_at)).all()
        by_id = {row.id:row for row in rows}
        records = []
        for row in rows:
            if not row.review:
                continue
            other = by_id.get(row.review["preferred_over"])
            records.append({"schema_version":1,"id":row.id,"context":row.context,"response":row.result,
                            "human_review":row.review, "rejected_response":other.result if other else None})
        return Response("".join(json.dumps(r,ensure_ascii=False)+"\n" for r in records),
                        media_type="application/x-ndjson",
                        headers={"Content-Disposition":'attachment; filename="mun-delegate-reviewed.jsonl"'})

    return router
