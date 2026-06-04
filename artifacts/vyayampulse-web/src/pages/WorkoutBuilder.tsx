import { useGetWorkout, useUpdateWorkout, useDeleteWorkout, useAddExerciseToWorkout, useRemoveExerciseFromWorkout, getGetWorkoutQueryKey, getListWorkoutsQueryKey } from "@workspace/api-client-react";
import { useParams, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Trash2, Plus, GripVertical } from "lucide-react";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export default function WorkoutBuilder() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: workout, isLoading } = useGetWorkout(id!, { query: { enabled: !!id, queryKey: getGetWorkoutQueryKey(id!) } });
  
  const updateWorkout = useUpdateWorkout();
  const deleteWorkout = useDeleteWorkout();
  const addExercise = useAddExerciseToWorkout();
  const removeExercise = useRemoveExerciseFromWorkout();

  const [name, setName] = useState("");

  useEffect(() => {
    if (workout) setName(workout.name);
  }, [workout]);

  if (isLoading || !workout) return <div className="animate-pulse h-64 bg-card rounded-lg" />;

  const handleSaveName = () => {
    if (name !== workout.name) {
      updateWorkout.mutate({ id: id!, data: { name } }, {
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

  return (
    <div className="space-y-6">
      <Link href="/workouts" className="inline-flex items-center text-sm font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Workouts
      </Link>

      <div className="flex gap-4 items-center">
        <Input 
          value={name} 
          onChange={(e) => setName(e.target.value)} 
          onBlur={handleSaveName}
          className="text-2xl font-black uppercase h-14 bg-card border-card-border"
        />
        <Button variant="destructive" size="icon" onClick={handleDelete} className="h-14 w-14 shrink-0">
          <Trash2 className="w-5 h-5" />
        </Button>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold uppercase tracking-wider text-muted-foreground">Exercises</h2>
        
        {workout.exercises.map((we, index) => (
          <div key={we.exerciseId} className="flex items-center gap-4 bg-card p-4 rounded-lg border border-card-border">
            <GripVertical className="w-5 h-5 text-muted-foreground cursor-grab active:cursor-grabbing" />
            <div className="flex-1">
              <h3 className="font-bold uppercase tracking-wide">{we.exercise.name}</h3>
              <div className="text-sm text-muted-foreground font-medium mt-1">
                {we.sets} sets × {we.reps} reps • {we.restSeconds}s rest
              </div>
            </div>
            <Button 
              variant="destructive" 
              size="icon"
              onClick={() => {
                removeExercise.mutate({ id: id!, exerciseId: we.exerciseId }, {
                  onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id!) })
                });
              }}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}

        <Link href="/exercises" className="block mt-4">
          <Button variant="outline" className="w-full h-14 border-dashed uppercase font-bold tracking-widest gap-2">
            <Plus className="w-5 h-5" />
            Add Exercise
          </Button>
        </Link>
      </div>
    </div>
  );
}