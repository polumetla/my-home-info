import { NextResponse, type NextRequest } from "next/server";
import { getResidentAccess } from "@/lib/resident-access.server";
import { hasTrustedRequestOrigin } from "@/lib/supabase.server";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  if (!hasTrustedRequestOrigin(_request)) {
    return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
  }
  const access = await getResidentAccess("admin");
  if (!access) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const { userId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid resident." }, { status: 400 });
  }
  const { error } = await access.admin.rpc("revoke_resident_access", {
    p_user_id: userId,
  });
  if (error) {
    const lastAdmin = error.message.includes("cannot_revoke_last_active_admin");
    return NextResponse.json(
      { error: lastAdmin ? "The last active admin cannot be revoked." : "Resident access could not be revoked." },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
