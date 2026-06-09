import { useGetSession, useUpdateSession, useLogSet, useUpdateRestTime, useGetAiRestSuggestion, useAddExerciseToSession, useRemoveExerciseFromSession, getGetSessionQueryKey, getListSessionsQueryKey, useListExercises, useDeleteSession, useListSessions, useListExerciseCategories, useCreateExercise, useUpdateExercise, useDeleteExercise, getListExercisesQueryKey, usePauseSession, useResumeSession, useRepeatSession } from "@workspace/api-client-react";
import type { Exercise, WorkoutSession, SetLog } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { useParams, Link, useLocation } from "wouter";
import { ArrowLeft, Check, Plus, Trash2, Timer, Sparkles, Minus, Loader2, X, ChevronDown, ChevronUp, History, Dumbbell, CopyPlus, PenLine, ToggleLeft, ToggleRight, Info, RotateCcw } from "lucide-react";
import { ExerciseAnimation } from "@/components/ExerciseAnimation";
import { format } from "date-fns";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useWeightUnit } from "@/hooks/useWeightUnit";

async function patchPlannedSets(sessionId: string, exerciseId: string, plannedSets: number) {
  await fetch(`/api/sessions/${sessionId}/exercises/${exerciseId}/planned-sets`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plannedSets }),
  });
}

async function deleteSetLog(sessionId: string, exerciseId: string, setNumber: number) {
  await fetch(`/api/sessions/${sessionId}/exercises/${exerciseId}/sets/${setNumber}`, {
    method: "DELETE",
  });
}

