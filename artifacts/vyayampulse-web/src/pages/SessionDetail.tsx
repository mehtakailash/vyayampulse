import { useGetSession, useUpdateSession, useLogSet, useUpdateRestTime, useGetAiRestSuggestion, useAddExerciseToSession, useRemoveExerciseFromSession, getGetSessionQueryKey, useListExercises } from "@workspace/api-client-react";
import { useParams, Link, useLocation } from "wouter";
import { ArrowLeft, Check, Plus, Trash2, Timer, Sparkles, Minus, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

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

  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);

  const { data: allExercises } = useListExercises();

  // Timer logic
  useEffect(() => {
    if (restRemaining > 0) {
      const timer = setInterval(() => setRestRemaining(r => r - 1), 1000);
      return () => clearInterval(timer);
    }
  }, [restRemaining]);

  if (isLoading || !session) return <div className="animate-pulse h-64 bg-card rounded-lg flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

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
    logSet.mutate({ id: id!, exerciseId, data: { setNumber, reps, weightKg, restSeconds: defaultRest } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) });
        setRestRemaining(defaultRest);
        getAiRest.mutate({ data: { exerciseName, exerciseCategory: category, setsCompleted: setNumber, totalSets: 5, lastSetReps: reps, isCompound } }, {
          onSuccess: (res) => {
            if (res.suggestedRestSeconds) {
              setRestRemaining(res.suggestedRestSeconds);
              setAiSuggestion(res.reason);
            }
          }
        });
      }
    });
  };

  return (
    <div className="space-y-6 pb-24">
      <header className="flex justify-between items-center">
        <Link href="/history" className="inline-flex items-center text-sm font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Link>
        {isActive && (
          <Button variant="destructive" className="font-bold uppercase tracking-widest" onClick={handleFinishWorkout}>
            Finish Workout
          </Button>
        )}
      </header>

      {restRemaining > 0 && (
        <Card className="fixed bottom-[80px] left-4 right-4 md:left-auto md:right-8 md:bottom-8 md:w-96 p-6 bg-primary text-primary-foreground border-none shadow-2xl z-50 animate-in slide-in-from-bottom-4">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="text-sm font-bold uppercase tracking-widest opacity-80 flex items-center gap-2">
              <Timer className="w-4 h-4" /> Rest Timer
            </div>
            <div className="text-6xl font-black tracking-tighter tabular-nums">
              {Math.floor(restRemaining / 60)}:{(restRemaining % 60).toString().padStart(2, '0')}
            </div>
            
            <div className="flex gap-4">
              <Button variant="outline" size="icon" className="bg-transparent border-primary-foreground/20 hover:bg-primary-foreground/10 text-primary-foreground" onClick={() => setRestRemaining(r => Math.max(0, r - 15))}>
                <Minus className="w-4 h-4" />
              </Button>
              <Button variant="outline" className="bg-transparent border-primary-foreground/20 hover:bg-primary-foreground/10 text-primary-foreground font-bold uppercase tracking-wider" onClick={() => setRestRemaining(0)}>
                Skip
              </Button>
              <Button variant="outline" size="icon" className="bg-transparent border-primary-foreground/20 hover:bg-primary-foreground/10 text-primary-foreground" onClick={() => setRestRemaining(r => r + 15)}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {aiSuggestion && (
              <div className="mt-4 p-3 bg-black/10 rounded-lg text-sm font-medium flex items-start gap-2 text-left">
                <Sparkles className="w-5 h-5 shrink-0 text-yellow-300" />
                <span className="opacity-90">{aiSuggestion}</span>
              </div>
            )}
          </div>
        </Card>
      )}

      <div className="space-y-2">
        <h1 className="text-3xl font-black uppercase tracking-tight">{session.name}</h1>
        <div className="text-muted-foreground font-medium flex gap-4 text-sm">
          <span>{format(new Date(session.startedAt), "MMM d, yyyy")}</span>
          {session.totalDurationMinutes && <span className="text-primary font-bold">{session.totalDurationMinutes} MIN</span>}
          {!isActive && <span className="text-destructive font-bold">COMPLETED</span>}
        </div>
      </div>

      <div className="space-y-6">
        {session.exercises.map((se) => (
          <Card key={se.exerciseId} className="bg-card border-card-border overflow-hidden">
            <div className="p-4 bg-muted/20 border-b border-card-border flex justify-between items-center">
              <div>
                <h3 className="font-bold uppercase text-lg">{se.exercise.name}</h3>
                <span className="text-xs text-muted-foreground font-bold tracking-wider uppercase">{se.exercise.categoryName}</span>
              </div>
              {isActive && (
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={() => removeExercise.mutate({ id: id!, exerciseId: se.exerciseId }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) }) })}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-[1fr_2fr_2fr_1fr] gap-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">
                <div>Set</div>
                <div>Kg</div>
                <div>Reps</div>
                <div>Done</div>
              </div>

              {Array.from({ length: Math.max(se.plannedSets, se.sets.length + (isActive ? 1 : 0)) }).map((_, i) => {
                const setNumber = i + 1;
                const existingSet = se.sets.find(s => s.setNumber === setNumber);
                const isLogged = !!existingSet;

                return (
                  <div key={setNumber} className={`grid grid-cols-[1fr_2fr_2fr_1fr] gap-4 items-center text-center p-2 rounded-lg transition-colors ${isLogged ? 'bg-primary/10' : 'bg-muted/10'}`}>
                    <div className="font-bold text-lg">{setNumber}</div>
                    <div>
                      <Input type="number" defaultValue={existingSet?.weightKg || se.plannedWeightKg || 0} className="h-10 text-center font-bold bg-background border-border" disabled={isLogged || !isActive} id={`weight-${se.exerciseId}-${setNumber}`} />
                    </div>
                    <div>
                      <Input type="number" defaultValue={existingSet?.reps || se.plannedReps || 0} className="h-10 text-center font-bold bg-background border-border" disabled={isLogged || !isActive} id={`reps-${se.exerciseId}-${setNumber}`} />
                    </div>
                    <div>
                      {isLogged ? (
                        <div className="flex justify-center text-primary">
                          <Check className="w-6 h-6 stroke-[3]" />
                        </div>
                      ) : isActive ? (
                        <Button 
                          size="icon" 
                          variant="secondary"
                          className="w-full h-10 hover:bg-primary hover:text-primary-foreground transition-colors"
                          onClick={() => {
                            const w = parseFloat((document.getElementById(`weight-${se.exerciseId}-${setNumber}`) as HTMLInputElement).value) || 0;
                            const r = parseInt((document.getElementById(`reps-${se.exerciseId}-${setNumber}`) as HTMLInputElement).value) || 0;
                            handleLogSet(se.exerciseId, setNumber, r, w, se.restSeconds || se.exercise.defaultRestSeconds, se.exercise.name, se.exercise.categoryName, se.exercise.isCompound);
                          }}
                        >
                          <Check className="w-5 h-5" />
                        </Button>
                      ) : (
                        <div className="flex justify-center text-muted-foreground">-</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}

        {isActive && (
          <Dialog>
            <DialogTrigger asChild>
              <Button className="w-full h-14 border-dashed uppercase font-black tracking-widest gap-2" variant="outline">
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
                  <div key={ex.id} className="flex justify-between items-center p-3 bg-muted/20 rounded-lg hover:bg-muted/40 cursor-pointer transition-colors" onClick={() => {
                    addExercise.mutate({ id: id!, data: { exerciseId: ex.id, plannedSets: ex.defaultSets, plannedReps: ex.defaultReps, restSeconds: ex.defaultRestSeconds } }, {
                      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id!) })
                    });
                  }}>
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
