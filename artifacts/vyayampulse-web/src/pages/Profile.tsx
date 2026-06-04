import { useGetCurrentAuthUser } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useWeightUnit } from "@/hooks/useWeightUnit";

export default function Profile() {
  const { data: auth } = useGetCurrentAuthUser();
  const { unit, toggle } = useWeightUnit();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight uppercase">Profile</h1>

      {!auth?.user ? (
        <div className="bg-card border border-card-border rounded-lg p-6 flex flex-col items-center text-center space-y-4">
          <h2 className="text-2xl font-black uppercase">Guest Mode</h2>
          <p className="text-muted-foreground">Sign in to save workouts across devices.</p>
          <Button className="font-bold uppercase tracking-wider" onClick={() => window.location.href = '/api/login'}>
            Login
          </Button>
        </div>
      ) : (
        <div className="bg-card border border-card-border p-6 rounded-lg text-center space-y-4">
          {auth.user.profileImage && (
            <img src={auth.user.profileImage} alt="Profile" className="w-24 h-24 rounded-full mx-auto border-2 border-primary" />
          )}
          <div>
            <h2 className="text-2xl font-bold uppercase">{auth.user.displayName || auth.user.username}</h2>
            <p className="text-muted-foreground font-medium">@{auth.user.username}</p>
          </div>
          <Button variant="destructive" className="font-bold uppercase tracking-wider" onClick={() => window.location.href = '/api/logout'}>
            Sign Out
          </Button>
        </div>
      )}

      {/* Preferences */}
      <div className="bg-card border border-card-border rounded-lg p-6 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-tight">Preferences</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-bold uppercase text-sm tracking-wider">Weight Unit</p>
            <p className="text-xs text-muted-foreground mt-0.5">Used in session logs and exercise defaults</p>
          </div>
          <button
            onClick={toggle}
            className="flex items-center rounded-full border border-border overflow-hidden font-black text-xs uppercase tracking-widest"
          >
            <span className={`px-4 py-2 transition-colors ${unit === "kg" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              KG
            </span>
            <span className={`px-4 py-2 transition-colors ${unit === "lbs" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              LBS
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
