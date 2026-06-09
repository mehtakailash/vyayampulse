import os
import sys
import uuid
import json
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, List

sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI, HTTPException, Request, Response, Cookie, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, JSONResponse
from pydantic import BaseModel

from database import init_db, get_db, row_to_dict, rows_to_list
from exercises_data import get_all_exercises, get_exercise_by_id, search_exercises, CATEGORIES, CATEGORY_MAP

CATEGORY_TO_MUSCLES = {
    "chest": ["Pectoralis Major", "Anterior Deltoid", "Triceps"],
    "back": ["Latissimus Dorsi", "Rhomboids", "Biceps Brachii"],
    "legs": ["Quadriceps", "Hamstrings", "Glutes", "Calves"],
    "shoulders": ["Deltoids", "Trapezius", "Rotator Cuff"],
    "biceps": ["Biceps Brachii", "Brachialis"],
    "triceps": ["Triceps Brachii", "Anconeus"],
    "forearms": ["Brachioradialis", "Wrist Flexors", "Wrist Extensors"],
    "core": ["Rectus Abdominis", "Obliques", "Transverse Abdominis"],
    "abs": ["Rectus Abdominis", "Obliques"],
    "glutes": ["Gluteus Maximus", "Gluteus Medius", "Hip Flexors"],
    "cardio": ["Cardiovascular System", "Full Body"],
    "running": ["Cardiovascular System", "Quadriceps", "Calves"],
    "flexibility": ["Full Body Flexibility"],
    "yoga": ["Core", "Full Body Flexibility"],
}
from auth import (
    SESSION_COOKIE_NAME, GUEST_COOKIE_NAME,
    create_session, get_session, refresh_session, delete_session,
    get_user_by_id, create_guest_id, make_pkce,
    build_auth_url, exchange_code_for_user,
    set_admin_status, get_all_users, has_any_admin,
    update_user_profile, get_user_stats, update_last_seen,
)
from ai_service import get_rest_suggestion, get_workout_suggestions

app = FastAPI(title="VyayamPulse API", root_path="/api")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Temporary store for PKCE state (in production use Redis/DB)
_pkce_store: dict = {}


def get_current_user(request: Request):
    # Accept either a session cookie (web) or a Bearer token (native mobile)
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if not session_id:
        auth_header = request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            session_id = auth_header[7:].strip()
    if not session_id:
        return None
    session = get_session(session_id)
    if not session:
        return None
    refresh_session(session_id)  # sliding window — reset expiry on every use
    user = get_user_by_id(session["user_id"])
    if user:
        update_last_seen(user["id"])
    return user


def get_guest_id(request: Request):
    return request.cookies.get(GUEST_COOKIE_NAME)


def make_session_response(session: dict, exercise_map) -> dict:
    exercises = []
    conn = get_db()
    try:
        se_rows = conn.execute(
            "SELECT * FROM session_exercises WHERE session_id = ? ORDER BY sort_order",
            (session["id"],),
        ).fetchall()
        for se_row in se_rows:
            se = row_to_dict(se_row)
            ex = exercise_map.get(se["exercise_id"]) or get_exercise_by_id(se["exercise_id"]) or _get_custom_exercise_by_id(se["exercise_id"]) or {}
            set_rows = conn.execute(
                "SELECT * FROM set_logs WHERE session_exercise_id = ? ORDER BY set_number",
                (se["id"],),
            ).fetchall()
            sets = [row_to_dict(r) for r in set_rows]
            exercises.append({
                "exerciseId": se["id"],
                "canonicalExerciseId": se["exercise_id"],
                "exercise": ex,
                "order": se["sort_order"],
                "plannedSets": se["planned_sets"],
                "plannedReps": se["planned_reps"],
                "plannedWeightKg": se["planned_weight_kg"],
                "restSeconds": se["rest_seconds"],
                "sets": [
                    {
                        "setNumber": s["set_number"],
                        "reps": s["reps"],
                        "weightKg": s["weight_kg"],
                        "restSeconds": s["rest_seconds"],
                        "completedAt": s["completed_at"],
                    }
                    for s in sets
                ],
                "notes": se["notes"],
            })
    finally:
        conn.close()

    duration = None
    if session.get("completed_at") and session.get("started_at"):
        try:
            start = datetime.fromisoformat(session["started_at"])
            end = datetime.fromisoformat(session["completed_at"])
            duration = int((end - start).total_seconds() / 60)
        except Exception:
            pass

    return {
        "id": session["id"],
        "name": session["name"],
        "workoutId": session.get("workout_id"),
        "exercises": exercises,
        "startedAt": session["started_at"],
        "completedAt": session.get("completed_at"),
        "notes": session.get("notes"),
        "totalDurationMinutes": duration,
        "isGuest": bool(session.get("is_guest")),
        "pausedAt": session.get("paused_at"),
        "pausedDurationSeconds": session.get("paused_duration_seconds") or 0,
    }


