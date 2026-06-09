import os
import secrets
import hashlib
import base64
import json
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlparse
import httpx
from database import get_db, row_to_dict

REPLIT_OIDC_ISSUER = "https://replit.com/oidc"
SESSION_COOKIE_NAME = "vyayampulse_session"
GUEST_COOKIE_NAME = "vyayampulse_guest"
SESSION_TTL_HOURS = 1  # sliding 1-hour inactivity window

_oidc_config = None


async def get_oidc_config():
    global _oidc_config
    if _oidc_config is None:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(f"{REPLIT_OIDC_ISSUER}/.well-known/openid-configuration")
                r.raise_for_status()
                _oidc_config = r.json()
        except Exception:
            _oidc_config = {
                "authorization_endpoint": "https://replit.com/oidc/auth",
                "token_endpoint": "https://replit.com/oidc/token",
                "userinfo_endpoint": "https://replit.com/oidc/userinfo",
                "jwks_uri": "https://replit.com/oidc/keys",
            }
    return _oidc_config


def get_client_id():
    return os.environ.get("REPL_ID", "")


def get_redirect_uri():
    domains = os.environ.get("REPLIT_DOMAINS", "")
    if domains:
        domain = domains.split(",")[0].strip()
        return f"https://{domain}/api/callback"
    return "http://localhost:8080/api/callback"


def make_pkce():
    code_verifier = base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode()
    digest = hashlib.sha256(code_verifier.encode()).digest()
    code_challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
    return code_verifier, code_challenge


def create_guest_id():
    return f"guest_{uuid.uuid4().hex}"


def create_session(user_id: str, data: dict = None) -> str:
    session_id = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=SESSION_TTL_HOURS)
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO user_sessions (session_id, user_id, expires_at, data) VALUES (?, ?, ?, ?)",
            (session_id, user_id, expires_at, json.dumps(data or {})),
        )
        conn.commit()
    finally:
        conn.close()
    return session_id


def get_session(session_id: str) -> dict:
    if not session_id:
        return None
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT * FROM user_sessions WHERE session_id = ? AND expires_at > NOW()",
            (session_id,),
        ).fetchone()
        return row_to_dict(row)
    finally:
        conn.close()


def refresh_session(session_id: str):
    """Extend the session expiry on every use (sliding window)."""
    new_expires = datetime.now(timezone.utc) + timedelta(hours=SESSION_TTL_HOURS)
    conn = get_db()
    try:
        conn.execute(
            "UPDATE user_sessions SET expires_at = ? WHERE session_id = ?",
            (new_expires, session_id),
        )
        conn.commit()
    finally:
        conn.close()


def delete_session(session_id: str):
    conn = get_db()
    try:
        conn.execute("DELETE FROM user_sessions WHERE session_id = ?", (session_id,))
        conn.commit()
    finally:
        conn.close()


def get_user_by_id(user_id: str) -> dict:
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return row_to_dict(row)
    finally:
        conn.close()


def has_any_admin() -> bool:
    conn = get_db()
    try:
        row = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE is_admin = 1").fetchone()
        return row["cnt"] > 0
    finally:
        conn.close()


def set_admin_status(user_id: str, is_admin: bool) -> dict:
    conn = get_db()
    try:
        conn.execute(
            "UPDATE users SET is_admin = ? WHERE id = ?",
            (1 if is_admin else 0, user_id),
        )
        conn.commit()
        return get_user_by_id(user_id)
    finally:
        conn.close()


def get_all_users() -> list:
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM users ORDER BY is_admin DESC, created_at ASC"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def upsert_user(user_id: str, username: str, display_name: str, profile_image: str = None) -> dict:
    conn = get_db()
    try:
        # On first login: set all fields. On re-login: only refresh the profile image
        # so users can freely customise username and display name without the OIDC
        # provider overwriting their edits.
        conn.execute(
            """INSERT INTO users (id, username, display_name, profile_image)
               VALUES (?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 profile_image=excluded.profile_image""",
            (user_id, username, display_name, profile_image),
        )
        conn.commit()
        return get_user_by_id(user_id)
    finally:
        conn.close()


