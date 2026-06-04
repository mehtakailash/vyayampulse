import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Home, Dumbbell, History, User, Activity } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import ExerciseLibrary from "./pages/ExerciseLibrary";
import ExerciseDetail from "./pages/ExerciseDetail";
import Workouts from "./pages/Workouts";
import WorkoutBuilder from "./pages/WorkoutBuilder";
import ActiveSession from "./pages/ActiveSession";
import SessionDetail from "./pages/SessionDetail";
import HistoryPage from "./pages/History";
import Profile from "./pages/Profile";

const queryClient = new QueryClient();

function Shell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isSession = location.startsWith("/session") && location !== "/session/history";

  if (isSession) {
    return <div className="min-h-[100dvh] bg-background text-foreground pb-safe">{children}</div>;
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground pb-[72px] md:pb-0 md:pl-[72px]">
      <nav className="fixed bottom-0 left-0 right-0 h-[72px] bg-card border-t border-border flex items-center justify-around px-4 md:w-[72px] md:right-auto md:top-0 md:h-full md:flex-col md:border-t-0 md:border-r z-50">
        <Link href="/" className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${location === "/" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <Home className="w-6 h-6" />
          <span className="text-[10px] font-medium uppercase tracking-wider">Home</span>
        </Link>
        <Link href="/exercises" className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${location.startsWith("/exercises") ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <Dumbbell className="w-6 h-6" />
          <span className="text-[10px] font-medium uppercase tracking-wider">Exercises</span>
        </Link>
        <Link href="/workouts" className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${location.startsWith("/workouts") ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <Activity className="w-6 h-6" />
          <span className="text-[10px] font-medium uppercase tracking-wider">Workouts</span>
        </Link>
        <Link href="/history" className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${location.startsWith("/history") ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <History className="w-6 h-6" />
          <span className="text-[10px] font-medium uppercase tracking-wider">History</span>
        </Link>
        <Link href="/profile" className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${location.startsWith("/profile") ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          <User className="w-6 h-6" />
          <span className="text-[10px] font-medium uppercase tracking-wider">Profile</span>
        </Link>
      </nav>
      <main className="w-full max-w-5xl mx-auto p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}

function Router() {
  return (
    <Shell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/exercises" component={ExerciseLibrary} />
        <Route path="/exercises/:id" component={ExerciseDetail} />
        <Route path="/workouts" component={Workouts} />
        <Route path="/workouts/:id" component={WorkoutBuilder} />
        <Route path="/session" component={ActiveSession} />
        <Route path="/session/:id" component={SessionDetail} />
        <Route path="/history" component={HistoryPage} />
        <Route path="/profile" component={Profile} />
        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
