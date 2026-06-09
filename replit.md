# VyayamPulse

Smart gym exercise tracker with workout logging, session tracking, and exercise library.

## Run & Operate

- `bash artifacts/api-server/start.sh` — run the API server (port 8080)
- `pnpm --filter @workspace/vyayampulse-web run dev` — run the web app
- `pnpm --filter @workspace/vyayampulse-mobile run dev` — run the mobile app
- Required env: `DATABASE_URL`, `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` (Replit PostgreSQL)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Python FastAPI + uvicorn at `artifacts/api-server/`
- DB: Replit PostgreSQL (persistent across deploys) via psycopg2
- Web: React + Vite at `artifacts/vyayampulse-web/`
- Mobile: Expo/React Native at `artifacts/vyayampulse-mobile/`
- Auth: Replit OIDC (PKCE) with session cookies

## Where things live

- `artifacts/api-server/main.py` — all API routes (~1250 lines)
- `artifacts/api-server/auth.py` — OIDC auth, session management, user CRUD
- `artifacts/api-server/database.py` — psycopg2 connection + PgConnection wrapper + schema init
- `artifacts/api-server/exercises_data.py` — built-in exercise library (static data)
- `artifacts/api-server/requirements.txt` — Python deps (psycopg2-binary)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for codegen)

## Architecture decisions

- **PostgreSQL over SQLite**: Deployed as autoscale (ephemeral containers) — SQLite loses data on every deploy. Replit PostgreSQL persists across all deployments.
- **PgConnection wrapper**: `database.py` wraps psycopg2 with a sqlite3-compatible interface (auto-converts `?` → `%s`, uses DictCursor). `auth.py` and `main.py` need minimal changes.
- **TIMESTAMPTZ columns**: All timestamps use `TIMESTAMPTZ NOT NULL DEFAULT NOW()`. `row_to_dict()` serializes datetime objects → ISO strings for JSON responses.
- **psycopg2-binary install on start**: `start.sh` runs `pip install -r requirements.txt` before uvicorn to ensure psycopg2 is available in production containers.
- **Session sliding window**: 1-hour inactivity TTL, refreshed on every authenticated request.

## Product

- Workout session tracker with exercise library (100+ exercises across 12+ categories)
- Custom exercise creation, workout plan builder, session history
- Guest mode (cookie-based) + Replit OIDC login
- Admin panel with user stats, online presence, session counts

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `start.sh` installs psycopg2-binary before starting — adds ~1-2s to cold start but ensures production has the dep
- All timestamp SQL comparisons use PostgreSQL's `NOW()` / `INTERVAL` syntax (not SQLite's `datetime('now')`)
- Dynamic set clauses (`f"{k}=?"`) work because the PgConnection wrapper replaces ALL `?` with `%s`
- `row_to_dict()` must be used on all DB rows — it converts `datetime` objects to ISO strings

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
