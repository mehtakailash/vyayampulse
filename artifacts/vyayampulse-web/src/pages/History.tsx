import { useGetCurrentAuthUser, useListSessions, useRepeatSession, getListSessionsQueryKey, getGetSessionQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link, useLocation } from "wouter";
import { RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

function sessionCategories(exercises: { exercise: { categoryName?: string | null } }[]) {
  const seen = new Set<string>();
  return exercises
    .map(e => e.exercise.categoryName)
    .filter((c): c is string => !!c && !seen.has(c) && !!seen.add(c));
}

export default function HistoryPage() {
  const { data: auth } = useGetCurrentAuthUser();
  const { data: sessions, isLoading } = useListSessions();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const repeatSession = useRepeatSession();

  const handleRepeat = (id: string) => {
    repeatSession.mutate({ id }, {
      onSuccess: (newSession) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(newSession.id) });
        setLocation(`/session/${newSession.id}`);
      },
    });
  };

  if (!auth?.user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-4">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
          <span className="text-2xl">🔒</span>
        </div>
        <h2 className="text-2xl font-black uppercase">Sign in to track progress</h2>
        <p className="text-muted-foreground max-w-sm">
          Guest sessions are not saved permanently. Sign in to keep your history.
        </p>
        <Button className="mt-4 font-bold uppercase tracking-wider" onClick={() => window.location.href = '/api/login'}>
          Login with Replit
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight uppercase">History</h1>

      <div className="space-y-3">
        {isLoading ? (
          [1, 2, 3].map(i => <div key={i} className="h-24 bg-card rounded-lg animate-pulse" />)
        ) : sessions?.length ? (
          sessions.map(s => {
            const cats = sessionCategories(s.exercises ?? []);
            return (
              <Card
                key={s.id}
                className="p-4 bg-card border-card-border hover:border-primary/40 transition-colors cursor-pointer"
                onClick={() => setLocation(`/session/${s.id}`)}
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="min-w-0 space-y-2">
                    <h3 className="font-black text-xl uppercase tracking-tight">
                      {(!s.name || s.name === "Empty Session")
                        ? format(new Date(s.startedAt), "EEE, MMM d")
                        : s.name}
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
                    {s.completedAt ? (
                      <>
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
                      </>
                    ) : (
                      <div className="text-xs font-bold text-yellow-500 uppercase tracking-wider">Active</div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        ) : (
          <div className="text-center py-12 text-muted-foreground font-medium">
            No history yet. Get to work!
          </div>
        )}
      </div>
    </div>
  );
}
