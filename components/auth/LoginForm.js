"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import AuthCard, { AuthInput, AuthSubmit } from "@/components/auth/AuthCard";
import AuthDivider from "@/components/auth/AuthDivider";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const targetUrl = callbackUrl.startsWith("/") ? callbackUrl : "/";

  const { data: session, status } = useSession();

  // If already logged in (e.g. user pressed back button to reach login page), immediately redirect away
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      router.replace(targetUrl);
    }
  }, [status, session, router, targetUrl]);

  const urlError = searchParams.get("error");
  const initialError =
    urlError === "OAuthAccountNotLinked"
      ? "An account with this email already exists via Password login. You can now sign in with Google or Password."
      : urlError
        ? "Authentication failed. Please try again."
        : "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password.");
        return;
      }

      // Replace URL in browser history so pressing Back button won't return to login
      window.location.replace(targetUrl);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleStart() {
    setError("");
    setLoading(true);
  }

  if (status === "authenticated") {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <p className="text-sm text-[var(--text-secondary)]">Redirecting to campus events…</p>
      </div>
    );
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to save events and manage your registrations."
      alternateLabel="Don't have an account?"
      alternateHref="/signup"
      alternateAction="Sign up"
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-3 text-sm text-[var(--accent)]"
        >
          {error}
        </p>
      )}

      <form className="space-y-5" onSubmit={handleSubmit}>
        <AuthInput
          label="Email"
          type="email"
          placeholder="you@university.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          disabled={loading}
        />
        <AuthInput
          label="Password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          disabled={loading}
        />
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs text-[var(--accent)] hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <AuthSubmit disabled={loading}>
          {loading ? "Signing in…" : "Log in"}
        </AuthSubmit>
      </form>

      <AuthDivider />

      <GoogleSignInButton
        disabled={loading}
        onStart={handleGoogleStart}
        callbackUrl={targetUrl}
      />
    </AuthCard>
  );
}
