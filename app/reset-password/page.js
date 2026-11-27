import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import PageShell from "@/components/layout/PageShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export const metadata = {
  title: "Reset Password | CampusEvents",
  description: "Set a new password for your CampusEvents account.",
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }

  return (
    <PageShell>
      <section className="flex flex-1 items-center justify-center px-5 py-16 lg:px-8">
        <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-[var(--bg-secondary)]" />}>
          <ResetPasswordForm />
        </Suspense>
      </section>
    </PageShell>
  );
}

