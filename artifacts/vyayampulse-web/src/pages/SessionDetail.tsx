import { useGetSession, useUpdateSession, useLogSet, useUpdateRestTime, useGetAiRestSuggestion, useAddExerciseToSession, useRemoveExerciseFromSession, getGetSessionQueryKey, getListSessionsQueryKey, useListExercises, useDeleteSession } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { useParams, Link, useLocation } from "wouter";
import { ArrowLeft, Check, Plus, Trash2, Timer, Sparkles, Minus, Loader2, X, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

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
  const { data: session, isLoading } = useGetSession(id!, { query: { enabled: !!id, queryKey: getGetSessionQueryKey(id!) } });

  const updateSession = useUpdateSession();
  const addExercise = useAddExerciseToSession();
  const removeExercise = useRemoveExerciseFromSession();
  const logSet = useLogSet();
  const updateRestTime = useUpdateRestTime();
  const getAiRest = useGetAiRestSuggestion();
  const deleteSessionMutation = useDeleteSession();

  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [timerMinimized, setTimerMinimized] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [openExerciseId, setOpenExerciseId] = useState<string | null>(null);
  const [pendingSetOps, setPendingSetOps] = useState<Set<string>>(new Set());

  const { data: allExercises } = useListExercises();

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
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
        setLocation("/history");
      }
    });
  };

  const handleLogSet = (exerciseId: string, setNumber: number, reps: number, weightKg: number, defaultRest: number, exerciseName: string, category: string, isCompound: boolean) => {
    if (reps <= 0) return;
    const key = `log-${exerciseId}-${setNumber}`;
    setPendingSetOps(s => new Set(s).add(key));
    logSet.mutate({ id: id!, exerciseId, data: { setNumber, reps, weightKg: weightKg || undefined, restSeconds: defaultRest } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
        setRestRemaining(defaultRest);
        setPendingSetOps(s => { const n = new Set(s); n.delete(key); return n; });
        getAiRest.mutate({ data: { exerciseName, exerciseCategory: category, setsCompleted: setNumber, totalSets: 5, lastSetReps: reps, isCompound } }, {
          onSuccess: (res) => {
            if (res.suggestedRestSeconds) {
              setRestRemaining(res.suggestedRestSeconds);
              setAiSuggestion(res.reason || null);
            }
          }
        });
      },
      onError: () => setPendingSetOps(s => { const n = new Set(s); n.delete(key); return n; })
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

  return (
    <div className="space-y-6 pb-24">
      <header className="flex justify-between items-center">
        <Link href="/history" className="inline-flex items-center text-sm font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Link>
        <div className="flex gap-2">
          {!isActive && (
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
          )}
          {isActive && (
            <Button variant="destructive" className="font-bold uppercase tracking-widest" onClick={handleFinishWorkout} data-testid="button-finish-workout">
              Finish Workout
            </Button>
          )}
        </div>
      </header>

      {restRemaining > 0 && (
        timerMinimized ? (
          /* ── Compact pill ── */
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
          /* ── Full card ── */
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
        <div className="text-muted-foreground font-medium flex gap-4 text-sm flex-wrap">
          {session.totalDurationMinutes && <span className="text-primary font-bold">{session.totalDurationMinutes} MIN</span>}
          {!isActive && <span className="text-green-500 font-bold">COMPLETED</span>}
        </div>
      </div>

      <div className="space-y-6">
        {session.exercises.map((se) => {
          const loggedCount = se.sets.length;
          const isOpen = openExerciseId === se.exerciseId;
          return (
            <Card key={se.exerciseId} className="bg-card border-card-border overflow-hidden" data-testid={`card-exercise-${se.exerciseId}`}>
              {/* Clickable header — toggles accordion */}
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
                          <div>Kg</div>
                          <div>Reps</div>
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
                                  defaultValue={sl.weightKg ?? 0}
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
                                    const key = saveKey;
                                    setPendingSetOps(s => new Set(s).add(key));
                                    logSet.mutate(
                                      { id: id!, exerciseId: se.exerciseId, data: { setNumber: sl.setNumber, reps: r, weightKg: w || undefined, restSeconds: sl.restSeconds } },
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
                    <div className="grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2.5rem] gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">
                      <div>#</div>
                      <div>Kg</div>
                      <div>Reps</div>
                      <div></div>
                      <div></div>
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
                              defaultValue={existingSet?.weightKg ?? se.plannedWeightKg ?? 0}
                              className="h-9 text-center font-bold bg-background border-border text-sm"
                              disabled={isLogged}
                              id={`weight-${se.exerciseId}-${setNumber}`}
                              data-testid={`input-weight-${se.exerciseId}-${setNumber}`}
                            />
                          </div>
                          <div>
                            <Input
                              type="number"
                              min={0}
                              defaultValue={existingSet?.reps ?? se.plannedReps ?? 0}
                              className="h-9 text-center font-bold bg-background border-border text-sm"
                              disabled={isLogged}
                              id={`reps-${se.exerciseId}-${setNumber}`}
                              data-testid={`input-reps-${se.exerciseId}-${setNumber}`}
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
                                  handleLogSet(se.exerciseId, setNumber, r, w, se.restSeconds || se.exercise.defaultRestSeconds || 60, se.exercise.name, se.exercise.categoryName || "", se.exercise.isCompound || false);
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
                                data-testid={`button-undo-set-${se.exerciseId}-${setNumber}`}
                              >
                                {isPendingDel ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-4 h-4" />}
                              </Button>
                            ) : <div />}
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-between pt-1 border-t border-card-border mt-2">
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        {se.plannedSets} set{se.plannedSets !== 1 ? 's' : ''} planned
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          disabled={se.plannedSets <= loggedCount || se.plannedSets <= 1}
                          onClick={() => handleChangePlannedSets(se.exerciseId, se.plannedSets, -1, loggedCount)}
                          data-testid={`button-sets-minus-${se.exerciseId}`}
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleChangePlannedSets(se.exerciseId, se.plannedSets, +1, loggedCount)}
                          data-testid={`button-sets-plus-${se.exerciseId}`}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </div>}
            </Card>
          );
        })}

        {isActive && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full h-14 border-dashed uppercase font-black tracking-widest gap-2" variant="outline" data-testid="button-add-exercise">
                <Plus className="w-5 h-5" />
                Add Exercise
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-card-border sm:max-w-md max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="uppercase font-black tracking-tight">Select Exercise</DialogTitle>
              </DialogHeader>
              <div className="space-y-2 mt-4">
                {allExercises?.map(ex => (
                  <div
                    key={ex.id}
                    className="flex justify-between items-center p-3 bg-muted/20 rounded-lg hover:bg-muted/40 cursor-pointer transition-colors"
                    data-testid={`item-exercise-${ex.id}`}
                    onClick={() => {
                      addExercise.mutate(
                        { id: id!, data: { exerciseId: ex.id, plannedSets: ex.defaultSets, plannedReps: ex.defaultReps, restSeconds: ex.defaultRestSeconds } },
                        { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }); setDialogOpen(false); } }
                      );
                    }}
                  >
                    <div>
                      <div className="font-bold uppercase">{ex.name}</div>
                      <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{ex.categoryName}</div>
                    </div>
                    <Plus className="w-5 h-5 text-primary" />
                  </div>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}
