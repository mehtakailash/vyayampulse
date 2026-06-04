import {
  useCreateSession, useListWorkouts, useListSessions,
  addExerciseToSession,
  getListSessionsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { Plus, Play, RotateCcw, Loader2, Dumbbell, History } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { format } from "date-fns";

function categoryBadges(exercises: { exercise: { categoryName?: string | null } }[]) {
  const seen = new Set<string>();
  return exercises
    .map(e => e.exercise.categoryName)
    .filter((c): c is string => !!c && !seen.has(c) && !!seen.add(c));
}

export default function ActiveSession() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createSession = useCreateSession();

  const { data: workouts, isLoading: loadingWorkouts } = useListWorkouts();
  const { data: sessions, isLoading: loadingSessions } = useListSessions();

  const [startingId, setStartingId] = useState<string | null>(null);

  const isLoading = loadingWorkouts || loadingSessions;

  const completedSessions = (sessions ?? []).filter(s => s.completedAt);

  const handleStartEmpty = () => {
    setStartingId("__empty__");
    createSession.mutate({ data: {} }, {
      onSuccess: (session) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        setLocation(`/session/${session.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  const handleStartWorkout = (workoutId: string) => {
    setStartingId(workoutId);
    createSession.mutate({ data: { workoutId } }, {
      onSuccess: (session) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        setLocation(`/session/${session.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  const handleRepeatSession = async (pastSessionId: string, exercises: {
    exercise: { id: string; defaultSets: number; defaultReps: number; defaultRestSeconds: number };
    plannedSets: number;
    plannedReps: number;
    restSeconds: number;
  }[]) => {
    setStartingId(pastSessionId);
    createSession.mutate({ data: {} }, {
      onSuccess: async (newSession) => {
        for (const pe of exercises) {
          try {
            await addExerciseToSession(newSession.id, {
              exerciseId: pe.exercise.id,
              plannedSets: pe.plannedSets || pe.exercise.defaultSets,
              plannedReps: pe.plannedReps || pe.exercise.defaultReps,
              restSeconds: pe.restSeconds || pe.exercise.defaultRestSeconds,
            });
          } catch {
            // skip failed individual exercise adds
          }
        }
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        setLocation(`/session/${newSession.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-8">
      <header className="space-y-1">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white">New Workout</h1>
        <p className="text-muted-foreground font-medium text-sm">Choose how to start</p>
      </header>

      {isLoading && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {!isLoading && (
        <>
          {/* ── Saved Workout Templates ── */}
          {(workouts?.length ?? 0) > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-muted-foreground">
                <Dumbbell className="w-4 h-4" />
                Saved Workouts
              </h2>
              {workouts!.map(w => {
                const cats = categoryBadges(w.exercises ?? []);
                const isStarting = startingId === w.id;
                return (
                  <Card
                    key={w.id}
                    className="p-4 bg-card border-card-border hover:border-primary/40 transition-colors"
                  >
                    <div className="flex justify-between items-start gap-4">
                      <div className="min-w-0 space-y-2 flex-1">
                        <h3 className="font-black text-lg uppercase tracking-tight leading-tight">{w.name}</h3>
                        <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
                          {w.exercises.length} exercise{w.exercises.length !== 1 ? "s" : ""}
                        </div>
                        {cats.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {cats.map(c => (
                              <Badge key={c} variant="secondary" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                                {c}
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {w.exercises.slice(0, 4).map(we => (
                            <span key={we.exerciseId} className="text-xs text-muted-foreground">
                              {we.exercise.name}{w.exercises.indexOf(we) < Math.min(w.exercises.length - 1, 3) ? " ·" : ""}
                            </span>
                          ))}
                          {w.exercises.length > 4 && (
                            <span className="text-xs text-muted-foreground">+{w.exercises.length - 4} more</span>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        className="shrink-0 font-black uppercase tracking-wider gap-1.5"
                        onClick={() => handleStartWorkout(w.id)}
                        disabled={!!startingId}
                        data-testid={`button-start-workout-${w.id}`}
                      >
                        {isStarting
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : <Play className="w-4 h-4 fill-current" />}
                        Start
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </section>
          )}

          {/* ── Past Sessions ── */}
          {completedSessions.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-muted-foreground">
                <History className="w-4 h-4" />
                Repeat Past Session
              </h2>
              {completedSessions.slice(0, 5).map(s => {
                const cats = categoryBadges(s.exercises ?? []);
                const isStarting = startingId === s.id;
                const sessionName = (!s.name || s.name === "Empty Session")
                  ? format(new Date(s.startedAt), "EEE, MMM d")
                  : s.name;
                return (
                  <Card
                    key={s.id}
                    className="p-4 bg-card border-card-border hover:border-primary/40 transition-colors"
                  >
                    <div className="flex justify-between items-start gap-4">
                      <div className="min-w-0 space-y-2 flex-1">
                        <h3 className="font-black text-base uppercase tracking-tight leading-tight">{sessionName}</h3>
                        <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
                          {(s.exercises ?? []).length} exercise{(s.exercises ?? []).length !== 1 ? "s" : ""}
                          {s.totalDurationMinutes ? ` · ${s.totalDurationMinutes} min` : ""}
                        </div>
                        {cats.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {cats.map(c => (
                              <Badge key={c} variant="secondary" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                                {c}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {(s.exercises ?? []).length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {(s.exercises ?? []).slice(0, 4).map((se, i) => (
                              <span key={se.exerciseId} className="text-xs text-muted-foreground">
                                {se.exercise.name}{i < Math.min((s.exercises ?? []).length - 1, 3) ? " ·" : ""}
                              </span>
                            ))}
                            {(s.exercises ?? []).length > 4 && (
                              <span className="text-xs text-muted-foreground">+{(s.exercises ?? []).length - 4} more</span>
                            )}
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0 font-black uppercase tracking-wider gap-1.5 border-card-border"
                        onClick={() => handleRepeatSession(s.id, s.exercises ?? [])}
                        disabled={!!startingId}
                        data-testid={`button-repeat-session-${s.id}`}
                      >
                        {isStarting
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : <RotateCcw className="w-4 h-4" />}
                        Repeat
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </section>
          )}

          {/* ── Start Empty ── */}
          <section className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Or</h2>
            <Button
              onClick={handleStartEmpty}
              disabled={!!startingId}
              variant="outline"
              className="w-full h-14 font-black uppercase tracking-widest gap-2 border-dashed border-card-border"
              data-testid="button-start-empty"
            >
              {startingId === "__empty__"
                ? <Loader2 className="w-5 h-5 animate-spin" />
                : <Plus className="w-5 h-5" />}
              Start Empty Workout
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
