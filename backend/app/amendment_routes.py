import time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, StrictBool
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from .models import AmendmentBallot, Conference, Membership, new_id
from .schemas import StrictModel

VOTING_SECONDS = 45


class Proposal(StrictModel):
    text: str = Field(min_length=1, max_length=400)


class Ballot(StrictModel):
    approve: StrictBool


def effective_status(motion, now):
    if motion["status"] == "pending" and now >= motion["deadline"]:
        return "rejected"
    return motion["status"]


def view(row, user_id, now):
    if row is None:
        return {"motion": None, "accepted": None, "server_now": now, "version": 0}
    motion = row.motion
    votes = motion["votes"]
    status = effective_status(motion, now)
    return {
        "server_now": now,
        "version": row.version,
        "accepted": row.accepted,
        "motion": {
            **{key: motion[key] for key in ("id", "text", "proposer", "deadline")},
            "status": status,
            "is_proposer": user_id == motion["proposer_id"],
            "can_vote": status == "pending" and user_id in motion["eligible"] and user_id not in votes,
            "voted": user_id in votes,
            "eligible": len(motion["eligible"]),
            "in_favor": sum(votes.values()),
            "against": len(votes) - sum(votes.values()),
        },
    }


def routes(db, current_user, member):
    router = APIRouter(prefix="/api/v1/conferences/{cid}/amendments")

    def human_conference(session, user, cid):
        conference, membership = member(session, user, cid)
        if conference.mode != "human":
            raise HTTPException(409, "amendment_human_only")
        return conference, membership

    def replace(session, row, motion, accepted):
        return session.execute(
            update(AmendmentBallot)
            .where(AmendmentBallot.conference_id == row.conference_id, AmendmentBallot.version == row.version)
            .values(motion=motion, accepted=accepted, version=row.version + 1)
            .execution_options(synchronize_session=False)
        ).rowcount == 1

    @router.get("")
    def status(cid: str, user=Depends(current_user), session=Depends(db)):
        human_conference(session, user, cid)
        return view(session.get(AmendmentBallot, cid), user.id, time.time())

    @router.post("")
    def propose(cid: str, data: Proposal, user=Depends(current_user), session=Depends(db)):
        conference, membership = human_conference(session, user, cid)
        if membership.role == "researcher" or conference.status == "completed":
            raise HTTPException(403, "permission_denied")
        text = data.text.strip()
        if not text:
            raise HTTPException(422, "validation_failed")
        now = time.time()
        row = session.get(AmendmentBallot, cid)
        if row and effective_status(row.motion, now) == "pending":
            raise HTTPException(409, "amendment_pending")
        eligible = session.scalars(
            select(Membership.user_id).where(
                Membership.conference_id == cid,
                Membership.user_id != user.id,
                Membership.role.in_(("organizer", "chair", "delegate")),
            )
        ).all()
        if not eligible:
            raise HTTPException(409, "amendment_no_other_delegates")
        motion = {
            "id": new_id(), "text": text, "proposer": user.display_name, "proposer_id": user.id,
            "deadline": now + VOTING_SECONDS, "status": "pending",
            "eligible": list(eligible), "votes": {},
        }
        if row:
            if not replace(session, row, motion, row.accepted):
                raise HTTPException(409, "amendment_pending")
        else:
            session.add(AmendmentBallot(conference_id=cid, motion=motion))
        try:
            session.commit()
        except IntegrityError as exc:
            session.rollback()
            raise HTTPException(409, "amendment_pending") from exc
        session.expire_all()
        return view(session.get(AmendmentBallot, cid), user.id, now)

    @router.post("/{motion_id}/vote")
    def vote(cid: str, motion_id: str, data: Ballot, user=Depends(current_user), session=Depends(db)):
        human_conference(session, user, cid)
        for _ in range(4):
            now = time.time()
            row = session.get(AmendmentBallot, cid)
            if not row or row.motion["id"] != motion_id:
                raise HTTPException(404, "amendment_not_found")
            motion = row.motion
            if user.id not in motion["eligible"]:
                raise HTTPException(403, "amendment_ineligible")
            if user.id in motion["votes"]:
                return view(row, user.id, now)
            if effective_status(motion, now) != "pending":
                raise HTTPException(409, "amendment_closed")
            votes = {**motion["votes"], user.id: data.approve}
            count = len(motion["eligible"])
            approved = sum(votes.values()) * 2 > count
            rejected = len(votes) == count
            next_motion = {**motion, "votes": votes, "status": "accepted" if approved else "rejected" if rejected else "pending"}
            accepted = (
                {"id": motion_id, "text": motion["text"], "resolved_at": now}
                if approved else row.accepted
            )
            if replace(session, row, next_motion, accepted):
                if approved:
                    session.execute(update(Conference).where(Conference.id == cid).values(phase="Caucus", status="active"))
                session.commit()
                session.expire_all()
                return view(session.get(AmendmentBallot, cid), user.id, now)
            session.rollback()
        raise HTTPException(409, "amendment_retry")

    return router
