# Deploy the full MUN.AI application

## GitHub Pages demo

Run the following from the frontend directory to export the shared interface:

```powershell
$env:NEXT_PUBLIC_STATIC_DEMO = '1'
$env:NEXT_PUBLIC_DEMO_BASE = '/mun-ai-pages'
$env:MUN_NEXT_DIST_DIR = '.next-static-demo'
npm.cmd run build
```

Publish the contents of the export directory to the public Pages branch and keep its `.nojekyll` file. The visitor identity, meetings, profile and avatar use browser storage. Responses in the AI delegate panel are teaching examples.

## Server deployment

Run Next.js and FastAPI as separate services from the same repository. Keep the API reachable from the frontend server. The browser uses the Next.js origin for the website and for `/api/v1/*`. The application needs a host that can run both services. GitHub stores the source.

## Services

| Service | Root | Port | Deployment settings |
| --- | --- | --- | --- |
| FastAPI | `/backend` | 8000 | Build with the included Dockerfile. Mount a persistent volume at `/data` and set `DATABASE_URL=sqlite:////data/mun.db`. Its start command runs Alembic before starting Uvicorn. |
| Next.js | `/frontend` | 3000 | Build with the included Dockerfile. Set build argument `BACKEND_URL` to the Python service's internal HTTP URL. Give this service the public HTTPS domain. |

For the API, set `FRONTEND_ORIGINS` to the exact public HTTPS frontend origin and `COOKIE_SECURE=true`. Leave `LLM_PROVIDER=demo` unless the deployment owner explicitly configures a model provider. Store API keys in the host's secret configuration. Use an empty production volume. The repository excludes local accounts, workspaces, proposal files and `.env`.

One FastAPI instance with persistent SQLite supports the current demo and its single-process rate limiter. Shared live proceedings and cross-account audio streaming are outside the current private simulation.

## Hosting checks

- The public landing page, registration and `/api/v1/health` are reachable on the same HTTPS domain.
- A new test account can register, open a meeting, save its avatar and load it after re-login.
- The active phase, draft state and test account survive a service restart.
- Browser speech recognition and translation need browser support and the chosen language packs or services. Use a supported browser and verify microphone consent and the chosen language pair on the public HTTPS domain.
