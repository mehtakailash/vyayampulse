import { useListWorkouts, useCreateWorkout, useCreateSession, getListWorkoutsQueryKey } from "@workspace/api-client-react";
import { MuscleDiagram } from "@/components/MuscleDiagram";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import { Plus, Play, Pencil, Loader2 } from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export default function Workouts() {
  const { data: workouts, isLoading } = useListWorkouts();
  const createWorkout = useCreateWorkout();
  const createSession = useCreateSession();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [startingId, setStartingId] = useState<string | null>(null);

  const handleCreate = () => {
    const name = `Workout ${format(new Date(), "MMM d")}`;
    createWorkout.mutate({ data: { name } }, {
      onSuccess: (w) => {
        queryClient.invalidateQueries({ queryKey: getListWorkoutsQueryKey() });
        setLocation(`/workouts/${w.id}`);
      }
    });
  };

  const handleStart = (workoutId: string, workoutName: string) => {
    setStartingId(workoutId);
    createSession.mutate({ data: { workoutId } }, {
      onSuccess: (s) => {
        setStartingId(null);
        setLocation(`/session/${s.id}`);
      },
      onError: () => setStartingId(null),
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-black tracking-tight uppercase">Workouts</h1>
      </header>

      <Button
        className="w-full h-14 font-black uppercase tracking-widest gap-2"
        onClick={handleCreate}
        disabled={createWorkout.isPending}
        data-testid="button-create-workout"
      >
        {createWorkout.isPending
          ? <Loader2 className="w-5 h-5 animate-spin" />
          : <Plus className="w-5 h-5" />}
        Create Workout
      </Button>

      <div className="space-y-4">
        {isLoading ? (
          [1, 2].map(i => <div key={i} className="h-32 bg-card rounded-lg animate-pulse" />)
        ) : workouts?.length ? (
          <>
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Saved Workouts — pick one to start
            </h2>
            {workouts.map(w => {
              const isStarting = startingId === w.id;
              const allMuscles = [...new Set(w.exercises.flatMap(e => e.exercise.muscleGroups))];
              return (
                <Card key={w.id} className="p-4 bg-card border-card-border flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    {allMuscles.length > 0 && (
                      <div className="shrink-0">
                        <MuscleDiagram muscleGroups={allMuscles} size="sm" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-black text-xl uppercase tracking-tight">{w.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1 font-medium">
                      {w.exercises.length} exercise{w.exercises.length !== 1 ? "s" : ""}
                      {w.totalDurationMinutes ? ` · ~${w.totalDurationMinutes} min` : ""}
                    </p>
                    {w.exercises.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">
                        {w.exercises.map(e => e.exercise.name).join(" · ")}
                      </p>
                    )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/workouts/${w.id}`} className="flex-1">
                      <Button variant="secondary" className="w-full font-bold uppercase tracking-wider gap-2" data-testid={`button-edit-${w.id}`}>
                        <Pencil className="w-4 h-4" />
                        Edit
                      </Button>
                    </Link>
                    <Button
                      className="flex-1 font-bold uppercase tracking-wider gap-2"
                      onClick={() => handleStart(w.id, w.name)}
                      disabled={isStarting}
                      data-testid={`button-start-${w.id}`}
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
          </>
        ) : (
          <div className="text-center py-12 text-muted-foreground font-medium bg-card rounded-lg border border-dashed border-border">
            No workouts yet. Create one above!
          </div>
        )}
      </div>
    </div>
  );
}
