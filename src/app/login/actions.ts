"use server";

import { createSupabaseAdminClient, createSupabaseServerClient, getConfiguredSiteUrl } from "@/lib/supabase.server";

export type LoginActionState = {
  message: string;
};

const genericMessage = "If this email has active resident access, a sign-in link will be sent.";

export async function requestSignInLink(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { message: "Enter a valid email address." };
  }

  const admin = createSupabaseAdminClient();
  const { data: membership, error: membershipError } = await admin
    .from("resident_memberships")
    .select("status")
    .eq("email", email)
    .maybeSingle();

  if (membershipError) throw membershipError;

  const isBootstrapAdmin =
    email === process.env.RESIDENT_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();

  if (membership?.status === "active" || isBootstrapAdmin) {
    const supabase = await createSupabaseServerClient();
    const nextPath = isBootstrapAdmin ? "/admin/bootstrap" : "/resident-documents";
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${getConfiguredSiteUrl()}/auth/confirm?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) throw error;
  }

  return { message: genericMessage };
}
