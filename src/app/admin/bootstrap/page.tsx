import type { Metadata } from "next";
import { BootstrapForm } from "../bootstrap-form";

export const metadata: Metadata = {
  title: "Bootstrap resident administrator",
  robots: { index: false, follow: false },
};

export default function BootstrapAdminPage() {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-accent-dark">One-time setup</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Bootstrap first admin</h1>
      <p className="mt-3 text-ink-muted">
        Sign in using the configured bootstrap-admin email, then enter the one-time token from your deployment environment.
        This only works before any admin membership exists.
      </p>
      <BootstrapForm />
    </section>
  );
}
