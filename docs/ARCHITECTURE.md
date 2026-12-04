# Architecture

MUN.AI uses Next.js App Router, React, strict TypeScript, Tailwind v4 plus explicit design-system CSS, Lucide, Recharts, React Hook Form and Zod. The backend uses FastAPI, SQLAlchemy and Alembic. SQLite is the verified local database; the database URL supports PostgreSQL through psycopg.

## Accounts and authorization

The server validates registration, hashes passwords with scrypt and random salts, and stores only SHA-256 hashes of random session tokens. Expiring HttpOnly/SameSite=Lax cookies carry the opaque token. Login rotates the current session, logout revokes it, and authenticated API dependencies validate expiry on every protected request. Unsafe requests require JSON and an exact allowed Origin. Auth attempts have a bounded single-process limiter.

Next proxy.ts redirects routes without a session cookie. This is an optimistic UX check: AuthProvider validates the cookie through /auth/me, and every protected API route independently verifies the session. Client-provided roles never authorize API actions. safeDestination limits post-login redirects to local app paths.

Conferences have an owner and unique user memberships. Organizers and chairs may configure metadata and advance exactly one phase. Only organizers assign roles, and the owner's organizer role cannot be changed. Delegates and researchers retrieve conferences they belong to. Missing membership returns 404 without leaking private metadata. Invitation codes grant membership; they do not share another user's workspace.

## Private workspace lifecycle

DemoProvider waits for a validated account, fetches its workspace, and bootstraps three account-owned sample conferences when none exists. Browser seed IDs are remapped to server UUIDs. Zod validates returned content. Canonical conference lists come from memberships, rather than trusting private JSON for roles.

Functional React updates modify private practice state. Saves are debounced, serialized and guarded by an optimistic version. Concurrent edits return 409 with visible retry/reload controls. Logout waits for pending saves; unsaved changes trigger the browser's native leave-page warning. Data access is behind typed HTTP interfaces in lib/api.ts.

activateConference isolates each meeting's messages, queue, offers, crisis and proceedings. Conference phase/configuration is server-authoritative. The room verifies the requested membership before exposing its controls. The private workspace stores floor timing as a deadline, and the stage computes remaining time without writing once per second. Motion, amendment, revision, ballot and activity state is account-private. The revision archive holds up to 20 saved versions and accepts legacy workspaces that only have current text. The lab interval ends on unmount and stops after 60 rounds.

## Localization

An i18next instance per LocaleProvider loads stable-key English and Chinese JSON resources. useLocale provides translation and Intl date/number formatting. The helper maps known English sources to stable resource keys; dynamic user content falls back unchanged. Dictionaries have matching keys and interpolation tokens, checked by unit tests.

Preference order is authenticated profile, saved cookie/local storage, browser language, English. Language changes update the UI, cookie, HTML language, document title and account preference without a page reload. The selector waits for hydration and the initial profile check to prevent a preference race. Chinese serif/sans fallbacks and responsive rules preserve the editorial design.

App-owned labels and generated suggestions translate. Existing messages, papers, resolutions and user names are never rewritten by switching languages. New accounts receive localized starting documents/messages; new rule-based output uses the selected language. Country names intentionally use standardized English.

## Boundaries

Live generation is optional through the backend's OpenAI-compatible adapter. The delegate retrieves from a small curated evidence index. No live search, voice adapter, WebSocket stream, shared document editor or mail provider is provided. Private actions are educational role-play. Single-worker rate limiting, SQLite operation and optimistic conflicts are suitable for this local milestone. See DELEGATE.md for the separate provider and model verification boundary.
