"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";

export default function AdminDeleteConfirmModal({
  isOpen,
  event,
  onClose,
  onDeleted,
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !event) return null;

  async function handleDelete() {
    setError("");
    setDeleting(true);

    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete event.");
      }

      onDeleted?.(event.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete event.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      aria-describedby="delete-dialog-desc"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6 shadow-2xl">
        <div className="flex items-center gap-3 text-[var(--accent)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]/10">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>
          <h3 id="delete-dialog-title" className="font-display text-lg font-bold text-[var(--text-primary)]">
            Delete Event
          </h3>
        </div>

        <p id="delete-dialog-desc" className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
          Are you sure you want to delete <strong>{event.title}</strong>? This will remove the event from the website and cancel any active spot reservations. This action cannot be undone.
        </p>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-2 text-xs text-[var(--accent)]"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white shadow-md hover:opacity-90 disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete Event"}
          </button>
        </div>
      </div>
    </div>
  );
}

