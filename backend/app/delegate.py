"""Fixed policy evidence and tactics for one conference delegate."""
import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")

class Behavior(Strict):
    assertiveness: int = Field(50, ge=0, le=100, strict=True)
    cooperativeness: int = Field(70, ge=0, le=100, strict=True)
    flexibility: int = Field(60, ge=0, le=100, strict=True)
    initiative: int = Field(60, ge=0, le=100, strict=True)
    formality: int = Field(75, ge=0, le=100, strict=True)
    risk: int = Field(30, ge=0, le=100, strict=True)

PRESETS = {
    "Assertive Negotiator": [90, 35, 25, 75, 80, 45],
    "Consensus Builder": [40, 95, 80, 55, 75, 20],
    "Pragmatic Diplomat": [50, 70, 60, 60, 75, 30],
    "Conciliatory Diplomat": [25, 90, 90, 35, 85, 15],
    "Strategic Negotiator": [75, 55, 55, 95, 65, 70],
}
PRESETS = {name: dict(zip(Behavior.model_fields, values)) for name, values in PRESETS.items()}
Action = Literal["opening", "speech", "reply", "clarify", "defend", "offer", "amendment", "vote"]
ACTIONS = {
    "Opening": ("opening", "clarify"),
    "Moderated debate": ("speech", "reply", "clarify", "defend"),
    "Caucus": ("reply", "clarify", "defend", "offer"),
    "Drafting": ("clarify", "defend", "amendment"),
    "Voting": ("vote",),
    "Closed": (),
}
COUNTRIES = {"FRA": "France", "BRA": "Brazil", "KEN": "Kenya", "CHN": "China", "USA": "United States", "IND": "India"}
LANGUAGES = {"en":"English","zh-CN":"Simplified Chinese","fr":"French","es":"Spanish","ar":"Arabic","ru":"Russian","ja":"Japanese","ko":"Korean"}
SOURCES = [
    {"id":"paris-adaptation","title":"Paris Agreement, Article 7","publisher":"UNFCCC",
     "url":"https://unfccc.int/topics/adaptation-and-resilience/the-big-picture/new-elements-and-dimensions-of-adaptation-under-the-paris-agreement-article-7",
     "summary":"Article 7 sets a global adaptation goal focused on capacity, resilience and reducing vulnerability.",
     "terms":"climate adaptation resilience vulnerability transition"},
    {"id":"paris-finance","title":"Paris Agreement, Article 9","publisher":"UNFCCC",
     "url":"https://unfccc.int/topics/climate-finance/the-big-picture/climate-finance-in-the-negotiations",
     "summary":"Article 9 addresses financial support from developed country Parties for developing country Parties for mitigation and adaptation.",
     "terms":"climate adaptation finance funding mitigation transition reporting"},
    {"id":"france-finance","title":"France’s climate finance policy","publisher":"France Diplomatie",
     "url":"https://www.diplomatie.gouv.fr/en/the-ministry-in-action/contributing-to-sustainable-balanced-globalization/addressing-the-climate-and-environmental-emergency/france-continues-its-finance-commitments-for-the-climate-and-biodiversity-in-developing-countries-in",
     "summary":"France’s foreign ministry describes its support for climate finance in developing countries, including dedicated adaptation finance and support for the Green Climate Fund.",
     "terms":"climate adaptation finance funding mitigation transition resilience"},
]

def retrieve(country, agenda, input_text):
    words = set(re.findall(r"[a-z]+", f"{agenda} {input_text}".lower()))
    candidates = [s for s in SOURCES if s["id"] != "france-finance" or country == "FRA"]
    ranked = sorted(candidates, key=lambda s: -len(words.intersection(s["terms"].split())))
    return [{k:v for k,v in s.items() if k != "terms"} for s in ranked if words.intersection(s["terms"].split())][:3]