def make_workout_response(workout: dict) -> dict:
    exercises = []
    conn = get_db()
    try:
        we_rows = conn.execute(
            "SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY sort_order",
            (workout["id"],),
        ).fetchall()
        for we_row in we_rows:
            we = row_to_dict(we_row)
            ex = get_exercise_by_id(we["exercise_id"]) or {}
            exercises.append({
                "exerciseId": we["id"],
                "canonicalExerciseId": we["exercise_id"],
                "exercise": ex,
                "order": we["sort_order"],
                "sets": we["sets"],
                "reps": we["reps"],
                "weightKg": we["weight_kg"],
                "restSeconds": we["rest_seconds"],
                "notes": we["notes"],
            })
    finally:
        conn.close()

    total_duration = sum(
        (we["sets"] * (we["reps"] * 3 + we["restSeconds"])) // 60
        for we in [row_to_dict(r) for r in conn.execute(
            "SELECT * FROM workout_exercises WHERE workout_id = ?", (workout["id"],)
        ).fetchall()]
    ) if False else sum(
        e["order"] * 2 + 5 for e in exercises
    ) or len(exercises) * 8

    return {
        "id": workout["id"],
        "name": workout["name"],
        "description": workout.get("description"),
        "exercises": exercises,
        "totalDurationMinutes": total_duration,
        "createdAt": workout["created_at"],
        "updatedAt": workout["updated_at"],
    }


@app.on_event("startup")
async def startup():
    init_db()


# --- HEALTH ---

@app.get("/healthz")
async def health_check():
    return {"status": "ok"}


# --- AUTH ---

@app.get("/auth/user")
async def get_auth_user(request: Request):
    user = get_current_user(request)
    if not user:
        return {"user": None}
    return {
        "user": {
            "id": user["id"],
            "username": user["username"],
            "displayName": user["display_name"],
            "profileImage": user.get("profile_image"),
            "isAdmin": bool(user.get("is_admin", 0)),
        }
    }


# --- ADMIN ---

def require_admin(request: Request) -> dict:
    user = get_current_user(request)
    if not user or not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


def format_admin_user(u: dict, session_count: int = 0) -> dict:
    return {
        "id": u["id"],
        "username": u["username"],
        "displayName": u["display_name"],
        "profileImage": u.get("profile_image"),
        "isAdmin": bool(u.get("is_admin", 0)),
        "createdAt": u.get("created_at", ""),
        "sessionCount": session_count,
    }


@app.get("/admin/stats")
async def admin_stats(request: Request):
    require_admin(request)
    return get_user_stats()


@app.get("/admin/users")
async def list_admin_users(request: Request):
    require_admin(request)
    users = get_all_users()
    conn = get_db()
    try:
        counts_rows = conn.execute(
            "SELECT user_id, COUNT(*) as cnt FROM workout_sessions WHERE user_id IS NOT NULL AND completed_at IS NOT NULL GROUP BY user_id"
        ).fetchall()
        counts = {r["user_id"]: r["cnt"] for r in counts_rows}
    finally:
        conn.close()
    result = [format_admin_user(u, counts.get(u["id"], 0)) for u in users]
    print(f"[admin/users] total={len(result)} admins={sum(1 for u in result if u['isAdmin'])} regular={sum(1 for u in result if not u['isAdmin'])}", flush=True)
    return result


@app.get("/admin/guest-users")
async def list_admin_guest_users(request: Request):
    require_admin(request)
    conn = get_db()
    try:
        rows = conn.execute(
            """
            SELECT
                guest_session_id,
                COUNT(*) FILTER (WHERE completed_at IS NOT NULL) AS session_count,
                MIN(started_at) AS first_seen,
                MAX(started_at) AS last_seen
            FROM workout_sessions
            WHERE guest_session_id IS NOT NULL
            GROUP BY guest_session_id
            ORDER BY last_seen DESC
            """
        ).fetchall()
        return [
            {
                "guestId": r["guest_session_id"],
                "sessionCount": r["session_count"],
                "firstSeen": r["first_seen"],
                "lastSeen": r["last_seen"],
            }
            for r in rows
        ]
    finally:
        conn.close()


@app.post("/admin/users/{user_id}/make-admin")
async def make_user_admin(request: Request, user_id: str):
    require_admin(request)
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    updated = set_admin_status(user_id, True)
    return format_admin_user(updated)


@app.delete("/admin/users/{user_id}/revoke-admin")
async def revoke_user_admin(request: Request, user_id: str):
    current = require_admin(request)
    if current["id"] == user_id:
        raise HTTPException(status_code=400, detail="Cannot revoke your own admin status")
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    updated = set_admin_status(user_id, False)
    return format_admin_user(updated)


class UpdateProfileBody(BaseModel):
    username: Optional[str] = None
    displayName: Optional[str] = None


