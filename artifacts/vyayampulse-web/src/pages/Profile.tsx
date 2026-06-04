import { useState } from "react";
import { useGetCurrentAuthUser, useUpdateUserProfile } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useWeightUnit } from "@/hooks/useWeightUnit";
import { Pencil, Check, X } from "lucide-react";

export default function Profile() {
  const { data: auth } = useGetCurrentAuthUser();
  const { unit, toggle } = useWeightUnit();
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const updateProfile = useUpdateUserProfile({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(["getCurrentAuthUser"], data);
        queryClient.invalidateQueries({ queryKey: ["getCurrentAuthUser"] });
        setEditing(false);
        setError(null);
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.detail ?? err?.message ?? "Something went wrong";
        setError(msg);
      },
    },
  });

  function startEdit() {
    setUsername(auth?.user?.username ?? "");
    setDisplayName(auth?.user?.displayName ?? "");
    setError(null);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setError(null);
  }

  function save() {
    const u = username.trim();
    const d = displayName.trim();
    if (!u) return;
    updateProfile.mutate({
      data: {
        username: u !== auth?.user?.username ? u : null,
        displayName: d !== auth?.user?.displayName ? d : null,
      },
    });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight uppercase">Profile</h1>

      {!auth?.user ? (
        <div className="bg-card border border-border rounded-xl p-8 flex flex-col items-center text-center gap-4">
          <h2 className="text-2xl font-black uppercase">Guest Mode</h2>
          <p className="text-muted-foreground text-sm">Sign in to save workouts across devices.</p>
          <Button className="font-bold uppercase tracking-wider" onClick={() => window.location.href = "/api/login"}>
            Login
          </Button>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl p-6 space-y-5">
          {/* Avatar + info */}
          <div className="flex items-center gap-4">
            {auth.user.profileImage ? (
              <img src={auth.user.profileImage} alt="Profile" className="w-16 h-16 rounded-full border-2 border-primary shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-muted border border-border flex items-center justify-center shrink-0">
                <span className="text-2xl font-black text-muted-foreground uppercase">
                  {(auth.user.username[0] ?? "?").toUpperCase()}
                </span>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xl font-black uppercase truncate">{auth.user.displayName}</p>
              <p className="text-sm text-muted-foreground font-medium">@{auth.user.username}</p>
              {auth.user.isAdmin && (
                <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-black text-primary uppercase tracking-widest border border-primary/40 rounded px-1.5 py-0.5">
                  ADMIN
                </span>
              )}
            </div>
            {!editing && (
              <button
                onClick={startEdit}
                className="ml-auto p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                title="Edit profile"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Edit form */}
          {editing && (
            <div className="space-y-3 border-t border-border pt-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Display Name</label>
                <input
                  className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                  placeholder="Your display name"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Username</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
                  <input
                    className="w-full bg-muted border border-border rounded-lg pl-7 pr-3 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
                    maxLength={30}
                    placeholder="username"
                  />
                </div>
                <p className="text-xs text-muted-foreground">3–30 chars, letters, numbers, _ or -</p>
              </div>

              {error && (
                <p className="text-xs font-bold text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  className="flex-1 font-bold uppercase tracking-wider"
                  onClick={save}
                  disabled={updateProfile.isPending || !username.trim()}
                >
                  {updateProfile.isPending ? (
                    <span className="flex items-center gap-2">
                      <span className="w-3 h-3 border-2 border-primary-foreground/40 border-t-primary-foreground rounded-full animate-spin" />
                      Saving…
                    </span>
                  ) : (
                    <span className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Save</span>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="font-bold uppercase tracking-wider text-muted-foreground"
                  onClick={cancelEdit}
                  disabled={updateProfile.isPending}
                >
                  <X className="w-3.5 h-3.5 mr-1" /> Cancel
                </Button>
              </div>
            </div>
          )}

          {!editing && (
            <div className="border-t border-border pt-4">
              <Button
                variant="destructive"
                size="sm"
                className="font-bold uppercase tracking-wider w-full"
                onClick={() => window.location.href = "/api/logout"}
              >
                Sign Out
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Preferences */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Preferences</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-bold uppercase text-sm tracking-wider">Weight Unit</p>
            <p className="text-xs text-muted-foreground mt-0.5">Used in session logs and exercise defaults</p>
          </div>
          <button
            onClick={toggle}
            className="flex items-center rounded-full border border-border overflow-hidden font-black text-xs uppercase tracking-widest"
          >
            <span className={`px-4 py-2 transition-colors ${unit === "kg" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>KG</span>
            <span className={`px-4 py-2 transition-colors ${unit === "lbs" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>LBS</span>
          </button>
        </div>
      </div>
    </div>
  );
}
