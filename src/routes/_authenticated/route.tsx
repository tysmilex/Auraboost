import {
  createFileRoute,
  Outlet,
  redirect,
  Link,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShoppingCart,
  Layers,
  Sparkles,
  ListOrdered,
  Wallet,
  LifeBuoy,
  LayoutDashboard,
  Megaphone,
  FileText,
  UserCircle2,
  LogOut,
  Menu,
  X,
  ChevronDown,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { deriveUsername } from "@/lib/username";
import { getGuardedUser, resetAuthGuard } from "@/lib/auth-guard";
import { fetchMyWallet, walletQueryKey } from "@/lib/wallet-client";
import { BrandMark } from "@/components/site/Brand";
import { CurrencySelect } from "@/components/CurrencySelect";
import { useCurrency } from "@/components/CurrencyProvider";
import { OrderPopupProvider } from "@/components/orders/OrderStatusPopup";
import { ThemeSelector, ThemeToggle } from "@/components/ThemeToggle";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: async ({ location }) => {
    const rememberDestination = () => {
      // Remember the page the visitor wanted so sign-in can return them there.
      if (typeof window === "undefined") return;
      if (location.pathname === "/" || location.pathname.startsWith("/auth")) return;
      try {
        window.sessionStorage.setItem("auraboost:post-auth", location.href);
      } catch {
        // Storage can be blocked; the visitor then lands on the default page.
      }
    };

    // Cached for a short time, so a menu click does not wait for the network.
    const user = await getGuardedUser();
    if (!user) {
      rememberDestination();
      throw redirect({ to: "/auth" });
    }
    return { user };
  },
  component: AuthenticatedShell,
});

const NAV = [
  { to: "/services", label: "New order", icon: ShoppingCart },
  { to: "/mass-order", label: "Mass order", icon: Layers },
  { to: "/services-catalog", label: "Services", icon: Sparkles },
  { to: "/orders", label: "Orders", icon: ListOrdered },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/tickets", label: "Tickets", icon: LifeBuoy },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/updates", label: "Updates", icon: Megaphone },
  { to: "/terms", label: "Terms", icon: FileText },
  { to: "/account", label: "Account", icon: UserCircle2 },
] as const;

function AuthenticatedShell() {
  const { user } = Route.useRouteContext();
  return (
    <OrderPopupProvider userId={user.id}>
      <DashboardShell user={user} />
    </OrderPopupProvider>
  );
}

