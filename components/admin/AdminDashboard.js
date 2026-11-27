"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import AdminEventFormModal from "@/components/admin/AdminEventFormModal";
import AdminDeleteConfirmModal from "@/components/admin/AdminDeleteConfirmModal";
import { formatSpots } from "@/lib/format-spots";
import { formatPriceINR } from "@/lib/ticket-pricing";

export default function AdminDashboard({
  initialEvents = [],
  initialBookings = [],
  stats = {},
}) {
  const [activeTab, setActiveTab] = useState("events"); // 'events' | 'bookings'
  const [events, setEvents] = useState(initialEvents);
  const [bookings, setBookings] = useState(initialBookings);

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);

  // Filters
  const [eventSearch, setEventSearch] = useState("");
  const [eventCategoryFilter, setEventCategoryFilter] = useState("All");
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingTicketFilter, setBookingTicketFilter] = useState("All");

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchCat =
        eventCategoryFilter === "All" || ev.category === eventCategoryFilter;
      const q = eventSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [events, eventCategoryFilter, eventSearch]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const matchTicket =
        bookingTicketFilter === "All" || b.ticketType === bookingTicketFilter;
      const q = bookingSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        b.userName?.toLowerCase().includes(q) ||
        b.userEmail?.toLowerCase().includes(q) ||
        b.eventTitle?.toLowerCase().includes(q) ||
        b.passId?.toLowerCase().includes(q);
      return matchTicket && matchSearch;
    });
  }, [bookings, bookingTicketFilter, bookingSearch]);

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
    <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-bold text-[var(--text-primary)]">
              Admin Control Center
            </h1>
            <span className="rounded-full border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/10 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-gold)] uppercase tracking-wider">
              Admin
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Create, update, and delete campus events, and manage attendee registrations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={handleCreateClick} className="!rounded-xl">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-1.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add New Event
          </Button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Total Events
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {events.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {events.filter((e) => typeof e.spots === "number" && e.spots <= 0).length} sold out
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Total Bookings
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--accent-gold)]">
            {stats.totalBookings || bookings.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Across all events
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Platform Revenue
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {formatPriceINR(stats.totalRevenue || 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Via Razorpay test / live
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Registered Users
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {stats.totalUsers || "—"}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Campus community
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-2 border-b border-[var(--border)] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("events")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "events"
              ? "bg-[var(--accent)] text-white shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          Events Manager ({events.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("bookings")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "bookings"
              ? "bg-[var(--accent)] text-white shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          All Registrations ({bookings.length})
        </button>
      </div>

      {/* Events Manager Tab */}
      {activeTab === "events" && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <input
                type="search"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder="Search events..."
                className="w-full rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-2 pl-9 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-gold)]"
              />
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">Category:</span>
              <select
                value={eventCategoryFilter}
                onChange={(e) => setEventCategoryFilter(e.target.value)}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              >
                <option value="All">All Categories</option>
                <option value="Academic">Academic</option>
                <option value="Sports">Sports</option>
                <option value="Arts">Arts</option>
                <option value="Social">Social</option>
                <option value="Career">Career</option>
              </select>
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] p-12 text-center">
              <p className="font-display text-lg text-[var(--text-primary)]">No events match your criteria</p>
              <Button variant="outline" className="mt-4" onClick={() => { setEventSearch(""); setEventCategoryFilter("All"); }}>
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((ev) => (
                <article
                  key={ev.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-sm transition-all hover:border-[var(--accent-gold)]/50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/30 px-2.5 py-0.5 text-xs font-medium text-[var(--accent-gold)]">
                        {ev.category}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {formatSpots(ev.spots)}
                      </span>
                    </div>

                    <h3 className="font-display mt-3 text-lg font-bold text-[var(--text-primary)] leading-snug">
                      {ev.title}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-xs text-[var(--text-muted)]">
                      {ev.description}
                    </p>

                    <div className="mt-4 space-y-1 text-xs text-[var(--text-secondary)]">
                      <p>📅 {ev.date} · {ev.time}</p>
                      <p>📍 {ev.location}</p>
                      {ev.bookingsCount !== undefined && (
                        <p className="text-[var(--accent-gold)] font-medium">
                          👥 {ev.bookingsCount} confirmed registration{ev.bookingsCount === 1 ? "" : "s"}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-[var(--border)] pt-4">
                    <Link
                      href={`/events/${ev.id}`}
                      className="flex-1 rounded-lg border border-[var(--border)] py-1.5 text-center text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
                    >
                      View Live
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleEditClick(ev)}
                      className="flex-1 rounded-lg border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/10 py-1.5 text-center text-xs font-semibold text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/20 transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(ev)}
                      className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-1.5 text-center text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
                      title="Delete Event"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* All Registrations Tab */}
      {activeTab === "bookings" && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <input
                type="search"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search attendee, event, pass ID..."
                className="w-full rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-2 pl-9 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-gold)]"
              />
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">Ticket Type:</span>
              <select
                value={bookingTicketFilter}
                onChange={(e) => setBookingTicketFilter(e.target.value)}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              >
                <option value="All">All Tickets</option>
                <option value="student">Student</option>
                <option value="non-student">Non-student</option>
              </select>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] p-12 text-center">
              <p className="font-display text-lg text-[var(--text-primary)]">No registrations match your search</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--bg-elevated)] text-xs uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Attendee</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Pass ID</th>
                    <th className="px-4 py-3">Student ID</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[var(--bg-elevated)]/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[var(--text-primary)]">{b.userName}</p>
                        <p className="text-xs text-[var(--text-muted)]">{b.userEmail}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[var(--text-primary)]">{b.eventTitle}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
                          b.ticketType === "student"
                            ? "bg-blue-500/10 text-blue-400 border border-blue-500/30"
                            : "bg-purple-500/10 text-purple-400 border border-purple-500/30"
                        }`}>
                          {b.ticketType === "student" ? "Student" : "Non-student"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[var(--accent-gold)]">
                        {formatPriceINR(b.price)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-mono text-[var(--text-secondary)]">
                        {b.passId || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {b.studentIdUrl ? (
                          <a
                            href={b.studentIdUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                          >
                            <span>View PDF</span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6m4-3h6v6m-11 5L21 3" />
                            </svg>
                          </a>
                        ) : (
                          <span className="text-[var(--text-muted)]">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--text-muted)]">
                        {b.createdAt ? new Date(b.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Form Modal (Create or Edit) */}
      <AdminEventFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialEvent={editingEvent}
        onSaved={handleEventSaved}
      />

      {/* Delete Confirmation Modal */}
      <AdminDeleteConfirmModal
        isOpen={Boolean(deletingEvent)}
        event={deletingEvent}
        onClose={() => setDeletingEvent(null)}
        onDeleted={handleEventDeleted}
      />
    </div>
  );
}

