import { useGetCurrentAuthUser, useListSessions } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { format } from "date-fns";

export default function HistoryPage() {
  const { data: auth } = useGetCurrentAuthUser();
  const { data: sessions, isLoading } = useListSessions();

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
      
      <div className="space-y-4">
        {isLoading ? (
          [1,2,3].map(i => <div key={i} className="h-24 bg-card rounded-lg animate-pulse" />)
        ) : sessions?.length ? (
          sessions.map(s => (
            <Card key={s.id} className="p-4 bg-card border-card-border">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-lg uppercase">{s.name}</h3>
                  <div className="text-sm text-muted-foreground mt-1 font-medium">
                    {format(new Date(s.startedAt), "MMM d, yyyy 'at' h:mm a")}
                  </div>
                </div>
                {s.completedAt && (
                  <div className="text-right">
                    <div className="text-sm font-bold text-primary uppercase">Completed</div>
                    <div className="text-xs text-muted-foreground">{s.totalDurationMinutes} min</div>
                  </div>
                )}
              </div>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground font-medium">
            No history yet. Get to work!
          </div>
        )}
      </div>
    </div>
  );
}
