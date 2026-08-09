"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import AuthCard, { AuthInput, AuthSubmit } from "@/components/auth/AuthCard";
import AuthDivider from "@/components/auth/AuthDivider";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";

export default function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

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

      window.location.href = callbackUrl.startsWith("/") ? callbackUrl : "/";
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
          <button
            type="button"
            className="text-xs text-[var(--accent)] hover:underline"
            disabled={loading}
          >
            Forgot password?
          </button>
        </div>
        <AuthSubmit disabled={loading}>
          {loading ? "Signing in…" : "Log in"}
        </AuthSubmit>
      </form>

      <AuthDivider />

      <GoogleSignInButton
        disabled={loading}
        onStart={handleGoogleStart}
        callbackUrl={callbackUrl.startsWith("/") ? callbackUrl : "/"}
      />
    </AuthCard>
  );
}
