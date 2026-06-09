import { useGetCurrentAuthUser, useListSessions, useRepeatSession, getListSessionsQueryKey, getGetSessionQueryKey } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import { Activity, Flame, Play, Plus, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

function sessionCategories(exercises: { exercise: { categoryName?: string | null } }[]) {
  const seen = new Set<string>();
  return exercises
    .map(e => e.exercise.categoryName)
    .filter((c): c is string => !!c && !seen.has(c) && !!seen.add(c));
}

export default function Dashboard() {
  const { data: auth, isLoading } = useGetCurrentAuthUser();
  const { data: sessions } = useListSessions();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const repeatSession = useRepeatSession();

  if (isLoading) {
    return <div className="animate-pulse space-y-4">
      <div className="h-32 bg-card rounded-lg" />
      <div className="h-64 bg-card rounded-lg" />
    </div>;
  }

  const isGuest = !auth?.user;
  const activeSessions = sessions?.filter(s => !s.completedAt) ?? [];
  const completedSessions = sessions?.filter(s => s.completedAt) ?? [];
  const recentSessions = completedSessions.slice(0, 5);

  const handleRepeat = (id: string) => {
    repeatSession.mutate({ id }, {
      onSuccess: (newSession) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(newSession.id) });
        setLocation(`/session/${newSession.id}`);
      },
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white uppercase">Vyayam<span className="text-primary">Pulse</span></h1>
          <p className="text-muted-foreground text-sm font-medium tracking-wide">
            {isGuest ? "GUEST MODE" : `WELCOME BACK, ${auth.user?.username?.toUpperCase() ?? ""}`}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4">
        <Card className="p-4 bg-card border-card-border flex flex-col items-center justify-center text-center gap-2">
          <Flame className="w-8 h-8 text-primary" />
          <div>
            <div className="text-2xl font-black">0</div>
            <div className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Day Streak</div>
          </div>
        </Card>
        <Card className="p-4 bg-card border-card-border flex flex-col items-center justify-center text-center gap-2">
          <Activity className="w-8 h-8 text-primary" />
          <div>
            <div className="text-2xl font-black">{completedSessions.length}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Workouts</div>
          </div>
        </Card>
      </div>

      {/* In-progress workouts */}
      {activeSessions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-black uppercase tracking-widest text-amber-400 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block" />
            In Progress
          </h2>
          {activeSessions.map(s => {
            const cats = sessionCategories(s.exercises ?? []);
            const name = (s.name && s.name !== "Empty Session")
              ? s.name
              : format(new Date(s.startedAt), "EEE, MMM d");
            return (
              <Card
                key={s.id}
                className="p-4 bg-amber-500/5 border-amber-500/30 hover:border-amber-500/60 transition-colors cursor-pointer"
                onClick={() => setLocation(`/session/${s.id}`)}
              >
                <div className="flex justify-between items-center gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="font-black text-base uppercase tracking-tight">{name}</h3>
                    {cats.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {cats.slice(0, 3).map(cat => (
                          <Badge key={cat} variant="secondary" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                            {cat}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground font-medium">No exercises yet</p>
                    )}
                  </div>
                  <div className="shrink-0 flex items-center gap-1.5 bg-amber-500 text-black text-[11px] font-black uppercase tracking-widest rounded-lg px-3 py-2 hover:bg-amber-400 transition-colors">
                    <Play className="w-3 h-3 fill-current" />
                    Resume
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-lg font-bold uppercase tracking-wider text-muted-foreground">Quick Action</h2>
        <Link href="/session" className="block">
          <Button className="w-full h-16 text-lg font-black uppercase tracking-widest gap-2">
            <Plus className="w-6 h-6" />
            Start New Workout
          </Button>
        </Link>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold uppercase tracking-wider text-muted-foreground">Recent Sessions</h2>
        {recentSessions.length === 0 ? (
          <Card className="p-8 border-dashed flex flex-col items-center justify-center text-center gap-4 text-muted-foreground">
            <Activity className="w-12 h-12 opacity-20" />
            <p className="font-medium">No recent sessions.</p>
          </Card>
        ) : (
          recentSessions.map(s => {
            const cats = sessionCategories(s.exercises ?? []);
            return (
              <Card
                key={s.id}
                className="p-4 bg-card border-card-border hover:border-primary/40 transition-colors cursor-pointer"
                onClick={() => setLocation(`/session/${s.id}`)}
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="min-w-0 space-y-2">
                    <h3 className="font-black text-lg uppercase tracking-tight">
                      {format(new Date(s.startedAt), "EEE, MMM d")}
                    </h3>
                    {cats.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {cats.map(cat => (
                          <Badge key={cat} variant="secondary" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                            {cat}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground font-medium">No exercises logged</p>
                    )}
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-2">
                    <div className="text-xs font-bold text-primary uppercase tracking-wider">Done</div>
                    {s.totalDurationMinutes && (
                      <div className="text-sm font-black">{s.totalDurationMinutes}<span className="text-xs text-muted-foreground font-medium ml-0.5">min</span></div>
                    )}
                    <button
                      className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-primary hover:text-primary/70 transition-colors"
                      onClick={e => { e.stopPropagation(); handleRepeat(s.id); }}
                    >
                      <RotateCcw className="w-3 h-3" />
                      Repeat
                    </button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
