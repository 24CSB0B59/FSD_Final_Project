"use client";

import Link from "next/link";
import Button from "@/components/ui/Button";

export default function AuthCard({
  title,
  subtitle,
  alternateLabel,
  alternateHref,
  alternateAction,
  children,
}) {
  return (
    <div className="animate-fade-up mx-auto w-full max-w-md">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-8 shadow-[var(--shadow-lg)] backdrop-blur-sm">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
        >
          <ArrowIcon />
          Back to home
        </Link>

        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{subtitle}</p>

        <div className="mt-8">{children}</div>

        <p className="mt-8 text-center text-sm text-[var(--text-muted)]">
          {alternateLabel}{" "}
          <Link
            href={alternateHref}
            className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
          >
            {alternateAction}
          </Link>
        </p>
      </div>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

export function AuthInput({ label, type = "text", placeholder, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20"
        {...props}
      />
    </label>
  );
}

export function AuthSubmit({ children, disabled, ...props }) {
  return (
    <Button
      type="submit"
      variant="primary"
      className="mt-2 w-full !rounded-xl py-3 disabled:cursor-not-allowed disabled:opacity-60"
      disabled={disabled}
      {...props}
    >
      {children}
    </Button>
  );
}