@app.patch("/auth/user/profile")
async def patch_user_profile(request: Request, body: UpdateProfileBody):
    import re
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if body.username is not None:
        if not re.match(r'^[a-zA-Z0-9_-]{3,30}$', body.username):
            raise HTTPException(
                status_code=400,
                detail="Username must be 3–30 characters: letters, numbers, _ or - only",
            )
    updated = update_user_profile(
        user["id"],
        username=body.username,
        display_name=body.displayName,
    )
    if updated is None:
        raise HTTPException(status_code=409, detail="Username already taken")
    return {
        "user": {
            "id": updated["id"],
            "username": updated["username"],
            "displayName": updated["display_name"],
            "profileImage": updated.get("profile_image"),
            "isAdmin": bool(updated.get("is_admin", 0)),
        }
    }


@app.get("/login")
async def login(request: Request, returnTo: str = "/"):
    code_verifier, code_challenge = make_pkce()
    state = secrets.token_urlsafe(16)
    _pkce_store[state] = {"code_verifier": code_verifier, "returnTo": returnTo}
    auth_url = await build_auth_url(state, code_challenge)
    return RedirectResponse(auth_url)


@app.get("/callback")
async def callback(request: Request, response: Response, code: str = None, state: str = None, error: str = None):
    if error:
        return RedirectResponse("/?auth_error=true")
    if not code or not state:
        return RedirectResponse("/?auth_error=true")

    pkce_data = _pkce_store.pop(state, None)
    if not pkce_data:
        return RedirectResponse("/?auth_error=true")

    try:
        user = await exchange_code_for_user(code, pkce_data["code_verifier"])
        session_id = create_session(user["id"])
        return_to = pkce_data.get("returnTo", "/")
        # Native mobile: returnTo is a deep-link scheme — pass session via query param
        if "://" in return_to and not return_to.startswith("http"):
            sep = "&" if "?" in return_to else "?"
            return RedirectResponse(f"{return_to}{sep}session={session_id}", status_code=302)
        # Web: set a session cookie
        redirect = RedirectResponse(return_to, status_code=302)
        is_prod = os.environ.get("REPLIT_DEPLOYMENT", "") == "1"
        redirect.set_cookie(
            SESSION_COOKIE_NAME, session_id,
            httponly=True, samesite="lax", secure=is_prod, max_age=30 * 24 * 3600,
        )
        return redirect
    except Exception as e:
        return RedirectResponse("/?auth_error=true")


@app.get("/logout")
async def logout(request: Request, response: Response):
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if session_id:
        delete_session(session_id)
    redirect = RedirectResponse("/")
    redirect.delete_cookie(SESSION_COOKIE_NAME)
    return redirect


# --- EXERCISES ---

def _custom_exercise_to_response(row: dict) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "category": row["category"],
        "categoryName": CATEGORY_MAP.get(row["category"], row["category"].title()),
        "muscleGroups": CATEGORY_TO_MUSCLES.get(row["category"], [CATEGORY_MAP.get(row["category"], row["category"].title())]),
        "equipment": row["equipment"] or "",
        "description": row["description"] or "",
        "defaultSets": row["default_sets"],
        "defaultReps": row["default_reps"],
        "defaultWeightKg": None,
        "defaultRestSeconds": row["default_rest_seconds"],
        "difficulty": row["difficulty"],
        "isCompound": bool(row["is_compound"]),
        "imageUrl": None,
        "isCustom": True,
    }


def _get_custom_exercises(category: Optional[str] = None, search: Optional[str] = None, user_id: Optional[str] = None) -> list:
    if not user_id:
        return []
    conn = get_db()
    try:
        q = "SELECT * FROM custom_exercises WHERE user_id = ?"
        params: list = [user_id]
        if category:
            q += " AND category = ?"
            params.append(category)
        if search:
            q += " AND (LOWER(name) LIKE ? OR LOWER(category) LIKE ?)"
            like = f"%{search.lower()}%"
            params.extend([like, like])
        rows = conn.execute(q + " ORDER BY created_at DESC", params).fetchall()
        return [_custom_exercise_to_response(row_to_dict(r)) for r in rows]
    finally:
        conn.close()


def _get_custom_exercise_by_id(exercise_id: str) -> Optional[dict]:
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM custom_exercises WHERE id = ?", (exercise_id,)).fetchone()
        return _custom_exercise_to_response(row_to_dict(row)) if row else None
    finally:
        conn.close()


def _get_owner_id(user, guest_id: Optional[str]) -> Optional[str]:
    if user:
        return user["id"]
    return guest_id


def _get_favorites_set(owner_id: Optional[str]) -> set:
    if not owner_id:
        return set()
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT exercise_id FROM exercise_favorites WHERE owner_id = ?",
            (owner_id,)
        ).fetchall()
        return {r["exercise_id"] for r in rows}
    finally:
        conn.close()


