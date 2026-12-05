import type { Metadata } from "next";
import { AdminConsole } from "./admin-console";
import { requireResidentAccess } from "@/lib/resident-access.server";

export const metadata: Metadata = {
  title: "Resident access administration",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { admin } = await requireResidentAccess("admin", "/admin");
  const [{ data: invitations, error: invitationsError }, { data: memberships, error: membershipsError }] =
    await Promise.all([
      admin
        .from("resident_invitations")
        .select("id,email,status,created_at,expires_at")
        .order("created_at", { ascending: false }),
      admin
        .from("resident_memberships")
        .select("user_id,email,role,status,created_at")
        .order("created_at", { ascending: false }),
    ]);

  if (invitationsError) throw invitationsError;
  if (membershipsError) throw membershipsError;

  const now = Date.now();
  const invitationRows = (invitations ?? []).map((invitation) => ({
    ...invitation,
    status:
      invitation.status === "pending" && new Date(invitation.expires_at).getTime() <= now
        ? "expired"
        : invitation.status,
  }));

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-dark">Administration</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Resident access</h1>
      </header>
      <AdminConsole invitations={invitationRows} memberships={memberships ?? []} />
    </div>
  );
}
