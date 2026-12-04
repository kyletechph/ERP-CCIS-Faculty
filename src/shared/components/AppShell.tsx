import { useEffect, useRef, useState, type FormEvent } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell, BookOpen, Briefcase, CalendarDays, CalendarRange, ChevronDown, ClipboardCheck, ClipboardList, GraduationCap,
  Inbox, LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck, Users, X, type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../auth/AuthProvider";
import { useAsync, useCurrentTerm } from "../lib/hooks";
import { must, supabase } from "../lib/supabase";
import { ago, employmentLabel } from "../lib/format";
import type { NotificationRow } from "../types";
import { Avatar, Badge, cx } from "./ui";

interface Item { to: string; label: string; icon: LucideIcon; end?: boolean }

const FACULTY_NAV: Item[] = [
  { to: "/faculty", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/faculty/schedule", label: "My Schedule", icon: CalendarDays },
  { to: "/faculty/classes", label: "Assigned Classes", icon: BookOpen },
  { to: "/faculty/gradebook", label: "Gradebook", icon: GraduationCap },
  { to: "/faculty/calendar", label: "Academic Calendar", icon: CalendarRange },
  { to: "/faculty/requests", label: "Request-status Center", icon: ClipboardList },
  { to: "/faculty/settings", label: "Account Settings", icon: Settings },
];
const SECRETARY_NAV: Item[] = [
  { to: "/secretary", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/secretary/directory", label: "Faculty directory", icon: Users },
  { to: "/secretary/loads", label: "Teaching loads", icon: Briefcase },
  { to: "/secretary/grades", label: "Grade monitoring", icon: ClipboardCheck },
  { to: "/secretary/notices", label: "Absence & notices", icon: Inbox },
  { to: "/secretary/calendar", label: "Academic calendar", icon: CalendarRange },
  { to: "/secretary/accounts", label: "Role approvals", icon: ShieldCheck },
  { to: "/secretary/settings", label: "Settings", icon: Settings },
];

export default function AppShell() {
  const { profile, signOut } = useAuth();
  const nav = useNavigate();
  const { data: term } = useCurrentTerm();
  const [q, setQ] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  if (!profile) return null;
  const isSec = profile.role === "secretary";
  const items = isSec ? SECRETARY_NAV : FACULTY_NAV;

  function search(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    nav(`${isSec ? "/secretary/directory" : "/faculty/classes"}?q=${encodeURIComponent(q.trim())}`);
  }

  const navContent = (onPick?: () => void) => (
    <>
      <nav className="space-y-1">
        {isSec && <p className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400">WORKSPACE</p>}
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onPick}
            className={({ isActive }) => cx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
              isActive ? "bg-brand-50 text-brand-600" : "text-slate-600 hover:bg-slate-50")}>
            <Icon className="h-4 w-4" />{label}
          </NavLink>
        ))}
      </nav>
      <div>
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-[10px] font-semibold tracking-wider text-slate-400">CURRENT TERM</p>
          <p className="mt-1 text-sm font-semibold text-ink">{term?.academic_year ?? "—"}</p>
          <p className="mt-0.5 flex items-center justify-between text-xs text-slate-500">{term?.semester ?? "No active term"}{term && <span className="text-emerald-600">Open</span>}</p>
        </div>
        <p className="mt-3 px-1 text-[11px] text-slate-400">EduFlow v2.4 · {isSec ? "CCIS" : "Faculty Portal"}</p>
      </div>
    </>
  );

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-5">
        <button type="button" onClick={() => setMobileNav(true)} aria-label="Open navigation menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex shrink-0 items-center gap-3 md:w-60">
          <img src="/ccis-logo.png" alt="NWSSU CCIS" className="h-9 w-9 rounded-md sm:h-10 sm:w-10" />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-ink">NWSSU CCIS</p>
            <p className="hidden items-center gap-1.5 text-[11px] text-slate-500 sm:flex">EduFlow Academic System <Badge tone="blue">{isSec ? "Secretary & Dean" : "Faculty Portal"}</Badge></p>
          </div>
        </div>
        <form onSubmit={search} className="mx-auto hidden w-full max-w-md md:block">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" placeholder={isSec ? "Search faculty, section, or subject…" : "Search student, section, or subject…"} />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-3">
          <NotificationBell userId={profile.id} />
          <UserMenu onSignOut={async () => { await signOut(); nav("/login"); }} />
        </div>
      </header>

      {mobileNav && (
        <div className="fixed inset-0 z-50 flex md:hidden" onMouseDown={(e) => e.target === e.currentTarget && setMobileNav(false)}>
          <div className="fixed inset-0 bg-slate-900/40" aria-hidden="true" onClick={() => setMobileNav(false)} />
          <aside className="relative z-10 flex h-full w-72 flex-col justify-between bg-white p-4 shadow-xl">
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-semibold text-ink">Menu</span>
                <button type="button" onClick={() => setMobileNav(false)} aria-label="Close navigation menu" className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
              </div>
              <form onSubmit={(e) => { search(e); setMobileNav(false); }} className="mb-4">
                <label className="relative block">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" placeholder={isSec ? "Search faculty…" : "Search class…"} />
                </label>
              </form>
            </div>
            <div className="flex flex-1 flex-col justify-between overflow-y-auto">{navContent(() => setMobileNav(false))}</div>
          </aside>
        </div>
      )}

      <div className="flex flex-1">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-4 md:flex">
          {navContent()}
        </aside>

        <main className="min-w-0 flex-1 px-6 py-6 lg:px-8">
          <Outlet />
          <footer className="mt-10 flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
            <span>NWSSU – College of Computing and Information Sciences{isSec ? "" : " · Faculty Portal"}</span>
            <span>All systems operational</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

