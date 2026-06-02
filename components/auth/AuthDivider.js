export default function AuthDivider() {
  return (
    <div className="relative my-6">
      <div className="absolute inset-0 flex items-center" aria-hidden>
        <div className="w-full border-t border-[var(--border)]" />
      </div>
      <p className="relative mx-auto w-fit bg-[var(--bg-card)] px-3 text-xs uppercase tracking-wider text-[var(--text-muted)]">
        or
      </p>
    </div>
  );
}
