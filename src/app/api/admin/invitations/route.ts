import { NextResponse, type NextRequest } from "next/server";
import { getResidentAccess } from "@/lib/resident-access.server";
import { getConfiguredSiteUrl, hasTrustedRequestOrigin } from "@/lib/supabase.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await getResidentAccess("admin");
  if (!access) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const { data, error } = await access.admin
    .from("resident_invitations")
    .select("id,email,status,created_at,expires_at,accepted_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return NextResponse.json({ invitations: data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
  }
  const access = await getResidentAccess("admin");
  if (!access) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const body: unknown = await request.json();
  const email = typeof body === "object" && body !== null && "email" in body
    ? String(body.email).trim().toLowerCase()
    : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const redirectTo = `${getConfiguredSiteUrl()}/auth/confirm?next=%2Fresident-documents`;
  const { data: invitationId, error: createError } = await access.admin.rpc(
    "create_resident_invitation",
    { p_email: email, p_invited_by: access.user.id },
  );
  if (createError) {
    const conflict = createError.message.includes("resident_already_active") ||
      createError.code === "23505";
    return NextResponse.json(
      { error: conflict ? "An active resident or pending invitation already exists for that email." : "Could not create the invitation." },
      { status: conflict ? 409 : 500 },
    );
  }

  const { error: inviteError } = await access.admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  const { error: deliveryError } = inviteError
    ? await access.admin.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
      })
    : { error: null };
  if (inviteError && deliveryError) {
    const { error: revokeError } = await access.admin
      .from("resident_invitations")
      .update({ status: "revoked" })
      .eq("id", invitationId);
    if (revokeError) throw revokeError;
    return NextResponse.json(
      { error: "The invitation could not be emailed. Check the Supabase email provider and try again." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