function UserMenu({ onSignOut }: { onSignOut: () => void }) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useOutside(() => setOpen(false));
  if (!profile) return null;
  const sub = profile.role === "secretary" ? "Department Secretary" : employmentLabel(profile.employment) + " Faculty";
  return (
    <div ref={ref} className="relative border-l border-slate-200 pl-3">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-lg p-1 hover:bg-slate-50" aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={profile.full_name} url={profile.avatar_url} />
        <span className="hidden text-left leading-tight sm:block"><span className="block text-sm font-semibold text-ink">{profile.full_name}</span><span className="block text-[11px] text-slate-500">{sub}</span></span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          <button role="menuitem" onClick={onSignOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      )}
    </div>
  );
}

function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(() => setOpen(false));
  const { data, reload } = useAsync<NotificationRow[]>(async () =>
    must(await supabase.from("notifications").select("id,title,body,is_read,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(15)), [userId]);
  const unread = (data ?? []).filter((n) => !n.is_read).length;

  useEffect(() => {
    const ch = supabase.channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, reload]);

  async function markAll() {
    await supabase.from("notifications").update({ is_read: true }).eq("user_id", userId).eq("is_read", false);
    reload();
  }

  async function markOne(n: NotificationRow) {
    if (n.is_read) return;
    await supabase.from("notifications").update({ is_read: true }).eq("id", n.id);
    reload();
  }

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-label={unread > 0 ? `Notifications (${unread} unread)` : "Notifications"} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-50">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {unread > 0 && <button onClick={markAll} className="text-xs font-medium text-brand-600 hover:underline">Mark all read</button>}
          </div>
          <ul className="max-h-80 overflow-auto">
            {(data ?? []).length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-400">You’re all caught up.</li>}
            {(data ?? []).map((n) => (
              <li key={n.id} className={cx("border-b border-slate-50", !n.is_read && "bg-brand-50/50")}>
                <button type="button" onClick={() => markOne(n)} className="block w-full px-4 py-3 text-left transition hover:bg-slate-50">
                  <p className="text-sm font-medium text-ink">{n.title}</p>
                  {n.body && <p className="mt-0.5 text-xs text-slate-500">{n.body}</p>}
                  <p className="mt-1 text-[11px] text-slate-400">{ago(n.created_at)}</p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function useOutside(onOut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onOut);
  cb.current = onOut;
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) cb.current(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return ref;
}
