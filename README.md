# MUN.AI

An educational Model United Nations workspace with a midnight navy, ivory and gold editorial design. The Next.js frontend now connects to a FastAPI account service and persistent SQL database. The language selector offers English, Simplified Chinese, French, Spanish, Arabic, Russian, Japanese, and Korean.

## What works

- Registration, server-side scrypt password hashing, email/password login, rotating opaque sessions, HttpOnly cookies, expiry, logout and protected routes.
- Profile edits and account language preferences. Preference order: authenticated profile, saved locale cookie/local storage, browser language, then English.
- Account-owned conferences, random invitation codes, real membership joining, organizer/chair/delegate/researcher roles, and server-authorized conference configuration and sequential phase changes.
- Private workspaces saved to the database with optimistic version checks, visible save failures, retry/reload, and a save flush before logout. Newly registered accounts receive three independent sample conferences.
- Conference practice: a speaker stage and timed floor, linked questions and responses, a recorded caucus motion, editable resolutions and amendments, local ballots, negotiation role-play, simulated crises and conference-specific activity.
- Simulation laboratory: six configurable country agents, deterministic seeded runs, run/pause/step/reset, crisis injection, coalition visualization, baseline comparison and export.
- Research: country notebooks, source-reading links, editable position papers and activity-based results.

**Shared conference metadata and private practice use different scopes.** Membership and chair-authorized phase changes are shared. Debate messages, motions, documents, votes, notes and experiment records belong to each user's private workspace. The delegate defaults to scripted generation and can be connected to a compatible LLM using the configuration below. Live search, voice, and email are unavailable. Country profiles and experiment outcomes are illustrative.

## Local setup (PowerShell)

Requirements: Python 3.12+; Node.js 20.9+; npm. The verified environment uses Python 3.14, Node 24 and Microsoft Edge.

From `D:\MUN_AI`:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m alembic -c backend/alembic.ini upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

In another terminal:

```powershell
cd D:\MUN_AI\frontend
npm ci
npm run dev
```

Open [MUN.AI](http://127.0.0.1:3000). Register a new account; there is no universal demo password or fixed invitation code. The API health endpoint is `http://127.0.0.1:8000/api/v1/health`.

The default database is `backend/mun.db` (SQLite), which survives server restarts. Back it up to retain accounts and workspaces. Old anonymous browser-local workspaces are not automatically imported into an account. The old localStorage repository remains only for legacy data compatibility tests.

Next forwards `/api/v1/*` to `BACKEND_URL`. `.env` at the project root configures Python; Next reads its own environment, so set `BACKEND_URL` in the shell or `frontend/.env.local` when changing the default target.

## Configuration

See [.env.example](.env.example). `DATABASE_URL` also supports PostgreSQL through psycopg. Run Alembic against the selected database before starting the API. Only SQLite has been exercised here.

For an HTTPS deployment, set `COOKIE_SECURE=true`, configure the exact `FRONTEND_ORIGINS`, and use HTTPS for the frontend. Secure mode uses a `__Host-mun_session` cookie. Keep the API behind the frontend's same-origin proxy. `SESSION_HOURS` defaults to 12. The in-memory login rate limiter supports a single API worker; a shared limiter is needed before deploying multiple workers.

Email verification and password reset are unavailable. Enabling them requires implementing an expiring single-use reset-token workflow and configuring a mail provider, delivery identity and recovery URLs. No SMTP variable alone enables them, and the app never claims to send an email.

## Verify

From the project root:

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -q
```

With the API running, from `frontend`:

```powershell
npm run typecheck
npm test
npm run test:e2e
npm run format:check
npm run build
```

Playwright uses installed Edge, starts or reuses the frontend at `MUN_E2E_URL` (default `http://127.0.0.1:3000`), and uses its API rewrite. It creates uniquely named `qa-...@example.test` accounts in the configured database. Use a disposable database for automation. Tests cover accounts, invitations, private data, the floor-to-ballot journey, localization, backend failures and all 12 routes at desktop, tablet and phone widths. Set `MUN_SCREENSHOTS` to an existing directory to save screenshots outside the repository.

Backend tests migrate temporary databases, exercise authorization and failure paths, and verify upgrade/downgrade/reapply. Frontend unit tests check simulation arithmetic, legacy persistence, conference isolation, translation key/interpolation parity, explicit translation coverage and redirect safety.

## Routes

Public: `/`, `/login`, `/register`, `/terms`, `/privacy`, `/forgot-password`.

Protected: `/dashboard`, `/conference`, `/lab`, `/research`, `/profile`, `/settings`.

## Architecture

- `frontend/lib/api.ts`: typed, credentialed service interfaces.
- `frontend/lib/auth.tsx`, `proxy.ts`: validated client session and optimistic route redirects; the API enforces authorization.
- `frontend/lib/store.tsx`: per-account loading and serialized versioned saves.
- `frontend/lib/i18n.tsx`, `messages/*.json`: i18next resources and locale formatting. App-owned labels translate; existing messages, documents and user names retain their original language. New simulated text uses the selected language.
- `frontend/components`: reusable branded forms, shell, dialogs and feature workspaces.
- `backend/app`: accounts, sessions, conferences, roles, workspace persistence and request safeguards.
- `backend/migrations`: Alembic schema migrations.
- `docs/DESIGN_SYSTEM.md`: visual identity and page composition.
- `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_STATUS.md`: current behavior and boundaries.
- `docs/ITERATION_2_AUDIT.md` and `docs/ITERATION_2_DELIVERY.md`: second-iteration audit, implemented scope and acceptance results.

## Containers

```powershell
docker compose up --build
```

Compose provides frontend and API services and a persistent SQLite volume. Docker is unavailable on this host, so this configuration has not been executed. The frontend proxy target is supplied at build time. `npm run build` and `npm start` also serve the production frontend outside containers.

The [deployment notes](docs/DEPLOYMENT.md) describe how to publish the full application with a persistent database. The original proposal documents and local accounts are kept outside the deployment source.

## Configure the AI delegate

Open a conference and select **AI delegate**. Choose a preset or adjust the six parameters, then save the configuration and generate a response. Available actions follow the server’s conference phase. History, configuration and reviews belong to the signed-in member of that conference.

The default mode is a scripted English demo. For live generation with a KakouAI key, put the following in the private root `.env` and restart FastAPI. Obtain the model ID and base URL from your provider dashboard.

```dotenv
LLM_PROVIDER=openai
OPENAI_API_KEY=
LLM_MODEL=
LLM_BASE_URL=https://api.kakouai.com/v1
```

Fill in the key and exact model ID locally. The adapter appends `/chat/completions` and expects an OpenAI-compatible JSON response. The model must support JSON-object response format. Check the base URL with KakouAI before enabling paid calls. Use the normal Alembic upgrade command to create the delegate tables.

See [Delegate behavior and evaluation](docs/DELEGATE.md) for evidence limits, the export schema, and benchmark commands.
