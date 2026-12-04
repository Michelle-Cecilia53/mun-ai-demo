# MUN.AI second-iteration audit

## Source review

The Chinese DOCX proposal and its 42-page PDF counterpart describe an educational diplomacy platform for students, educators, MUN organizers and researchers. The central sequence is preparation, opening and agenda setting, timed debate, motion and caucus, drafting and amendment, voting, and closing review. The proposal separates human conferences with assistance, individual practice with AI delegates, and AI-versus-AI research experiments. See the proposal's “项目实现流程”, especially PDF printed pp. 9–22. The technical, research and risk sections describe longer-term capabilities and intended effects, including their own organizational and evidence requirements.

The current implementation was checked against the README, API contract, architecture, implementation status, delegate guide, simulation rules, design system, visual QA and handoff. Current code takes precedence for claims about feature availability. The previous Flask chat describes a separate checkout. This workspace uses Next.js App Router, FastAPI, SQLAlchemy, Alembic and a local SQLite database. 

## Requirements and implementation

| Requirement | Expected behavior | Existing implementation | Gap or qualification | Priority |
|---|---|---|---|---|
| Users and access | Sign up, sign in, maintain profile, enforce membership and chair permissions | Real persistent accounts, expiring sessions, backend authorization and localized forms | Account recovery and verification need a mail service and token workflow | P1 |
| Dashboard and lobby | Find, create, join and re-enter meetings, understand agenda, committee and state | Conference directory, create and invite flows, feature panel and local activity | No schedule timestamps, attendance or live room roster. Some feature labels describe fixed sample data | P1 |
| Committee and agenda | Select committee and topic, confirm agenda and allow changes by procedure | One committee and agenda string at creation, sequential server phase | No multi-agenda queue, agenda ballot or separate committee entity. Proposal variants differ on random versus user-chosen topics | P1 |
| Delegations and permissions | Give each eligible participant a country, show role, place and agenda position | Organizer/chair/delegate/researcher memberships, conference-level country, six illustrative practice delegations | No distinct human seats or attendance. Inspecting a country currently also changes the displayed speaker | P0 |
| Opening and speakers list | Request and grant floor, use timed turns, record statements | Private queue, timer and transcript | Floor and selected profile are coupled, timer can appear active in ineligible states, expiry has no clear handoff, timer causes repeated workspace writes | P0 |
| Moderated and informal debate | Take turns, then negotiate in a caucus with clear context | Debate and caucus phases, separate offers panel | Approved caucus motion currently has no consequence, offers can be addressed to self through stale form state | P0 |
| Motions | Propose, second and resolve with visible procedural consequences | Hard-coded CTA cycles through statuses | No durable record, rejection, proposer, or phase integration | P0 |
| Questions, rebuttal and procedure | Track the argument being challenged or clarified | Generic text composer | Proposal supports questions and rebuttals. A separate Point of Order adjudication system has no defined rules in the proposal. “Point of Information” can be presented as a question tied to a statement | P1 |
| Working papers and draft resolution | Editable draft, sponsors, signatories and reviewable revisions | One mutable text document and a revision counter | Sponsor/signatory names are static, prior revisions are unavailable. Clause-level collaborative operations are absent | P1 |
| Amendments | Propose a change, review it and record the outcome | Preset insertion into editable text | No durable amendment decision or linkage to an actual revision | P1 |
| Voting | Record one choice per delegation on a fixed draft, close tally and show outcome | Local votes, six-seat tally helper and simulated votes | No persisted final decision, ballot remains changeable until phase change. The proposal says strictly more than two thirds, with no explicit denominator | P0 |
| Meeting activity and notifications | Trace motions, floor, amendments, document and vote outcomes | Private statement list, lab events and global toasts | Activity mixes experiment events with conference proceedings. Missing procedural events and persistent outcomes | P0 |
| Human meetings | Synchronized debate, private caucuses, votes and jointly edited drafts | Real invitations and conference metadata, account-private proceedings | Server-authoritative shared debate is absent. Private workspace JSON cannot serve as a shared event stream | P0 |
| Individual practice | Agent identities, strategies, actionable suggestions and experience | Scripted practice plus separate authenticated provider adapter, reviewed history and curated sources | Live configuration optional and unverified here. No autonomous multi-agent scheduling or learning | P1 |
| Research and position papers | Country notebooks, country matching, source-based policy, paper prep, replay and export | Notebook, source links, private editor, deterministic lab, parameters, crisis and export | No match questionnaire, historical ballot dataset, calibrated prediction, replay archive or data collection program | P1 |
| Closing, evaluation and awards | Traceable meeting outcomes, analysis and recognition | Activity export, lab results, manual AI-response review | No evidence-based awards or cross-participant evaluation. Closing lacks a formal resolution outcome | P1 |
| Localization and accessibility | Usable multilingual UI and cross-language conference communication | Eight UI locales, localized accounts and practice, RTL styles | UI localization does not translate speech or captions. Real-time translation, voice synthesis, and avatars require dedicated services and consent workflows | P1 |
| Safety, governance and deployment | Private data, moderation, operational readiness and consent for research | Account isolation, validation, simple throttling, privacy text, SQLite and deployment recipes | No moderation workflow or youth mode. PostgreSQL, containers and multiworker deployment are unverified | P1 |
| Random briefings, scenario branches and commercialization | Engagement mechanics, scenario outcomes and long-term operating model | Local crisis and lab controls | No validated forecasts, monetization or external institution integrations. These are roadmap concepts | P2 |

