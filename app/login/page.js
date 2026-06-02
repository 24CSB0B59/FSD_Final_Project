import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import LoginForm from "@/components/auth/LoginForm";

export const metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <PageShell>
      <section className="flex flex-1 items-center justify-center px-5 py-16 lg:px-8">
        <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-[var(--bg-secondary)]" />}>
          <LoginForm />
        </Suspense>
      </section>
    </PageShell>
  );
}
