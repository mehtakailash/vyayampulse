import os
import json
from openai import OpenAI

_client = None


def get_openai_client():
    global _client
    if _client is None:
        base_url = os.environ.get("AI_INTEGRATIONS_OPENAI_BASE_URL")
        api_key = os.environ.get("AI_INTEGRATIONS_OPENAI_API_KEY", "dummy")
        if base_url:
            _client = OpenAI(base_url=base_url, api_key=api_key)
        else:
            _client = OpenAI(api_key=api_key)
    return _client


def get_rest_suggestion(
    exercise_name: str,
    exercise_category: str,
    sets_completed: int,
    total_sets: int,
    last_set_reps: int,
    is_compound: bool,
    last_set_weight_kg: float = None,
    user_fitness_level: str = None,
) -> dict:
    try:
        client = get_openai_client()

        prompt = f"""You are a professional fitness coach. Based on the workout data below, suggest an optimal rest time between sets.

Exercise: {exercise_name}
Category: {exercise_category}
Type: {"Compound (multi-joint)" if is_compound else "Isolation (single-joint)"}
Sets completed: {sets_completed} of {total_sets}
Last set reps: {last_set_reps}
{"Last set weight: " + str(last_set_weight_kg) + "kg" if last_set_weight_kg else "Bodyweight exercise"}
{"User fitness level: " + user_fitness_level if user_fitness_level else ""}

Respond with ONLY a JSON object with these exact fields:
{{
  "suggestedRestSeconds": <integer between 30 and 300>,
  "reason": "<one sentence explaining why this rest time>",
  "tip": "<one actionable tip for the next set>"
}}"""

        response = client.chat.completions.create(
            model="gpt-5-mini",
            max_completion_tokens=200,
            messages=[{"role": "user", "content": prompt}],
        )
        
        content = response.choices[0].message.content.strip()
        if content.startswith("```"):
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]
        
        data = json.loads(content)
        return {
            "suggestedRestSeconds": int(data.get("suggestedRestSeconds", 90)),
            "reason": data.get("reason", "Standard rest time for this exercise type."),
            "tip": data.get("tip", "Maintain good form on your next set."),
        }
    except Exception as e:
        base_rest = 120 if is_compound else 60
        if last_set_reps <= 5:
            base_rest = 180
        elif last_set_reps >= 15:
            base_rest = 45
        return {
            "suggestedRestSeconds": base_rest,
            "reason": f"Standard rest time for {exercise_category} {'compound' if is_compound else 'isolation'} exercise.",
            "tip": "Focus on controlled breathing during your rest period.",
        }


def get_workout_suggestions(
    main_exercises: list,
    categories: list,
    session_goal: str = None,
) -> dict:
    try:
        client = get_openai_client()

        prompt = f"""You are a professional fitness coach. Suggest pre-workout warm-up and post-workout cool-down exercises.

Main workout exercises: {', '.join(main_exercises)}
Muscle groups targeted: {', '.join(categories)}
{"Session goal: " + session_goal if session_goal else ""}

Respond with ONLY a JSON object:
{{
  "preWorkout": [
    {{"name": "<exercise name>", "durationSeconds": <30-120>, "reason": "<why this helps>"}},
    {{"name": "<exercise name>", "durationSeconds": <30-120>, "reason": "<why this helps>"}},
    {{"name": "<exercise name>", "durationSeconds": <30-120>, "reason": "<why this helps>"}}
  ],
  "postWorkout": [
    {{"name": "<exercise name>", "durationSeconds": <30-120>, "reason": "<why this helps>"}},
    {{"name": "<exercise name>", "durationSeconds": <30-120>, "reason": "<why this helps>"}},
    {{"name": "<exercise name>", "durationSeconds": <30-120>, "reason": "<why this helps>"}}
  ],
  "tips": ["<tip 1>", "<tip 2>"]
}}

Keep exercises simple and practical. Include relevant stretches and activation work."""

        response = client.chat.completions.create(
            model="gpt-5-mini",
            max_completion_tokens=500,
            messages=[{"role": "user", "content": prompt}],
        )
        
        content = response.choices[0].message.content.strip()
        if content.startswith("```"):
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]
        
        data = json.loads(content)
        return {
            "preWorkout": data.get("preWorkout", []),
            "postWorkout": data.get("postWorkout", []),
            "tips": data.get("tips", []),
        }
    except Exception as e:
        return {
            "preWorkout": [
                {"name": "Dynamic Warm-Up", "durationSeconds": 60, "reason": "Increases blood flow and prepares muscles for training."},
                {"name": "Arm Circles", "durationSeconds": 30, "reason": "Mobilizes shoulder joints before upper body work."},
                {"name": "Light Cardio", "durationSeconds": 120, "reason": "Raises core temperature and heart rate."},
            ],
            "postWorkout": [
                {"name": "Static Stretching", "durationSeconds": 60, "reason": "Improves flexibility and reduces muscle tension."},
                {"name": "Foam Rolling", "durationSeconds": 60, "reason": "Releases muscle knots and aids recovery."},
                {"name": "Deep Breathing", "durationSeconds": 60, "reason": "Activates parasympathetic nervous system for recovery."},
            ],
            "tips": [
                "Stay hydrated throughout your workout.",
                "Focus on quality of movement over quantity.",
            ],
        }
