import { useGetCurrentAuthUser } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Activity, Flame, Plus } from "lucide-react";

export default function Dashboard() {
  const { data: auth, isLoading } = useGetCurrentAuthUser();

  if (isLoading) {
    return <div className="animate-pulse space-y-4">
      <div className="h-32 bg-card rounded-lg" />
      <div className="h-64 bg-card rounded-lg" />
    </div>;
  }

  const isGuest = !auth?.user;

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
            <div className="text-2xl font-black">0</div>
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

      <div className="space-y-4">
        <h2 className="text-lg font-bold uppercase tracking-wider text-muted-foreground">Recent Sessions</h2>
        <Card className="p-8 border-dashed flex flex-col items-center justify-center text-center gap-4 text-muted-foreground">
          <Activity className="w-12 h-12 opacity-20" />
          <p className="font-medium">No recent sessions.</p>
        </Card>
      </div>
    </div>
  );
}
