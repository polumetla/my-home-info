import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  hasTrustedRequestOrigin,
} from "@/lib/supabase.server";
import { getResidentAccess } from "@/lib/resident-access.server";

export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
  }
  const access = await getResidentAccess();
  if (access) {
    return NextResponse.json({ error: "An active admin already exists or this account already has access." }, { status: 409 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user?.email) return NextResponse.json({ error: "Sign in with the designated bootstrap account first." }, { status: 401 });

  const expectedEmail = process.env.RESIDENT_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const expectedToken = process.env.RESIDENT_BOOTSTRAP_TOKEN;
  const providedToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expectedEmail || !expectedToken || Buffer.byteLength(expectedToken) < 32) {
    return NextResponse.json({ error: "First-admin bootstrap is not configured." }, { status: 503 });
  }

  const provided = Buffer.from(providedToken);
  const expected = Buffer.from(expectedToken);
  if (
    user.email.toLowerCase() !== expectedEmail ||
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return NextResponse.json({ error: "Bootstrap authorization failed." }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc("bootstrap_first_resident_admin", {
    p_user_id: user.id,
    p_email: user.email,
  });
  if (error) {
    const conflict = error.message.includes("admin_already_bootstrapped");
    return NextResponse.json(
      { error: conflict ? "The first admin has already been bootstrapped." : "Admin bootstrap failed." },
      { status: conflict ? 409 : 500 },
    );
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
