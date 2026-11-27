"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import EventCard from "@/components/home/EventCard";
import AdminEventFormModal from "@/components/admin/AdminEventFormModal";
import AdminDeleteConfirmModal from "@/components/admin/AdminDeleteConfirmModal";
import Button from "@/components/ui/Button";
import { isNumericSpots } from "@/lib/format-spots";

export default function EventGrid({ events: initialEvents }) {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [events, setEvents] = useState(initialEvents);
  const [activeCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [liveSpots, setLiveSpots] = useState({});

  // Modals state for admin
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);

  const numericEventIds = useMemo(
    () => events.filter((e) => isNumericSpots(e.spots)).map((e) => e.id),
    [events]
  );

  useEffect(() => {
    if (numericEventIds.length === 0) {
      return;
    }

    async function pollSpots() {
      try {
        const res = await fetch(
          `/api/events/availability?ids=${numericEventIds.join(",")}`
        );
        if (!res.ok) {
          return;
        }
        const data = await res.json();
        setLiveSpots(data.spots ?? {});
      } catch {
        /* ignore */
      }
    }

    pollSpots();
    const interval = setInterval(pollSpots, 4000);
    return () => clearInterval(interval);
  }, [numericEventIds]);

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesCategory =
        activeCategory === "All" || event.category === activeCategory;
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        event.title.toLowerCase().includes(query) ||
        event.description.toLowerCase().includes(query) ||
        event.location.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search, events]);

  function handleCreateClick() {
    setEditingEvent(null);
    setIsFormOpen(true);
  }

  function handleEditClick(ev) {
    setEditingEvent(ev);
    setIsFormOpen(true);
  }

  function handleDeleteClick(ev) {
    setDeletingEvent(ev);
  }

  function handleEventSaved(savedEvent) {
    setEvents((prev) => {
      const index = prev.findIndex((e) => e.id === savedEvent.id);
      if (index >= 0) {
        const copy = [...prev];
        copy[index] = { ...copy[index], ...savedEvent };
        return copy;
      }
      return [savedEvent, ...prev];
    });
  }

  function handleEventDeleted(deletedId) {
    setEvents((prev) => prev.filter((e) => e.id !== deletedId));
  }

  return (
    <section id="events" className="scroll-mt-24 px-5 py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="animate-fade-up flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]">
                Discover
              </p>
              {isAdmin && (
                <span className="rounded-full border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/10 px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent-gold)] uppercase tracking-wider">
                  Admin Active
                </span>
              )}
            </div>
            <h2 className="font-display mt-2 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              Upcoming events / Live events
            </h2>
            <p className="mt-2 max-w-md text-[var(--text-secondary)]">
              Happy Browsing!
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                placeholder="Search events..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20"
              />
            </div>

            {isAdmin && (
              <Button
                variant="primary"
                onClick={handleCreateClick}
                className="!rounded-full whitespace-nowrap !px-4 !py-2 text-xs font-semibold"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-1">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Add Event
              </Button>
            )}
          </div>
        </div>

        {filteredEvents.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event, index) => (
              <EventCard
                key={event.id}
                event={event}
                index={index}
                liveSpots={liveSpots[event.id]}
                isAdmin={isAdmin}
                onEdit={handleEditClick}
                onDelete={handleDeleteClick}
              />
            ))}
          </div>
        ) : (
          <div className="mt-16 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] px-8 py-16 text-center">
            <p className="font-display text-lg text-[var(--text-primary)]">No events found</p>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Try a different search query.
            </p>
          </div>
        )}
      </div>

      {/* Admin Modals */}
      <AdminEventFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialEvent={editingEvent}
        onSaved={handleEventSaved}
      />

      <AdminDeleteConfirmModal
        isOpen={Boolean(deletingEvent)}
        event={deletingEvent}
        onClose={() => setDeletingEvent(null)}
        onDeleted={handleEventDeleted}
      />
    </section>
  );
}

function SearchIcon({ className }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
    </svg>
  );
}
