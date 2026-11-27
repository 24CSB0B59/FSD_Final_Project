"use client";

import { signOut, useSession } from "next-auth/react";
import Button from "@/components/ui/Button";

function getDisplayName(user) {
  if (user?.name?.trim()) {
    return user.name.trim().split(" ")[0];
  }
  return user?.email || "Account";
}

export function NavbarAuthDesktop() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return <div className="hidden h-9 w-32 animate-pulse rounded-full bg-[var(--bg-secondary)] md:block" />;
  }

  if (session?.user) {
    const displayName = getDisplayName(session.user);
    const isAdminUser = session.user.role === "admin";

    return (
      <div className="hidden items-center gap-3 md:flex">
        {isAdminUser && (
          <Button
            variant="outline"
            href="/admin"
            className="!border-[var(--accent-gold)] !text-[var(--accent-gold)] !px-3.5 !py-1.5 text-xs font-semibold uppercase tracking-wider hover:!bg-[var(--accent-gold)]/10"
          >
            Admin Panel
          </Button>
        )}
        <Button variant="ghost" href="/dashboard">
          Dashboard
        </Button>
        <span className="max-w-[140px] truncate text-sm font-medium text-[var(--text-secondary)]">
          Hi, {displayName}
        </span>
        <Button
          type="button"
          variant="outline"
          onClick={() => signOut({ callbackUrl: "/" })}
        >
          Sign out
        </Button>
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-3 md:flex">
      <Button variant="ghost" href="/login">
        Log in
      </Button>
      <Button variant="primary" href="/signup">
        Sign up
      </Button>
    </div>
  );
}

export function NavbarAuthMobile({ onNavigate }) {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return null;
  }

  if (session?.user) {
    const displayName = getDisplayName(session.user);
    const isAdminUser = session.user.role === "admin";

    return (
      <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
        <div className="flex items-center justify-between">
          <p className="truncate text-sm font-medium text-[var(--text-primary)]">{displayName}</p>
          {isAdminUser && (
            <span className="rounded-md border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
              Admin
            </span>
          )}
        </div>
        {isAdminUser && (
          <Button
            variant="outline"
            href="/admin"
            onClick={onNavigate}
            className="!border-[var(--accent-gold)] !text-[var(--accent-gold)]"
          >
            Admin Panel
          </Button>
        )}
        <Button variant="ghost" href="/dashboard" onClick={onNavigate}>
          Dashboard
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onNavigate?.();
            signOut({ callbackUrl: "/" });
          }}
        >
          Sign out
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
      <Button variant="outline" href="/login" onClick={onNavigate}>
        Log in
      </Button>
      <Button variant="primary" href="/signup" onClick={onNavigate}>
        Sign up
      </Button>
    </div>
  );
}
