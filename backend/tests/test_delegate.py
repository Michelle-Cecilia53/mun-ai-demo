import json
import httpx
from test_accounts import app, client, register, create
from app.delegate import Behavior, PRESETS, identity, retrieve, tactics
from app.llm import ChatCompletions, ProviderError

def test_peace_dove_uses_conference_mode_and_requires_membership(client, monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "demo")
    register(client)
    conference = create(client)
    base = f"/api/v1/conferences/{conference['id']}"
    endpoint = base + "/delegate/assist"
    assert client.patch(base + "/configuration", json={"mode": "human", "country": "FRA"}).status_code == 200
    assert "议题" in client.post(endpoint, json={}).json()["text"]
    assert client.patch(base + "/configuration", json={"mode": "practice", "country": "FRA"}).status_code == 200
    assert "练习对手" in client.post(endpoint, json={"text": "设立基金"}).json()["text"]
    client.cookies.clear()
    assert client.post(endpoint, json={}).status_code == 401

def test_tactics_and_evidence():
    strong = Behavior(**PRESETS["Assertive Negotiator"])
    gentle = Behavior(**PRESETS["Conciliatory Diplomat"])
    assert tactics(strong)["assertiveness"] != tactics(gentle)["assertiveness"]
    assert identity("FRA","General Assembly","Climate adaptation")["official_positions"]
    assert not identity("KEN","General Assembly","Climate adaptation")["official_positions"]
    assert not retrieve("FRA","Digital inclusion","privacy")

def test_delegate_history_review_and_export(client,monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER","demo")
    register(client)
    conference = create(client)
    endpoint = f"/api/v1/conferences/{conference['id']}/delegate"
    assert client.get(endpoint).status_code == 200
    assert client.put(endpoint,json=PRESETS["Assertive Negotiator"]).status_code == 200
    assert client.get(endpoint).json()["behavior"]["assertiveness"] == 90
    assert client.post(endpoint+"/turns",json={"action":"vote"}).status_code == 409
    first = client.post(endpoint+"/turns",json={"action":"opening","text":"Adaptation funding"}).json()
    assert first["result"]["mode"] == "demo"
    repeat = client.post(endpoint+"/turns",json={"action":"opening","repeat_id":first["id"]}).json()
    assert first["scenario"] == repeat["scenario"]
    assert client.get(endpoint+"/export").text == ""
    scores = {key:4 for key in ["policy","style","negotiation","accuracy","procedure"]}
    assert client.put(endpoint+f"/turns/{first['id']}/review",json={"scores":scores,"preferred_over":repeat["id"]}).status_code == 200
    record = json.loads(client.get(endpoint+"/export").text)
    assert record["rejected_response"] and record["human_review"]["scores"] == scores
    assert len(client.get(endpoint).json()["history"]) == 2
    client.cookies.clear()
    register(client,"second-delegate@example.test")
    assert client.get(endpoint).status_code == 404

def test_live_provider_contract(monkeypatch):
    def provider(url, **options):
        assert url == "https://example.test/v1/chat/completions"
        assert options["headers"]["Authorization"] == "Bearer example-test-token"
        assert options["json"]["model"] == "test-model"
        assert not options["follow_redirects"]
        return httpx.Response(200,json={"choices":[{"message":{"content":'{"action":"opening","text":"Example"}'}}],"usage":{"total_tokens":19}})
    monkeypatch.setattr(httpx,"post",provider)
    result, usage = ChatCompletions("https://example.test/v1","example-test-token","test-model").generate({"input":"Example"})
    assert result["action"] == "opening" and usage == {"total_tokens":19}

def test_live_route_rejects_unknown_evidence(client,monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER","openai")
    monkeypatch.setenv("OPENAI_API_KEY","test-only")
    monkeypatch.setenv("LLM_MODEL","test")
    register(client)
    conference = create(client)
    endpoint = f"/api/v1/conferences/{conference['id']}/delegate/turns"
    monkeypatch.setattr(ChatCompletions,"generate",lambda *_:({"action":"opening","text":"Test","summary":"Test","next_action":"Test","source_ids":["invented"]},{}))
    assert client.post(endpoint,json={"action":"opening"}).json()["code"] == "delegate_invalid_output"

def test_benchmark():
    from evaluate_delegate import run
    report = run()
    assert report["mode"] == "demo"
    for scenario in report["scenarios"]:
        assert scenario["distinct_responses"] >= 2
        assert all(o["phase_valid"] and o["source_ids_valid"] for o in scenario["outputs"])
        assert len({json.dumps(o["context"]["identity"],sort_keys=True) for o in scenario["outputs"]}) == 1

def test_live_success_uses_bounded_history(client,monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER","openai")
    monkeypatch.setenv("OPENAI_API_KEY","test-only")
    monkeypatch.setenv("LLM_MODEL","test")
    monkeypatch.setenv("LLM_BASE_URL","https://provider.example.test/v1")
    register(client)
    conference = create(client)
    endpoint = f"/api/v1/conferences/{conference['id']}/delegate/turns"
    calls = []
    def generate(self,context):
        calls.append(context)
        return {"action":"opening","text":"Draft statement","summary":"Opening position",
                "next_action":"Ask for feedback","source_ids":["paris-adaptation"]},{"total_tokens":42}
    monkeypatch.setattr(ChatCompletions,"generate",generate)
    for text in ["Climate adaptation","Follow up on that proposal"]:
        response = client.post(endpoint,json={"action":"opening","text":text,"language":"ja"})
        assert response.status_code == 201
        assert response.json()["result"]["mode"] == "live"
    assert calls[1]["language"] == "Japanese"
    assert len(calls[1]["memory"]) == 1
    assert calls[1]["memory"][0]["input"] == "Climate adaptation"
