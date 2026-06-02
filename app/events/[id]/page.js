import Link from "next/link";
import { notFound } from "next/navigation";
import PageShell from "@/components/layout/PageShell";
import EventDetailClient from "@/components/events/EventDetailClient";
import { getEventById } from "@/lib/events";
import { isWalkInRegistration } from "@/lib/event-registration";
import { TICKET_PRICES } from "@/lib/ticket-pricing";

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

export async function generateMetadata({ params }) {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) {
    return { title: "Event not found" };
  }
  return {
    title: event.title,
    description: event.description,
  };
}

export default async function EventDetailPage({ params }) {
  const { id } = await params;
  const event = await getEventById(id);

  if (!event) {
    notFound();
  }

  const gradientClass = CATEGORY_STYLES[event.category] ?? CATEGORY_STYLES.Academic;
  const icon = CATEGORY_ICONS[event.category] ?? "📅";
  const isWalkIn = isWalkInRegistration(event.spots);

  return (
    <PageShell>
      <article className="px-5 py-10 lg:px-8 lg:py-14">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/#events"
            className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
          >
            <BackIcon />
            Back to events
          </Link>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px] lg:items-start">
            <EventDetailClient
              event={event}
              isWalkIn={isWalkIn}
              ticketPrices={TICKET_PRICES}
              gradientClass={gradientClass}
              icon={icon}
            />
          </div>
        </div>
      </article>
    </PageShell>
  );
}

function BackIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}
