import { useListExercises, useListExerciseCategories } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Link } from "wouter";
import { Search } from "lucide-react";
import { useState } from "react";
import { MuscleDiagram } from "@/components/MuscleDiagram";

export default function ExerciseLibrary() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");

  const { data: exercises, isLoading } = useListExercises({ search: search || undefined, category: category || undefined });
  const { data: categories } = useListExerciseCategories();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-black tracking-tight uppercase">Exercise Library</h1>
      </header>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          placeholder="Search exercises..."
          className="pl-10 h-12 bg-card border-card-border font-medium"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        <Badge
          variant={category === "" ? "default" : "outline"}
          className="cursor-pointer whitespace-nowrap"
          onClick={() => setCategory("")}
        >
          ALL
        </Badge>
        {categories?.map(c => (
          <Badge
            key={c.id}
            variant={category === c.id ? "default" : "outline"}
            className="cursor-pointer whitespace-nowrap uppercase tracking-wider"
            onClick={() => setCategory(c.id)}
          >
            {c.name}
          </Badge>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-card rounded-lg animate-pulse" />)}
        </div>
      ) : (
        <div className="grid gap-3">
          {exercises?.map(ex => (
            <Link key={ex.id} href={`/exercises/${ex.id}`}>
              <Card className="bg-card hover:bg-muted/20 transition-colors border-card-border cursor-pointer group overflow-hidden">
                <div className="flex items-stretch">
                  {/* Mini muscle diagram thumbnail */}
                  <div className="w-[108px] h-[81px] shrink-0 flex items-center justify-center bg-background/60 border-r border-card-border">
                    <MuscleDiagram muscleGroups={ex.muscleGroups} size="sm" />
                  </div>
                  <div className="p-4 flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex justify-between items-start gap-2 mb-1.5">
                      <h3 className="font-bold text-base leading-tight group-hover:text-primary transition-colors">{ex.name}</h3>
                      <Badge variant="secondary" className="uppercase text-[10px] tracking-wider shrink-0">{ex.difficulty}</Badge>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <span className="text-xs font-medium text-muted-foreground bg-background px-2 py-0.5 rounded-md uppercase tracking-wider">
                        {ex.categoryName}
                      </span>
                      {ex.muscleGroups.length > 0 && (
                        <span className="text-xs font-medium text-muted-foreground bg-background px-2 py-0.5 rounded-md truncate max-w-[160px]">
                          {ex.muscleGroups.slice(0, 2).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
          {exercises?.length === 0 && (
            <div className="text-center py-12 text-muted-foreground font-medium">
              No exercises found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
