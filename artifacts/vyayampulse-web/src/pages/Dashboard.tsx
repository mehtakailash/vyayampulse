import { useGetCurrentAuthUser, useListSessions } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Activity, Flame, Plus } from "lucide-react";
import { format } from "date-fns";

function sessionCategories(exercises: { exercise: { categoryName?: string | null } }[]) {
  const seen = new Set<string>();
  return exercises
    .map(e => e.exercise.categoryName)
    .filter((c): c is string => !!c && !seen.has(c) && !!seen.add(c));
}

export default function Dashboard() {
  const { data: auth, isLoading } = useGetCurrentAuthUser();
  const { data: sessions } = useListSessions();

  if (isLoading) {
    return <div className="animate-pulse space-y-4">
      <div className="h-32 bg-card rounded-lg" />
      <div className="h-64 bg-card rounded-lg" />
    </div>;
  }

  const isGuest = !auth?.user;
  const recentSessions = sessions?.slice(0, 5) ?? [];
  const completedSessions = sessions?.filter(s => s.completedAt) ?? [];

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

      <div className="space-y-4">
        <h2 className="text-lg font-bold uppercase tracking-wider text-muted-foreground">Quick Action</h2>
        <Link href="/session" className="block">
          <Button className="w-full h-16 text-lg font-black uppercase tracking-widest gap-2">
            <Plus className="w-6 h-6" />
            Start Empty Session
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
              <Link key={s.id} href={`/session/${s.id}`}>
                <Card className="p-4 bg-card border-card-border hover:border-primary/40 transition-colors cursor-pointer">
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
                    <div className="text-right shrink-0">
                      {s.completedAt ? (
                        <>
                          <div className="text-xs font-bold text-primary uppercase tracking-wider">Done</div>
                          {s.totalDurationMinutes && (
                            <div className="text-sm font-black">{s.totalDurationMinutes}<span className="text-xs text-muted-foreground font-medium ml-0.5">min</span></div>
                          )}
                        </>
                      ) : (
                        <div className="text-xs font-bold text-yellow-500 uppercase tracking-wider">Active</div>
                      )}
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