@app.get("/exercises")
async def list_exercises(request: Request, category: Optional[str] = None, search: Optional[str] = None):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    owner_id = _get_owner_id(user, guest_id)
    favorites = _get_favorites_set(owner_id)
    static = search_exercises(category=category, search=search)
    custom = _get_custom_exercises(category=category, search=search, user_id=user["id"] if user else None)
    return [{**ex, "isFavorite": ex["id"] in favorites} for ex in (custom + static)]


@app.get("/exercises/categories")
async def list_exercise_categories():
    return CATEGORIES


class CreateExerciseBody(BaseModel):
    name: str
    category: str
    equipment: Optional[str] = ""
    defaultSets: Optional[int] = 3
    defaultReps: Optional[int] = 10
    defaultRestSeconds: Optional[int] = 60
    difficulty: Optional[str] = "beginner"
    isCompound: Optional[bool] = False


@app.post("/exercises", status_code=201)
async def create_exercise(body: CreateExerciseBody, request: Request):
    user = get_current_user(request)
    ex_id = f"custom-{str(uuid.uuid4())}"
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO custom_exercises (id, name, category, equipment, default_sets, default_reps, default_rest_seconds, difficulty, is_compound, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (ex_id, body.name.strip(), body.category, body.equipment or "", body.defaultSets, body.defaultReps, body.defaultRestSeconds, body.difficulty, 1 if body.isCompound else 0, user["id"] if user else None),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM custom_exercises WHERE id = ?", (ex_id,)).fetchone()
        return _custom_exercise_to_response(row_to_dict(row))
    finally:
        conn.close()


class UpdateExerciseBody(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    equipment: Optional[str] = None
    defaultSets: Optional[int] = None
    defaultReps: Optional[int] = None
    defaultRestSeconds: Optional[int] = None
    difficulty: Optional[str] = None
    isCompound: Optional[bool] = None


@app.put("/exercises/{exercise_id}", status_code=200)
async def update_exercise(exercise_id: str, body: UpdateExerciseBody, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM custom_exercises WHERE id = ? AND user_id = ?", (exercise_id, user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Exercise not found or not editable")
        updates = {}
        if body.name is not None:
            updates["name"] = body.name.strip()
        if body.category is not None:
            updates["category"] = body.category
        if body.equipment is not None:
            updates["equipment"] = body.equipment
        if body.defaultSets is not None:
            updates["default_sets"] = body.defaultSets
        if body.defaultReps is not None:
            updates["default_reps"] = body.defaultReps
        if body.defaultRestSeconds is not None:
            updates["default_rest_seconds"] = body.defaultRestSeconds
        if body.difficulty is not None:
            updates["difficulty"] = body.difficulty
        if body.isCompound is not None:
            updates["is_compound"] = 1 if body.isCompound else 0
        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates)
            conn.execute(
                f"UPDATE custom_exercises SET {set_clause} WHERE id = ?",
                (*updates.values(), exercise_id),
            )
            conn.commit()
        row = conn.execute("SELECT * FROM custom_exercises WHERE id = ?", (exercise_id,)).fetchone()
        return _custom_exercise_to_response(row_to_dict(row))
    finally:
        conn.close()


@app.delete("/exercises/{exercise_id}", status_code=204)
async def delete_exercise(exercise_id: str, request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM custom_exercises WHERE id = ? AND user_id = ?", (exercise_id, user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Exercise not found or not deletable")
        conn.execute("DELETE FROM custom_exercises WHERE id = ?", (exercise_id,))
        conn.commit()
    finally:
        conn.close()


@app.get("/exercises/{exercise_id}")
async def get_exercise(exercise_id: str, request: Request):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    owner_id = _get_owner_id(user, guest_id)
    favorites = _get_favorites_set(owner_id)
    ex = get_exercise_by_id(exercise_id) or _get_custom_exercise_by_id(exercise_id)
    if not ex:
        raise HTTPException(status_code=404, detail="Exercise not found")
    return {**ex, "isFavorite": ex["id"] in favorites}


@app.post("/exercises/{exercise_id}/favorite", status_code=201)
async def favorite_exercise(exercise_id: str, request: Request, response: Response):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    if not user and not guest_id:
        guest_id = create_guest_id()
        response.set_cookie(GUEST_COOKIE_NAME, guest_id, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
    owner_id = _get_owner_id(user, guest_id)
    ex = get_exercise_by_id(exercise_id) or _get_custom_exercise_by_id(exercise_id)
    if not ex:
        raise HTTPException(status_code=404, detail="Exercise not found")
    if owner_id:
        conn = get_db()
        try:
            fav_id = str(uuid.uuid4())
            conn.execute(
                "INSERT INTO exercise_favorites (id, owner_id, exercise_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                (fav_id, owner_id, exercise_id)
            )
            conn.commit()
        finally:
            conn.close()
    return {**ex, "isFavorite": True}


@app.delete("/exercises/{exercise_id}/favorite")
async def unfavorite_exercise(exercise_id: str, request: Request):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    owner_id = _get_owner_id(user, guest_id)
    ex = get_exercise_by_id(exercise_id) or _get_custom_exercise_by_id(exercise_id)
    if not ex:
        raise HTTPException(status_code=404, detail="Exercise not found")
    if owner_id:
        conn = get_db()
        try:
            conn.execute(
                "DELETE FROM exercise_favorites WHERE owner_id = ? AND exercise_id = ?",
                (owner_id, exercise_id)
            )
            conn.commit()
        finally:
            conn.close()
    return {**ex, "isFavorite": False}


# --- WORKOUTS ---

@app.get("/workouts")
async def list_workouts(request: Request):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    conn = get_db()
    try:
        if user:
            rows = conn.execute(
                "SELECT * FROM workouts WHERE user_id = ? ORDER BY updated_at DESC",
                (user["id"],),
            ).fetchall()
        elif guest_id:
            rows = conn.execute(
                "SELECT * FROM workouts WHERE guest_session_id = ? ORDER BY updated_at DESC",
                (guest_id,),
            ).fetchall()
        else:
            return []
        workouts = [row_to_dict(r) for r in rows]
    finally:
        conn.close()
    return [make_workout_response(w) for w in workouts]


class CreateWorkoutBody(BaseModel):
    name: str
    description: Optional[str] = None
    exerciseIds: Optional[List[str]] = None


@app.post("/workouts", status_code=201)
async def create_workout(body: CreateWorkoutBody, request: Request, response: Response):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    if not guest_id:
        guest_id = create_guest_id()

    workout_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO workouts (id, name, description, user_id, guest_session_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (workout_id, body.name, body.description, user["id"] if user else None, guest_id if not user else None, now, now),
        )
        if body.exerciseIds:
            for i, ex_id in enumerate(body.exerciseIds):
                ex = get_exercise_by_id(ex_id)
                if ex:
                    conn.execute(
                        "INSERT INTO workout_exercises (id, workout_id, exercise_id, sort_order, sets, reps, weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        (str(uuid.uuid4()), workout_id, ex_id, i, ex["defaultSets"], ex["defaultReps"], ex.get("defaultWeightKg"), ex["defaultRestSeconds"]),
                    )
        conn.commit()
        row = conn.execute("SELECT * FROM workouts WHERE id = ?", (workout_id,)).fetchone()
    finally:
        conn.close()

    resp_data = make_workout_response(row_to_dict(row))
    if not user:
        response.set_cookie(GUEST_COOKIE_NAME, guest_id, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
    return resp_data


@app.get("/workouts/{workout_id}")
async def get_workout(workout_id: str, request: Request):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM workouts WHERE id = ?", (workout_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Workout not found")
        w = row_to_dict(row)
        if w.get("user_id") and w["user_id"] != (user["id"] if user else None):
            raise HTTPException(status_code=403, detail="Forbidden")
    finally:
        conn.close()
    return make_workout_response(w)


class UpdateWorkoutBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


@app.put("/workouts/{workout_id}")
async def update_workout(workout_id: str, body: UpdateWorkoutBody, request: Request):
    user = get_current_user(request)
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM workouts WHERE id = ?", (workout_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Workout not found")
        now = datetime.now(timezone.utc).isoformat()
        updates = {}
        if body.name is not None:
            updates["name"] = body.name
        if body.description is not None:
            updates["description"] = body.description
        updates["updated_at"] = now
        set_clause = ", ".join(f"{k}=?" for k in updates)
        conn.execute(f"UPDATE workouts SET {set_clause} WHERE id = ?", (*updates.values(), workout_id))
        conn.commit()
        row = conn.execute("SELECT * FROM workouts WHERE id = ?", (workout_id,)).fetchone()
    finally:
        conn.close()
    return make_workout_response(row_to_dict(row))


@app.delete("/workouts/{workout_id}")
async def delete_workout(workout_id: str, request: Request):
    conn = get_db()
    try:
        conn.execute("DELETE FROM workouts WHERE id = ?", (workout_id,))
        conn.commit()
    finally:
        conn.close()
    return {"success": True}


class AddExerciseToWorkoutBody(BaseModel):
    exerciseId: str
    sets: Optional[int] = None
    reps: Optional[int] = None
    weightKg: Optional[float] = None
    restSeconds: Optional[int] = None


@app.post("/workouts/{workout_id}/exercises")
async def add_exercise_to_workout(workout_id: str, body: AddExerciseToWorkoutBody, request: Request):
    ex = get_exercise_by_id(body.exerciseId) or _get_custom_exercise_by_id(body.exerciseId)
    if not ex:
        raise HTTPException(status_code=404, detail="Exercise not found")
    conn = get_db()
    try:
        count = conn.execute("SELECT COUNT(*) FROM workout_exercises WHERE workout_id = ?", (workout_id,)).fetchone()[0]
        conn.execute(
            "INSERT INTO workout_exercises (id, workout_id, exercise_id, sort_order, sets, reps, weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), workout_id, body.exerciseId, count,
             body.sets or ex["defaultSets"], body.reps or ex["defaultReps"],
             body.weightKg if body.weightKg is not None else ex.get("defaultWeightKg"),
             body.restSeconds or ex["defaultRestSeconds"]),
        )
        conn.execute("UPDATE workouts SET updated_at=? WHERE id=?", (datetime.now(timezone.utc).isoformat(), workout_id))
        conn.commit()
        row = conn.execute("SELECT * FROM workouts WHERE id = ?", (workout_id,)).fetchone()
    finally:
        conn.close()
    return make_workout_response(row_to_dict(row))


