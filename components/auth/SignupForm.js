"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import AuthCard, { AuthInput, AuthSubmit } from "@/components/auth/AuthCard";
import AuthDivider from "@/components/auth/AuthDivider";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";

export default function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const targetUrl = callbackUrl.startsWith("/") ? callbackUrl : "/";

  const { data: session, status } = useSession();

  // If already logged in (e.g. user pressed back button to reach signup page), immediately redirect away
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      router.replace(targetUrl);
    }
  }, [status, session, router, targetUrl]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Account created. Please log in.");
        return;
      }

      // Replace URL in browser history so pressing Back button won't return to signup
      window.location.replace(targetUrl);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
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
      title="Join CampusEvents"
      subtitle="Create your account and never miss what's happening on campus."
      alternateLabel="Already have an account?"
      alternateHref="/login"
      alternateAction="Log in"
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
          label="Full name"
          placeholder="Alex Johnson"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="name"
          disabled={loading}
        />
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
          minLength={8}
          autoComplete="new-password"
          disabled={loading}
        />
        <p className="text-xs text-[var(--text-muted)]">At least 8 characters</p>
        <AuthSubmit disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </AuthSubmit>
      </form>

      <AuthDivider />

      <GoogleSignInButton
        label="Sign up with Google"
        disabled={loading}
        callbackUrl={targetUrl}
        onStart={() => {
          setError("");
          setLoading(true);
        }}
      />
    </AuthCard>
  );
}
