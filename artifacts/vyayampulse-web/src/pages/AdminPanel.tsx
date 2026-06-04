import { useGetCurrentAuthUser, useListAdminUsers, useMakeUserAdmin, useRevokeUserAdmin, useGetAdminStats } from "@workspace/api-client-react";
import { ShieldCheck, Shield, Loader2, Users, TrendingUp, UserPlus } from "lucide-react";
import { Link } from "wouter";

function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: number | undefined;
  sublabel: string;
  icon: React.ElementType;
  accent?: boolean;
}) {
  return (
    <div className={`bg-card border rounded-xl p-5 flex flex-col gap-3 ${accent ? "border-primary/40" : "border-border"}`}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</span>
        <Icon className={`w-4 h-4 ${accent ? "text-primary" : "text-muted-foreground"}`} />
      </div>
      <div>
        {value === undefined ? (
          <div className="h-8 w-12 bg-muted animate-pulse rounded" />
        ) : (
          <span className={`text-3xl font-black tabular-nums ${accent ? "text-primary" : "text-foreground"}`}>{value.toLocaleString()}</span>
        )}
        <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const { data: auth } = useGetCurrentAuthUser();
  const { data: users, isLoading: usersLoading } = useListAdminUsers();
  const { data: stats } = useGetAdminStats();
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
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-black tracking-tight uppercase">Admin Panel</h1>
      </div>

      {/* User list */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <Users className="w-3.5 h-3.5" /> All Users
          {usersLoading && <Loader2 className="w-3 h-3 animate-spin" />}
        </h2>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          {usersLoading ? (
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
      </section>

      <p className="text-xs text-muted-foreground">
        Admins can promote or revoke other users. You cannot revoke your own admin status.
      </p>

      {/* Active Users */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5" /> Active Users
        </h2>
        <p className="text-xs text-muted-foreground -mt-1">Distinct users who logged a workout session</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Daily" value={stats?.activeUsers.daily} sublabel="Last 24 h" icon={TrendingUp} accent />
          <StatCard label="Weekly" value={stats?.activeUsers.weekly} sublabel="Last 7 days" icon={TrendingUp} />
          <StatCard label="Monthly" value={stats?.activeUsers.monthly} sublabel="Last 30 days" icon={TrendingUp} />
          <StatCard label="Yearly" value={stats?.activeUsers.yearly} sublabel="Last 365 days" icon={TrendingUp} />
        </div>
      </section>

      {/* New Sign-ups */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <UserPlus className="w-3.5 h-3.5" /> New Sign-ups
        </h2>
        <p className="text-xs text-muted-foreground -mt-1">
          New accounts created &nbsp;·&nbsp; Total: <span className="font-bold text-foreground">{stats?.totalUsers ?? "—"}</span>
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Today" value={stats?.newUsers.daily} sublabel="Last 24 h" icon={UserPlus} accent />
          <StatCard label="This Week" value={stats?.newUsers.weekly} sublabel="Last 7 days" icon={UserPlus} />
          <StatCard label="This Month" value={stats?.newUsers.monthly} sublabel="Last 30 days" icon={UserPlus} />
          <StatCard label="This Year" value={stats?.newUsers.yearly} sublabel="Last 365 days" icon={UserPlus} />
        </div>
      </section>
    </div>
  );
}
