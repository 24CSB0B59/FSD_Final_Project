"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import Button from "@/components/ui/Button";

function formatDate(dateValue) {
  if (!dateValue) {
    return "Unknown date";
  }
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPrice(price) {
  if (!price || price <= 0) {
    return "Free";
  }
  return `₹${price.toLocaleString("en-IN")}`;
}

export default function BookingsDashboard({ bookings }) {
  const [error, setError] = useState("");
  const [activePassId, setActivePassId] = useState(null);
  const canvasRef = useRef(null);

  async function handleDownloadPass(booking) {
    if (!booking.pass?.id || !booking.pass?.qrImageUrl) {
      setError("Pass not available for this booking.");
      return;
    }

    setError("");
    setActivePassId(booking.pass.id);

    try {
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not prepare pass image.");
      }

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 62px sans-serif";
      ctx.fillText("CampusEvents Entry Pass", 80, 130);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "32px sans-serif";
      const eventTitleLabel = booking.eventExists === false
        ? `Event: ${booking.eventTitle} (Cancelled / Removed)`
        : `Event: ${booking.eventTitle}`;
      ctx.fillText(eventTitleLabel, 80, 240);
      ctx.fillText(`Ticket: ${booking.ticketTypeLabel}`, 80, 300);
      ctx.fillText(`Pass ID: ${booking.pass.id}`, 80, 360);
      ctx.fillText(`Booked on: ${formatDate(booking.createdAt)}`, 80, 420);
      if (booking.userName || booking.userEmail) {
        ctx.fillText(`Attendee: ${booking.userName || booking.userEmail}`, 80, 480);
      }
      if (booking.eventExists === false) {
        ctx.fillStyle = "#f87171";
        ctx.fillText("Notice: This event has been deleted by organizer", 80, 540);
      }

      const qr = new Image();
      qr.crossOrigin = "anonymous";
      const qrReady = new Promise((resolve, reject) => {
        if (qr.complete && qr.naturalWidth !== 0) {
          resolve();
        } else {
          qr.onload = () => resolve();
          qr.onerror = () => reject(new Error("Could not load QR code."));
        }
      });
      qr.src = booking.pass.qrImageUrl;
      await qrReady;

      const qrSize = 700;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 600;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
      ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "26px sans-serif";
      ctx.fillText(
        "Show this QR pass at entry for verification",
        230,
        qrY + qrSize + 80
      );

      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `${booking.pass.id}.png`;
      link.click();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download pass.");
    } finally {
      setActivePassId(null);
    }
  }

  if (!bookings.length) {
    return (
      <section className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-8 text-center shadow-[var(--shadow-lg)]">
          <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            My bookings
          </h1>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            You have no bookings yet. Explore events and reserve your spot.
          </p>
          <Button href="/#events" className="mt-6">
            Browse events
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)]">
          My bookings
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          View all your previous bookings and download event passes.
        </p>
        {error && (
          <p className="mt-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-2 text-sm text-[var(--accent)]">
            {error}
          </p>
        )}
      </header>

      <div className="space-y-4">
        {bookings.map((booking) => (
          <article
            key={booking.id}
            className={`rounded-2xl border bg-[var(--bg-card)] p-5 shadow-[var(--shadow-lg)] ${
              booking.eventExists === false
                ? "border-[var(--accent)]/30 opacity-95"
                : "border-[var(--border)]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    {booking.eventTitle}
                  </h2>
                  {booking.eventExists === false && (
                    <span className="rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)]">
                      This event no longer exists
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Booked on {formatDate(booking.createdAt)}
                </p>
              </div>

              {booking.eventExists && booking.eventId ? (
                <Link
                  href={`/events/${booking.eventId}`}
                  className="text-sm font-medium text-[var(--accent)] hover:underline"
                >
                  View event
                </Link>
              ) : (
                <span className="text-xs font-medium text-[var(--text-muted)] italic">
                  Event removed
                </span>
              )}
            </div>

            {booking.eventExists === false && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-2.5 text-xs text-[var(--accent)]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>
                  This event was removed by the administrator. It is no longer taking place on campus.
                </span>
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <p className="text-sm text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">Ticket:</span>{" "}
                {booking.ticketTypeLabel}
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">Amount:</span>{" "}
                {formatPrice(booking.price)}
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">Status:</span>{" "}
                <span className={booking.eventExists === false ? "font-semibold text-[var(--accent)]" : ""}>
                  {booking.status}
                </span>
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">Payment:</span>{" "}
                {booking.paymentStatus}
              </p>
            </div>

            {booking.pass?.id ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-xs text-[var(--text-muted)]">
                  Pass ID: {booking.pass.id}
                </span>
                <Button
                  type="button"
                  className="!rounded-xl"
                  onClick={() => handleDownloadPass(booking)}
                  disabled={activePassId === booking.pass.id}
                >
                  {activePassId === booking.pass.id
                    ? "Preparing..."
                    : booking.eventExists === false
                    ? "Download Receipt (Cancelled)"
                    : "Download Pass (PNG)"}
                </Button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                Pass not available for this booking.
              </p>
            )}
          </article>
        ))}
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </section>
  );
}
