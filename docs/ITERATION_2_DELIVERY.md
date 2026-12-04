# MUN.AI second-iteration delivery

The existing Next.js and FastAPI prototype now supports a persisted private practice sequence from the speaking queue through caucus, drafting, amendment, a final ballot and meeting review. Shared accounts, invitations and chair-authorized conference phase changes continue to use FastAPI. The [implementation audit](ITERATION_2_AUDIT.md) records the baseline and the larger proposal gaps.

## What changed

| Area | Behavior | Implementation |
|---|---|---|
| Conference entry | Resolves the conference from the route and verifies membership before rendering its controls. Ignores late responses on navigation. The first phase advance makes the conference active. | `frontend/app/conference/page.tsx`, `frontend/components/conference-room.tsx`, `backend/app/main.py` |
| Debate and delegation | A country can be inspected without changing the speaker. Queue requests, floor grants and releases appear in the meeting record. The 90-second clock uses a stored deadline. Questions and rebuttals link to the statement they address. | `frontend/components/conference-room.tsx`, `frontend/components/meeting-stage.tsx`, `frontend/lib/meeting.ts` |
| Motion and caucus | Propose an agenda-specific caucus, simulate a second, then approve or decline with organizer or chair controls. Approval calls the existing phase API and opens the caucus workspace. | `frontend/components/conference-room.tsx`, `frontend/lib/meeting.ts` |
| Documents | Record private sponsorship and signatory choices. Review saved revisions, propose an additional clause, and apply it against the recorded base revision. Applying it creates a new revision. | `frontend/components/meeting-amendments.tsx`, `frontend/components/conference-room.tsx`, `frontend/lib/meeting.ts` |
| Voting and review | Close a private ballot against its saved text and revision. The outcome is immutable in the room. The six-seat rule requires five votes in favor. The activity tab includes floor, motion, phase, draft, amendment, crisis and ballot decisions and exports the conference record. | `frontend/components/conference-room.tsx`, `frontend/lib/meeting.ts` |
| Persistence and compatibility | Extends the versioned private workspace payload, defaults absent fields, and scopes proceedings to the conference. Existing database schema and API paths stay in use. | `frontend/lib/types.ts`, `frontend/lib/schema.ts`, `frontend/lib/data.ts`, `frontend/lib/conferences.ts` |
| Visual and localization | Gives the floor a navy stage, distinct roster states and a readable clock. Puts the floor action directly below the stage and the queue and motion before the advisor. Adds scoped paper, gold, blue and crimson treatments, keyboard tabs, focus rings and reduced-motion styles. The dashboard uses real status, delegation markers and a meeting record link. | `frontend/app/assembly.css`, `frontend/app/layout.tsx`, `frontend/components/dashboard.tsx`, `frontend/messages/*.json` |
| Regression checks | Adds motion, ballot, legacy-workspace and amendment tests, a browser scenario for the complete practice flow, and tablet coverage. Isolated QA can use a separate port, build and database. | `frontend/tests/meeting.test.ts`, `frontend/e2e/workspace.spec.ts`, `frontend/playwright.config.ts`, `frontend/next.config.ts`, `backend/tests/test_accounts.py` |

## Remaining requirements

- Participants still share membership and conference metadata. Speaking lists, debate, motions, negotiations, revisions, ballots and activity are separate private simulations for each account. A shared room needs real delegation seats, server-authoritative events, access controls for private caucuses, and reconnect handling.
- The conference uses a single agenda and the existing sequential phase API. It has a private unmoderated-caucus procedure and linked questions, with no independent Points of Order adjudication, procedural roll call, configurable quorum, multiple simultaneous working papers, or reopened ballot.
- The dashboard shows a conference's current status and latest private activity. Meeting scheduling, delivery notifications, evidence-based delegate awards, and cross-participant reports are still absent.
- Private history keeps the most recent 20 document versions, 40 amendment entries and 250 procedural events per conference. Previously saved draft text is preserved even when it includes manually written sponsorship metadata.
- New controls have English and Simplified Chinese strings. The other six supported locales fall back to English for new labels. Real-time speech translation, voice, live search, calibrated forecasting, and autonomous agent orchestration remain outside this delivery.
- Provider verification used the scripted delegate. It did not send a real model request. Next.js emitted an upgrade warning during the build. The retry compiled and the local preview served successfully. Dependencies were left at the project's installed versions.

## Verification

| Check | Result |
|---|---|
| FastAPI regression | 26 tests passed, including accounts, roles, phase transitions, private workspace persistence, and scripted delegate behavior |
| Frontend unit suite | 34 tests passed, including legacy workspace parsing, conference isolation, motion order, amendments, ballot lock, and English/Chinese translation checks |
| Frontend compilation | TypeScript and the production build passed. The build emitted a Next.js upgrade warning on retry. |
| Edge browser automation | 10 workflows passed against a disposable SQLite database and a dedicated production preview. The mount and action checks collected page errors and console errors, excluding routine HTTP resource failure messages exercised by the negative tests. |
| Route layout | 72 checks across 12 routes, two languages, and 1440×1000, 900×1050 and 390×844 viewports. The chamber, dashboard and ballot screenshots were also inspected. |
| Conference journey | Floor request, grant, temporary pause, linked response, release, caucus approval, chair phase changes, sponsorship, amendment acceptance, revision review, ballot close, read-only vote result and activity after reload. |
| Development preview | Homepage, login page and proxied API health returned HTTP 200 at the normal local address. |

The browser test harness starts a separate API and preview on loopback and shuts them down after the run. The normal development preview uses the existing application database.
