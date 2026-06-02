import Link from "next/link";

const variants = {
  primary: "btn-primary px-6 py-2.5 rounded-full text-sm font-medium tracking-wide",
  outline: "btn-outline px-6 py-2.5 rounded-full text-sm font-medium tracking-wide",
  ghost:
    "px-4 py-2 rounded-full text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors",
};

export default function Button({
  children,
  variant = "primary",
  href,
  className = "",
  type = "button",
  ...props
}) {
  const classes = `${variants[variant] ?? variants.primary} ${className}`;

  if (href) {
    return (
      <Link href={href} className={`inline-flex items-center justify-center ${classes}`} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={`inline-flex items-center justify-center ${classes}`} {...props}>
      {children}
    </button>
  );
}
