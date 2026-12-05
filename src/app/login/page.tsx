import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = {
  title: "Resident sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-accent-dark">Resident access</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Sign in</h1>
      <p className="mt-3 text-ink-muted">
        Residents with active access can sign in using a one-time email link. Accounts are invite-only.
      </p>
      <SignInForm />
      <LoginError searchParams={searchParams} />
      <p className="mt-6 text-sm text-ink-muted">
        Looking for public community information? <Link href="/" className="font-medium text-accent-dark hover:underline">Go to the home page</Link>.
      </p>
    </section>
  );
}

async function LoginError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
      {error === "access" || error === "invite"
        ? "This link is invalid, expired, or your resident access is not active."
        : "We could not verify that sign-in link. Please request a new one."}
    </p>
  );
}
