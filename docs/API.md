# API contracts

Base path `/api/v1`, reached through the Next same-origin rewrite. All responses are no-store; unsafe methods require an exact allowed Origin and application/json. Errors use a code field; validation errors include field/type identifiers without echoing submitted values.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | /health | Database health and email_delivery:false |
| POST | /auth/register | Email, display_name, password, preferred_language; creates persistent user and session (201) |
| POST | /auth/login | Email/password; rotates the current opaque session |
| GET | /auth/me | Validates session and returns public user profile |
| PATCH | /auth/me | Saves display_name and preferred_language |
| POST | /auth/logout | Revokes session and clears cookie |
| POST | /auth/password-reset | 503 email_not_configured; no delivery claim |
| GET | /conferences | Current user's membership list |
| POST | /conferences | Creates conference plus organizer membership |
| POST | /conferences/join | Joins by random invitation code; idempotent membership |
| GET | /conferences/{id} | Member-only metadata; unauthorized returns 404 |
| PATCH | /conferences/{id}/configuration | Organizer/chair saves mode and country |
| PATCH | /conferences/{id}/phase | Organizer/chair advances one sequential phase |
| GET | /conferences/{id}/members | Organizer/chair lists display names and roles |
| PATCH | /conferences/{id}/members | Organizer assigns a member's chair/delegate/researcher role |
| GET | /workspace | Private state, version and canonical memberships |
| POST | /workspace/bootstrap | Initializes private workspace and sample conferences, remapping seed IDs |
| PUT | /workspace | Saves private state with required version; conflicts return 409 |

User response: id, email, display_name, preferred_language (en or zh-CN), created_at (Unix seconds). Password hashes and raw session tokens are never response fields. Cookie defaults to mun_session; HTTPS secure mode uses __Host-mun_session.

Conference fields match frontend/lib/types.ts: id, title, committee, agenda, mode, country, phase, status, ownerId, role, sample. Only chairs/organizers receive joinCode. Configuration stores the educational country assignment on conference metadata; this milestone does not allocate distinct countries across real participants.

Workspace response: state, version, conferences. Practice state is private to its owner. Writes reject references to conferences the user does not belong to. A version mismatch requires reloading before overwriting; there is no automatic multi-device merge.

Phases: Opening → Moderated debate → Caucus → Drafting → Voting → Closed. The first advance marks a conference active. Closing marks it completed. These metadata transitions are real. Private simulation messages, votes, motions, offers, timers and experiments are not synchronized between members.

Useful error codes: email_exists (409), invalid_credentials (401), session_expired (401), validation_failed (422), permission_denied (403), conference_not_found (404), invitation_not_found (404), revision_conflict (409), rate_limited (429), database_unavailable (503). Frontend error messages are localized.
