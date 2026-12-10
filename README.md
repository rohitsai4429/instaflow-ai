# InstaFlow AI

A full-stack Instagram marketing workspace built with React, FastAPI, SQLAlchemy, and PostgreSQL.

## Features

- Responsive public landing page with persisted light/dark theme, cursor spotlight, and interactive motion-driven visuals
- JWT authentication and user-owned data
- Owner-only login for production deployments
- Buffer OAuth connection, channel listing, and scheduled publishing
- Demo/real integration boundary for Instagram and Gemini
- Executive dashboard and engagement charts
- Content Studio with caption alternatives, selectable AI hashtags, and post CRUD
- Content calendar with daily scheduled/published post previews
- Customer inbox and lead CRM
- Demo workspace seeded with 12 customer conversations, leads, and sample comments
- Gemini, Groq, OpenRouter, Mistral, and Together AI generation with automatic provider fallback
- Sentiment-based comment triage, reply drafts, and management review queue
- Business-aware AI assistant and caption/hashtag quality checks
- Interactive reports, charts, and CSV export

## Project structure

```text
backend/
  app/
    ai/
    main.py
    config.py
    database.py
    auth.py
    models.py
    schemas.py
frontend/
  src/
    components/
    pages/
    layouts/
    services/
    App.jsx
```

## Backend setup

The backend runs with SQLite by default for local development. For PostgreSQL, set `DATABASE_URL` before starting it.

```powershell
cd backend
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
if (!(Test-Path ..\.env)) { Copy-Item ..\.env.example ..\.env }
uvicorn app.main:app --reload --port 8000
```

The backend reads AI credentials from the project-root `.env` file. Set any of `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, or `TOGETHER_API_KEY`. Configured providers are tried in that order, so a failed provider automatically falls through to the next configured one. Set the corresponding `*_MODEL` variable to override a provider's default model. If none are configured, or all configured providers fail, clearly labeled local demo guidance is used. Never commit `.env`.

The frontend currently opens without a login or signup page. To use it, set `DEMO_ACCESS_ENABLED=true` in the project-root `.env` and leave `OWNER_EMAIL` unset; requests without a JWT then use one shared demo workspace. Data written through the app persists in the configured database, but it is shared by all visitors. Anyone who can reach the backend can view and change it.

PostgreSQL example:

```text
DATABASE_URL=postgresql://postgres:password@localhost:5432/instaflow
```

SQLAlchemy creates tables automatically on startup. A migration tool such as Alembic can be introduced before production use.

API documentation is available at `http://localhost:8000/docs`.

## Frontend setup

The Vite frontend uses Tailwind CSS through its Vite plugin and Framer Motion for the interactive landing page. Both are declared in `frontend/package.json` and installed with `npm install`.

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## External integrations

- Login/signup UI is removed for now. Demo access is shared and is not suitable for sensitive or private data.
- Buffer OAuth and publishing are disabled while owner authentication is turned off. This prevents unauthenticated visitors from accessing connected Buffer accounts or scheduling posts. Restore owner-only authentication before enabling Buffer integration.
- Configure Buffer OAuth values on the backend only; never expose `BUFFER_CLIENT_SECRET` or other secrets through a `VITE_` variable.
- Buffer scheduling currently requires a publicly reachable HTTPS media URL. The browser file picker does not upload files.
- Buffer comment, DM, and other engagement syncing is not implemented. Existing inbox/comment views remain demo data and do not sync with Buffer or Instagram.
- Meta/Instagram OAuth is not implemented. Demo access is currently enabled without login; do not use this mode for private data or a publicly accessible production workspace.
- Leave AI provider keys empty for local demo AI responses.
- Comment triage and reply approval are demo records only; replies are not sent to Instagram.

## Production deployment

Deploy the frontend and backend separately. Use a persistent PostgreSQL database for production; the default SQLite database is intended for local development.

### Backend on Render

Create a Render Web Service from this repository with `backend` as its root directory:

- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

Attach a PostgreSQL database and set `DATABASE_URL` to its internal connection URL. The current no-login demo mode exposes one shared workspace to every visitor. Set these environment variables in Render:

| Variable | Value |
| --- | --- |
| `DEMO_ACCESS_ENABLED` | `true` |
| `FRONTEND_URL` | The deployed Vercel site origin, such as `https://your-app.vercel.app` |
| `CORS_ORIGINS` | The deployed Vercel origin, without a path |
| `DATABASE_URL` | Render PostgreSQL connection URL |
| `GEMINI_API_KEY` | Optional Gemini key; providers are attempted in configured order |
| `GROQ_API_KEY` | Optional Groq fallback key |
| `OPENROUTER_API_KEY` | Optional OpenRouter fallback key |
| `MISTRAL_API_KEY` | Optional Mistral fallback key |
| `TOGETHER_API_KEY` | Optional Together AI fallback key |

Do not set `OWNER_EMAIL` or `OWNER_PASSWORD` in this mode. If they are already set in Render, remove them; `OWNER_EMAIL` disables anonymous demo access. Do not configure Buffer credentials in this mode.

### Frontend on Vercel

Import the repository into Vercel and set the project root to `frontend`. Add this build environment variable:

```text
VITE_API_URL=https://<your-render-service>.onrender.com/api
```

`VITE_API_URL` is embedded in the frontend at build time. Set it before deployment (or redeploy after changing it); do not use `localhost` for a Vercel deployment. If it is unset in production, the frontend tries the same-origin `/api` path, which only works when a proxy/rewrite routes that path to the backend.

Deploy the frontend, then set the resulting `https://...` origin as both `FRONTEND_URL` and `CORS_ORIGINS` in Render and redeploy the backend. Confirm that `https://<your-render-service>.onrender.com/api/health` responds, then check the browser Network panel for `/api` failures. A `401` means anonymous demo access is disabled or `OWNER_EMAIL` is set; a CORS error means `CORS_ORIGINS` does not exactly include the Vercel origin. If captions or hashtags return local demo copy, the API is reachable but no configured AI provider is available. The workspace will open directly without authentication. Anyone with access to the site can access and modify the shared database workspace.

Buffer integration can be restored after owner-only authentication is re-enabled. When enabled, Buffer scheduling requires HTTPS media URLs that are publicly accessible to Buffer.
