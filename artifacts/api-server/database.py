import os
import psycopg2
import psycopg2.extras
from datetime import datetime

DATABASE_URL = os.environ.get("DATABASE_URL")


class PgConnection:
    """sqlite3-compatible wrapper around a psycopg2 connection.

    Provides the same execute/commit/close interface so auth.py and
    main.py need minimal changes.  ? placeholders are auto-converted
    to %s for psycopg2.
    """

    def __init__(self, conn):
        self._conn = conn

    def execute(self, sql, params=None):
        sql = sql.replace("?", "%s")
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
        cur.execute(sql, params)
        return cur

    def commit(self):
        self._conn.commit()

    def close(self):
        self._conn.close()


def get_db() -> PgConnection:
    conn = psycopg2.connect(DATABASE_URL)
    return PgConnection(conn)


def init_db():
    conn = psycopg2.connect(DATABASE_URL)
    try:
        cur = conn.cursor()

        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                display_name TEXT NOT NULL,
                profile_image TEXT,
                is_admin INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                last_seen_at TIMESTAMPTZ
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS user_sessions (
                session_id TEXT PRIMARY KEY,
                user_id TEXT REFERENCES users(id),
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                expires_at TIMESTAMPTZ NOT NULL,
                data TEXT NOT NULL DEFAULT '{}'
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS workouts (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                user_id TEXT REFERENCES users(id),
                guest_session_id TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS workout_exercises (
                id TEXT PRIMARY KEY,
                workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
                exercise_id TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                sets INTEGER NOT NULL DEFAULT 3,
                reps INTEGER NOT NULL DEFAULT 10,
                weight_kg REAL,
                rest_seconds INTEGER NOT NULL DEFAULT 90,
                notes TEXT
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS workout_sessions (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                workout_id TEXT REFERENCES workouts(id),
                user_id TEXT REFERENCES users(id),
                guest_session_id TEXT,
                is_guest INTEGER NOT NULL DEFAULT 0,
                started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                completed_at TIMESTAMPTZ,
                notes TEXT,
                paused_at TIMESTAMPTZ,
                paused_duration_seconds INTEGER NOT NULL DEFAULT 0
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS session_exercises (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
                exercise_id TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                planned_sets INTEGER NOT NULL DEFAULT 3,
                planned_reps INTEGER NOT NULL DEFAULT 10,
                planned_weight_kg REAL,
                rest_seconds INTEGER NOT NULL DEFAULT 90,
                notes TEXT
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS set_logs (
                id TEXT PRIMARY KEY,
                session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
                set_number INTEGER NOT NULL,
                reps INTEGER NOT NULL,
                weight_kg REAL,
                rest_seconds INTEGER NOT NULL DEFAULT 90,
                completed_at TIMESTAMPTZ
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS custom_exercises (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                equipment TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT '',
                default_sets INTEGER NOT NULL DEFAULT 3,
                default_reps INTEGER NOT NULL DEFAULT 10,
                default_rest_seconds INTEGER NOT NULL DEFAULT 60,
                difficulty TEXT NOT NULL DEFAULT 'beginner',
                is_compound INTEGER NOT NULL DEFAULT 0,
                user_id TEXT REFERENCES users(id),
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS exercise_favorites (
                id TEXT PRIMARY KEY,
                owner_id TEXT NOT NULL,
                exercise_id TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                UNIQUE(owner_id, exercise_id)
            )
        """)

        # One-time admin correction: mehtakailash007 (id 59596219) is the primary admin.
        # Production bootstrap gave admin to whichever account logged in first; this ensures
        # the correct account always has admin regardless of login order.
        cur.execute("UPDATE users SET is_admin = 1 WHERE id = '59596219'")

        conn.commit()
    finally:
        conn.close()


def row_to_dict(row):
    if row is None:
        return None
    d = dict(row)
    for k, v in d.items():
        if isinstance(v, datetime):
            d[k] = v.isoformat()
    return d


def rows_to_list(rows):
    return [row_to_dict(r) for r in rows]
