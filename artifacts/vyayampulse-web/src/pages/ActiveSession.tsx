import { useCreateSession, getGetSessionQueryKey, getListSessionsQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function ActiveSession() {
  const [, setLocation] = useLocation();
  const createSession = useCreateSession();
  const queryClient = useQueryClient();

  const handleStartEmpty = () => {
    createSession.mutate({ data: { name: "Empty Session" } }, {
      onSuccess: (session) => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        setLocation(`/session/${session.id}`);
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col items-center justify-center min-h-[70vh]">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-black uppercase tracking-tight text-white">Start Session</h1>
        <p className="text-muted-foreground font-medium">Ready to crush it?</p>
      </div>
      
      <Button 
        onClick={handleStartEmpty} 
        disabled={createSession.isPending}
        className="w-full max-w-sm h-16 text-lg font-black uppercase tracking-widest gap-2"
      >
        <Plus className="w-6 h-6" />
        {createSession.isPending ? "Starting..." : "Start Empty Session"}
      </Button>
    </div>
  );
}