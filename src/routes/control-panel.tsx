import { createFileRoute, Outlet, Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ListOrdered,
  Users,
  Wrench,
  Package,
  LineChart,
  Coins,
  ScrollText,
  Bell,
  Settings,
  LogOut,
  Loader2,
  Plug,
  Boxes,
  BarChart3,
  Menu,
  X,
  Zap,
  Award,
} from "lucide-react";

export const Route = createFileRoute("/control-panel")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "AuraBoost Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ControlPanel,
});

type NavItem = { to: string; label: string; icon: any; exact?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const NAV: NavGroup[] = [
  { label: "Overview", items: [{ to: "/control-panel", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
  {
    label: "Operations",
    items: [
      { to: "/control-panel/orders", label: "Orders", icon: ListOrdered },
      { to: "/control-panel/customers", label: "Customers", icon: Users },
      { to: "/control-panel/loyalty", label: "Loyalty", icon: Award },
      { to: "/control-panel/catalog", label: "Catalog", icon: Package },
      { to: "/control-panel/services", label: "Services", icon: Wrench },
      { to: "/control-panel/providers", label: "Providers", icon: Plug },
      { to: "/control-panel/n1", label: "N1 Panel", icon: Boxes },
      { to: "/control-panel/n1-orders", label: "N1 Orders", icon: BarChart3 },
    ],
  },
  {
    label: "Finance",
    items: [
      { to: "/control-panel/financials", label: "Financials", icon: LineChart },
      { to: "/control-panel/currency", label: "Currencies", icon: Coins },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/control-panel/audit", label: "Audit log", icon: ScrollText },
      { to: "/control-panel/alerts", label: "Alerts", icon: Bell },
      { to: "/control-panel/settings", label: "Settings", icon: Settings },
    ],
  },
];

const IDLE_MS = 30 * 60 * 1000;

function ControlPanel() {
  const qc = useQueryClient();
  const [checking, setChecking] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const check = async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setUserId(null);
      setChecking(false);
      return;
    }
    const { data: role } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) {
      await supabase.auth.signOut();
      setUserId(null);
      setChecking(false);
      return;
    }
    setUserId(data.user.id);
    setChecking(false);
  };

  useEffect(() => {
    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => check());
    return () => sub.subscription.unsubscribe();
  }, []);

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }
  if (!userId) return <LoginForm onSuccess={check} />;
  return <Shell qc={qc} onSignedOut={() => setUserId(null)} />;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Zap className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight text-slate-100">AuraBoost <span className={compact ? "text-primary" : "text-slate-300"}>Admin</span></span>
        {!compact && <span className="block text-[11px] font-medium uppercase tracking-widest text-slate-500">Operations console</span>}
      </span>
    </div>
  );
}

function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { data, error: signErr } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signErr || !data.user) {
      setLoading(false);
      setError("Those details did not work. Check your email and password.");
      return;
    }
    const { data: role } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) {
      await supabase.auth.signOut();
      setLoading(false);
      setError("This account does not have admin access.");
      return;
    }
    setLoading(false);
    onSuccess();
  }

  return (
    <div className="grid min-h-screen place-items-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Brand />
        </div>
        <form onSubmit={onSubmit} className="rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
          <h1 className="text-lg font-semibold text-slate-100">Administrator sign in</h1>
          <p className="mt-1 text-sm text-slate-400">AuraBoost Admin · secure access for authorised staff only.</p>

          <div className="mt-5 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-200">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-200">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-md border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-500">
          Protected by AuraBoost administrator access controls. Customer accounts cannot open this panel.
        </p>
      </div>
    </div>
  );
}

function Shell({ qc, onSignedOut }: { qc: any; onSignedOut: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const timer = useRef<any>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        await supabase.auth.signOut();
        qc.clear();
        onSignedOut();
      }, IDLE_MS);
    };
    const evs = ["mousemove", "keydown", "click", "scroll"];
    evs.forEach((e) => window.addEventListener(e, reset));
    reset();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      evs.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [qc, onSignedOut]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    onSignedOut();
  }

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to);

  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV.map((group) => (
        <div key={group.label}>
          <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-widest text-slate-500">{group.label}</div>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition ${
                    active ? "bg-primary/15 text-primary" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-primary" : "text-slate-500"}`} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800 bg-slate-900 lg:flex">
        <div className="flex h-16 items-center border-b border-slate-800 px-5">
          <Link to="/control-panel" aria-label="AuraBoost admin home">
            <Brand />
          </Link>
        </div>
        {nav}
        <div className="border-t border-slate-800 p-3">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
          >
            <LogOut className="h-4 w-4 text-slate-500" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 lg:hidden">
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open navigation"
          aria-expanded={menuOpen}
          className="-ml-1 rounded-md p-2 text-slate-300 hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Brand compact />
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col bg-slate-900 shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
              <Brand compact />
              <button onClick={() => setMenuOpen(false)} aria-label="Close navigation" className="rounded-md p-2 text-slate-400 hover:bg-slate-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            <div className="border-t border-slate-800 p-3">
              <button
                onClick={signOut}
                className="flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-slate-400 hover:bg-slate-800/60"
              >
                <LogOut className="h-4 w-4 text-slate-500" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 [&_h1]:text-slate-100 [&_h2]:text-slate-100 [&_h3]:text-slate-100 [&_h4]:text-slate-100">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
