import PageShell from "@/components/layout/PageShell";
import Button from "@/components/ui/Button";

export default function EventNotFound() {
  return (
    <PageShell>
      <section className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center">
        <div className="mb-4 inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/30">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        </div>
        <h1 className="font-display text-3xl font-bold text-[var(--text-primary)]">
          This event no longer exists
        </h1>
        <p className="mt-3 max-w-md text-sm text-[var(--text-secondary)]">
          This event was removed by the administrator or is no longer taking place on campus.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" href="/dashboard">
            My Registrations
          </Button>
          <Button variant="primary" href="/#events">
            Browse Active Events
          </Button>
        </div>
      </section>
    </PageShell>
  );
}
