import { useState, useMemo } from "react";
import {
  useGetCurrentAuthUser, useListAdminUsers, useMakeUserAdmin,
  useRevokeUserAdmin, useGetAdminStats, useListAdminGuestUsers,
} from "@workspace/api-client-react";
import { ShieldCheck, Loader2, Users, TrendingUp, UserPlus, ChevronDown, ChevronUp, Search, X, Dumbbell, Ghost, UserCheck } from "lucide-react";
import { Link } from "wouter";
import type { AdminUser, GuestUser } from "@workspace/api-client-react";

const PAGE_SIZE = 20;

function StatCard({
  label, value, sublabel, icon: Icon, accent = false,
}: {
  label: string; value: number | undefined; sublabel: string;
  icon: React.ElementType; accent?: boolean;
}) {
  return (
    <div className={`bg-card border rounded-xl p-5 flex flex-col gap-3 ${accent ? "border-primary/40" : "border-border"}`}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</span>
        <Icon className={`w-4 h-4 ${accent ? "text-primary" : "text-muted-foreground"}`} />
      </div>
      <div>
        {value === undefined
          ? <div className="h-8 w-12 bg-muted animate-pulse rounded" />
          : <span className={`text-3xl font-black tabular-nums ${accent ? "text-primary" : "text-foreground"}`}>{value.toLocaleString()}</span>
        }
        <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>
      </div>
    </div>
  );
}

