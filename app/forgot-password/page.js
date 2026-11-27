import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import PageShell from "@/components/layout/PageShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata = {
  title: "Forgot Password | CampusEvents",
  description: "Reset your CampusEvents account password.",
};

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }

  return (
    <PageShell>
      <section className="flex flex-1 items-center justify-center px-5 py-16 lg:px-8">
        <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-[var(--bg-secondary)]" />}>
          <ForgotPasswordForm />
        </Suspense>
      </section>
    </PageShell>
  );
}

