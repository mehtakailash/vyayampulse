import { useListExercises, useListExerciseCategories, useUpdateExercise, useDeleteExercise, useFavoriteExercise, useUnfavoriteExercise, getListExercisesQueryKey } from "@workspace/api-client-react";
import type { Exercise } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Link } from "wouter";
import { Search, PenLine, Trash2, Loader2, ToggleLeft, ToggleRight, X, Heart } from "lucide-react";
import { useState } from "react";
import { MuscleDiagram } from "@/components/MuscleDiagram";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

export default function ExerciseLibrary() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [editForm, setEditForm] = useState({ name: "", category: "chest", equipment: "", defaultSets: "3", defaultReps: "10", defaultRestSeconds: "60", difficulty: "beginner" as "beginner" | "intermediate" | "advanced", isCompound: false });
  const queryClient = useQueryClient();
  const updateExerciseMutation = useUpdateExercise();
  const deleteExerciseMutation = useDeleteExercise();
  const favoriteMutation = useFavoriteExercise();
  const unfavoriteMutation = useUnfavoriteExercise();

  const startEdit = (ex: Exercise) => {
    setEditingExercise(ex);
    setEditForm({
      name: ex.name,
      category: ex.category,
      equipment: ex.equipment ?? "",
      defaultSets: String(ex.defaultSets),
      defaultReps: String(ex.defaultReps),
      defaultRestSeconds: String(ex.defaultRestSeconds),
      difficulty: (ex.difficulty as "beginner" | "intermediate" | "advanced") ?? "beginner",
      isCompound: ex.isCompound ?? false,
    });
  };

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

      {/* Edit modal */}
      {editingExercise && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-card border border-card-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-black uppercase tracking-wider">Edit Exercise</h2>
              <button className="p-1.5 hover:bg-muted/40 rounded-lg transition-colors" onClick={() => setEditingExercise(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Exercise Name *</label>
              <Input placeholder="e.g. Bulgarian Split Squat" value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} className="h-11 bg-background border-card-border font-medium" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Category</label>
              <select value={editForm.category} onChange={e => setEditForm(p => ({ ...p, category: e.target.value }))} className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm font-medium">
                {["chest","back","shoulders","legs","arms","core","cardio","full body","other"].map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Equipment</label>
              <Input placeholder="e.g. Barbell, Dumbbell, Bodyweight" value={editForm.equipment} onChange={e => setEditForm(p => ({ ...p, equipment: e.target.value }))} className="h-11 bg-background border-card-border font-medium" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Sets</label>
                <Input type="number" min={1} max={20} value={editForm.defaultSets} onChange={e => setEditForm(p => ({ ...p, defaultSets: e.target.value }))} className="h-11 bg-background border-card-border font-bold text-center" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Reps</label>
                <Input type="number" min={1} max={100} value={editForm.defaultReps} onChange={e => setEditForm(p => ({ ...p, defaultReps: e.target.value }))} className="h-11 bg-background border-card-border font-bold text-center" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Rest (s)</label>
                <Input type="number" min={0} max={600} value={editForm.defaultRestSeconds} onChange={e => setEditForm(p => ({ ...p, defaultRestSeconds: e.target.value }))} className="h-11 bg-background border-card-border font-bold text-center" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Difficulty</label>
              <select value={editForm.difficulty} onChange={e => setEditForm(p => ({ ...p, difficulty: e.target.value as "beginner"|"intermediate"|"advanced" }))} className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm font-medium">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <button onClick={() => setEditForm(p => ({ ...p, isCompound: !p.isCompound }))} className="w-full flex items-center justify-between p-3 rounded-lg border border-card-border bg-background hover:bg-muted/20 transition-colors">
              <div className="text-left">
                <div className="text-sm font-black uppercase tracking-wider">Compound Movement</div>
                <div className="text-xs text-muted-foreground mt-0.5">Works multiple muscle groups</div>
              </div>
              {editForm.isCompound ? <ToggleRight className="w-7 h-7 text-primary shrink-0" /> : <ToggleLeft className="w-7 h-7 text-muted-foreground shrink-0" />}
            </button>
            <Button className="w-full h-12 font-black uppercase tracking-widest" disabled={!editForm.name.trim() || updateExerciseMutation.isPending} onClick={async () => {
              await updateExerciseMutation.mutateAsync({ id: editingExercise.id, data: {
                name: editForm.name.trim(), category: editForm.category, equipment: editForm.equipment || undefined,
                defaultSets: parseInt(editForm.defaultSets) || 3, defaultReps: parseInt(editForm.defaultReps) || 10,
                defaultRestSeconds: parseInt(editForm.defaultRestSeconds) || 60, difficulty: editForm.difficulty, isCompound: editForm.isCompound,
              }});
              await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
              setEditingExercise(null);
            }}>
              {updateExerciseMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-card rounded-lg animate-pulse" />)}
        </div>
      ) : (
        <div className="grid gap-3">
          {exercises?.map(ex => (
            <div key={ex.id} className="relative group">
              <Link href={`/exercises/${ex.id}`}>
                <Card className="bg-card hover:bg-muted/20 transition-colors border-card-border cursor-pointer overflow-hidden">
                  <div className="flex items-stretch">
                    <div className="w-[108px] h-[81px] shrink-0 flex items-center justify-center bg-background/60 border-r border-card-border">
                      <MuscleDiagram muscleGroups={ex.muscleGroups} size="sm" />
                    </div>
                    <div className="p-4 flex-1 min-w-0 flex flex-col justify-center pr-10">
                      <div className="flex items-start gap-2 mb-1.5 flex-wrap">
                        <h3 className="font-bold text-base leading-tight hover:text-primary transition-colors">{ex.name}</h3>
                        {ex.isCustom && <span className="text-[10px] font-black uppercase tracking-widest text-primary border border-primary/40 px-1.5 py-0.5 rounded bg-primary/10 shrink-0">Custom</span>}
                        <Badge variant="secondary" className="uppercase text-[10px] tracking-wider shrink-0 ml-auto">{ex.difficulty}</Badge>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <span className="text-xs font-medium text-muted-foreground bg-background px-2 py-0.5 rounded-md uppercase tracking-wider">{ex.categoryName}</span>
                        {ex.muscleGroups.length > 0 && (
                          <span className="text-xs font-medium text-muted-foreground bg-background px-2 py-0.5 rounded-md truncate max-w-[160px]">{ex.muscleGroups.slice(0, 2).join(", ")}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
              {/* heart — always visible */}
              <button
                className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-card border transition-colors z-10 ${ex.isFavorite ? "border-red-500/40 text-red-500 hover:bg-red-500/10" : "border-card-border text-muted-foreground hover:text-red-500 hover:bg-red-500/10"}`}
                title={ex.isFavorite ? "Remove from favorites" : "Add to favorites"}
                onClick={(e) => {
                  e.preventDefault();
                  // Optimistic update — flip immediately, no waiting for server
                  queryClient.setQueriesData<typeof exercises>(
                    { queryKey: getListExercisesQueryKey() },
                    (old) => old?.map(e => e.id === ex.id ? { ...e, isFavorite: !ex.isFavorite } : e)
                  );
                  const mutation = ex.isFavorite ? unfavoriteMutation : favoriteMutation;
                  mutation.mutate({ id: ex.id }, {
                    onError: () => {
                      // Rollback on failure
                      queryClient.setQueriesData<typeof exercises>(
                        { queryKey: getListExercisesQueryKey() },
                        (old) => old?.map(e => e.id === ex.id ? { ...e, isFavorite: ex.isFavorite } : e)
                      );
                    }
                  });
                }}
              >
                <Heart className={`w-4 h-4 ${ex.isFavorite ? "fill-current" : ""}`} />
              </button>
              {/* edit/delete — hover only, for custom exercises */}
              {ex.isCustom && (
                <div className="absolute right-12 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <button className="p-2 rounded-lg bg-card border border-card-border hover:bg-muted/40 text-muted-foreground hover:text-foreground transition-colors" title="Edit" onClick={() => startEdit(ex)}>
                    <PenLine className="w-3.5 h-3.5" />
                  </button>
                  <button className="p-2 rounded-lg bg-card border border-card-border hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors" title="Delete" onClick={async (e) => {
                    e.preventDefault();
                    if (!confirm(`Delete "${ex.name}"? This cannot be undone.`)) return;
                    await deleteExerciseMutation.mutateAsync({ id: ex.id });
                    await queryClient.invalidateQueries({ queryKey: getListExercisesQueryKey() });
                  }}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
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