function UserRow({
  u, isMe, makeAdmin, revokeAdmin,
}: {
  u: AdminUser; isMe: boolean;
  makeAdmin: ReturnType<typeof useMakeUserAdmin>;
  revokeAdmin: ReturnType<typeof useRevokeUserAdmin>;
}) {
  const busy =
    (makeAdmin.isPending && (makeAdmin.variables as any)?.userId === u.id) ||
    (revokeAdmin.isPending && (revokeAdmin.variables as any)?.userId === u.id);

  return (
    <div className="flex items-center justify-between px-5 py-3.5 gap-4 hover:bg-muted/30 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-7 h-7 rounded-full bg-muted border border-border flex items-center justify-center shrink-0">
          <span className="text-xs font-black text-muted-foreground uppercase">
            {(u.username?.[0] ?? "?").toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm truncate">{u.username}</span>
            {isMe && (
              <span className="text-[9px] font-black text-primary uppercase tracking-widest border border-primary/40 rounded px-1.5 py-0.5 leading-none">
                YOU
              </span>
            )}
            {u.isAdmin && (
              <span className="text-[9px] font-black text-primary uppercase tracking-widest">ADMIN</span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <p className="text-xs text-muted-foreground truncate">{u.displayName}</p>
            <span className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
              <Dumbbell className="w-3 h-3" />
              {u.sessionCount} workout{u.sessionCount !== 1 ? "s" : ""}
            </span>
          </div>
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
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : "Revoke"}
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
}

function GuestUserRow({ g }: { g: GuestUser }) {
  const shortId = g.guestId.replace("guest_", "").slice(0, 10);
  const lastSeen = new Date(g.lastSeen + (g.lastSeen.endsWith("Z") ? "" : "Z"));
  const daysAgo = Math.floor((Date.now() - lastSeen.getTime()) / 86_400_000);
  const lastSeenLabel = daysAgo === 0 ? "Today" : daysAgo === 1 ? "Yesterday" : `${daysAgo}d ago`;
  return (
    <div className="flex items-center justify-between px-5 py-3.5 gap-4 hover:bg-muted/30 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-7 h-7 rounded-full bg-muted border border-border flex items-center justify-center shrink-0">
          <Ghost className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm font-mono text-muted-foreground">…{shortId}</span>
            <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest border border-border rounded px-1.5 py-0.5 leading-none">
              Guest
            </span>
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-xs text-muted-foreground">Last seen {lastSeenLabel}</span>
            <span className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
              <Dumbbell className="w-3 h-3" />
              {g.sessionCount} workout{g.sessionCount !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function CollapsibleSection({
  title, icon: Icon, count, defaultOpen = false, children,
}: {
  title: string; icon: React.ElementType; count: number;
  defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-muted-foreground" />
          <span className="font-black text-sm uppercase tracking-wider">{title}</span>
          <span className="text-xs font-bold text-muted-foreground bg-muted rounded-full px-2 py-0.5">{count}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && <div className="divide-y divide-border border-t border-border">{children}</div>}
    </div>
  );
}

export default function AdminPanel() {
  const { data: auth } = useGetCurrentAuthUser();
  const { data: users, isLoading: usersLoading } = useListAdminUsers();
  const { data: guestUsers, isLoading: guestsLoading } = useListAdminGuestUsers();
  const { data: stats } = useGetAdminStats();
  const makeAdmin = useMakeUserAdmin();
  const revokeAdmin = useRevokeUserAdmin();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const myId = auth?.user?.id;

  // Split & sort all users alphabetically by username
  const { me, otherUsers } = useMemo(() => {
    if (!users) return { me: null, otherUsers: [] };
    const sorted = [...users].sort((a, b) =>
      (a.username ?? "").localeCompare(b.username ?? "", undefined, { sensitivity: "base" })
    );
    return {
      me: sorted.find((u) => u.id === myId) ?? null,
      otherUsers: sorted.filter((u) => u.id !== myId),
    };
  }, [users, myId]);

  // Search + paginate all other users
  const filteredRegular = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return otherUsers;
    return otherUsers.filter(
      (u) =>
        u.username?.toLowerCase().includes(q) ||
        u.displayName?.toLowerCase().includes(q)
    );
  }, [otherUsers, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRegular.length / PAGE_SIZE));
  const pagedRegular = filteredRegular.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset to page 1 when search changes
  function handleSearch(v: string) {
    setSearch(v);
    setPage(1);
  }

  if (!auth?.user?.isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center gap-4">
        <ShieldCheck className="w-12 h-12 text-muted-foreground" />
        <h2 className="text-2xl font-black uppercase tracking-tight">Access Denied</h2>
        <p className="text-muted-foreground text-sm">You need admin privileges to view this page.</p>
        <Link href="/" className="text-primary text-sm font-bold uppercase tracking-wider hover:underline">← Go Home</Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-black tracking-tight uppercase">Admin Panel</h1>
      </div>

      {/* ── Total User Counts ─────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <UserCheck className="w-3.5 h-3.5" /> All-Time Totals
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-card border border-primary/40 rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Registered Users</span>
              <Users className="w-4 h-4 text-primary" />
            </div>
            <div>
              {stats === undefined
                ? <div className="h-10 w-16 bg-muted animate-pulse rounded" />
                : <span className="text-4xl font-black tabular-nums text-primary">{stats.totalUsers.toLocaleString()}</span>
              }
              <p className="text-xs text-muted-foreground mt-1">Unique accounts created</p>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Guest Visitors</span>
              <Ghost className="w-4 h-4 text-muted-foreground" />
            </div>
            <div>
              {stats === undefined
                ? <div className="h-10 w-16 bg-muted animate-pulse rounded" />
                : <span className="text-4xl font-black tabular-nums text-foreground">{stats.totalGuests.toLocaleString()}</span>
              }
              <p className="text-xs text-muted-foreground mt-1">Unique visitors without an account</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── All Users ─────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <Users className="w-3.5 h-3.5" /> All Users
          {usersLoading && <Loader2 className="w-3 h-3 animate-spin" />}
        </h2>

        {/* Diagnostic: raw API breakdown — helps debug prod issues */}
        {!usersLoading && users && (
          <p className="text-[11px] text-muted-foreground font-mono bg-muted/40 border border-border rounded px-3 py-1.5">
            <strong>{users.length}</strong> registered user{users.length !== 1 ? "s" : ""} total
            {" · "}<strong>{users.filter(u => u.isAdmin).length}</strong> admin{users.filter(u => u.isAdmin).length !== 1 ? "s" : ""}
            {" · "}<strong>{users.filter(u => !u.isAdmin).length}</strong> regular
          </p>
        )}

        <div className="space-y-2">
          {/* You — always visible */}
          {me && (
            <div className="bg-card border border-primary/30 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-primary/5 border-b border-primary/20">
                <span className="text-[10px] font-black uppercase tracking-widest text-primary">You</span>
              </div>
              <UserRow u={me} isMe={true} makeAdmin={makeAdmin} revokeAdmin={revokeAdmin} />
            </div>
          )}

            {/* All Other Users — collapsible, with search + pagination */}
          {!usersLoading && (
            <CollapsibleSection
              title="Other Users"
              icon={Users}
              count={otherUsers.length}
              defaultOpen={true}
            >
              {/* Search bar */}
              <div className="px-4 py-3 border-b border-border">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <input
                    className="w-full bg-muted border border-border rounded-lg pl-9 pr-8 py-2 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="Search by username or name…"
                    value={search}
                    onChange={(e) => handleSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => handleSearch("")}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* User rows */}
              {pagedRegular.length === 0 ? (
                <p className="px-5 py-4 text-xs text-muted-foreground">
                  {search ? "No users match your search." : "No regular users yet."}
                </p>
              ) : (
                pagedRegular.map((u) => (
                  <UserRow key={u.id} u={u} isMe={false} makeAdmin={makeAdmin} revokeAdmin={revokeAdmin} />
                ))
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-5 py-3 border-t border-border flex items-center justify-between gap-4">
                  <span className="text-xs text-muted-foreground">
                    {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredRegular.length)} of {filteredRegular.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider border border-border rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors"
                      disabled={page === 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Prev
                    </button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                      const n = totalPages <= 7 ? i + 1 : page <= 4 ? i + 1 : page >= totalPages - 3 ? totalPages - 6 + i : page - 3 + i;
                      return (
                        <button
                          key={n}
                          className={`w-8 h-8 text-xs font-bold rounded-lg transition-colors ${n === page ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted text-muted-foreground"}`}
                          onClick={() => setPage(n)}
                        >
                          {n}
                        </button>
                      );
                    })}
                    <button
                      className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider border border-border rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted transition-colors"
                      disabled={page === totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </CollapsibleSection>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Admins can promote or revoke other users. You cannot revoke your own admin status.
        </p>
      </section>

      {/* ── Guest Users ───────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <Ghost className="w-3.5 h-3.5" /> Guest Users
          {guestsLoading && <Loader2 className="w-3 h-3 animate-spin" />}
        </h2>
        <p className="text-xs text-muted-foreground -mt-1">Visitors who used the app without signing in</p>

        {!guestsLoading && (
          <CollapsibleSection
            title="Guest Visitors"
            icon={Ghost}
            count={guestUsers?.length ?? 0}
            defaultOpen={true}
          >
            {!guestUsers || guestUsers.length === 0 ? (
              <p className="px-5 py-4 text-xs text-muted-foreground">No guest sessions yet.</p>
            ) : (
              guestUsers.map((g) => <GuestUserRow key={g.guestId} g={g} />)
            )}
          </CollapsibleSection>
        )}
      </section>

      {/* ── Online Now ────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" /> Online Now
        </h2>
        <div className="bg-card border border-emerald-500/30 rounded-xl p-5 flex items-center gap-5">
          {stats === undefined ? (
            <div className="h-12 w-16 bg-muted animate-pulse rounded" />
          ) : (
            <span className="text-5xl font-black tabular-nums text-emerald-400">{stats.onlineNow}</span>
          )}
          <div>
            <p className="font-bold uppercase text-sm tracking-wider">Active right now</p>
            <p className="text-xs text-muted-foreground mt-0.5">Users who made a request in the last 15 minutes</p>
          </div>
        </div>
      </section>

      {/* ── Active Users ──────────────────────────── */}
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

      {/* ── New Sign-ups ──────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <UserPlus className="w-3.5 h-3.5" /> New Sign-ups
        </h2>
        <p className="text-xs text-muted-foreground -mt-1">
          New accounts created &nbsp;·&nbsp; Total:{" "}
          <span className="font-bold text-foreground">{stats?.totalUsers ?? "—"}</span>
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
