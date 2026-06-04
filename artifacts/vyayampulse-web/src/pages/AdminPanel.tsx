import { useGetCurrentAuthUser, useListAdminUsers, useMakeUserAdmin, useRevokeUserAdmin } from "@workspace/api-client-react";
import { ShieldCheck, Shield, Loader2 } from "lucide-react";
import { Link } from "wouter";

export default function AdminPanel() {
  const { data: auth } = useGetCurrentAuthUser();
  const { data: users, isLoading } = useListAdminUsers();
  const makeAdmin = useMakeUserAdmin();
  const revokeAdmin = useRevokeUserAdmin();

  if (!auth?.user?.isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center gap-4">
        <ShieldCheck className="w-12 h-12 text-muted-foreground" />
        <h2 className="text-2xl font-black uppercase tracking-tight">Access Denied</h2>
        <p className="text-muted-foreground text-sm">You need admin privileges to view this page.</p>
        <Link href="/" className="text-primary text-sm font-bold uppercase tracking-wider hover:underline">
          ← Go Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-black tracking-tight uppercase">Admin Panel</h1>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-bold text-sm uppercase tracking-widest text-muted-foreground">Users</h2>
          {isLoading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-muted-foreground text-sm">Loading users…</div>
        ) : !users?.length ? (
          <div className="p-10 text-center text-muted-foreground text-sm">No users found.</div>
        ) : (
          <div className="divide-y divide-border">
            {users.map((u) => {
              const isMe = u.id === auth.user!.id;
              const busy =
                (makeAdmin.isPending && (makeAdmin.variables as any)?.userId === u.id) ||
                (revokeAdmin.isPending && (revokeAdmin.variables as any)?.userId === u.id);

              return (
                <div key={u.id} className="flex items-center justify-between px-5 py-4 gap-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    {u.isAdmin ? (
                      <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                    ) : (
                      <Shield className="w-4 h-4 text-muted-foreground shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold uppercase text-sm truncate">{u.username}</span>
                        {isMe && (
                          <span className="text-[10px] font-black text-primary uppercase tracking-widest border border-primary/40 rounded px-1.5 py-0.5 leading-none">
                            YOU
                          </span>
                        )}
                        {u.isAdmin && (
                          <span className="text-[10px] font-black text-primary uppercase tracking-widest">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{u.displayName}</p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {u.isAdmin ? (
                      <button
                        className="text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive transition-colors disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg border border-border hover:border-destructive/40"
                        disabled={isMe || busy}
                        title={isMe ? "Cannot revoke your own admin" : "Revoke admin"}
                        onClick={() => revokeAdmin.mutate({ userId: u.id })}
                      >
                        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : "Revoke Admin"}
                      </button>
                    ) : (
                      <button
                        className="text-xs font-bold uppercase tracking-wider bg-primary text-primary-foreground px-3 py-1.5 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        disabled={busy}
                        onClick={() => makeAdmin.mutate({ userId: u.id })}
                      >
                        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : "Make Admin"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Admins can promote or revoke other users. You cannot revoke your own admin status.
      </p>
    </div>
  );
}