def update_last_seen(user_id: str):
    conn = get_db()
    try:
        conn.execute(
            "UPDATE users SET last_seen_at = NOW() WHERE id = ?",
            (user_id,),
        )
        conn.commit()
    finally:
        conn.close()


def get_user_stats() -> dict:
    conn = get_db()
    try:
        def count_active(interval_days: int) -> int:
            cutoff = datetime.now(timezone.utc) - timedelta(days=interval_days)
            row = conn.execute(
                """SELECT COUNT(DISTINCT user_id) FROM workout_sessions
                   WHERE user_id IS NOT NULL AND started_at >= ?""",
                (cutoff,),
            ).fetchone()
            return row[0] if row else 0

        def count_new_users(interval_days: int) -> int:
            cutoff = datetime.now(timezone.utc) - timedelta(days=interval_days)
            row = conn.execute(
                """SELECT COUNT(*) FROM users WHERE created_at >= ?""",
                (cutoff,),
            ).fetchone()
            return row[0] if row else 0

        total = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]

        total_guests_row = conn.execute(
            "SELECT COUNT(DISTINCT guest_session_id) FROM workout_sessions WHERE guest_session_id IS NOT NULL"
        ).fetchone()
        total_guests = total_guests_row[0] if total_guests_row else 0

        cutoff_15m = datetime.now(timezone.utc) - timedelta(minutes=15)
        online_row = conn.execute(
            "SELECT COUNT(DISTINCT id) FROM users WHERE last_seen_at >= ?",
            (cutoff_15m,),
        ).fetchone()
        online_now = online_row[0] if online_row else 0

        return {
            "onlineNow": online_now,
            "activeUsers": {
                "daily": count_active(1),
                "weekly": count_active(7),
                "monthly": count_active(30),
                "yearly": count_active(365),
            },
            "newUsers": {
                "daily": count_new_users(1),
                "weekly": count_new_users(7),
                "monthly": count_new_users(30),
                "yearly": count_new_users(365),
            },
            "totalUsers": total,
            "totalGuests": total_guests,
        }
    finally:
        conn.close()


def update_user_profile(user_id: str, username: str = None, display_name: str = None):
    conn = get_db()
    try:
        if username is not None:
            conflict = conn.execute(
                "SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?",
                (username, user_id),
            ).fetchone()
            if conflict:
                return None  # username already taken
            conn.execute("UPDATE users SET username = ? WHERE id = ?", (username, user_id))
        if display_name is not None:
            conn.execute("UPDATE users SET display_name = ? WHERE id = ?", (display_name, user_id))
        conn.commit()
        return get_user_by_id(user_id)
    finally:
        conn.close()


async def exchange_code_for_user(code: str, code_verifier: str) -> dict:
    config = await get_oidc_config()
    client_id = get_client_id()
    redirect_uri = get_redirect_uri()
    
    async with httpx.AsyncClient(timeout=15.0) as client:
        r = await client.post(
            config["token_endpoint"],
            data={
                "grant_type": "authorization_code",
                "client_id": client_id,
                "code": code,
                "redirect_uri": redirect_uri,
                "code_verifier": code_verifier,
            },
        )
        r.raise_for_status()
        tokens = r.json()
    
    id_token = tokens.get("id_token")
    if not id_token:
        raise ValueError("No id_token in response")
    
    parts = id_token.split(".")
    if len(parts) != 3:
        raise ValueError("Invalid id_token format")
    payload_b64 = parts[1] + "=="
    payload = json.loads(base64.urlsafe_b64decode(payload_b64))
    
    user_id = payload.get("sub")
    username = payload.get("username") or payload.get("preferred_username") or user_id
    display_name = payload.get("name") or username
    profile_image = payload.get("picture")
    
    user = upsert_user(user_id, username, display_name, profile_image)
    # Bootstrap: first user to ever log in becomes admin
    if not has_any_admin():
        set_admin_status(user_id, True)
        user = get_user_by_id(user_id)
    return user


async def build_auth_url(state: str, code_challenge: str) -> str:
    config = await get_oidc_config()
    params = {
        "client_id": get_client_id(),
        "redirect_uri": get_redirect_uri(),
        "response_type": "code",
        "scope": "openid profile",
        "state": state,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
    }
    return f"{config['authorization_endpoint']}?{urlencode(params)}"
