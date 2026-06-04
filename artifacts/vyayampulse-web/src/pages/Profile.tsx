import { useGetCurrentAuthUser } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

export default function Profile() {
  const { data: auth } = useGetCurrentAuthUser();

  if (!auth?.user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-4">
        <h2 className="text-2xl font-black uppercase">Guest Mode</h2>
        <p className="text-muted-foreground">Sign in to save workouts.</p>
        <Button className="font-bold uppercase tracking-wider" onClick={() => window.location.href = '/api/login'}>
          Login
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight uppercase">Profile</h1>
      
      <div className="bg-card border-card-border p-6 rounded-lg text-center">
        {auth.user.profileImage && (
          <img src={auth.user.profileImage} alt="Profile" className="w-24 h-24 rounded-full mx-auto mb-4 border-2 border-primary" />
        )}
        <h2 className="text-2xl font-bold uppercase">{auth.user.displayName || auth.user.username}</h2>
        <p className="text-muted-foreground font-medium mb-6">@{auth.user.username}</p>
        
        <Button variant="destructive" className="font-bold uppercase tracking-wider" onClick={() => window.location.href = '/api/logout'}>
          Sign Out
        </Button>
      </div>
    </div>
  );
}