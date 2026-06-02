"use client";

import { signOut, useSession } from "next-auth/react";
import Button from "@/components/ui/Button";

export function NavbarAuthDesktop() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return <div className="hidden h-9 w-32 animate-pulse rounded-full bg-[var(--bg-secondary)] md:block" />;
  }

  if (session?.user) {
    const displayName = session.user.name?.split(" ")[0] || session.user.email;

    return (
      <div className="hidden items-center gap-3 md:flex">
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
    const displayName = session.user.name || session.user.email;

    return (
      <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
        <p className="truncate text-sm font-medium text-[var(--text-primary)]">{displayName}</p>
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