export default function SessionDetail() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { unit, fromKg, toKg } = useWeightUnit();
  const { data: session, isLoading } = useGetSession(id!, { query: { enabled: !!id, queryKey: getGetSessionQueryKey(id!) } });

  const updateSession = useUpdateSession();
  const pauseSession = usePauseSession();
  const resumeSession = useResumeSession();
  const addExercise = useAddExerciseToSession();
  const removeExercise = useRemoveExerciseFromSession();
  const logSet = useLogSet();
  const updateRestTime = useUpdateRestTime();
  const getAiRest = useGetAiRestSuggestion();
  const deleteSessionMutation = useDeleteSession();
  const repeatSession = useRepeatSession();

  const storageKey = id ? `session_inputs_${id}` : null;
  const [savedInputCache, setSavedInputCache] = useState<Record<string, string>>(() => {
    if (!id) return {};
    try { return JSON.parse(localStorage.getItem(`session_inputs_${id}`) ?? "{}"); } catch { return {}; }
  });
  const inputCacheRef = useRef<Record<string, string>>(savedInputCache);

  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [timerMinimized, setTimerMinimized] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [openExerciseId, setOpenExerciseId] = useState<string | null>(null);
  const [pendingSetOps, setPendingSetOps] = useState<Set<string>>(new Set());
  const [addTab, setAddTab] = useState<"library" | "history" | "create">("library");
  const [expandedPastSession, setExpandedPastSession] = useState<string | null>(null);
  const [librarySearch, setLibrarySearch] = useState("");
  const [newEx, setNewEx] = useState({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner" as "beginner" | "intermediate" | "advanced", isCompound: false });
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [howToExercise, setHowToExercise] = useState<Exercise | null>(null);

  const { data: allExercises } = useListExercises();
  const { data: allSessions } = useListSessions();
  const { data: categories } = useListExerciseCategories();
  const createExercise = useCreateExercise();
  const updateExerciseMutation = useUpdateExercise();
  const deleteExerciseMutation = useDeleteExercise();

  const startEditExercise = (ex: Exercise) => {
    setEditingExercise(ex);
    setNewEx({
      name: ex.name,
      category: ex.category,
      equipment: ex.equipment ?? "",
      defaultSets: String(ex.defaultSets),
      defaultReps: String(ex.defaultReps),
      defaultRestSeconds: String(ex.defaultRestSeconds),
      difficulty: (ex.difficulty as "beginner" | "intermediate" | "advanced") ?? "beginner",
      isCompound: ex.isCompound ?? false,
    });
    setAddTab("create");
  };

  const cancelEdit = () => {
    setEditingExercise(null);
    setNewEx({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner", isCompound: false });
  };

  // Persist unsaved input values to localStorage so they survive crashes/refreshes
  useEffect(() => {
    if (!storageKey) return;
    const save = () => {
      if (Object.keys(inputCacheRef.current).length > 0) {
        localStorage.setItem(storageKey, JSON.stringify(inputCacheRef.current));
      }
    };
    window.addEventListener("beforeunload", save);
    const interval = setInterval(save, 10_000);
    return () => { window.removeEventListener("beforeunload", save); clearInterval(interval); };
  }, [storageKey]);

  useEffect(() => {
    if (!session) return;
    const toUtc = (s: string) => new Date(s.endsWith("Z") || s.includes("+") ? s : s + "Z").getTime();
    const start = toUtc(session.startedAt);
    const paused = session.pausedDurationSeconds * 1000;
    if (session.completedAt) {
      setElapsed(Math.max(0, Math.floor((toUtc(session.completedAt) - start - paused) / 1000)));
      return;
    }
    if (session.pausedAt) {
      const frozenAt = toUtc(session.pausedAt);
      setElapsed(Math.max(0, Math.floor((frozenAt - start - paused) / 1000)));
      return;
    }
    const calc = () => setElapsed(Math.max(0, Math.floor((Date.now() - start - paused) / 1000)));
    calc();
    const tick = setInterval(calc, 1000);
    return () => clearInterval(tick);
  }, [session?.startedAt, session?.completedAt, session?.pausedAt, session?.pausedDurationSeconds]);

  useEffect(() => {
    if (restRemaining > 0) {
      const timer = setInterval(() => setRestRemaining(r => r - 1), 1000);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [restRemaining]);

  if (isLoading || !session) return (
    <div className="animate-pulse h-64 bg-card rounded-lg flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  const isActive = !session.completedAt;

  const handleFinishWorkout = () => {
    updateSession.mutate({ id: id!, data: { completedAt: new Date().toISOString() } }, {
      onSuccess: () => {
        if (storageKey) localStorage.removeItem(storageKey);
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
        setLocation("/history");
      }
    });
  };

  const handleLogSet = (exerciseId: string, setNumber: number, reps: number, weightKg: number, defaultRest: number, exerciseName: string, category: string, isCompound: boolean) => {
    if (reps <= 0) return;
    // Snapshot for rollback
    const snapshot = queryClient.getQueryData<WorkoutSession>(getGetSessionQueryKey(id!));
    // Clear any remaining rest from the previous set immediately
    setRestRemaining(0);
    // Write new set directly into the cache — instant UI update, no re-fetch needed
    queryClient.setQueryData<WorkoutSession>(getGetSessionQueryKey(id!), (old) => {
      if (!old) return old;
      return {
        ...old,
        exercises: old.exercises.map(ex => {
          if (ex.exerciseId !== exerciseId) return ex;
          const newSet: SetLog = { setNumber, reps, weightKg: weightKg || null, restSeconds: defaultRest, completedAt: new Date().toISOString() };
          const existsIdx = ex.sets.findIndex(s => s.setNumber === setNumber);
          const newSets = existsIdx >= 0
            ? ex.sets.map(s => s.setNumber === setNumber ? newSet : s)
            : [...ex.sets, newSet].sort((a, b) => a.setNumber - b.setNumber);
          return { ...ex, sets: newSets };
        }),
      };
    });
    logSet.mutate({ id: id!, exerciseId, data: { setNumber, reps, weightKg: weightKg || undefined, restSeconds: defaultRest } }, {
      onSuccess: (serverSession) => {
        // Replace cache with server-confirmed data (no extra round-trip GET)
        queryClient.setQueryData(getGetSessionQueryKey(id!), serverSession);
        setRestRemaining(defaultRest);
        getAiRest.mutate({ data: { exerciseName, exerciseCategory: category, setsCompleted: setNumber, totalSets: 5, lastSetReps: reps, isCompound } }, {
          onSuccess: (res) => {
            // Show AI suggestion as info text only — never override the timer
            // (overriding caused the timer to unexpectedly jump to 3 min for compound exercises)
            if (res.reason || res.suggestedRestSeconds) {
              const mins = Math.floor((res.suggestedRestSeconds ?? 0) / 60);
              const secs = (res.suggestedRestSeconds ?? 0) % 60;
              const timeStr = res.suggestedRestSeconds
                ? (mins > 0 ? `${mins}m${secs > 0 ? ` ${secs}s` : ""}` : `${secs}s`)
                : null;
              setAiSuggestion(timeStr ? `${timeStr} suggested — ${res.reason || ""}`.trim() : (res.reason || null));
            }
          }
        });
      },
      onError: () => {
        // Rollback to snapshot
        queryClient.setQueryData(getGetSessionQueryKey(id!), snapshot);
      }
    });
  };

  const handleDeleteSet = async (exerciseId: string, setNumber: number) => {
    const key = `del-${exerciseId}-${setNumber}`;
    setPendingSetOps(s => new Set(s).add(key));
    await deleteSetLog(id!, exerciseId, setNumber);
    await queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
    setPendingSetOps(s => { const n = new Set(s); n.delete(key); return n; });
  };

  const handleChangePlannedSets = async (exerciseId: string, currentPlanned: number, delta: number, loggedCount: number) => {
    const newCount = Math.max(loggedCount, currentPlanned + delta);
    if (newCount === currentPlanned) return;
    await patchPlannedSets(id!, exerciseId, newCount);
    queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
  };

  const handleAddExercise = (exId: string, defaultSets: number, defaultReps: number, defaultRest: number) => {
    addExercise.mutate(
      { id: id!, data: { exerciseId: exId, plannedSets: defaultSets, plannedReps: defaultReps, restSeconds: defaultRest } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) }
    );
  };

  const addedExerciseIds = new Set(session.exercises.map(se => se.exercise.id));
  const sessionExerciseIdByCanonical = new Map(session.exercises.map(se => [se.exercise.id, se.exerciseId]));

  // Past completed sessions (excluding current)
  const pastSessions = (allSessions ?? []).filter(s => s.completedAt && s.id !== id);

  return (
    <div className="space-y-6 pb-24">
      <header className="flex justify-between items-center">
        <Link href="/history" className="inline-flex items-center text-sm font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Link>
        <div className="flex gap-2">
          {!isActive && (
            <>
              <Button
                variant="outline"
                className="font-bold uppercase tracking-widest border-primary/40 text-primary hover:bg-primary/10 gap-1.5"
                disabled={repeatSession.isPending}
                onClick={() => {
                  repeatSession.mutate({ id: id! }, {
                    onSuccess: (newSession) => {
                      queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
                      setLocation(`/session/${newSession.id}`);
                    }
                  });
                }}
                data-testid="button-repeat-session"
              >
                {repeatSession.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                Repeat
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => {
                  if (!confirm("Delete this session? This cannot be undone.")) return;
                  deleteSessionMutation.mutate({ id: id! }, {
                    onSuccess: () => {
                      queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
                      setLocation("/history");
                    }
                  });
                }}
                data-testid="button-delete-session"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          )}
          {isActive && !session.pausedAt && (
            <Button
              variant="outline"
              className="font-bold uppercase tracking-widest border-primary/40 text-primary hover:bg-primary/10"
              onClick={() => pauseSession.mutate({ id: id! }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) })}
              data-testid="button-pause-workout"
            >
              Pause
            </Button>
          )}
          {isActive && session.pausedAt && (
            <Button
              variant="outline"
              className="font-bold uppercase tracking-widest border-primary text-primary hover:bg-primary/10"
              onClick={() => resumeSession.mutate({ id: id! }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) })}
              data-testid="button-resume-workout"
            >
              Resume
            </Button>
          )}
          {isActive && (
            <Button variant="destructive" className="font-bold uppercase tracking-widest" onClick={handleFinishWorkout} data-testid="button-finish-workout">
              Finish
            </Button>
          )}
        </div>
      </header>

      {restRemaining > 0 && (
        timerMinimized ? (
          <div
            className="fixed bottom-[72px] left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-2"
            data-testid="timer-minimized"
          >
            <button
              onClick={() => setTimerMinimized(false)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-full shadow-2xl font-black text-sm uppercase tracking-widest"
            >
              <Timer className="w-4 h-4" />
              <span className="tabular-nums" data-testid="text-rest-timer">
                {Math.floor(restRemaining / 60)}:{(restRemaining % 60).toString().padStart(2, '0')}
              </span>
              <ChevronUp className="w-4 h-4 opacity-70" />
            </button>
          </div>
        ) : (
          <Card className="fixed bottom-[80px] left-4 right-4 md:left-auto md:right-8 md:bottom-8 md:w-96 p-5 bg-primary text-primary-foreground border-none shadow-2xl z-50 animate-in slide-in-from-bottom-4">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="flex items-center justify-between w-full">
                <div className="text-xs font-bold uppercase tracking-widest opacity-70 flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5" /> Rest Timer
                </div>
                <button
                  onClick={() => setTimerMinimized(true)}
                  className="opacity-70 hover:opacity-100 transition-opacity"
                  data-testid="button-timer-minimize"
                  aria-label="Minimise timer"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>

              <div className="text-6xl font-black tracking-tighter tabular-nums" data-testid="text-rest-timer">
                {Math.floor(restRemaining / 60)}:{(restRemaining % 60).toString().padStart(2, '0')}
              </div>

              <div className="flex gap-3 w-full justify-center">
                <Button variant="outline" size="icon" className="bg-transparent border-primary-foreground/20 hover:bg-primary-foreground/10 text-primary-foreground" onClick={() => setRestRemaining(r => Math.max(0, r - 15))} data-testid="button-rest-minus15">
                  <Minus className="w-4 h-4" />
                </Button>
                <Button variant="outline" className="flex-1 max-w-[90px] bg-transparent border-primary-foreground/20 hover:bg-primary-foreground/10 text-primary-foreground font-bold uppercase tracking-wider" onClick={() => setRestRemaining(0)} data-testid="button-rest-skip">
                  Skip
                </Button>
                <Button variant="outline" size="icon" className="bg-transparent border-primary-foreground/20 hover:bg-primary-foreground/10 text-primary-foreground" onClick={() => setRestRemaining(r => r + 15)} data-testid="button-rest-plus15">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>

              {aiSuggestion && (
                <div className="p-3 bg-black/10 rounded-lg text-sm font-medium flex items-start gap-2 text-left w-full">
                  <Sparkles className="w-4 h-4 shrink-0 text-yellow-300 mt-0.5" />
                  <span className="opacity-90">{aiSuggestion}</span>
                </div>
              )}
            </div>
          </Card>
        )
      )}

      <div className="space-y-2">
        <h1 className="text-3xl font-black uppercase tracking-tight" data-testid="text-session-name">
          {(!session.name || session.name === "Empty Session")
            ? format(new Date(session.startedAt), "EEE, MMM d")
            : session.name}
        </h1>
        {session.exercises.length > 0 && (() => {
          const seen = new Set<string>();
          const cats = session.exercises
            .map(e => e.exercise.categoryName)
            .filter((c): c is string => !!c && !seen.has(c) && !!seen.add(c));
          return cats.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {cats.map(cat => (
                <Badge key={cat} variant="secondary" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                  {cat}
                </Badge>
              ))}
            </div>
          ) : null;
        })()}
        <div className="text-muted-foreground font-medium flex gap-4 text-sm flex-wrap items-center">
          <span className={`font-black tabular-nums text-lg tracking-tight flex items-center gap-1.5 ${isActive ? "text-primary" : "text-muted-foreground"}`}>
            <Timer className="w-4 h-4 shrink-0" />
            {(() => {
              const h = Math.floor(elapsed / 3600);
              const m = Math.floor((elapsed % 3600) / 60);
              const s = elapsed % 60;
              return h > 0
                ? `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
                : `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
            })()}
          </span>
          {!isActive && <span className="text-green-500 font-bold text-xs uppercase tracking-widest">Completed</span>}
        </div>
      </div>

      <div className="space-y-6">
        {session.exercises.map((se) => {
          const loggedCount = se.sets.length;
          const isOpen = openExerciseId === se.exerciseId;
          const isRunning = se.exercise.categoryName === "Running";
          return (
            <Card key={se.exerciseId} className="bg-card border-card-border overflow-hidden" data-testid={`card-exercise-${se.exerciseId}`}>
              <div
                className="p-4 flex justify-between items-center gap-2 cursor-pointer select-none"
                onClick={() => setOpenExerciseId(isOpen ? null : se.exerciseId)}
                data-testid={`header-exercise-${se.exerciseId}`}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold uppercase text-lg leading-tight">{se.exercise.name}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground font-bold tracking-wider uppercase">{se.exercise.categoryName}</span>
                    {loggedCount > 0 && (
                      <span className="text-xs font-black text-primary">{loggedCount}/{se.plannedSets} sets</span>
                    )}
                    {loggedCount === 0 && (
                      <span className="text-xs text-muted-foreground">{se.plannedSets} sets planned</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHowToExercise(se.exercise as Exercise);
                    }}
                    title="How to do this exercise"
                  >
                    <Info className="w-4 h-4" />
                  </Button>
                  {isActive && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeExercise.mutate(
                          { id: id!, exerciseId: se.exerciseId },
                          { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) }
                        );
                      }}
                      data-testid={`button-remove-exercise-${se.exerciseId}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                  <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </div>
              </div>

              {isOpen && <div className="border-t border-card-border p-4 space-y-3">
                {/* ── History view: only logged sets, editable ── */}
                {!isActive && (
                  <>
                    {se.sets.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-2">No sets logged</p>
                    ) : (
                      <>
                        <div className="grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2.5rem] gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">
                          <div>#</div>
                          <div>{isRunning ? "KM" : unit.toUpperCase()}</div>
                          <div>{isRunning ? "MIN" : "Reps"}</div>
                          <div></div>
                          <div></div>
                        </div>
                        {se.sets.map((sl) => {
                          const saveKey = `log-${se.exerciseId}-${sl.setNumber}`;
                          const delKey = `del-${se.exerciseId}-${sl.setNumber}`;
                          const isPendingSave = pendingSetOps.has(saveKey);
                          const isPendingDel = pendingSetOps.has(delKey);
                          return (
                            <div
                              key={sl.setNumber}
                              className="grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2.5rem] gap-2 items-center text-center p-2 rounded-lg bg-primary/10"
                              data-testid={`row-set-${se.exerciseId}-${sl.setNumber}`}
                            >
                              <div className="font-bold text-sm">{sl.setNumber}</div>
                              <div>
                                <Input
                                  type="number"
                                  min={0}
                                  step={0.5}
                                  defaultValue={isRunning ? (sl.weightKg ?? 0) : fromKg(sl.weightKg ?? 0)}
                                  className="h-9 text-center font-bold bg-background border-border text-sm"
                                  id={`weight-${se.exerciseId}-${sl.setNumber}`}
                                  data-testid={`input-weight-${se.exerciseId}-${sl.setNumber}`}
                                />
                              </div>
                              <div>
                                <Input
                                  type="number"
                                  min={0}
                                  defaultValue={sl.reps}
                                  className="h-9 text-center font-bold bg-background border-border text-sm"
                                  id={`reps-${se.exerciseId}-${sl.setNumber}`}
                                  data-testid={`input-reps-${se.exerciseId}-${sl.setNumber}`}
                                />
                              </div>
                              <div>
                                <Button
                                  size="icon"
                                  variant="secondary"
                                  className="w-full h-9 hover:bg-primary hover:text-primary-foreground transition-colors"
                                  disabled={isPendingSave}
                                  onClick={() => {
                                    const w = parseFloat((document.getElementById(`weight-${se.exerciseId}-${sl.setNumber}`) as HTMLInputElement)?.value || "0") || 0;
                                    const r = parseInt((document.getElementById(`reps-${se.exerciseId}-${sl.setNumber}`) as HTMLInputElement)?.value || "0") || 0;
                                    const wKg = isRunning ? w : toKg(w);
                                    const key = saveKey;
                                    setPendingSetOps(s => new Set(s).add(key));
                                    logSet.mutate(
                                      { id: id!, exerciseId: se.exerciseId, data: { setNumber: sl.setNumber, reps: r, weightKg: wKg || undefined, restSeconds: sl.restSeconds } },
                                      {
                                        onSuccess: () => {
                                          queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
                                          setPendingSetOps(s => { const n = new Set(s); n.delete(key); return n; });
                                        },
                                        onError: () => setPendingSetOps(s => { const n = new Set(s); n.delete(key); return n; })
                                      }
                                    );
                                  }}
                                  data-testid={`button-save-set-${se.exerciseId}-${sl.setNumber}`}
                                >
                                  {isPendingSave ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                </Button>
                              </div>
                              <div>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="w-full h-9 text-muted-foreground hover:text-destructive"
                                  disabled={isPendingDel}
                                  onClick={() => handleDeleteSet(se.exerciseId, sl.setNumber)}
                                  data-testid={`button-del-set-${se.exerciseId}-${sl.setNumber}`}
                                >
                                  {isPendingDel ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-4 h-4" />}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </>
                )}

                {/* ── Active session view: planned sets grid ── */}
                {isActive && (
                  <>
                    <div className="flex justify-between items-center mb-1">
                      <div className="grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2.5rem] gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center flex-1">
                        <div>#</div>
                        <div>{isRunning ? "KM" : unit.toUpperCase()}</div>
                        <div>{isRunning ? "MIN" : "Reps"}</div>
                        <div></div>
                        <div></div>
                      </div>
                    </div>

                    {Array.from({ length: se.plannedSets }).map((_, i) => {
                      const setNumber = i + 1;
                      const existingSet = se.sets.find(s => s.setNumber === setNumber);
                      const isLogged = !!existingSet;
                      const logKey = `log-${se.exerciseId}-${setNumber}`;
                      const delKey = `del-${se.exerciseId}-${setNumber}`;
                      const isPendingLog = pendingSetOps.has(logKey);
                      const isPendingDel = pendingSetOps.has(delKey);

                      return (
                        <div
                          key={setNumber}
                          className={`grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2.5rem] gap-2 items-center text-center p-2 rounded-lg transition-colors ${isLogged ? 'bg-primary/10' : 'bg-muted/10'}`}
                          data-testid={`row-set-${se.exerciseId}-${setNumber}`}
                        >
                          <div className="font-bold text-sm">{setNumber}</div>
                          <div>
                            <Input
                              type="number"
                              min={0}
                              step={0.5}
                              defaultValue={existingSet
                                ? (isRunning ? (existingSet.weightKg ?? 0) : fromKg(existingSet.weightKg ?? 0))
                                : (inputCacheRef.current[`weight-${se.exerciseId}-${setNumber}`]
                                  ?? (isRunning ? (se.plannedWeightKg ?? 0) : fromKg(se.plannedWeightKg ?? 0)))}
                              className="h-9 text-center font-bold bg-background border-border text-sm"
                              disabled={isLogged}
                              id={`weight-${se.exerciseId}-${setNumber}`}
                              data-testid={`input-weight-${se.exerciseId}-${setNumber}`}
                              onChange={e => { inputCacheRef.current[`weight-${se.exerciseId}-${setNumber}`] = e.target.value; }}
                            />
                          </div>
                          <div>
                            <Input
                              type="number"
                              min={0}
                              defaultValue={existingSet
                                ? existingSet.reps
                                : (inputCacheRef.current[`reps-${se.exerciseId}-${setNumber}`]
                                  ?? (se.plannedReps ?? 0))}
                              className="h-9 text-center font-bold bg-background border-border text-sm"
                              disabled={isLogged}
                              id={`reps-${se.exerciseId}-${setNumber}`}
                              data-testid={`input-reps-${se.exerciseId}-${setNumber}`}
                              onChange={e => { inputCacheRef.current[`reps-${se.exerciseId}-${setNumber}`] = e.target.value; }}
                            />
                          </div>
                          <div>
                            {isLogged ? (
                              <div className="flex justify-center text-primary">
                                <Check className="w-5 h-5 stroke-[3]" />
                              </div>
                            ) : (
                              <Button
                                size="icon"
                                variant="secondary"
                                className="w-full h-9 hover:bg-primary hover:text-primary-foreground transition-colors"
                                disabled={isPendingLog}
                                onClick={() => {
                                  const w = parseFloat((document.getElementById(`weight-${se.exerciseId}-${setNumber}`) as HTMLInputElement)?.value || "0") || 0;
                                  const r = parseInt((document.getElementById(`reps-${se.exerciseId}-${setNumber}`) as HTMLInputElement)?.value || "0") || 0;
                                  const wKg = isRunning ? w : toKg(w);
                                  handleLogSet(se.exerciseId, setNumber, r, wKg, se.restSeconds || se.exercise.defaultRestSeconds || 60, se.exercise.name, se.exercise.categoryName || "", se.exercise.isCompound || false);
                                }}
                                data-testid={`button-log-set-${se.exerciseId}-${setNumber}`}
                              >
                                {isPendingLog ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                              </Button>
                            )}
                          </div>
                          <div>
                            {isLogged ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="w-full h-9 text-muted-foreground hover:text-destructive"
                                disabled={isPendingDel}
                                onClick={() => handleDeleteSet(se.exerciseId, setNumber)}
                                data-testid={`button-del-set-${se.exerciseId}-${setNumber}`}
                              >
                                {isPendingDel ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-4 h-4" />}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-center gap-3 pt-2 border-t border-card-border mt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground font-bold gap-1"
                        onClick={() => handleChangePlannedSets(se.exerciseId, se.plannedSets, -1, loggedCount)}
                        disabled={se.plannedSets <= loggedCount}
                      >
                        <Minus className="w-3.5 h-3.5" /> Set
                      </Button>
                      <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider">{se.plannedSets} sets</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground font-bold gap-1"
                        onClick={() => handleChangePlannedSets(se.exerciseId, se.plannedSets, 1, loggedCount)}
                      >
                        <Plus className="w-3.5 h-3.5" /> Set
                      </Button>
                    </div>
                  </>
                )}
              </div>}
            </Card>
          );
        })}

        {/* ── Add Exercise dialog (active session only) ── */}
        {isActive && (
          <Dialog open={dialogOpen} onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) {
              setAddTab("library");
              setExpandedPastSession(null);
              setLibrarySearch("");
              cancelEdit();
            }
          }}>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full h-14 border-dashed uppercase font-black tracking-widest gap-2" data-testid="button-add-exercise">
                <Plus className="w-5 h-5" />
                Add Exercise
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-card-border sm:max-w-md max-h-[85vh] flex flex-col p-0">
              <DialogHeader className="px-5 pt-5 pb-0">
                <DialogTitle className="uppercase font-black tracking-tight">Add Exercise</DialogTitle>
              </DialogHeader>

              {/* Tab bar */}
              <div className="flex border-b border-card-border px-5 mt-4">
                <button
                  className={`flex items-center gap-1.5 pb-3 px-1 mr-5 text-sm font-black uppercase tracking-wider border-b-2 transition-colors ${addTab === "library" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                  onClick={() => { setAddTab("library"); setExpandedPastSession(null); }}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  Library
                </button>
                <button
                  className={`flex items-center gap-1.5 pb-3 px-1 mr-5 text-sm font-black uppercase tracking-wider border-b-2 transition-colors ${addTab === "history" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setAddTab("history")}
                >
                  <History className="w-3.5 h-3.5" />
                  Past
                </button>
                <button
                  className={`flex items-center gap-1.5 pb-3 px-1 text-sm font-black uppercase tracking-wider border-b-2 transition-colors ${addTab === "create" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setAddTab("create")}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  Create
                </button>
              </div>

              {/* Content */}
              <div className="overflow-y-auto flex-1 px-5 py-4 space-y-2">

                {/* ── Library tab ── */}
                {addTab === "library" && (
                  <>
                    <div className="relative mb-3">
                      <input
                        className="w-full h-10 bg-muted/20 border border-card-border rounded-lg pl-9 pr-9 text-sm font-medium text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors"
                        placeholder="Search by name or category…"
                        value={librarySearch}
                        onChange={e => setLibrarySearch(e.target.value)}
                        autoComplete="off"
                      />
                      <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                      {librarySearch && (
                        <button className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setLibrarySearch("")}>
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {allExercises?.filter(ex => {
                      if (!librarySearch) return true;
                      const q = librarySearch.toLowerCase();
                      return ex.name.toLowerCase().includes(q) || (ex.categoryName ?? "").toLowerCase().includes(q);
                    }).map(ex => {
                      const alreadyAdded = addedExerciseIds.has(ex.id);
                      return (
                        <div
                          key={ex.id}
                          className={`flex justify-between items-center p-3 rounded-lg transition-colors ${alreadyAdded ? "bg-muted/10 opacity-50" : "bg-muted/20 hover:bg-muted/40"}`}
                          data-testid={`item-exercise-${ex.id}`}
                        >
                          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => { if (!alreadyAdded) handleAddExercise(ex.id, ex.defaultSets, ex.defaultReps, ex.defaultRestSeconds); }}>
                            <div className="font-bold uppercase flex items-center gap-2 flex-wrap">
                              {ex.name}
                              {ex.isCustom && <span className="text-[10px] font-black uppercase tracking-widest text-primary border border-primary/40 px-1.5 py-0.5 rounded bg-primary/10">Custom</span>}
                            </div>
                            <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{ex.categoryName}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            {ex.isCustom && (
                              <>
                                <button className="p-1.5 rounded hover:bg-muted/40 text-muted-foreground hover:text-foreground transition-colors" title="Edit" onClick={(e) => { e.stopPropagation(); startEditExercise(ex); }}>
                                  <PenLine className="w-3.5 h-3.5" />
                                </button>
                                <button className="p-1.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors" title="Delete" onClick={async (e) => {
                                  e.stopPropagation();
                                  if (!confirm(`Delete "${ex.name}"? This cannot be undone.`)) return;
                                  await deleteExerciseMutation.mutateAsync({ id: ex.id });
                                  await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                                }}>
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {alreadyAdded
                              ? <button className="p-1.5 rounded hover:bg-destructive/20 text-primary hover:text-destructive transition-colors" title="Remove from session" onClick={() => { const seId = sessionExerciseIdByCanonical.get(ex.id); if (seId) removeExercise.mutate({ id: id!, exerciseId: seId }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) }); }}><Check className="w-4 h-4" /></button>
                              : <button className="p-1.5 rounded hover:bg-primary/20 text-primary transition-colors" onClick={() => handleAddExercise(ex.id, ex.defaultSets, ex.defaultReps, ex.defaultRestSeconds)}><Plus className="w-4 h-4" /></button>}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}

                {/* ── Create tab ── */}
                {addTab === "create" && (
                  <div className="space-y-4">
                    {/* Edit mode banner */}
                    {editingExercise && (
                      <div className="flex items-center justify-between bg-primary/10 border border-primary/30 rounded-lg px-3 py-2">
                        <span className="text-xs font-black uppercase tracking-widest text-primary">Editing: {editingExercise.name}</span>
                        <button className="text-xs text-muted-foreground hover:text-foreground font-bold uppercase tracking-wider" onClick={cancelEdit}>Cancel</button>
                      </div>
                    )}
                    {/* Name */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Exercise Name *</label>
                      <Input
                        placeholder="e.g. Bulgarian Split Squat"
                        value={newEx.name}
                        onChange={e => setNewEx(p => ({ ...p, name: e.target.value }))}
                        className="bg-muted/20 border-card-border"
                        autoComplete="off"
                      />
                    </div>
                    {/* Category */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Category *</label>
                      <div className="flex flex-wrap gap-2">
                        {(categories ?? []).map((c: { id: string; name: string }) => (
                          <button
                            key={c.id}
                            onClick={() => setNewEx(p => ({ ...p, category: c.id }))}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border transition-colors ${newEx.category === c.id ? "bg-primary text-primary-foreground border-primary" : "bg-card border-card-border text-muted-foreground hover:text-foreground"}`}
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Equipment */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Equipment</label>
                      <Input
                        placeholder="e.g. Barbell, Dumbbell, Bodyweight"
                        value={newEx.equipment}
                        onChange={e => setNewEx(p => ({ ...p, equipment: e.target.value }))}
                        className="bg-muted/20 border-card-border"
                        autoComplete="off"
                      />
                    </div>
                    {/* Sets / Reps / Rest */}
                    <div className="grid grid-cols-3 gap-3">
                      {[["Sets", "defaultSets"], ["Reps", "defaultReps"], ["Rest (s)", "defaultRestSeconds"]].map(([label, key]) => (
                        <div key={key} className="space-y-1.5">
                          <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">{label}</label>
                          <Input
                            type="number"
                            min="1"
                            value={newEx[key as keyof typeof newEx] as string}
                            onChange={e => setNewEx(p => ({ ...p, [key]: e.target.value }))}
                            className="bg-muted/20 border-card-border text-center"
                          />
                        </div>
                      ))}
                    </div>
                    {/* Difficulty */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Difficulty</label>
                      <div className="flex gap-2">
                        {(["beginner", "intermediate", "advanced"] as const).map(d => (
                          <button
                            key={d}
                            onClick={() => setNewEx(p => ({ ...p, difficulty: d }))}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border transition-colors ${newEx.difficulty === d ? "bg-primary text-primary-foreground border-primary" : "bg-card border-card-border text-muted-foreground hover:text-foreground"}`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Is Compound */}
                    <button
                      onClick={() => setNewEx(p => ({ ...p, isCompound: !p.isCompound }))}
                      className="w-full flex items-center justify-between p-3 rounded-lg border border-card-border bg-muted/10 hover:bg-muted/20 transition-colors"
                    >
                      <div className="text-left">
                        <div className="text-sm font-black uppercase tracking-wider">Compound Movement</div>
                        <div className="text-xs text-muted-foreground mt-0.5">Works multiple muscle groups</div>
                      </div>
                      {newEx.isCompound
                        ? <ToggleRight className="w-7 h-7 text-primary shrink-0" />
                        : <ToggleLeft className="w-7 h-7 text-muted-foreground shrink-0" />}
                    </button>
                    {/* Submit */}
                    <Button
                      className="w-full h-12 font-black uppercase tracking-widest"
                      disabled={!newEx.name.trim() || createExercise.isPending || updateExerciseMutation.isPending}
                      onClick={async () => {
                        const payload = {
                          name: newEx.name.trim(),
                          category: newEx.category,
                          equipment: newEx.equipment || undefined,
                          defaultSets: parseInt(newEx.defaultSets) || 3,
                          defaultReps: parseInt(newEx.defaultReps) || 10,
                          defaultRestSeconds: parseInt(newEx.defaultRestSeconds) || 60,
                          difficulty: newEx.difficulty,
                          isCompound: newEx.isCompound,
                        };
                        try {
                          if (editingExercise) {
                            await updateExerciseMutation.mutateAsync({ id: editingExercise.id, data: payload });
                            await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                            cancelEdit();
                            setAddTab("library");
                          } else {
                            const created = await createExercise.mutateAsync({ data: payload });
                            await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                            handleAddExercise(created.id, created.defaultSets, created.defaultReps, created.defaultRestSeconds);
                            setNewEx({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner", isCompound: false });
                            setAddTab("library");
                          }
                        } catch {
                          // error handled silently; user can retry
                        }
                      }}
                    >
                      {(createExercise.isPending || updateExerciseMutation.isPending) ? <Loader2 className="w-4 h-4 animate-spin" /> : editingExercise ? "Save Changes" : "Create & Add to Session"}
                    </Button>
                  </div>
                )}

                {/* ── Past Session tab ── */}
                {addTab === "history" && (
                  <>
                    {pastSessions.length === 0 && (
                      <div className="text-center py-10 text-muted-foreground">
                        <History className="w-10 h-10 mx-auto mb-3 opacity-20" />
                        <p className="font-medium text-sm">No completed sessions yet.</p>
                        <p className="text-xs mt-1">Finish a workout and it'll appear here.</p>
                      </div>
                    )}
                    {pastSessions.map(ps => {
                      const isExpanded = expandedPastSession === ps.id;
                      const sessionName = (!ps.name || ps.name === "Empty Session")
                        ? format(new Date(ps.startedAt), "EEE, MMM d")
                        : ps.name;
                      const seen = new Set<string>();
                      const cats = (ps.exercises ?? [])
                        .map((e: { exercise: { categoryName?: string | null } }) => e.exercise.categoryName)
                        .filter((c: string | null | undefined): c is string => !!c && !seen.has(c) && !!seen.add(c));
                      const pastExercises = ps.exercises ?? [];

                      return (
                        <div key={ps.id} className="rounded-lg border border-card-border overflow-hidden">
                          {/* Session header */}
                          <div
                            className="p-3 flex justify-between items-center cursor-pointer hover:bg-muted/20 transition-colors"
                            onClick={() => setExpandedPastSession(isExpanded ? null : ps.id)}
                          >
                            <div className="min-w-0">
                              <div className="font-black uppercase text-sm">{sessionName}</div>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {cats.length > 0
                                  ? cats.map((c: string) => (
                                      <span key={c} className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded">{c}</span>
                                    ))
                                  : <span className="text-xs text-muted-foreground">No exercises</span>
                                }
                              </div>
                            </div>
                            <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform shrink-0 ml-2 ${isExpanded ? "rotate-180" : ""}`} />
                          </div>

                          {/* Exercises from this past session */}
                          {isExpanded && pastExercises.length > 0 && (
                            <div className="border-t border-card-border divide-y divide-card-border">
                              {/* Copy all button */}
                              {pastExercises.some((pe: { exercise: { id: string } }) => !addedExerciseIds.has(pe.exercise.id)) && (
                                <div className="px-3 py-2 bg-muted/10">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full font-black uppercase tracking-wider gap-1.5 text-xs h-8"
                                    onClick={() => {
                                      pastExercises.forEach((pe: { exercise: { id: string; defaultSets: number; defaultReps: number; defaultRestSeconds: number } }) => {
                                        if (!addedExerciseIds.has(pe.exercise.id)) {
                                          handleAddExercise(pe.exercise.id, pe.exercise.defaultSets, pe.exercise.defaultReps, pe.exercise.defaultRestSeconds);
                                        }
                                      });
                                    }}
                                  >
                                    <CopyPlus className="w-3.5 h-3.5" />
                                    Copy All Exercises
                                  </Button>
                                </div>
                              )}

                              {pastExercises.map((pe: { exercise: { id: string; name: string; categoryName?: string | null; defaultSets: number; defaultReps: number; defaultRestSeconds: number }; plannedSets: number; plannedReps: number; restSeconds: number }) => {
                                const alreadyAdded = addedExerciseIds.has(pe.exercise.id);
                                return (
                                  <div
                                    key={pe.exercise.id}
                                    className={`flex justify-between items-center px-3 py-2.5 transition-colors ${alreadyAdded ? "opacity-40 cursor-not-allowed" : "hover:bg-muted/20 cursor-pointer"}`}
                                    onClick={() => {
                                      if (!alreadyAdded) handleAddExercise(pe.exercise.id, pe.plannedSets || pe.exercise.defaultSets, pe.plannedReps || pe.exercise.defaultReps, pe.restSeconds || pe.exercise.defaultRestSeconds);
                                    }}
                                  >
                                    <div>
                                      <div className="font-bold uppercase text-sm">{pe.exercise.name}</div>
                                      <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
                                        {pe.plannedSets} sets · {pe.plannedReps} reps
                                      </div>
                                    </div>
                                    {alreadyAdded
                                      ? <span className="text-xs text-muted-foreground font-bold shrink-0">Added</span>
                                      : <Plus className="w-4 h-4 text-primary shrink-0" />}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {isExpanded && pastExercises.length === 0 && (
                            <div className="px-3 py-3 border-t border-card-border text-xs text-muted-foreground text-center">No exercises in this session</div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* How-to modal */}
      {howToExercise && (
        <Dialog open={!!howToExercise} onOpenChange={(o) => { if (!o) setHowToExercise(null); }}>
          <DialogContent className="bg-card border-card-border sm:max-w-md p-0 overflow-hidden">
            <ExerciseAnimation exerciseId={howToExercise.id} category={howToExercise.category} className="w-full h-52 rounded-none" />
            <div className="p-5 space-y-3">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">{howToExercise.name}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">{howToExercise.categoryName}</span>
                  {howToExercise.equipment && (
                    <span className="text-xs text-muted-foreground font-medium">· {howToExercise.equipment}</span>
                  )}
                  {howToExercise.difficulty && (
                    <span className="text-xs text-muted-foreground font-medium capitalize">· {howToExercise.difficulty}</span>
                  )}
                </div>
              </div>
              {howToExercise.description && (
                <p className="text-sm text-muted-foreground leading-relaxed">{howToExercise.description}</p>
              )}
              {howToExercise.muscleGroups && howToExercise.muscleGroups.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {howToExercise.muscleGroups.map((mg: string) => (
                    <span key={mg} className="text-xs bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">{mg}</span>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
