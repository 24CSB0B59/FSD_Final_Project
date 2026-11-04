"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import EventBookingPanel from "@/components/events/EventBookingPanel";
import EventDetailMain from "@/components/events/EventDetailMain";
import ReservationTimer from "@/components/events/ReservationTimer";
import { formatSpots, isNumericSpots } from "@/lib/format-spots";

export default function EventDetailClient({
  event,
  isWalkIn,
  ticketPrices,
  gradientClass,
  icon,
  alreadyBooked = false,
}) {
  const numericSpots = isNumericSpots(event.spots);
  const [spots, setSpots] = useState(event.spots);
  const [isBooked, setIsBooked] = useState(alreadyBooked);
  const [reservationId, setReservationId] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [holdExpired, setHoldExpired] = useState(false);
  const [soldOut, setSoldOut] = useState(numericSpots && event.spots < 1);
  const [reserveError, setReserveError] = useState("");
  const [loadingHold, setLoadingHold] = useState(numericSpots && !alreadyBooked);

  const bookedRef = useRef(alreadyBooked);
  const releasedRef = useRef(false);
  const reservationIdRef = useRef(null);

  useEffect(() => {
    reservationIdRef.current = reservationId;
  }, [reservationId]);

  const releaseHold = useCallback(async (id) => {
    if (!id || releasedRef.current || bookedRef.current) {
      return;
    }
    releasedRef.current = true;
    try {
      await fetch(`/api/reservations/${id}`, { method: "DELETE" });
    } catch {
      /* ignore */
    }
  }, []);

  const refreshAvailability = useCallback(async () => {
    if (bookedRef.current) {
      return;
    }
    const res = await fetch(`/api/events/${event.id}/availability`);
    if (!res.ok) {
      return;
    }
    const data = await res.json();
    if (data.numericSpots) {
      setSpots(data.spots);
      setSoldOut(data.spots < 1 && !data.hasActiveHold);
    }
    if (data.hasActiveHold) {
      setReservationId(data.reservationId);
      setExpiresAt(data.expiresAt);
      setHoldExpired(false);
      releasedRef.current = false;
    } else if (!bookedRef.current) {
      setReservationId(null);
      setExpiresAt(null);
    }
  }, [event.id]);

  useEffect(() => {
    if (alreadyBooked || isBooked || !numericSpots) {
      return;
    }

    let cancelled = false;

    async function startHold() {
      setLoadingHold(true);
      setReserveError("");

      try {
        const res = await fetch("/api/reservations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId: event.id }),
        });
        const data = await res.json();

        if (cancelled) {
          return;
        }

        if (!res.ok) {
          if (data.code === "NO_SPOTS") {
            setSoldOut(true);
          }
          setReserveError(data.error || "Could not reserve a spot.");
          return;
        }

        setReservationId(data.reservationId);
        setExpiresAt(data.expiresAt);
        setSpots(data.spots);
        setHoldExpired(false);
        releasedRef.current = false;
      } catch {
        if (!cancelled) {
          setReserveError("Could not reserve a spot. Please refresh.");
        }
      } finally {
        if (!cancelled) {
          setLoadingHold(false);
        }
      }
    }

    startHold();
    const poll = setInterval(refreshAvailability, 4000);

    return () => {
      cancelled = true;
      clearInterval(poll);
      const id = reservationIdRef.current;
      if (id && !bookedRef.current && !releasedRef.current) {
        releaseHold(id);
      }
    };
  }, [event.id, numericSpots, alreadyBooked, isBooked, refreshAvailability, releaseHold]);

  const handleExpired = useCallback(() => {
    setHoldExpired(true);
    const id = reservationIdRef.current;
    if (id) {
      releaseHold(id);
    }
    refreshAvailability();
  }, [releaseHold, refreshAvailability]);

  const handleBooked = useCallback(async () => {
    bookedRef.current = true;
    releasedRef.current = true;
    setIsBooked(true);
    setReservationId(null);
    setExpiresAt(null);
    setHoldExpired(false);
    setLoadingHold(false);
    setReserveError("");

    try {
      const res = await fetch(`/api/events/${event.id}/availability`);
      if (res.ok) {
        const data = await res.json();
        if (data.numericSpots) {
          setSpots(data.spots);
          setSoldOut(data.spots < 1);
        }
      }
    } catch {
      setSpots((prev) => (typeof prev === "number" ? Math.max(0, prev - 1) : prev));
    }
  }, [event.id]);

  const spotsLabel = formatSpots(spots);

  return (
    <div className="contents">
      <EventDetailMain
        event={event}
        spotsLabel={spotsLabel}
        gradientClass={gradientClass}
        icon={icon}
      />

      <div className="space-y-4">
        {loadingHold && !isBooked && (
          <p className="text-sm text-[var(--text-muted)]">Reserving your spot…</p>
        )}

        {reserveError && !soldOut && !isBooked && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-2 text-sm text-[var(--accent)]"
          >
            {reserveError}
          </p>
        )}

        {soldOut && !reservationId && !isBooked && (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-secondary)]">
            Sold out — no spots available right now.
          </p>
        )}

        {!isBooked && numericSpots && expiresAt && !holdExpired && reservationId && (
          <ReservationTimer expiresAt={expiresAt} onExpired={handleExpired} />
        )}

        {!isBooked && holdExpired && (
          <p className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-3 text-sm text-[var(--accent)]">
            Your hold expired. Refresh the page to reserve again if spots are still available.
          </p>
        )}

        <EventBookingPanel
          eventId={event.id}
          eventTitle={event.title}
          spotsLabel={spotsLabel}
          isWalkIn={isWalkIn}
          ticketPrices={ticketPrices}
          requiresHold={numericSpots && !isWalkIn && !alreadyBooked && !isBooked}
          reservationId={holdExpired ? null : reservationId}
          holdExpired={holdExpired}
          soldOut={soldOut && !reservationId}
          onBooked={handleBooked}
          alreadyBooked={alreadyBooked}
        />
      </div>
    </div>
  );
}