### Baseline classification

- **Implemented and working.** Account registration, login and profile, invitation-based membership, role enforcement for conference metadata, private SQL workspace persistence, the deterministic research lab, and translated UI controls.
- **Implemented but incomplete.** Conference scheduling and agenda workflow, country assignment, floor timing, negotiation, private records, documents, ballots, country notebooks, and individualized AI practice.
- **UI exists but the procedural interaction is missing.** The motion's status buttons have no persisted decision or action. Static sponsor and signatory labels do not reflect a user's choices.
- **Backend/API integration missing.** Shared speeches, caucus offers, motions, one-ballot-per-real-seat enforcement, collaborative drafting and real-time event delivery.
- **Unimplemented.** Multi-agenda confirmation, formal awards and group evaluation, country matching, verified historical ballots, translated captions, voice, and consent-managed research collection.
- **Technical debt or inconsistency.** The chamber conflates inspection and speaking, requests whole-workspace writes on timer ticks, and blends lab events into conference activity. Provider and locale descriptions in older docs lag current code.
- **Requires clarification.** Committee-specific thresholds and abstentions, role authority for procedural points, the boundary between summary and speech drafting, recognition rules, and the scope of human conference scheduling.

## Conflicts and technical priorities

- **P0.** Fix conference selection and stale response races before procedural work. Separate a roster selection from the floor, scope timers and records to the correct conference, and lock the private ballot to a saved revision.
- **P0.** Complete motion and decision transitions using explicit actors and persistent activity. The existing phase API remains authoritative for chair actions. Private simulation additions use the versioned workspace API and must never imply that another account saw or authorized them.
- **P0 architecture gap.** Shared proceedings would require per-member seats, server-authoritative events and a transport with reconnect semantics. The proposal assumes these exist. The current local-demo contract explicitly says they do not. Implementing them safely is a separate architectural increment.
- **P1.** Replace static document metadata and add a revision archive, private amendments, linked arguments, action feedback, and empty states. Keep older workspace payloads readable.
- **P1.** Architecture and status docs predate the delegate adapter. Distinguish an implemented optional adapter from verified live generation. The earlier instruction to use API-based models takes precedence over the proposal's training design. The proposal also describes guided speech preparation and, elsewhere, full speech drafts and penalized AI substitution. Preserve human submission and editable assistance. 
- **P1.** For the six-seat teaching scenario retain the existing strict threshold of five of six eligible delegations. The treatment of abstentions, quorum and special committee rules needs a separate policy for shared meetings.
- **P2.** Consolidate iteration-specific styles in a scoped stylesheet instead of adding to the existing global cascade. Keep responsive reflow, keyboard access, locale fallback and reduced motion.

## Design system proposal

Use near-black navy for command surfaces, warm ivory for transcripts and documents, muted gold for selection and chair decisions, diplomatic blue for live floor and queue state, and reserved crimson for rejection and urgent procedure. Preserve the existing serif display, sans interface and tabular timer typography. Use 4/8/12/16/24/32px spacing, fine borders and restrained radii. Shared shell, buttons, tabs, status pills, focus indicators, dialogs and toasts retain consistent hierarchy. Distinguish submission, pending, accepted and rejected by words and placement as well as color.

The central floor shows the delegation, latest relevant statement and timer as one unit. Keep the roster and queue adjacent on desktop and above/below in reading order when narrow. Put procedural state beside the floor and ballot outcome above tally detail. Use short opacity and translation for speaker handoffs or official outcomes, with no transition under reduced motion. Retain the globe and existing product identity. No assets or layouts from the reference game are used.

## Implementation and verification plan

1. Keep existing route, auth, database and FastAPI contracts. Add backward-compatible private meeting fields and domain transitions for the floor, motion, document, ballot and activity.
2. Wire the conference workspace to those transitions and preserve advisor, lab, research and invitations. Use shared tokens across shell and core surfaces, with more dramatic composition inside the chamber.
3. Exercise legacy payloads and state-machine boundaries in unit tests. Run backend regression, TypeScript, build and browser suites. Verify the new path from floor request through recorded ballot and report, reload and conference isolation, and responsive desktop/tablet with real browser rendering.
4. Report remaining shared-service gaps, provider dependencies, intentional demo rules and the checks actually completed.