def identity(country, committee, agenda):
    national = next((s for s in retrieve(country, agenda, "") if s["id"] == "france-finance"), None)
    return {
        "country": COUNTRIES[country], "code":country, "committee":committee, "agenda":agenda,
        "official_positions": [national["summary"]] if national else [],
        "priorities": ["Support climate adaptation finance for developing countries"] if national else [],
        "interests": ["Maintain credible, implementable commitments in the assigned agenda"],
        "red_lines": ["Never invent an official national commitment or trade away a verified position."],
        "sources": retrieve(country, agenda, ""),
    }

TACTICS = {
    "assertiveness": ("state objections tentatively and invite clarification", "state specific objections firmly and request revisions"),
    "cooperativeness": ("focus on the delegation’s direct objectives", "acknowledge concerns and build a joint proposal"),
    "flexibility": ("retain the existing proposal and seek clarification", "offer conditional alternatives within policy constraints"),
    "initiative": ("respond to the proposal at hand", "propose a concrete next negotiating step"),
    "formality": ("use concise professional language", "use formal committee language"),
    "risk": ("prefer reversible, proven steps", "consider bounded pilots with safeguards and review"),
}

def tactics(behavior):
    return {name: {"score": score, "instruction": TACTICS[name][int(score >= 60)]}
            for name, score in behavior.model_dump().items()}

class Reply(Strict):
    action: Action
    text: str = Field(min_length=1,max_length=4500)
    summary: str = Field(min_length=1,max_length=700)
    source_ids: list[str] = Field(max_length=3)
    next_action: str = Field(min_length=1,max_length=300)

    @field_validator("text", "summary", "next_action")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("empty response")
        return value.strip()

def validate_reply(reply, action, sources):
    result = Reply.model_validate(reply)
    if result.action != action or not set(result.source_ids).issubset({s["id"] for s in sources}):
        raise ValueError("unrecognized action or evidence")
    return result

def demo_reply(snapshot, behavior, alternative=False):
    actor = snapshot["identity"]["country"]
    action = snapshot["action"]
    source = next((s for s in snapshot["sources"] if s["id"] == "france-finance"), None)
    statement = f"The delegation of {actor} takes the following position." if behavior.formality >= 60 else f"{actor}'s view:"
    if behavior.assertiveness >= 60:
        statement += " We would withhold support until the proposal specifies who will implement it and how progress will be reviewed."
    if behavior.cooperativeness >= 60:
        statement += " We invite delegations to identify a shared objective and draft language together."
    if source:
        statement += " France supports climate adaptation finance for developing countries."
    else:
        statement += " The available evidence does not establish a national policy on this proposal."
    followup = {
        "opening":"Invite delegations to state their priorities.",
        "speech":"Request a clear implementation plan.",
        "reply":"Ask the proposer to address the implementation concern.",
        "clarify":"Who would implement the proposal, and how would the committee review progress?",
        "defend":"Restate the supported position and request a precise revision.",
        "offer":"Offer a voluntary pilot with a review before any expansion.",
        "amendment":"Add a clause requiring an implementation report before renewal.",
        "vote":"Recommend abstention until commitments and evidence are clear.",
    }[action]
    if behavior.flexibility >= 60 and action in {"offer","amendment","reply"}:
        statement += " We could accept a phased approach if participation remains voluntary."
    if behavior.risk >= 60 and action in {"offer","amendment"}:
        statement += " A limited pilot with a sunset clause would let the committee assess results before expanding it."
    if behavior.initiative >= 60:
        statement += " I propose that the committee put a concrete review date on the agenda."
    if snapshot.get("memory"):
        statement += " Our previous exchanges remain relevant to these implementation conditions."
    if alternative:
        statement += " Could the committee identify a lead delegation and circulate revised wording before the next meeting?"
    return Reply(action=action, text=f"{statement} {followup}",
                 summary="Prioritizes a firm implementation condition." if behavior.assertiveness >= 60 else "Leaves room for discussion while seeking implementable commitments.",
                 source_ids=[source["id"]] if source else [], next_action=followup)
