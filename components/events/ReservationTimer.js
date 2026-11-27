"use client";

import { useEffect, useRef, useState } from "react";

export default function ReservationTimer({ expiresAt, onExpired }) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, new Date(expiresAt).getTime() - Date.now())
  );
  const expiredCalledRef = useRef(false);

  useEffect(() => {
    expiredCalledRef.current = false;

    const tick = () => {
      const left = Math.max(0, new Date(expiresAt).getTime() - Date.now());
      setRemainingMs(left);
      if (left <= 0 && !expiredCalledRef.current) {
        expiredCalledRef.current = true;
        onExpired?.();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const display = `${minutes}:${seconds.toString().padStart(2, "0")}`;
  const urgent = totalSeconds <= 15;

  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        urgent
          ? "border-[var(--accent)]/40 bg-[var(--accent)]/10"
          : "border-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/10"
      }`}
    >
      <p className="text-xs font-medium uppercase tracking-wider text-[var(--accent-gold)]">
        Spot held for you
      </p>
      <p
        className={`font-display mt-1 text-2xl font-semibold tabular-nums ${
          urgent ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
        }`}
      >
        {remainingMs > 0 ? display : "0:00"}
      </p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        {remainingMs > 0
          ? "Complete booking before the timer ends or your spot will be released."
          : "Hold expired — reserve again if spots are still available."}
      </p>
    </div>
  );
}
