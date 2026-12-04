"""Run the fixed benchmark, retaining inputs and outputs for human scoring."""
import argparse
import json
from pathlib import Path
from app.delegate import ACTIONS, Behavior, PRESETS, demo_reply, identity, retrieve, tactics, validate_reply
from app.delegate_routes import configured_provider

def run(live=False):
    scenarios = json.loads(Path(__file__).with_name("delegate-benchmark.json").read_text(encoding="utf-8-sig"))
    provider = configured_provider() if live else None
    if live and not provider:
        raise RuntimeError("Set LLM_PROVIDER=openai to run the live benchmark")
    national = identity("FRA","General Assembly","Climate adaptation finance")
    report = []
    memories = {name:[] for name in PRESETS}
    for scenario in scenarios:
        outputs = []
        for name, parameters in PRESETS.items():
            behavior = Behavior(**parameters)
            context = dict(scenario, identity=national, behavior=parameters, language="English",
                           memory=memories[name][-3:], sources=retrieve("FRA",national["agenda"],scenario["input"]))
            if provider:
                raw, _ = provider.generate(dict(context,tactics=tactics(behavior)))
                reply = validate_reply(raw,scenario["action"],context["sources"])
            else:
                reply = demo_reply(context,behavior)
            memories[name].append({"input":scenario["input"],"response":reply.text})
            outputs.append({"preset":name,"context":context,"output":reply.model_dump(),
                            "phase_valid":reply.action in ACTIONS[scenario["phase"]],
                            "source_ids_valid":set(reply.source_ids).issubset({source["id"] for source in context["sources"]})})
        report.append({"scenario":scenario,"distinct_responses":len({o["output"]["text"] for o in outputs}),"outputs":outputs})
    return {"mode":"live" if provider else "demo","model":provider.model if provider else None,
            "scenarios":report,"human_scores":None}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--live",action="store_true",help="Make billable calls using the configured provider")
    parser.add_argument("--output",type=Path,required=True)
    args = parser.parse_args()
    args.output.write_text(json.dumps(run(args.live),ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
