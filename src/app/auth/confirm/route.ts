import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase.server";
import { getResidentAccess } from "@/lib/resident-access.server";

const allowedOtpTypes: EmailOtpType[] = ["invite", "magiclink", "email"];

function safeNextPath(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/resident-documents";
}

export async function GET(request: NextRequest) {
  const url = new URL("/login", request.url);
  const nextPath = safeNextPath(request.nextUrl.searchParams.get("next"));
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const typeValue = request.nextUrl.searchParams.get("type");
  const supabase = await createSupabaseServerClient();

  if (!tokenHash || !typeValue || !allowedOtpTypes.includes(typeValue as EmailOtpType)) {
    url.searchParams.set("error", "link");
    return NextResponse.redirect(url);
  }

  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: typeValue as EmailOtpType,
  });
  if (verifyError) {
    url.searchParams.set("error", typeValue === "invite" ? "invite" : "link");
    return NextResponse.redirect(url);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user?.email) {
    url.searchParams.set("error", "access");
    return NextResponse.redirect(url);
  }

  const admin = createSupabaseAdminClient();
  const { data: pendingInvitation, error: invitationLookupError } = await admin
    .from("resident_invitations")
    .select("id")
    .eq("email", user.email.toLowerCase())
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (invitationLookupError) throw invitationLookupError;

  if (typeValue === "invite" || pendingInvitation) {
    const { error } = await admin.rpc("accept_resident_invitation", {
      p_user_id: user.id,
      p_email: user.email,
    });
    if (error) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      url.searchParams.set("error", "invite");
      return NextResponse.redirect(url);
    }
  } else if (!(await getResidentAccess())) {
    const isBootstrapAdmin =
      user.email.toLowerCase() ===
      process.env.RESIDENT_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    if (!isBootstrapAdmin) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      url.searchParams.set("error", "access");
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