function DashboardShell({ user }: { user: { id: string; email?: string | null } }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { format, currency } = useCurrency();

  function closeMenu(returnFocus = false) {
    setOpen(false);
    if (returnFocus) window.setTimeout(() => menuButtonRef.current?.focus(), 0);
  }

  // Escape closes the drawer, Tab stays inside it, and the page behind cannot scroll.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      const node = sidebarRef.current;
      if (!node) return;
      const focusables = node.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      focusables[0]?.focus();
    }, 30);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        window.setTimeout(() => menuButtonRef.current?.focus(), 0);
        return;
      }
      if (event.key !== "Tab") return;
      const node = sidebarRef.current;
      if (!node) return;
      const focusables = Array.from(
        node.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // A route change closes the drawer so the new page is visible at once.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const { data: isAdmin } = useQuery({
    queryKey: ["isAdmin", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      return !!data;
    },
  });

  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
  } = useQuery({
    queryKey: walletQueryKey(user.id),
    queryFn: () => fetchMyWallet(user.id),
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        resetAuthGuard();
        qc.clear();
        navigate({ to: "/auth", replace: true });
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate, qc]);

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    resetAuthGuard();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const username = deriveUsername(user.email, user.id);
  // Never show a false ₦0.00 while the real wallet row is still loading or if
  // the read failed. Only format the balance once the query has succeeded.
  const walletReady = Boolean(wallet) && !walletLoading && !walletError;
  const formattedBalance = walletReady
    ? format(Number(wallet?.balance ?? 0), "NGN")
    : walletLoading
      ? "Loading…"
      : "—";

  // One wallet control for the whole header: balance and Add Funds together.
  const walletControl = (className: string) => (
    <Link
      to="/wallet"
      aria-label={walletReady ? `Wallet balance ${formattedBalance}. Open wallet` : "Wallet balance loading. Open wallet"}
      aria-current={pathname === "/wallet" ? "page" : undefined}
      className={`group h-11 items-center gap-2 rounded-full border border-border bg-secondary pl-3 pr-1.5 text-foreground transition-colors hover:border-primary-soft hover:bg-primary-light md:h-10 ${className}`}
    >
      <Wallet className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {currency}
      </span>
      <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
        {formattedBalance}
      </span>
      <span
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors group-hover:bg-primary-hover"
        aria-hidden="true"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen flex bg-secondary dark:bg-background">
      {/* Sidebar */}
      <aside
        ref={sidebarRef}
        id="app-sidebar"
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-40 w-60 max-w-[85vw] bg-charcoal text-white flex flex-col transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        <div className="h-14 lg:h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link to="/services" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <BrandMark className="h-7 w-7 text-primary" />
            <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-white">
              AuraBoost
            </span>
          </Link>
          <button
            type="button"
            onClick={() => closeMenu(true)}
            aria-label="Close menu"
            className="lg:hidden tap-target grid place-items-center rounded-lg hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto scrollbar-hide">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = pathname === n.to || pathname.startsWith(n.to + "/");
            return (
              <Link
                key={n.to}
                to={n.to}
                preload="intent"
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-white/75 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="break-words">{n.label}</span>
              </Link>
            );
          })}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              aria-current={pathname.startsWith("/admin") ? "page" : undefined}
              className={`mt-2 flex min-h-11 items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith("/admin")
                  ? "bg-primary text-primary-foreground"
                  : "text-white/75 hover:bg-white/5 hover:text-white"
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Admin
            </Link>
          )}
          <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-2.5">
            <div className="px-1 pb-2 text-[10px] font-bold uppercase tracking-widest text-white/60">
              Appearance
            </div>
            <ThemeSelector tone="sidebar" />
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full mt-2 flex min-h-11 items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-white/75 hover:bg-white/5 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
          </button>
        </nav>
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => closeMenu(true)}
          aria-hidden="true"
        />
      )}

      {/* Main */}
      <div className="flex-1 lg:ml-60 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white dark:bg-card border-b border-border">
          {/* First row: identity + actions */}
          <div className="h-14 sm:h-16 flex items-center justify-between px-3 sm:px-6 gap-2 sm:gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Open menu"
                aria-expanded={open}
                aria-controls="app-sidebar"
                className="lg:hidden -ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-secondary"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <Link to="/services" className="flex items-center gap-2 min-w-0 lg:hidden">
                <BrandMark className="h-6 w-6 shrink-0 text-primary" />
                <span className="font-display text-[15px] font-semibold">AuraBoost</span>
              </Link>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3">
              {/* Desktop wallet: balance and plus icon are one control */}
              <CurrencySelect className="hidden md:inline-flex" />
              {walletControl("hidden md:inline-flex")}
              <ThemeToggle />
              <ProfileMenu username={username} email={user.email ?? ""} onSignOut={handleSignOut} />
            </div>
          </div>

          {/* Phones: currency and the same unified wallet control */}
          <div className="md:hidden flex items-center gap-2 border-t border-border px-3 py-1.5">
            <CurrencySelect className="shrink-0" />
            {walletControl("flex min-w-0 flex-1 justify-center")}
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto p-3 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function ProfileMenu({
  username,
  email,
  onSignOut,
}: {
  username: string;
  email: string;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!ref.current) return;
      if (!ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="profile-menu"
        className="inline-flex h-11 sm:h-10 items-center gap-2 rounded-full border border-border pl-1.5 pr-1.5 sm:pr-3 hover:bg-secondary transition-colors"
      >
        <div className="relative">
          <div className="grid h-6 w-6 sm:h-7 sm:w-7 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {username.slice(0, 1).toUpperCase()}
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-card" />
        </div>
        <span className="hidden sm:inline text-sm font-semibold">@{username}</span>
        <ChevronDown className="hidden sm:block h-3.5 w-3.5 opacity-60" aria-hidden="true" />
      </button>
      {open && (
        <div
          id="profile-menu"
          role="menu"
          className="absolute right-0 top-12 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-popover shadow-xl p-2 z-40"
        >
          <div className="px-3 py-2">
            <div className="break-words text-sm font-semibold">@{username}</div>
            <div className="break-all text-xs text-muted-foreground">{email}</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Online
            </div>
          </div>
          <Link
            to="/account"
            preload="intent"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-secondary"
          >
            <UserCircle2 className="h-4 w-4" aria-hidden="true" /> Account
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={onSignOut}
            className="w-full min-h-11 flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-secondary text-left"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
