"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import EventBookingPanel from "@/components/events/EventBookingPanel";
import EventDetailMain from "@/components/events/EventDetailMain";
import ReservationTimer from "@/components/events/ReservationTimer";
import AdminEventFormModal from "@/components/admin/AdminEventFormModal";
import AdminDeleteConfirmModal from "@/components/admin/AdminDeleteConfirmModal";
import { formatSpots, isNumericSpots } from "@/lib/format-spots";

export default function EventDetailClient({
  event: initialEvent,
  isWalkIn: initialIsWalkIn,
  ticketPrices,
  gradientClass,
  icon,
  alreadyBooked = false,
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [currentEvent, setCurrentEvent] = useState(initialEvent);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const numericSpots = isNumericSpots(currentEvent.spots);
  const [spots, setSpots] = useState(currentEvent.spots);
  const [isBooked, setIsBooked] = useState(alreadyBooked);
  const [reservationId, setReservationId] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [holdExpired, setHoldExpired] = useState(false);
  const [hasActiveHold, setHasActiveHold] = useState(false);
  const [soldOut, setSoldOut] = useState(false);
  const [reserveError, setReserveError] = useState("");
  const [loadingHold, setLoadingHold] = useState(numericSpots && !alreadyBooked);

  const bookedRef = useRef(alreadyBooked);
  const reservationIdRef = useRef(null);
  const holdInFlightRef = useRef(false);

  useEffect(() => {
    reservationIdRef.current = reservationId;
  }, [reservationId]);

  const releaseHold = useCallback(async (id) => {
    if (!id || bookedRef.current) {
      return;
    }
    try {
      await fetch(`/api/reservations/${id}`, {
        method: "DELETE",
      });
    } catch {
      /* ignore */
    }
  }, []);

  const refreshAvailability = useCallback(async () => {
    if (bookedRef.current) {
      return;
    }
    try {
      const res = await fetch(`/api/events/${currentEvent.id}/availability`);
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      if (data.numericSpots) {
        setSpots(data.spots);
        setHasActiveHold(data.hasActiveHold);
        setSoldOut(data.spots < 1 && !data.hasActiveHold);
      }
      if (data.hasActiveHold) {
        setReservationId(data.reservationId);
        setExpiresAt(data.expiresAt);
        setHoldExpired(false);
      } else if (!bookedRef.current && !holdInFlightRef.current) {
        setReservationId(null);
        setExpiresAt(null);
      }
    } catch {
      /* ignore */
    }
  }, [currentEvent.id]);

  const executeHold = useCallback(async () => {
    if (alreadyBooked || isBooked || !numericSpots || holdInFlightRef.current) {
      return;
    }

    holdInFlightRef.current = true;
    try {
      // 1. First check if we already hold an active reservation for this event
      const checkRes = await fetch(`/api/events/${currentEvent.id}/availability`);
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (checkData.hasActiveHold && checkData.reservationId) {
          setReservationId(checkData.reservationId);
          setExpiresAt(checkData.expiresAt);
          setSpots(checkData.spots);
          setHasActiveHold(true);
          setHoldExpired(false);
          setSoldOut(false);
          setReserveError("");
          setLoadingHold(false);
          holdInFlightRef.current = false;
          return;
        }
      }

      // 2. Request a new reservation hold
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: currentEvent.id }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.code === "NO_SPOTS") {
          setSoldOut(true);
          setHasActiveHold(false);
        }
        setReserveError(data.error || "Could not reserve a spot.");
        return;
      }

      setReservationId(data.reservationId);
      setExpiresAt(data.expiresAt);
      setSpots(data.spots);
      setHasActiveHold(true);
      setHoldExpired(false);
      setSoldOut(false);
      setReserveError("");
    } catch {
      setReserveError("Could not reserve a spot. Please refresh.");
    } finally {
      setLoadingHold(false);
      holdInFlightRef.current = false;
    }
  }, [alreadyBooked, isBooked, numericSpots, currentEvent.id]);

  const handleManualReReserve = useCallback(() => {
    setLoadingHold(true);
    setReserveError("");
    executeHold();
  }, [executeHold]);

  useEffect(() => {
    if (alreadyBooked || isBooked || !numericSpots) {
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) {
        executeHold();
      }
    });

    // Poll live availability every 4s
    const poll = setInterval(refreshAvailability, 4000);

    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [currentEvent.id, numericSpots, alreadyBooked, isBooked, refreshAvailability, executeHold]);

  const handleExpired = useCallback(async () => {
    setHoldExpired(true);
    setHasActiveHold(false);
    const id = reservationIdRef.current;
    if (id) {
      await releaseHold(id);
    }
    await refreshAvailability();
  }, [releaseHold, refreshAvailability]);

  const handleBooked = useCallback(async () => {
    bookedRef.current = true;
    setIsBooked(true);
    setReservationId(null);
    setExpiresAt(null);
    setHasActiveHold(false);
    setHoldExpired(false);
    setLoadingHold(false);
    setReserveError("");

    try {
      const res = await fetch(`/api/events/${currentEvent.id}/availability`);
      if (res.ok) {
        const data = await res.json();
        if (data.numericSpots) {
          setSpots(data.spots);
          setSoldOut(data.spots < 1);
        }
      }
    } catch {
      setSpots((prev) => (typeof prev === "number" ? Math.max(0, prev) : prev));
    }
  }, [currentEvent.id]);

  function handleEventSaved(updated) {
    setCurrentEvent(updated);
    setSpots(updated.spots);
  }

  function handleEventDeleted() {
    router.replace("/#events");
  }

  const spotsLabel = formatSpots(spots);

  return (
    <div className="contents">
      <div className="space-y-4">
        {isAdmin && (
          <div className="flex items-center justify-between rounded-2xl border border-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--accent-gold)] px-2.5 py-0.5 text-[10px] font-bold text-slate-900 uppercase tracking-wider">
                Admin
              </span>
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Manage this event
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(true)}
                className="rounded-lg border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/10 px-3 py-1 text-xs font-semibold text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/20 transition-colors"
              >
                Edit Event
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteOpen(true)}
                className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
              >
                Delete Event
              </button>
            </div>
          </div>
        )}

        <EventDetailMain
          event={currentEvent}
          spotsLabel={spotsLabel}
          gradientClass={gradientClass}
          icon={icon}
        />
      </div>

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

        {soldOut && !hasActiveHold && !isBooked && (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-secondary)]">
            Sold out — no spots available right now.
          </p>
        )}

        {!isBooked && numericSpots && expiresAt && !holdExpired && hasActiveHold && (
          <ReservationTimer expiresAt={expiresAt} onExpired={handleExpired} />
        )}

        {!isBooked && holdExpired && (
          <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-3 text-sm text-[var(--accent)] flex items-center justify-between gap-3">
            <span>Your hold expired.</span>
            <button
              type="button"
              onClick={handleManualReReserve}
              className="text-xs font-semibold underline hover:opacity-80"
            >
              Hold spot again
            </button>
          </div>
        )}

        <EventBookingPanel
          eventId={currentEvent.id}
          eventTitle={currentEvent.title}
          spotsLabel={spotsLabel}
          isWalkIn={initialIsWalkIn}
          ticketPrices={ticketPrices}
          requiresHold={numericSpots && !initialIsWalkIn && !alreadyBooked && !isBooked}
          reservationId={holdExpired ? null : reservationId}
          holdExpired={holdExpired}
          soldOut={soldOut && !hasActiveHold}
          onBooked={handleBooked}
          alreadyBooked={alreadyBooked}
          onReReserve={handleManualReReserve}
        />
      </div>

      {/* Admin Modals */}
      <AdminEventFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialEvent={currentEvent}
        onSaved={handleEventSaved}
      />

      <AdminDeleteConfirmModal
        isOpen={isDeleteOpen}
        event={currentEvent}
        onClose={() => setIsDeleteOpen(false)}
        onDeleted={handleEventDeleted}
      />
    </div>
  );
}
