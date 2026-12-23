import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BadgeCheck, KeyRound, Loader2, Mail, Save, ShieldCheck, UserRound } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [
    { title: "Account settings | AuraBoost" },
    { name: "description", content: "Manage your AuraBoost profile, email, and password." },
    { property: "og:title", content: "Account settings | AuraBoost" },
    { property: "og:description", content: "Manage your AuraBoost profile, email, and password." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AccountPage,
});

const profileSchema = z.object({
  displayName: z.string().trim().max(60, "Name must be 60 characters or fewer"),
});

const passwordSchema = z.string().min(8, "Use at least 8 characters").max(72);

function AccountPage() {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const accountQuery = useQuery({
    queryKey: ["account-profile"],
    queryFn: async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Please sign in again to view your account.");
      const { data: profile, error: profileError } = await supabase
        .from("customer_profiles")
        .select("display_name, avatar_url, status")
        .eq("user_id", authData.user.id)
        .maybeSingle();
      if (profileError) throw new Error(profileError.message);
      return { user: authData.user, profile };
    },
  });

  useEffect(() => {
    if (!accountQuery.data) return;
    setDisplayName(accountQuery.data.profile?.display_name ?? String(accountQuery.data.user.user_metadata.display_name ?? ""));
  }, [accountQuery.data]);

  const profileMutation = useMutation({
    mutationFn: async () => {
      const user = accountQuery.data?.user;
      if (!user) throw new Error("Your account could not be found. Please sign in again.");
      const parsed = profileSchema.safeParse({ displayName });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check your profile details.");
      const { error } = await supabase.from("customer_profiles").update({
        display_name: parsed.data.displayName || null,
      }).eq("user_id", user.id);
      if (error) throw new Error(error.message);
      return parsed.data;
    },
    onSuccess: (profile) => {
      toast.success("Profile saved.");
      queryClient.setQueryData(["account-profile"], (current: typeof accountQuery.data) => current
        ? { ...current, profile: { ...current.profile, display_name: profile.displayName || null, status: current.profile?.status ?? "active" } }
        : current);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save your profile."),
  });

  const passwordMutation = useMutation({
    mutationFn: async () => {
      const parsed = passwordSchema.safeParse(newPassword);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Choose a stronger password.");
      if (newPassword !== confirmPassword) throw new Error("The passwords do not match.");
      if (!currentPassword) throw new Error("Enter your current password to continue.");
      const { error } = await supabase.auth.updateUser({ password: parsed.data, current_password: currentPassword });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update your password."),
  });

  const user = accountQuery.data?.user;
  const profile = accountQuery.data?.profile;
  const email = user?.email ?? "";
  const metadata = user?.user_metadata ?? {};
  const displayNameValue = (displayName || String(metadata.full_name ?? metadata.name ?? "")).trim();
  const initials = (displayNameValue || email || "A").trim().slice(0, 1).toUpperCase();
  const providers: string[] = Array.isArray(user?.app_metadata.providers) ? user.app_metadata.providers : [];
  const hasEmailProvider = providers.includes("email");
  const googleConnected = providers.includes("google");
  const emailVerified = Boolean(user?.email_confirmed_at ?? user?.confirmed_at);
  const avatarUrl = String(profile?.avatar_url ?? metadata.avatar_url ?? metadata.picture ?? "");
  const showAvatar = Boolean(avatarUrl) && !avatarFailed;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="text-sm font-semibold text-primary">YOUR ACCOUNT</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Account settings</h1>
        <p className="mt-2 text-sm text-muted-foreground">Your personal details and sign-in security.</p>
      </header>

      {accountQuery.isLoading ? (
        <div className="flex min-h-48 items-center justify-center text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading account…</div>
      ) : accountQuery.isError ? (
        <div role="alert" className="border-l-4 border-destructive bg-muted px-4 py-3 text-sm">{accountQuery.error.message}</div>
      ) : !accountQuery.data ? null : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <section aria-labelledby="profile-heading" className="min-w-0">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><UserRound className="h-5 w-5" /></div>
              <div className="min-w-0"><h2 id="profile-heading" className="font-semibold">Personal details</h2><p className="text-sm text-muted-foreground">Update how your account appears.</p></div>
            </div>

            <div className="mb-6 flex items-center gap-4">
              {showAvatar ? (
                <img
                  src={avatarUrl}
                  alt="Your profile picture"
                  className="h-16 w-16 shrink-0 rounded-full border border-border object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <div aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-muted text-xl font-semibold text-muted-foreground">{initials}</div>
              )}
              <div className="min-w-0">
                <div className="font-semibold [overflow-wrap:anywhere]">{displayNameValue || email}</div>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="break-all">{email}</span></div>
              </div>
            </div>

            <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); profileMutation.mutate(); }}>
              <div className="min-w-0 space-y-2"><Label htmlFor="account-name">Display name</Label><Input id="account-name" className="h-11 min-w-0 sm:h-9" autoComplete="name" maxLength={60} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder={displayNameValue || "Your name"} /></div>
              <div className="min-w-0 space-y-2"><Label htmlFor="account-email">Email address</Label><Input id="account-email" className="h-11 min-w-0 sm:h-9" type="email" value={email} readOnly disabled /><p className="text-xs text-muted-foreground">Your sign-in email cannot be changed here.</p></div>
              <Button type="submit" disabled={profileMutation.isPending}>
                {profileMutation.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save profile
              </Button>
            </form>
          </section>

          <section aria-labelledby="security-heading" className="min-w-0 border-t border-border pt-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground"><ShieldCheck className="h-5 w-5" /></div>
              <div className="min-w-0"><h2 id="security-heading" className="font-semibold">Sign-in & security</h2><p className="text-sm text-muted-foreground">Your email and password settings.</p></div>
            </div>

            <div className="mb-7 space-y-5 border-b border-border pb-6">
              <div className="flex items-start gap-3">
                <BadgeCheck className={`mt-0.5 h-5 w-5 shrink-0 ${emailVerified ? "text-primary" : "text-muted-foreground"}`} />
                <div className="min-w-0">
                  <div className="font-medium">{emailVerified ? "Email verified" : "Email not verified"}</div>
                  <p className="break-all text-sm text-muted-foreground">{email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className={`mt-0.5 h-5 w-5 shrink-0 ${googleConnected ? "text-primary" : "text-muted-foreground"}`} />
                <div className="min-w-0">
                  <div className="font-medium">{googleConnected ? "Google account connected" : "Google account not connected"}</div>
                  <p className="text-sm text-muted-foreground">{googleConnected ? "You can sign in with Google using this email." : "Sign in with Google using this email to connect it."}</p>
                </div>
              </div>
            </div>

            {hasEmailProvider ? (
              <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); passwordMutation.mutate(); }}>
                <div className="flex items-center gap-2 font-medium"><KeyRound className="h-4 w-4" /> Change password</div>
                <div className="min-w-0 space-y-2"><Label htmlFor="current-password">Current password</Label><Input id="current-password" className="h-11 min-w-0 sm:h-9" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></div>
                <div className="min-w-0 space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" className="h-11 min-w-0 sm:h-9" type={passwordVisible ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /><Button type="button" variant="link" className="h-11 px-2 text-xs" onClick={() => setPasswordVisible((visible) => !visible)}>{passwordVisible ? "Hide password" : "Show password"}</Button></div>
                <div className="min-w-0 space-y-2"><Label htmlFor="confirm-new-password">Confirm new password</Label><Input id="confirm-new-password" className="h-11 min-w-0 sm:h-9" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></div>
                <Button type="submit" variant="outline" disabled={passwordMutation.isPending}>
                  {passwordMutation.isPending ? <Loader2 className="animate-spin" /> : <KeyRound />} Update password
                </Button>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="font-medium">Signed in with Google</div>
                <p className="text-sm text-muted-foreground">Your Google account manages your password.</p>
              </div>
            )}
            <div className="mt-8 border-t border-border pt-5 text-xs text-muted-foreground">Account created {new Date(user?.created_at ?? "").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}{profile?.status === "active" ? " · Active" : ""}</div>
          </section>
        </div>
      )}
    </main>
  );
}
