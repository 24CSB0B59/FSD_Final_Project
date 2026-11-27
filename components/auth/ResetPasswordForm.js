"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthCard, { AuthInput, AuthSubmit } from "@/components/auth/AuthCard";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!token || !email) {
      setError("Missing reset token or email. Please request a new password reset link.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          token,
          newPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to reset password.");
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if (!token || !email) {
    return (
      <AuthCard
        title="Invalid link"
        subtitle="This password reset link is invalid or incomplete."
        alternateLabel="Need a new link?"
        alternateHref="/forgot-password"
        alternateAction="Request reset link"
      >
        <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 p-4 text-sm text-[var(--accent)]">
          The password reset token is missing from the URL. Please request a new link.
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create new password"
      subtitle={`Choose a strong new password for ${email}.`}
      alternateLabel="Back to"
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

      {success ? (
        <div className="space-y-4 rounded-2xl border border-[var(--sage)]/40 bg-[var(--sage)]/10 p-5 text-sm text-[var(--text-primary)]">
          <div className="flex items-center gap-2 font-semibold text-[var(--sage)]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <span>Password updated!</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Your password has been changed successfully. Redirecting you to the login page…
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Log in now &rarr;
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthInput
            label="New password"
            type="password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={loading}
          />

          <AuthInput
            label="Confirm new password"
            type="password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={loading}
          />

          <AuthSubmit disabled={loading}>
            {loading ? "Updating password…" : "Update Password"}
          </AuthSubmit>
        </form>
      )}
    </AuthCard>
  );
}

