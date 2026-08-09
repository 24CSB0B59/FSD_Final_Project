"use client";

import { useSession } from "next-auth/react";
import Button from "@/components/ui/Button";
import HeroVisual from "@/components/home/HeroVisual";

export default function Hero() {
  const { data: session } = useSession();

  return (
    <section className="relative overflow-hidden px-5 pb-16 pt-12 lg:px-8 lg:pt-20">
      <div
        className="pointer-events-none absolute inset-0 opacity-100"
        style={{ background: "var(--hero-gradient)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[var(--accent)]/5 blur-3xl"
        style={{ animation: "float 8s ease-in-out infinite" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[var(--accent-gold)]/10 blur-3xl"
        style={{ animation: "float 10s ease-in-out infinite 1s" }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-6xl">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_minmax(280px,380px)] lg:gap-12">
          <div>
            <p className="animate-fade-up stagger-1 mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-[var(--accent-gold)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-gold)] animate-[shimmer_2s_ease-in-out_infinite]" />
              Stay on Top of Campus Events
            </p>

            <h1 className="animate-fade-up stagger-2 font-display text-4xl font-bold leading-[1.1] tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl">
              Every event worth
              <br />
              <span className="bg-gradient-to-r from-[var(--accent)] to-[var(--accent-gold)] bg-clip-text text-transparent">
                showing up for
              </span>
            </h1>

            <p className="animate-fade-up stagger-3 mt-6 max-w-xl text-lg leading-relaxed text-[var(--text-secondary)]">
              From Technical Fests to Cultural Nights—browse what&apos;s happening, save your spot,
              and never miss a moment on campus.
            </p>

            <div className="animate-fade-up stagger-4 mt-10 flex flex-wrap items-center gap-4">
              {session?.user ? (
                <Button variant="primary" href="/dashboard">
                  Go to Dashboard
                </Button>
              ) : (
                <Button variant="primary" href="/signup">
                  Get started free
                </Button>
              )}
              <Button variant="outline" href="/#events">
                Browse events
              </Button>
            </div>

            <dl className="animate-fade-up stagger-5 mt-14 grid grid-cols-1 gap-6 border-t border-[var(--border)] pt-10 sm:grid-cols-3 sm:gap-4">
              {[
                { label: "Cultural Festivals", value: "Music, Dance & Arts" },
                { label: "Technical Fests", value: "Innovation & Competition" },
                { label: "Sports Events", value: "Action & Team Spirit" },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-xs text-[var(--text-muted)]">{stat.label}</dt>
                  <dd className="font-display mt-1 text-base font-semibold leading-snug text-[var(--accent-gold)] sm:text-lg">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="animate-fade-up stagger-3 flex justify-center lg:justify-end">
            <HeroVisual />
          </div>
        </div>
      </div>
    </section>
  );
}
