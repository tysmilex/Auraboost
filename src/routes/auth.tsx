import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase, supabaseConfigError } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/site/Brand";
import { hasOAuthResponse } from "@/lib/oauth-callback";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Mail } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign in or create an account | AuraBoost" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "description", content: "Create an AuraBoost account with Google or with your email address and a password, then track every order from your dashboard." },
    { property: "og:title", content: "Sign in or create an account | AuraBoost" },
    { property: "og:description", content: "Access AuraBoost with Google or with your email address and a password." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email").max(255);
const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password") });
const signUpSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  displayName: z.string().trim().min(2, "Enter your name").max(60),
});
type View = "signin" | "signup" | "verify" | "forgot";

/** Where a visitor was headed before they were asked to sign in. */
const POST_AUTH_KEY = "auraboost:post-auth";
const DEFAULT_DESTINATION = "/dashboard";

/** Only same-origin paths are accepted, so the stored value cannot become an open redirect. */
function safeDestination(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (!url.pathname || url.pathname === "/auth") return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

function readDestination(): string {
  try {
    const stored = safeDestination(window.sessionStorage.getItem(POST_AUTH_KEY));
    if (stored) return stored;
  } catch {
    // Private mode or blocked storage: fall through to the default destination.
  }
  const fromQuery = safeDestination(new URLSearchParams(window.location.search).get("redirect"));
  return fromQuery ?? DEFAULT_DESTINATION;
}

function rememberDestination(value: string) {
  try {
    window.sessionStorage.setItem(POST_AUTH_KEY, value);
  } catch {
    // Non-fatal: the visitor simply lands on the default destination.
  }
}

/** Full navigation so the new session is picked up by the authenticated shell. */
function enterApp() {
  const destination = readDestination();
  try {
    window.sessionStorage.removeItem(POST_AUTH_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.location.replace(destination);
}

type AuthUserShape = {
  app_metadata?: { provider?: string } | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
} | null | undefined;

function canEnterApp(user: AuthUserShape): boolean {
  if (!user) return false;
  const provider = user.app_metadata?.provider ?? "email";
  // Google has already verified the address, so there is no email step to wait for.
  if (provider !== "email") return true;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

function GoogleIcon() {
  return (
    <svg className="h-[18px] w-[18px]" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.59.27-3.14.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.88.93 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function AuthPage() {
  const [view, setView] = useState<View>("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  // A configuration/problem notice. Shown inline so a Supabase setup problem
  // reads as "sign-up unavailable" instead of taking the page down entirely.
  const [initError, setInitError] = useState<string | null>(supabaseConfigError);
  // Feedback left over from a cancelled or rejected Google attempt.
  const [oauthError, setOauthError] = useState<string | null>(null);
  // True while the browser is finishing a Google callback and saving the session.
  const [oauthPending, setOauthPending] = useState(false);
  // Wait for the saved session check before showing the sign-in form. This
  // prevents a flash of the form or a false error while the session is restored.
  const [checkingSession, setCheckingSession] = useState(!supabaseConfigError);
  const codeInput = useRef<HTMLInputElement>(null);
  const enteringRef = useRef(false);

  // Leave for the app once, so two auth events cannot race each other.
  function enterOnce() {
    if (enteringRef.current) return;
    enteringRef.current = true;
    enterApp();
  }

  useEffect(() => {
    // Google (or Supabase) returns errors in the query string or the URL fragment.
    const url = new URL(window.location.href);
    const params = url.searchParams;
    const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
    const providerError = params.get("error") ?? fragment.get("error");
    const description = (params.get("error_description") ?? fragment.get("error_description")) || "";
    if (providerError) {
      const cancelled = providerError === "access_denied" || /cancel|denied/i.test(description);
      const message = cancelled
        ? "Google sign-in was cancelled. Try again, or create an account with your email and a password."
        : description.replace(/\+/g, " ") || "Google sign-in could not be completed. Please try again.";
      setOauthError(message);
      setOauthPending(false);
      setCheckingSession(false);
      toast.error(message);
      for (const key of ["error", "error_code", "error_description"]) params.delete(key);
      if (fragment.get("error")) url.hash = "";
      window.history.replaceState({}, "", url.pathname + url.search);
    }

    if (supabaseConfigError) {
      setCheckingSession(false);
      return;
    }
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let timeout: number | undefined;

    // Remove one-time auth parameters from the address bar after a failed or
    // timed-out callback so the next Google attempt starts from a clean URL.
    const clearAuthParams = () => {
      try {
        const clean = new URL(window.location.href);
        for (const key of [
          "code", "error", "error_code", "error_description", "access_token",
          "refresh_token", "expires_in", "expires_at", "token_type", "type",
          "provider_token", "provider_refresh_token",
        ]) clean.searchParams.delete(key);
        if (clean.hash) clean.hash = "";
        window.history.replaceState({}, "", clean.pathname + clean.search);
      } catch {
        /* history may be unavailable; navigation still works */
      }
    };

    // Back from Google: show a waiting note, and leave for the dashboard only
    // after Supabase has finished saving the session.
    const arrivingFromOAuth = !providerError && hasOAuthResponse(url.href);
    if (arrivingFromOAuth) {
      setOauthPending(true);
      setCheckingSession(true);
      timeout = window.setTimeout(() => {
        if (!active) return;
        setOauthPending(false);
        setCheckingSession(false);
        setOauthError("Google sign-in is taking longer than expected. Please try again.");
        toast.error("Google sign-in is taking longer than expected. Please try again.");
        clearAuthParams();
      }, 30000);
    }

    const finish = () => {
      if (!active) return;
      if (timeout !== undefined) window.clearTimeout(timeout);
      setOauthPending(false);
      setCheckingSession(false);
      enterOnce();
    };

    const failOAuth = (message: string) => {
      if (!active) return;
      if (timeout !== undefined) window.clearTimeout(timeout);
      setOauthPending(false);
      setCheckingSession(false);
      setOauthError(message);
      toast.error(message);
      clearAuthParams();
    };

    try {
      // Register before checking the session so a SIGNED_IN event cannot be missed.
      const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && canEnterApp(session?.user)) finish();
        if (event === "SIGNED_OUT" && !arrivingFromOAuth) setCheckingSession(false);
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    } catch {
      setOauthPending(false);
      setCheckingSession(false);
      setOauthError("We could not start secure sign-in in this browser. Check your connection and try again.");
      return;
    }

    // `getSession()` waits for Supabase to restore a saved session and to finish
    // exchanging the PKCE code from a Google callback. We do not exchange the
    // code a second time here, so the first login attempt completes once.
    async function checkSession(attempt = 0) {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (canEnterApp(data.session?.user)) {
          finish();
          return;
        }
        if (arrivingFromOAuth) {
          failOAuth("Google sign-in could not be completed. Please try again.");
          return;
        }
        setCheckingSession(false);
      } catch {
        if (!active) return;
        if (attempt < 1) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          if (active) return checkSession(attempt + 1);
          return;
        }
        if (arrivingFromOAuth) {
          failOAuth("We could not finish Google sign-in. Check your connection and try again.");
          return;
        }
        // A temporary session read problem must not block sign-in or show a
        // false "unavailable" message. The sign-in form stays usable.
        setCheckingSession(false);
      }
    }
    void checkSession();

    return () => {
      active = false;
      if (timeout !== undefined) window.clearTimeout(timeout);
      unsubscribe?.();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (initError) { toast.error(initError); return; }
    const parsed = view === "signup"
      ? signUpSchema.safeParse({ email, password, displayName })
      : signInSchema.safeParse({ email, password });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    try {
      if (view === "signup") {
        const name = displayName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email, password: parsed.data.password,
          options: { emailRedirectTo: window.location.origin + "/auth", data: { display_name: name } },
        });
        if (error) throw error;
        if (canEnterApp(data.session?.user)) {
          enterOnce();
          return;
        }
        setEmail(parsed.data.email);
        setPassword("");
        setCode("");
        setView("verify");
        toast.success("Check your inbox for your verification message.");
        window.setTimeout(() => codeInput.current?.focus(), 0);
      } else {
        const { error } = await supabase.auth.signInWithPassword(parsed.data);
        if (error) throw error;
        toast.success("Welcome back!");
        enterOnce();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed.");
    } finally { setLoading(false); }
  }

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6) { toast.error("Enter the six-digit code from your email."); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: "signup" });
      if (error) throw error;
      toast.success("Email verified. Welcome to AuraBoost!");
      enterOnce();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That code is invalid or expired.");
    } finally { setLoading(false); }
  }

  async function handleResend() {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup", email: email.trim(), options: { emailRedirectTo: window.location.origin + "/auth" },
      });
      if (error) throw error;
      toast.success("A new verification message has been sent.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resend the verification message.");
    } finally { setLoading(false); }
  }

  async function handleForgot(event: React.FormEvent) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: window.location.origin + "/reset-password",
      });
      if (error) throw error;
      toast.success("If this email has an account, a password reset message is on its way.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the reset message.");
    } finally { setLoading(false); }
  }

  async function handleGoogle() {
    if (initError) { toast.error(initError); return; }
    setOauthError(null);
    setLoading(true);
    // Remember the page the visitor wanted before the browser leaves for Google.
    rememberDestination(readDestination());
    try {
      // Supabase's Google OAuth. The browser leaves for Google and returns to /auth with a
      // session, and the listener above then forwards the visitor to their destination.
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/auth",
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (error) {
      setLoading(false);
      setOauthPending(false);
      const message = error instanceof Error ? error.message : "Google sign-in was not completed.";
      setOauthError(message);
      toast.error(message);
    }
  }

  const verifying = view === "verify";
  const forgot = view === "forgot";
  const signingIn = view === "signin";
  const waiting = checkingSession || oauthPending;
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="p-6">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home</Link>
      </div>
      <div className="flex-1 grid place-items-center px-4 pb-12">
        <div className="w-full max-w-md">
          {initError && (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
              <p className="font-semibold">Sign-up is temporarily unavailable</p>
              <p className="mt-1 text-muted-foreground">{initError}</p>
            </div>
          )}
          <div className="mb-6 flex flex-col items-center text-center">
            <Link to="/" aria-label="AuraBoost home">
              <BrandMark className="h-12 w-12 text-primary" />
            </Link>
            <h1 className="mt-3 text-2xl font-black">{waiting ? "Signing you in" : verifying ? "Verify your email" : forgot ? "Reset your password" : signingIn ? "Welcome back" : "Create your account"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{waiting ? "Please wait while we load your AuraBoost session." : verifying ? `We sent a verification message to ${email}` : forgot ? "We’ll send a reset link to your email" : signingIn ? "Sign in to your AuraBoost account" : "Create an account with Google, or with your email and a password"}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
            {waiting ? (
              <div className="py-8 text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                <p className="mt-4 text-sm font-semibold">Loading your session…</p>
                <p className="mt-1 text-xs text-muted-foreground">You will go to your dashboard in a moment if you are already signed in.</p>
              </div>
            ) : verifying ? (
              <form onSubmit={handleVerify} className="space-y-5">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><Mail className="h-6 w-6" /></div>
                <div>
                  <label htmlFor="verification-code" className="text-sm font-semibold mb-1.5 block">Verification code</label>
                  <input ref={codeInput} id="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="w-full rounded-md border border-input bg-background px-4 py-3 text-center text-2xl font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-ring" placeholder="000000" />
                  <p className="mt-2 text-xs text-muted-foreground">If your email contains a confirmation link instead, you can use that to verify your account.</p>
                </div>
                <Button type="submit" size="lg" disabled={loading || code.length !== 6} className="w-full">{loading ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Verify email</Button>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <Button type="button" variant="link" className="h-auto p-0" disabled={loading} onClick={handleResend}>Resend message</Button>
                  <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => setView("signup")}>Change email</Button>
                </div>
              </form>
            ) : forgot ? (
              <form onSubmit={handleForgot} className="space-y-4">
                <label htmlFor="reset-email" className="block text-sm font-semibold">Email</label>
                <input id="reset-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border border-input bg-background px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring" placeholder="you@example.com" />
                <Button type="submit" size="lg" disabled={loading} className="w-full">{loading && <Loader2 className="animate-spin" />} Send reset link</Button>
                <Button type="button" variant="link" className="w-full" onClick={() => setView("signin")}>Back to sign in</Button>
              </form>
            ) : <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleGoogle}
                disabled={loading || Boolean(initError)}
                aria-label={signingIn ? "Sign in with Google" : "Sign up with Google"}
                className="h-12 w-full justify-center gap-3 bg-white text-charcoal border-border font-medium hover:bg-secondary"
              >
                {loading ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <GoogleIcon />}
                Continue with Google
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                You&apos;ll choose a Google account and come straight back here to your dashboard.
              </p>
              {oauthError && (
                <p role="alert" className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {oauthError}
                </p>
              )}
              <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                Or continue with email
                <div className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                {!signingIn && <div><label htmlFor="display-name" className="text-sm font-semibold mb-1.5 block">Full name</label><input id="display-name" type="text" autoComplete="name" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-4 py-3 rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder="Your name" /></div>}
                <div><label htmlFor="email" className="text-sm font-semibold mb-1.5 block">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder="you@example.com" /></div>
                <div>
                  <label htmlFor="password" className="text-sm font-semibold mb-1.5 block">
                    Password {!signingIn && <span className="text-muted-foreground font-normal">(required)</span>}
                  </label>
                  <div className="relative">
                    <input id="password" type={showPassword ? "text" : "password"} autoComplete={signingIn ? "current-password" : "new-password"} required aria-required="true" minLength={signingIn ? 1 : 8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 pr-12 rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder={signingIn ? "Your password" : "Create a password (8+ characters)"} />
                    <Button type="button" variant="ghost" size="icon" className="absolute right-1.5 top-1.5" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff /> : <Eye />}</Button>
                  </div>
                  {!signingIn && <p className="mt-1.5 text-xs text-muted-foreground">You need this password every time you sign in, so keep it safe.</p>}
                </div>
                {signingIn && <div className="flex flex-wrap items-center justify-between gap-2"><Button type="button" variant="link" className="h-11 px-1" onClick={() => setView("forgot")}>Forgot password?</Button><Link to="/support" className="inline-flex min-h-11 items-center text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Can't get in? Get help</Link></div>}
                <Button type="submit" size="lg" disabled={loading} className="w-full">{loading && <Loader2 className="animate-spin" />} {signingIn ? "Sign in" : "Create account"}</Button>
              </form>
              <p className="mt-5 flex flex-wrap items-center justify-center gap-1 text-center text-sm text-muted-foreground">{signingIn ? "New here?" : "Already have an account?"}{" "}<Button type="button" variant="link" className="h-11 px-1 font-bold" onClick={() => setView(signingIn ? "signup" : "signin")}>{signingIn ? "Create an account" : "Sign in"}</Button></p>
              <p className="mt-3 text-center text-xs text-muted-foreground">By continuing you agree to the <Link to="/terms-of-service" className="inline-flex min-h-11 items-center font-semibold text-primary-dark underline">Terms &amp; Conditions</Link>.</p>
            </>}
          </div>
        </div>
      </div>
    </div>
  );
}
