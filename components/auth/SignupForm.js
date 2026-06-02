"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import AuthCard, { AuthInput, AuthSubmit } from "@/components/auth/AuthCard";
import AuthDivider from "@/components/auth/AuthDivider";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";

export default function SignupForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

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

      window.location.href = callbackUrl.startsWith("/") ? callbackUrl : "/";
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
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
        callbackUrl={callbackUrl.startsWith("/") ? callbackUrl : "/"}
        onStart={() => {
          setError("");
          setLoading(true);
        }}
      />
    </AuthCard>
  );
}
