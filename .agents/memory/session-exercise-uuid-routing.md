---
name: Session exercise UUID routing
description: Why session/workout exercises expose their DB UUID as exerciseId in API responses, not the canonical exercise string id like "bench-press"
---

## Rule
`make_session_response` and `make_workout_response` both set `"exerciseId": se["id"]` (the UUID from session_exercises/workout_exercises), not `se["exercise_id"]` (the canonical string like "bench-press"). The canonical id is exposed separately as `"canonicalExerciseId"`.

All backend routes that accept `exercise_id` in the URL path for session/workout exercise operations (logSet, updateRestTime, updatePlannedSets, deleteSet, removeExerciseFromSession, removeExerciseFromWorkout) look up by `session_exercises.id` / `workout_exercises.id`.

**Why:** The same exercise (e.g. "bench-press") can be added multiple times to a session. Using the canonical string id as the routing key causes: (1) React duplicate key crashes, (2) backend queries deleting/affecting all instances at once, (3) logSet 404 after a "ghost delete" from duplicate React renders.

**How to apply:** Whenever a new route is added that operates on a specific session exercise or workout exercise, use `WHERE id = ? AND session_id = ?` (or `workout_id`), not `WHERE exercise_id = ?`. The frontend always receives the UUID back in `exerciseId` and passes it directly to mutation hooks.