@app.delete("/workouts/{workout_id}/exercises/{exercise_id}")
async def remove_exercise_from_workout(workout_id: str, exercise_id: str, request: Request):
    conn = get_db()
    try:
        conn.execute("DELETE FROM workout_exercises WHERE id = ? AND workout_id = ?", (exercise_id, workout_id))
        conn.execute("UPDATE workouts SET updated_at=? WHERE id=?", (datetime.now(timezone.utc).isoformat(), workout_id))
        conn.commit()
        row = conn.execute("SELECT * FROM workouts WHERE id = ?", (workout_id,)).fetchone()
    finally:
        conn.close()
    return make_workout_response(row_to_dict(row))


# --- SESSIONS ---

@app.get("/sessions")
async def list_sessions(request: Request, limit: Optional[int] = 20):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    conn = get_db()
    try:
        if user:
            rows = conn.execute(
                "SELECT * FROM workout_sessions WHERE user_id = ? ORDER BY started_at DESC LIMIT ?",
                (user["id"], limit or 20),
            ).fetchall()
        else:
            return []
        sessions = [row_to_dict(r) for r in rows]
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return [make_session_response(s, ex_map) for s in sessions]


class CreateSessionBody(BaseModel):
    name: Optional[str] = None
    workoutId: Optional[str] = None
    isGuest: Optional[bool] = False


