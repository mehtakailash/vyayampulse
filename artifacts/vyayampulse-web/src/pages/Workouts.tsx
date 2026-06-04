import { useListWorkouts } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Plus, Play } from "lucide-react";

export default function Workouts() {
  const { data: workouts, isLoading } = useListWorkouts();

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-black tracking-tight uppercase">Workouts</h1>
      </header>

      <Button className="w-full h-14 font-black uppercase tracking-widest gap-2">
        <Plus className="w-5 h-5" />
        Create Template
      </Button>

      <div className="space-y-4 pt-4">
        {isLoading ? (
          [1,2].map(i => <div key={i} className="h-32 bg-card rounded-lg animate-pulse" />)
        ) : workouts?.length ? (
          workouts.map(w => (
            <Card key={w.id} className="p-4 bg-card border-card-border flex flex-col gap-4">
              <div>
                <h3 className="font-bold text-xl uppercase">{w.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">{w.exercises.length} exercises • {w.totalDurationMinutes} min</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1 font-bold uppercase tracking-wider">Edit</Button>
                <Button className="flex-1 font-bold uppercase tracking-wider gap-2">
                  <Play className="w-4 h-4 fill-current" />
                  Start
                </Button>
              </div>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground font-medium bg-card rounded-lg border border-dashed border-border">
            No workout templates found.
          </div>
        )}
      </div>
    </div>
  );
}
