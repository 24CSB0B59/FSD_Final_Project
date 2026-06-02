"use client";

import { useEffect, useMemo, useState } from "react";
import EventCard from "@/components/home/EventCard";
import { isNumericSpots } from "@/lib/format-spots";

export default function EventGrid({ events }) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [liveSpots, setLiveSpots] = useState({});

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

  return (
    <section id="events" className="scroll-mt-24 px-5 py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="animate-fade-up flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]">
              Discover
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              Upcoming events / Live events
            </h2>
            <p className="mt-2 max-w-md text-[var(--text-secondary)]">
            Happy Browsing!
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              placeholder="Search events..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20"
            />
          </div>
        </div>

        {/* <div className="animate-fade-up stagger-2 mt-8 flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 ${
                activeCategory === category
                  ? "bg-[var(--accent)] text-white shadow-md"
                  : "border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--text-primary)]"
              }`}
            >
              {category}
            </button>
          ))}
        </div> */}

        {filteredEvents.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event, index) => (
              <EventCard
                key={event.id}
                event={event}
                index={index}
                liveSpots={liveSpots[event.id]}
              />
            ))}
          </div>
        ) : (
          <div className="mt-16 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] px-8 py-16 text-center">
            <p className="font-display text-lg text-[var(--text-primary)]">No events found</p>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Try a different search or category filter.
            </p>
          </div>
        )}
      </div>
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