def _auto_session_name(conn, user_id: Optional[str], guest_id: Optional[str]) -> str:
    now_utc = datetime.now(timezone.utc)
    today = now_utc.date().isoformat()
    day_prefix = now_utc.strftime("%a, %b ") + str(now_utc.day)
    if user_id:
        count = conn.execute(
            "SELECT COUNT(*) FROM workout_sessions WHERE user_id = ? AND DATE(started_at) = ?",
            (user_id, today),
        ).fetchone()[0]
    else:
        count = conn.execute(
            "SELECT COUNT(*) FROM workout_sessions WHERE guest_session_id = ? AND DATE(started_at) = ?",
            (guest_id, today),
        ).fetchone()[0]
    return day_prefix if count == 0 else f"{day_prefix} · {count + 1}"


@app.post("/sessions", status_code=201)
async def create_session_endpoint(body: CreateSessionBody, request: Request, response: Response):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    if not guest_id:
        guest_id = create_guest_id()

    is_guest = not user
    session_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    conn = get_db()
    try:
        auto_name = _auto_session_name(conn, user["id"] if user else None, guest_id)
        conn.execute(
            "INSERT INTO workout_sessions (id, name, workout_id, user_id, guest_session_id, is_guest, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (session_id, auto_name, body.workoutId, user["id"] if user else None,
             guest_id if is_guest else None, 1 if is_guest else 0, now),
        )
        if body.workoutId:
            we_rows = conn.execute(
                "SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY sort_order",
                (body.workoutId,),
            ).fetchall()
            for we in [row_to_dict(r) for r in we_rows]:
                conn.execute(
                    "INSERT INTO session_exercises (id, session_id, exercise_id, sort_order, planned_sets, planned_reps, planned_weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (str(uuid.uuid4()), session_id, we["exercise_id"], we["sort_order"],
                     we["sets"], we["reps"], we["weight_kg"], we["rest_seconds"]),
                )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
    finally:
        conn.close()

    ex_map = {e["id"]: e for e in get_all_exercises()}
    resp = make_session_response(row_to_dict(row), ex_map)
    if is_guest:
        response.set_cookie(GUEST_COOKIE_NAME, guest_id, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
    return resp


@app.get("/sessions/{session_id}")
async def get_session_endpoint(session_id: str, request: Request):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Session not found")
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


class UpdateSessionBody(BaseModel):
    completedAt: Optional[str] = None
    notes: Optional[str] = None


@app.delete("/sessions/{session_id}")
async def delete_session_endpoint(session_id: str):
    conn = get_db()
    try:
        se_rows = conn.execute("SELECT id FROM session_exercises WHERE session_id = ?", (session_id,)).fetchall()
        for se_row in se_rows:
            conn.execute("DELETE FROM set_logs WHERE session_exercise_id = ?", (se_row["id"],))
        conn.execute("DELETE FROM session_exercises WHERE session_id = ?", (session_id,))
        conn.execute("DELETE FROM workout_sessions WHERE id = ?", (session_id,))
        conn.commit()
    finally:
        conn.close()
    return {"success": True}


@app.post("/sessions/{session_id}/repeat", status_code=201)
async def repeat_session(session_id: str, request: Request, response: Response):
    user = get_current_user(request)
    guest_id = get_guest_id(request)
    if not guest_id:
        guest_id = create_guest_id()
    is_guest = not user
    conn = get_db()
    try:
        src = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        if not src:
            raise HTTPException(status_code=404, detail="Session not found")
        src = row_to_dict(src)
        se_rows = conn.execute(
            "SELECT * FROM session_exercises WHERE session_id = ? ORDER BY sort_order",
            (session_id,),
        ).fetchall()
        new_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "INSERT INTO workout_sessions (id, name, workout_id, user_id, guest_session_id, is_guest, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (new_id, src["name"], src.get("workout_id"),
             user["id"] if user else None,
             guest_id if is_guest else None, 1 if is_guest else 0, now),
        )
        for se in [row_to_dict(r) for r in se_rows]:
            conn.execute(
                "INSERT INTO session_exercises (id, session_id, exercise_id, sort_order, planned_sets, planned_reps, planned_weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (str(uuid.uuid4()), new_id, se["exercise_id"], se["sort_order"],
                 se["planned_sets"], se["planned_reps"], se.get("planned_weight_kg"), se["rest_seconds"]),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (new_id,)).fetchone()
        new_session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    resp = make_session_response(new_session, ex_map)
    if is_guest:
        response.set_cookie(GUEST_COOKIE_NAME, guest_id, httponly=True, samesite="lax", max_age=30 * 24 * 3600)
    return resp


