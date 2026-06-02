import PageShell from "@/components/layout/PageShell";
import Button from "@/components/ui/Button";

export default function EventNotFound() {
  return (
    <PageShell>
      <section className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-[var(--text-primary)]">Event not found</h1>
        <p className="mt-3 max-w-md text-[var(--text-secondary)]">
          This event may have been removed or the link is incorrect.
        </p>
        <Button variant="primary" href="/#events" className="mt-8">
          Browse events
        </Button>
      </section>
    </PageShell>
  );
}
