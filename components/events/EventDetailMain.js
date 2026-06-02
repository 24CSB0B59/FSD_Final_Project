export default function EventDetailMain({ event, spotsLabel, gradientClass, icon }) {
  return (
    <div>
      <div
        className={`relative flex min-h-[200px] items-end overflow-hidden rounded-2xl bg-gradient-to-br ${gradientClass} p-8 sm:min-h-[240px]`}
      >
        <span className="absolute right-6 top-6 text-5xl opacity-90">{icon}</span>
        <span className="rounded-full bg-white/20 px-4 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
          {event.category}
        </span>
      </div>

      <h1 className="font-display mt-8 text-3xl font-bold leading-tight text-[var(--text-primary)] sm:text-4xl">
        {event.title}
      </h1>

      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        <MetaItem label="Date" value={event.date} />
        <MetaItem label="Time" value={event.time} />
        <MetaItem label="Location" value={event.location} />
        <MetaItem label="Availability" value={spotsLabel} />
      </dl>

      <div className="mt-10">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          About this event
        </h2>
        <p className="mt-3 leading-relaxed text-[var(--text-secondary)]">{event.description}</p>
      </div>
    </div>
  );
}

function MetaItem({ label, value }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3">
      <dt className="text-xs font-medium uppercase tracking-wider text-[var(--accent-gold)]">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}
