---
name: VyayamPulse PostgreSQL migration
description: Why and how the backend was migrated from SQLite to PostgreSQL for autoscale deployments
---

# VyayamPulse PostgreSQL migration

## Rule
This project runs on autoscale — SQLite inside the code dir gets wiped on every deploy. Always use PostgreSQL for persistence.

**Why:** Autoscale containers are ephemeral. SQLite file is bundled with the code snapshot and reset to dev state on each publish. Replit PostgreSQL persists across all deployments.

**How to apply:** Any new persistent data must go into the existing PostgreSQL tables via psycopg2.

## Key implementation details

- `database.py` provides a `PgConnection` wrapper that:
  - Auto-converts `?` → `%s` (so auth.py/main.py can keep SQLite-style `?` placeholders)
  - Uses `psycopg2.extras.DictCursor` (supports both `row['name']` and `row[0]` access)
  - `row_to_dict()` converts `datetime` objects from TIMESTAMPTZ columns → ISO strings

- All timestamp columns are `TIMESTAMPTZ NOT NULL DEFAULT NOW()` (not TEXT)

- SQLite datetime functions replaced:
  - `datetime('now')` → `NOW()`
  - `datetime('now', ? || ' days')` → Python `datetime.now(timezone.utc) - timedelta(days=N)` passed as param

- `psycopg2-binary` is installed via `start.sh` (`pip install -r requirements.txt`) before each uvicorn start, ensuring availability in fresh production containers

- `datetime.utcnow()` replaced with `datetime.now(timezone.utc)` everywhere — needed because TIMESTAMPTZ columns return tz-aware datetime objects which can't be subtracted from naive datetimes
