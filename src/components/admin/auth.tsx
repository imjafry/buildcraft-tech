import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, LogIn } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { BrandCube } from "@/components/site/brand";
import { friendlyError } from "./session";
import { Spinner } from "./ui";

function AuthFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="ad-auth">
      <div className="ad-auth-card">
        <Link to="/" className="ad-brand">
          <BrandCube size={28} />
          <span>
            BuildCraft <small>Studio</small>
          </span>
        </Link>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function NotConfigured() {
  return (
    <AuthFrame title="Connect Supabase to use the admin">
      <p className="ad-muted">
        The admin stores everything in Supabase. Add these environment variables and redeploy:
      </p>
      <pre className="ad-code">VITE_SUPABASE_URL=…{"\n"}VITE_SUPABASE_PUBLISHABLE_KEY=…</pre>
      <p className="ad-muted">
        See <code>.env.example</code> and <code>docs/SETUP.md</code> for the full list, then create
        your admin user.
      </p>
    </AuthFrame>
  );
}

export function LoginPage({
  redirect,
  reason,
}: {
  redirect?: string | undefined;
  reason?: string | undefined;
}) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    reason === "forbidden" ? "That account doesn’t have admin access." : "",
  );
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [sent, setSent] = useState(false);
  const [booting, setBooting] = useState(true);
  useEffect(() => {
    let cancelled = false;
    // Never leave the page stuck on the boot screen if auth is slow or offline.
    const timeout = window.setTimeout(() => {
      if (!cancelled) setBooting(false);
    }, 2500);
    const run = async () => {
      if (!isSupabaseConfigured()) {
        if (!cancelled) setBooting(false);
        return;
      }
      // Already signed in as admin → skip the form and continue into the studio.
      try {
        const supabase = getSupabase();
        if (!supabase) {
          if (!cancelled) setBooting(false);
          return;
        }
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          const { data: isAdmin } = await supabase.rpc("is_admin");
          if (!cancelled && isAdmin === true) {
            const target =
              redirect && redirect.startsWith("/admin") && !redirect.startsWith("/admin/login")
                ? redirect
                : "/admin";
            await navigate({ to: target });
            return;
          }
          if (isAdmin !== true) await supabase.auth.signOut();
        }
      } catch {
        // Fall through to the form if session check fails.
      }
      if (!cancelled) setBooting(false);
    };
    void run();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [navigate, redirect]);
  if (!isSupabaseConfigured()) return <NotConfigured />;
  if (booting) {
    return (
      <div className="ad-boot" role="status">
        Loading sign in…
      </div>
    );
  }
  const supabase = getSupabase()!;
  const submit = async () => {
    setError("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return setError("Enter the email address of your admin account.");
    if (mode === "reset") {
      setBusy(true);
      const { error: e } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/admin/reset-password`,
      });
      setBusy(false);
      if (e) return setError(friendlyError(e));
      return setSent(true);
    }
    if (!password) return setError("Enter your password.");
    setBusy(true);
    const { error: e } = await supabase.auth.signInWithPassword({ email, password });
    if (e) {
      setBusy(false);
      return setError(
        /invalid/i.test(e.message) ? "The email or password is incorrect." : friendlyError(e),
      );
    }
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin !== true) {
      await supabase.auth.signOut();
      setBusy(false);
      return setError("That account doesn’t have admin access.");
    }
    const target =
      redirect && redirect.startsWith("/admin") && !redirect.startsWith("/admin/login")
        ? redirect
        : "/admin";
    await navigate({ to: target });
  };
  return (
    <AuthFrame title={mode === "login" ? "Sign in" : "Reset your password"}>
      {sent ? (
        <div className="ad-auth-sent" role="status">
          <Check aria-hidden="true" />
          <p>
            If an admin account exists for {email}, a reset link is on its way. Check your inbox.
          </p>
          <button
            type="button"
            className="ad-btn"
            onClick={() => {
              setMode("login");
              setSent(false);
            }}
          >
            <ArrowLeft /> Back to sign in
          </button>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {error && (
            <p className="ad-error" role="alert">
              {error}
            </p>
          )}
          <div className="ad-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
          {mode === "login" && (
            <div className="ad-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          <button type="submit" className="ad-btn ad-btn-primary ad-btn-block" disabled={busy}>
            {busy ? <Spinner /> : <LogIn />} {mode === "login" ? "Sign in" : "Send reset link"}
          </button>
          <button
            type="button"
            className="ad-btn ad-btn-ghost ad-btn-block"
            onClick={() => {
              setMode(mode === "login" ? "reset" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Forgot your password?" : "Back to sign in"}
          </button>
          <p className="ad-auth-note">
            Admin accounts are created by the site owner. There is no public sign-up.
          </p>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!isSupabaseConfigured()) return <NotConfigured />;
  const submit = async () => {
    setError("");
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (password !== confirm) return setError("The passwords don’t match.");
    setBusy(true);
    const { error: e } = await getSupabase()!.auth.updateUser({ password });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    await navigate({ to: "/admin" });
  };
  return (
    <AuthFrame title="Choose a new password">
      {!ready ? (
        <p className="ad-muted">
          Open this page from the reset link in your email.{" "}
          <Link to="/admin/login" className="text-link">
            Request a new link
          </Link>
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {error && (
            <p className="ad-error" role="alert">
              {error}
            </p>
          )}
          <div className="ad-field">
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="confirm-password">Confirm password</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <button type="submit" className="ad-btn ad-btn-primary ad-btn-block" disabled={busy}>
            {busy ? <Spinner /> : <Check />} Save password
          </button>
        </form>
      )}
    </AuthFrame>
  );
}
