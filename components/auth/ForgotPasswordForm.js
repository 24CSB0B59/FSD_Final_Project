"use client";

import { useState } from "react";
import Link from "next/link";
import AuthCard, { AuthInput, AuthSubmit } from "@/components/auth/AuthCard";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetData, setResetData] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setResetData(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to process request.");
      }

      setResetData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter the email associated with your account and we will help you reset your password."
      alternateLabel="Remembered your password?"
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

      {resetData ? (
        <div className="space-y-4 rounded-2xl border border-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/10 p-5 text-sm text-[var(--text-primary)]">
          <div className="flex items-center gap-2 font-semibold text-[var(--accent-gold)]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <span>Password Reset Ready</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {resetData.message || "A secure reset link has been prepared for your account."}
          </p>
          {resetData.resetUrl && (
            <div className="pt-2">
              <Link
                href={resetData.resetUrl}
                className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Proceed to Reset Password &rarr;
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthInput
            label="Email address"
            type="email"
            placeholder="you@campus.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            disabled={loading}
          />

          <AuthSubmit disabled={loading}>
            {loading ? "Generating link…" : "Reset Password"}
          </AuthSubmit>
        </form>
      )}
    </AuthCard>
  );
}