@app.post("/sessions/{session_id}/pause")
async def pause_session(session_id: str, request: Request):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Session not found")
        session = row_to_dict(row)
        if session.get("completed_at"):
            raise HTTPException(status_code=400, detail="Session already completed")
        if session.get("paused_at"):
            raise HTTPException(status_code=400, detail="Session already paused")
        now = datetime.now(timezone.utc).isoformat()
        conn.execute("UPDATE workout_sessions SET paused_at = ? WHERE id = ?", (now, session_id))
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


@app.post("/sessions/{session_id}/resume")
async def resume_session(session_id: str, request: Request):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Session not found")
        session = row_to_dict(row)
        if not session.get("paused_at"):
            raise HTTPException(status_code=400, detail="Session is not paused")
        paused_at = datetime.fromisoformat(session["paused_at"])
        extra = int((datetime.now(timezone.utc) - paused_at).total_seconds())
        new_total = (session.get("paused_duration_seconds") or 0) + extra
        conn.execute(
            "UPDATE workout_sessions SET paused_at = NULL, paused_duration_seconds = ? WHERE id = ?",
            (new_total, session_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


@app.put("/sessions/{session_id}")
async def update_session(session_id: str, body: UpdateSessionBody, request: Request):
    conn = get_db()
    try:
        updates = {}
        if body.completedAt is not None:
            updates["completed_at"] = body.completedAt
        if body.notes is not None:
            updates["notes"] = body.notes
        if updates:
            set_clause = ", ".join(f"{k}=?" for k in updates)
            conn.execute(f"UPDATE workout_sessions SET {set_clause} WHERE id = ?", (*updates.values(), session_id))
            conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Session not found")
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


class AddExerciseToSessionBody(BaseModel):
    exerciseId: str
    plannedSets: Optional[int] = None
    plannedReps: Optional[int] = None
    plannedWeightKg: Optional[float] = None
    restSeconds: Optional[int] = None


@app.post("/sessions/{session_id}/exercises")
async def add_exercise_to_session(session_id: str, body: AddExerciseToSessionBody, request: Request):
    ex = get_exercise_by_id(body.exerciseId) or _get_custom_exercise_by_id(body.exerciseId)
    if not ex:
        raise HTTPException(status_code=404, detail="Exercise not found")
    conn = get_db()
    try:
        count = conn.execute("SELECT COUNT(*) FROM session_exercises WHERE session_id = ?", (session_id,)).fetchone()[0]
        conn.execute(
            "INSERT INTO session_exercises (id, session_id, exercise_id, sort_order, planned_sets, planned_reps, planned_weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), session_id, body.exerciseId, count,
             body.plannedSets or ex["defaultSets"], body.plannedReps or ex["defaultReps"],
             body.plannedWeightKg if body.plannedWeightKg is not None else ex.get("defaultWeightKg"),
             body.restSeconds or ex["defaultRestSeconds"]),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


@app.delete("/sessions/{session_id}/exercises/{exercise_id}")
async def remove_exercise_from_session(session_id: str, exercise_id: str):
    conn = get_db()
    try:
        conn.execute("DELETE FROM set_logs WHERE session_exercise_id = ?", (exercise_id,))
        conn.execute(
            "DELETE FROM session_exercises WHERE id = ? AND session_id = ?",
            (exercise_id, session_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


class LogSetBody(BaseModel):
    setNumber: int
    reps: int
    weightKg: Optional[float] = None
    restSeconds: int = 60
    completedAt: Optional[str] = None


@app.post("/sessions/{session_id}/exercises/{exercise_id}/sets")
async def log_set(session_id: str, exercise_id: str, body: LogSetBody):
    conn = get_db()
    try:
        se = conn.execute(
            "SELECT id FROM session_exercises WHERE id = ? AND session_id = ?",
            (exercise_id, session_id),
        ).fetchone()
        if not se:
            raise HTTPException(status_code=404, detail="Exercise not in session")
        completed_at = body.completedAt or datetime.now(timezone.utc).isoformat()
        existing = conn.execute(
            "SELECT id FROM set_logs WHERE session_exercise_id = ? AND set_number = ?",
            (exercise_id, body.setNumber),
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE set_logs SET reps=?, weight_kg=?, rest_seconds=?, completed_at=? WHERE id=?",
                (body.reps, body.weightKg, body.restSeconds, completed_at, existing["id"]),
            )
        else:
            conn.execute(
                "INSERT INTO set_logs (id, session_exercise_id, set_number, reps, weight_kg, rest_seconds, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (str(uuid.uuid4()), exercise_id, body.setNumber, body.reps, body.weightKg, body.restSeconds, completed_at),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


class UpdateRestTimeBody(BaseModel):
    restSeconds: int


@app.put("/sessions/{session_id}/exercises/{exercise_id}/rest")
async def update_rest_time(session_id: str, exercise_id: str, body: UpdateRestTimeBody):
    conn = get_db()
    try:
        conn.execute(
            "UPDATE session_exercises SET rest_seconds=? WHERE id=? AND session_id=?",
            (body.restSeconds, exercise_id, session_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


class UpdatePlannedSetsBody(BaseModel):
    plannedSets: int


@app.patch("/sessions/{session_id}/exercises/{exercise_id}/planned-sets")
async def update_planned_sets(session_id: str, exercise_id: str, body: UpdatePlannedSetsBody):
    conn = get_db()
    try:
        conn.execute(
            "UPDATE session_exercises SET planned_sets=? WHERE id=? AND session_id=?",
            (max(1, body.plannedSets), exercise_id, session_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


@app.delete("/sessions/{session_id}/exercises/{exercise_id}/sets/{set_number}")
async def delete_set(session_id: str, exercise_id: str, set_number: int):
    conn = get_db()
    try:
        conn.execute(
            "DELETE FROM set_logs WHERE session_exercise_id = ? AND set_number = ?",
            (exercise_id, set_number),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM workout_sessions WHERE id = ?", (session_id,)).fetchone()
        session = row_to_dict(row)
    finally:
        conn.close()
    ex_map = {e["id"]: e for e in get_all_exercises()}
    return make_session_response(session, ex_map)


# --- AI ---

class AiRestSuggestionRequest(BaseModel):
    exerciseName: str
    exerciseCategory: str
    setsCompleted: int
    totalSets: int
    lastSetReps: int
    lastSetWeightKg: Optional[float] = None
    isCompound: bool
    userFitnessLevel: Optional[str] = None


@app.post("/ai/rest-suggestion")
async def ai_rest_suggestion(body: AiRestSuggestionRequest):
    result = get_rest_suggestion(
        exercise_name=body.exerciseName,
        exercise_category=body.exerciseCategory,
        sets_completed=body.setsCompleted,
        total_sets=body.totalSets,
        last_set_reps=body.lastSetReps,
        last_set_weight_kg=body.lastSetWeightKg,
        is_compound=body.isCompound,
        user_fitness_level=body.userFitnessLevel,
    )
    return result


class AiWorkoutSuggestionsRequest(BaseModel):
    mainExercises: List[str]
    categories: List[str]
    sessionGoal: Optional[str] = None


@app.post("/ai/workout-suggestions")
async def ai_workout_suggestions(body: AiWorkoutSuggestionsRequest):
    result = get_workout_suggestions(
        main_exercises=body.mainExercises,
        categories=body.categories,
        session_goal=body.sessionGoal,
    )
    return result


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8080))
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=False,
        app_dir=str(Path(__file__).parent),
    )
