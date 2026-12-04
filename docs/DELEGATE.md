# Delegate behavior and evaluation

The Next.js conference room already uses authenticated FastAPI endpoints and SQLAlchemy-backed conference membership. The delegate tab uses those same boundaries. It adds one private configuration and a history of generated turns for each member and conference.

Conference country, agenda, and committee come from the server. Changing style parameters only changes tactic instructions. The procedure table limits the available action by phase. The agent can draft a recommendation, amendment or offer for the participant to use. It does not submit a vote, negotiate autonomously or change the conference state.

The initial retrieval index searches a small curated set of Paris Agreement and France Diplomatie summaries. Source IDs are validated against the actual retrieved set before the UI displays links. The France climate profile has national evidence. Other profiles and topics can lack verified national evidence. The live prompt instructs the model to acknowledge gaps. Validated citations establish that the source exists in the supplied set. Human review is still needed to check whether the source supports the generated claim.

Each call includes the current scenario, recent conference notes, selected evidence and at most six prior turns. The same provider model handles every preset. The live provider receives this context. The demo uses deterministic rules. The benchmark keeps identity fixed and records each preset's output across five meeting phases.

Each reviewed JSONL row has `schema_version`, `id`, `context`, `response`, `human_review`, and optional `rejected_response`. Review scores range from 1–5 for policy, style, negotiation, accuracy and procedure. Generate a comparison from a saved turn to replay the same context and configuration. The backend enforces the comparison identity and model. Reviewers can choose a preferred output. Export through the delegate tab or authenticated `GET /api/v1/conferences/{id}/delegate/export`. The export contains private conference text. Review and redact it before using it for training.

Run the benchmark from the project root:

```powershell
.\.venv\Scripts\python.exe backend/evaluate_delegate.py --output docs/delegate-benchmark-results.json
```

The recorded report contains five scenarios and five presets. It checks the assigned phase, source IDs, and the number of distinct responses. The `human_scores` field is null until a reviewer scores style adherence, policy consistency, factual accuracy, negotiation quality, responsiveness, procedure and consistency across turns. Use `--live` explicitly to generate a provider benchmark with billable calls. The checked-in results are from demo mode. The implementation uses prompt conditioning and contains no fine-tuned model.

The command-line export uses the same authenticated endpoint as the UI. With a valid session available in the private `MUN_SESSION_TOKEN` environment variable, run `.\.venv\Scripts\python.exe backend/export_delegate.py CONFERENCE_ID reviewed.jsonl`.
