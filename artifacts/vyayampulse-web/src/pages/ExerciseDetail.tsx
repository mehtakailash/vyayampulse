import { useGetExercise } from "@workspace/api-client-react";
import { useParams, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus } from "lucide-react";
import { MuscleDiagram } from "@/components/MuscleDiagram";

export default function ExerciseDetail() {
  const { id } = useParams();
  const { data: ex, isLoading } = useGetExercise(id!, { query: { enabled: !!id, queryKey: ["getExercise", id!] } });

  if (isLoading || !ex) return <div className="animate-pulse h-64 bg-card rounded-lg" />;

  return (
    <div className="space-y-6">
      <Link href="/exercises" className="inline-flex items-center text-sm font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Library
      </Link>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Badge className="uppercase tracking-wider">{ex.categoryName}</Badge>
          <Badge variant="outline" className="uppercase tracking-wider">{ex.difficulty}</Badge>
          {ex.isCompound && <Badge variant="secondary" className="uppercase tracking-wider">Compound</Badge>}
        </div>

        <h1 className="text-4xl font-black uppercase tracking-tight">{ex.name}</h1>

        <p className="text-muted-foreground leading-relaxed">{ex.description}</p>

        {/* Muscle impact diagram */}
        <div className="bg-card border border-card-border rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Muscles Worked</div>
          <div className="flex flex-col items-center gap-3">
            <MuscleDiagram muscleGroups={ex.muscleGroups} size="lg" className="w-full" />
            <div className="flex flex-wrap gap-2 justify-center">
              {ex.muscleGroups.map(mg => (
                <span key={mg} className="text-xs font-semibold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-full">
                  {mg}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-card p-4 rounded-lg border border-card-border">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">Equipment</div>
            <div className="font-medium">{ex.equipment || "None"}</div>
          </div>
          <div className="bg-card p-4 rounded-lg border border-card-border">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">Type</div>
            <div className="font-medium">{ex.isCompound ? "Compound" : "Isolation"}</div>
          </div>
          <div className="bg-card p-4 rounded-lg border border-card-border">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">Default Sets × Reps</div>
            <div className="font-medium">{ex.defaultSets} × {ex.defaultReps}</div>
          </div>
          <div className="bg-card p-4 rounded-lg border border-card-border">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">Rest Time</div>
            <div className="font-medium">{ex.defaultRestSeconds}s</div>
          </div>
        </div>
      </div>

      <div className="pt-4">
        <Button className="w-full h-14 text-lg font-black uppercase tracking-widest gap-2">
          <Plus className="w-5 h-5" />
          Add to Session
        </Button>
      </div>
    </div>
  );
}
