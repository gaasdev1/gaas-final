# Gaas

Gaas is an entertainment discovery app with an Expo frontend and a FastAPI backend.

## Consolidated checkpoint — 23 November 2026

The working beta covers Film and TV discovery, authenticated sessions, persistent
decisions and receipts, adaptive proposals, saved choices, chat and preferences.
See [current status and validation](docs/STATUS.md) and the
[progress reports](docs/progress/README.md). Historical reports describe their own
build/date; they do not certify the latest checkpoint or distribution readiness.

For the 26 November UI/motion checkpoint, start with the
[collaborator handoff](docs/DEVELOPMENT-HANDOFF.md), including setup, verified
checks and remaining visual/device tests. The Match reveal now plays over three
seconds and opens directly from a confirmed result; choosing a title remains explicit.

### Run locally from the repository root

Use Python 3.12 and the frontend lockfile. Supply credentials only in the ignored
local `.env`; the example files contain configuration names and placeholders.

```bash
python -m venv .venv
# Activate the virtual environment for your shell.
pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

In another terminal:

```bash
cd frontend
npm ci
npm run web:serve
```

Keep automatic table creation disabled. Review the versioned migrations in
`backend/supabase/migrations` before applying them to any shared database.
`DISCOVERY_CHAT_OPERATIONS_ENABLED=true` requires the chat-operations migration;
the example configuration leaves it disabled until that prerequisite is met.

Database TLS verifies the certificate chain and hostname by default, using the
public CA in `backend/certs`. No private certificate keys are included. An optional
`DATABASE_SSL_CA_FILE` selects an application-specific trust bundle.

The optional [phone preview helper](tools/phone_preview.py) serves a web export on
a verified private LAN address and forwards allowed API routes to the loopback
backend. Build that export with `EXPO_PUBLIC_API_BASE_URL=/api`. Its temporary
self-signed certificate requires manual handling on the phone; the helper does
not change OS trust, firewall settings, or the database TLS configuration. It is
a local test preview, not a deployment.

The backend is adapted to the existing Supabase project schema. Supabase is the source of truth for:

- authentication through Supabase Auth;
- user profiles through `public.profiles`;
- catalog data through `public.content` and related taxonomy tables;
- saved items through `public.watchlist`;
- swipe events through `public.swipes`;
- taste preferences through `public.user_preferences`.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set the real Supabase Postgres pooler `DATABASE_URL`.
3. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
4. Keep `DATABASE_CREATE_TABLES=false`.

Do not run legacy schema creation on this Supabase project. The database already has an application schema and Row Level Security policies.

## Backend

```bash
cd backend
docker compose up --build
```

Health checks:

```text
GET http://localhost:8000/health
GET http://localhost:8000/health/db
```

Auth endpoints proxy Supabase Auth so the frontend can keep calling the backend:

```text
POST /auth/register
POST /auth/login
```

The returned token is a Supabase access token. The backend validates it against Supabase Auth on authenticated requests.

## Frontend

```bash
cd frontend
npm install
npx expo start
```

For a physical phone, set the backend URL to your computer IP:

```bash
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.X:8000 npx expo start
```

## Database notes

The backend currently maps legacy API concepts to the existing Supabase schema:

- `Content` -> `public.content`
- `User` -> `public.profiles` plus Supabase Auth user data
- `Favorite` -> `public.watchlist`
- `Swipe.swipe_type` -> `public.swipes.action`
- `UserTasteProfile` -> `public.user_preferences`

Future DB changes should be added under `backend/sql/migrations/` only after checking the live Supabase schema.
