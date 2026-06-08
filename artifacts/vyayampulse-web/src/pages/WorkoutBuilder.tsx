import {
  useGetWorkout, useUpdateWorkout, useDeleteWorkout,
  useAddExerciseToWorkout, useRemoveExerciseFromWorkout,
  useCreateSession, useListExercises,
  getGetWorkoutQueryKey, getListWorkoutsQueryKey,
} from "@workspace/api-client-react";
import { useParams, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MuscleDiagram } from "@/components/MuscleDiagram";
import { ArrowLeft, Trash2, Plus, GripVertical, Play, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export default function WorkoutBuilder() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: workout, isLoading } = useGetWorkout(id!, { query: { enabled: !!id, queryKey: getGetWorkoutQueryKey(id!) } });
  const { data: allExercises } = useListExercises();

  const updateWorkout = useUpdateWorkout();
  const deleteWorkout = useDeleteWorkout();
  const addExercise = useAddExerciseToWorkout();
  const removeExercise = useRemoveExerciseFromWorkout();
  const createSession = useCreateSession();

  const [name, setName] = useState("");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState("");

  useEffect(() => {
    if (workout) setName(workout.name);
  }, [workout]);

  if (isLoading || !workout) return <div className="animate-pulse h-64 bg-card rounded-lg" />;

  const handleSaveName = () => {
    if (name.trim() && name !== workout.name) {
      updateWorkout.mutate({ id: id!, data: { name: name.trim() } }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) })
      });
    }
  };

  const handleDelete = () => {
    deleteWorkout.mutate({ id: id! }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListWorkoutsQueryKey() });
        setLocation("/workouts");
      }
    });
  };

  const handleAddExercise = (exId: string, defaultSets: number, defaultReps: number, defaultRest: number) => {
    addExercise.mutate(
      { id: id!, data: { exerciseId: exId, sets: defaultSets, reps: defaultReps, restSeconds: defaultRest } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) });
          setAddDialogOpen(false);
        }
      }
    );
  };

  const handleStart = () => {
    setStarting(true);
    createSession.mutate({ data: { workoutId: id! } }, {
      onSuccess: (s) => {
        setStarting(false);
        setLocation(`/session/${s.id}`);
      },
      onError: () => setStarting(false),
    });
  };

  const addedExerciseIds = new Set(workout.exercises.map(we => we.exercise.id));

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <Link href="/workouts" className="inline-flex items-center text-sm font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Workouts
        </Link>
        <Button
          className="font-bold uppercase tracking-wider gap-2"
          onClick={handleStart}
          disabled={starting || workout.exercises.length === 0}
          data-testid="button-start-workout"
        >
          {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          Start
        </Button>
      </div>

      <div className="flex gap-3 items-center">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleSaveName}
          onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
          className="text-2xl font-black uppercase h-14 bg-card border-card-border flex-1"
          data-testid="input-workout-name"
        />
        <Button variant="destructive" size="icon" onClick={handleDelete} className="h-14 w-14 shrink-0" data-testid="button-delete-workout">
          <Trash2 className="w-5 h-5" />
        </Button>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold uppercase tracking-wider text-muted-foreground">
            Exercises <span className="text-primary">({workout.exercises.length})</span>
          </h2>
        </div>

        {workout.exercises.length > 0 && (() => {
          const allMuscles = [...new Set(workout.exercises.flatMap(e => e.exercise.muscleGroups))];
          return allMuscles.length > 0 ? (
            <div className="flex justify-center py-2">
              <MuscleDiagram muscleGroups={allMuscles} size="lg" />
            </div>
          ) : null;
        })()}

        {workout.exercises.length === 0 && (
          <p className="text-sm text-muted-foreground font-medium text-center py-6 bg-card rounded-lg border border-dashed border-border">
            No exercises yet — add some below.
          </p>
        )}

        {workout.exercises.map((we) => (
          <div key={we.exerciseId} className="flex items-center gap-3 bg-card p-4 rounded-lg border border-card-border">
            <GripVertical className="w-5 h-5 text-muted-foreground cursor-grab" />
            <div className="flex-1 min-w-0">
              <h3 className="font-bold uppercase tracking-wide">{we.exercise.name}</h3>
              <div className="text-sm text-muted-foreground font-medium mt-0.5">
                {we.sets} sets × {we.reps} reps · {we.restSeconds}s rest
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive shrink-0"
              onClick={() => removeExercise.mutate(
                { id: id!, exerciseId: we.exerciseId },
                { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) }) }
              )}
              data-testid={`button-remove-exercise-${we.exerciseId}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}

        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full h-14 border-dashed uppercase font-black tracking-widest gap-2" data-testid="button-add-exercise">
              <Plus className="w-5 h-5" />
              Add Exercise
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-card-border sm:max-w-md max-h-[80vh] overflow-hidden flex flex-col">
            <DialogHeader className="shrink-0">
              <DialogTitle className="uppercase font-black tracking-tight">Select Exercise</DialogTitle>
            </DialogHeader>
            <div className="relative shrink-0 mt-3">
              <Plus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground rotate-45" />
              <Input
                placeholder="Search exercises..."
                className="pl-9 h-10 bg-muted/20 border-card-border"
                value={exerciseSearch}
                onChange={e => setExerciseSearch(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2 mt-3 overflow-y-auto flex-1">
              {(allExercises ?? []).filter(ex =>
                !exerciseSearch ||
                ex.name.toLowerCase().includes(exerciseSearch.toLowerCase()) ||
                (ex.categoryName ?? "").toLowerCase().includes(exerciseSearch.toLowerCase())
              ).map(ex => {
                const alreadyAdded = addedExerciseIds.has(ex.id);
                return (
                  <div
                    key={ex.id}
                    className={`flex justify-between items-center p-3 rounded-lg transition-colors ${alreadyAdded ? "bg-muted/10 opacity-50 cursor-not-allowed" : "bg-muted/20 hover:bg-muted/40 cursor-pointer"}`}
                    onClick={() => {
                      if (!alreadyAdded) handleAddExercise(ex.id, ex.defaultSets, ex.defaultReps, ex.defaultRestSeconds);
                    }}
                    data-testid={`item-exercise-${ex.id}`}
                  >
                    <div>
                      <div className="font-bold uppercase">{ex.name}</div>
                      <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{ex.categoryName}</div>
                    </div>
                    {alreadyAdded
                      ? <span className="text-xs text-muted-foreground font-bold">Added</span>
                      : <Plus className="w-5 h-5 text-primary" />}
                  </div>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
