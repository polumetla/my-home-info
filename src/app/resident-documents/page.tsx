import type { Metadata } from "next";
import Link from "next/link";
import { requireResidentAccess } from "@/lib/resident-access.server";
import { signOutResident } from "./actions";

export const metadata: Metadata = {
  title: "Private resident documents",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ResidentDocumentsPage() {
  const { admin, membership } = await requireResidentAccess("resident", "/resident-documents");
  const { data: documents, error } = await admin
    .from("resident_documents")
    .select("id,title,description,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-dark">Resident access</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Private resident documents</h1>
          <p className="mt-2 text-sm text-slate-500">Signed in as {membership.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {membership.role === "admin" ? (
            <Link href="/admin" className="text-sm font-semibold text-accent-dark hover:underline">
              Manage resident access
            </Link>
          ) : null}
          <form action={signOutResident}>
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-ink-muted hover:bg-slate-50">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm text-ink-muted">
          Private files are stored outside the public site and each download is authorized on the server.
        </p>
        {!documents?.length ? (
          <p className="mt-4 text-sm text-ink-muted">No resident documents are available yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {documents.map((document) => (
              <li key={document.id} className="py-4 first:pt-1">
                <a
                  href={`/api/resident/documents/${document.id}/download`}
                  className="font-semibold text-accent-dark hover:underline"
                >
                  {document.title}
                </a>
                {document.description ? <p className="mt-1 text-sm text-ink-muted">{document.description}</p> : null}
                <p className="mt-1 text-xs text-slate-500">
                  Added {new Date(document.created_at).toLocaleDateString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
