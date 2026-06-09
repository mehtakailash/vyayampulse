import { useListSessions } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { Play } from "lucide-react";
import { format } from "date-fns";

export function ActiveWorkoutBanner() {
  const [location] = useLocation();
  const { data: sessions } = useListSessions();

  if (location.startsWith("/session/")) return null;

  const activeSessions = (sessions ?? []).filter(s => !s.completedAt);
  if (activeSessions.length === 0) return null;

  const latest = activeSessions[activeSessions.length - 1];
  const name =
    latest.name && latest.name !== "Empty Session"
      ? latest.name
      : format(new Date(latest.startedAt), "EEE, MMM d");

  return (
    <Link href={`/session/${latest.id}`}>
      <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 mb-4 hover:bg-amber-500/15 transition-colors cursor-pointer group">
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-0.5">
            Active Workout
            {activeSessions.length > 1 && (
              <span className="ml-1 text-amber-400/60">({activeSessions.length})</span>
            )}
          </p>
          <p className="text-sm font-bold text-foreground truncate">{name}</p>
        </div>
        <div className="shrink-0 flex items-center gap-1.5 bg-amber-500 text-black text-[11px] font-black uppercase tracking-widest rounded-lg px-3 py-1.5 group-hover:bg-amber-400 transition-colors">
          <Play className="w-3 h-3 fill-current" />
          Resume
        </div>
      </div>
    </Link>
  );
}
