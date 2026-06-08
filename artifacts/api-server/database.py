import sqlite3
import os
import json
from pathlib import Path

DB_PATH = os.environ.get("DB_PATH", str(Path(__file__).parent / "vyayampulse.db"))


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    conn = get_db()
    try:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                display_name TEXT NOT NULL,
                profile_image TEXT,
                is_admin INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS user_sessions (
                session_id TEXT PRIMARY KEY,
                user_id TEXT REFERENCES users(id),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                expires_at TEXT NOT NULL,
                data TEXT NOT NULL DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS workouts (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                user_id TEXT REFERENCES users(id),
                guest_session_id TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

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
            );

            CREATE TABLE IF NOT EXISTS workout_sessions (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                workout_id TEXT REFERENCES workouts(id),
                user_id TEXT REFERENCES users(id),
                guest_session_id TEXT,
                is_guest INTEGER NOT NULL DEFAULT 0,
                started_at TEXT NOT NULL DEFAULT (datetime('now')),
                completed_at TEXT,
                notes TEXT
            );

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
            );

            CREATE TABLE IF NOT EXISTS set_logs (
                id TEXT PRIMARY KEY,
                session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
                set_number INTEGER NOT NULL,
                reps INTEGER NOT NULL,
                weight_kg REAL,
                rest_seconds INTEGER NOT NULL DEFAULT 90,
                completed_at TEXT
            );
        """)
        conn.commit()
        # Migration: add pause columns to workout_sessions
        try:
            conn.execute("ALTER TABLE workout_sessions ADD COLUMN paused_at TEXT")
            conn.commit()
        except Exception:
            pass
        try:
            conn.execute("ALTER TABLE workout_sessions ADD COLUMN paused_duration_seconds INTEGER NOT NULL DEFAULT 0")
            conn.commit()
        except Exception:
            pass
        # Migration: add is_admin column to existing users tables
        try:
            conn.execute("ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0")
            conn.commit()
        except Exception:
            pass  # Column already exists
        # Migration: add last_seen_at for online-presence tracking
        try:
            conn.execute("ALTER TABLE users ADD COLUMN last_seen_at TEXT")
            conn.commit()
        except Exception:
            pass  # Column already exists
        # Migration: custom exercises created by users
        try:
            conn.execute("""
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
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                )
            """)
            conn.commit()
        except Exception:
            pass
        # Migration: exercise favorites
        try:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS exercise_favorites (
                    id TEXT PRIMARY KEY,
                    owner_id TEXT NOT NULL,
                    exercise_id TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    UNIQUE(owner_id, exercise_id)
                )
            """)
            conn.commit()
        except Exception:
            pass
    finally:
        conn.close()


def row_to_dict(row):
    if row is None:
        return None
    return dict(row)


def rows_to_list(rows):
    return [dict(r) for r in rows]
