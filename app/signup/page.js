import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import PageShell from "@/components/layout/PageShell";
import SignupForm from "@/components/auth/SignupForm";

export const metadata = {
  title: "Sign up",
};

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }) {
  const session = await auth();
  if (session?.user) {
    const params = await searchParams;
    const callbackUrl = params?.callbackUrl;
    const targetUrl = callbackUrl && callbackUrl.startsWith("/") ? callbackUrl : "/";
    redirect(targetUrl);
  }

  return (
    <PageShell>
      <section className="flex flex-1 items-center justify-center px-5 py-16 lg:px-8">
        <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-[var(--bg-secondary)]" />}>
          <SignupForm />
        </Suspense>
      </section>
    </PageShell>
  );
}
