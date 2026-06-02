import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--bg-secondary)]">
      <div className="mx-auto max-w-6xl px-5 py-12 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Campus<span className="text-[var(--accent-gold)]">Events</span>
            </p>
            <p className="mt-2 max-w-xs text-sm text-[var(--text-muted)]">
              Discover, join, and celebrate everything happening on our campus.
            </p>
          </div>
          <div className="flex gap-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
                Explore
              </p>
              <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                <li>
                  <Link href="/#events" className="hover:text-[var(--accent)] transition-colors">
                    Browse Events
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-[var(--accent)] transition-colors">
                    Create Account
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="gold-line my-8" />
        <p className="text-center text-xs text-[var(--text-muted)]">
           {new Date().getFullYear()} CampusEvents.
        </p>
      </div>
    </footer>
  );
}
