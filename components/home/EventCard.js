import Link from "next/link";
import { formatSpots } from "@/lib/format-spots";

const CATEGORY_STYLES = {
  Academic: "from-navy/80 to-navy-deep/90",
  Sports: "from-sage/80 to-navy/80",
  Arts: "from-burgundy/70 to-burgundy-light/80",
  Social: "from-gold/60 to-burgundy/70",
  Career: "from-ink/70 to-navy/80",
};

const CATEGORY_ICONS = {
  Academic: "📚",
  Sports: "🏆",
  Arts: "🎭",
  Social: "🎉",
  Career: "💼",
};

export default function EventCard({
  event,
  index = 0,
  liveSpots,
  isAdmin = false,
  onEdit,
  onDelete,
}) {
  const gradient = CATEGORY_STYLES[event.category] ?? CATEGORY_STYLES.Academic;
  const icon = CATEGORY_ICONS[event.category] ?? "📅";
  const stagger = Math.min(index + 1, 6);
  const displaySpots = liveSpots !== undefined ? liveSpots : event.spots;

  return (
    <article
      className={`card-hover animate-fade-up stagger-${stagger} group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow)] backdrop-blur-sm`}
    >
      <div
        className={`relative flex h-36 items-end bg-gradient-to-br ${gradient} p-5`}
      >
        <span className="absolute right-4 top-4 text-3xl opacity-90 transition-transform duration-300 group-hover:scale-110">
          {icon}
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {event.category}
          </span>
          {isAdmin && (
            <span className="rounded-full bg-[var(--accent-gold)] px-2.5 py-0.5 text-[10px] font-bold text-slate-900 uppercase tracking-wider">
              Admin
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
          {event.title}
        </h3>
        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[var(--text-muted)]">
          {event.description}
        </p>

        <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
          <li className="flex items-center gap-2">
            <CalendarIcon />
            {event.date} · {event.time}
          </li>
          <li className="flex items-center gap-2">
            <PinIcon />
            {event.location}
          </li>
          <li className="flex items-center gap-2">
            <UsersIcon />
            {formatSpots(displaySpots)}
          </li>
        </ul>

        <div className={`mt-5 flex items-center gap-2`}>
          <Link
            href={`/events/${event.id}`}
            className="flex-1 rounded-xl border border-[var(--border-strong)] py-2 text-center text-sm font-medium text-[var(--text-primary)] transition-all hover:border-[var(--accent)] hover:bg-[var(--bg-secondary)] hover:text-[var(--accent)]"
          >
            View details
          </Link>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onEdit?.(event)}
                className="rounded-xl border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/10 px-3 py-2 text-xs font-semibold text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/20 transition-colors"
                title="Edit event"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(event)}
                className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
                title="Delete event"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function CalendarIcon() {
  return (
    <svg className="shrink-0 opacity-60" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg className="shrink-0 opacity-60" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg className="shrink-0 opacity-60" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
