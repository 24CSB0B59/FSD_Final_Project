import Link from "next/link";
import PageShell from "@/components/layout/PageShell";

export default function DbConnectionError({ message }) {
  return (
    <PageShell>
      <div className="mx-auto max-w-lg px-5 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
          Cannot reach the database
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          {message ??
            "MongoDB Atlas rejected the connection. This is usually fixed in the Atlas dashboard, not in app code."}
        </p>
        <ol className="mt-6 space-y-2 text-left text-sm text-[var(--text-secondary)]">
          <li>
            <strong className="text-[var(--text-primary)]">Network Access</strong> — open{" "}
            <a
              href="https://cloud.mongodb.com/v2#/security/network/accessList"
              className="text-[var(--accent)] underline"
              target="_blank"
              rel="noreferrer"
            >
              Atlas → Network Access
            </a>
            , click <em>Add IP Address</em>, choose <em>Allow Access from Anywhere</em>{" "}
            (<code className="text-xs">0.0.0.0/0</code>) for local dev, and save.
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">Database Access</strong> — confirm the
            database user in <code className="text-xs">MONGODB_URI</code> exists and the password
            matches (reset in Atlas if unsure).
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">Connection string</strong> — in Atlas →
            Connect → Drivers, copy a fresh <code className="text-xs">mongodb+srv://</code> URI into{" "}
            <code className="text-xs">MONGODB_URI</code>.
          </li>
          <li>Restart <code className="text-xs">npm run dev</code> after changes.</li>
        </ol>
        <Link
          href="/"
          className="mt-8 inline-block text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Retry
        </Link>
      </div>
    </PageShell>
  );
}
