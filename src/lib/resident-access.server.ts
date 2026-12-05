import "server-only";

import { redirect } from "next/navigation";
import { hasMembershipAccess, type MembershipRole, type MembershipStatus } from "@/lib/access-control";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase.server";

export type ResidentMembership = {
  user_id: string;
  email: string;
  role: MembershipRole;
  status: MembershipStatus;
  created_at: string;
};

export async function getResidentAccess(requiredRole: MembershipRole = "resident") {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) return null;

  const admin = createSupabaseAdminClient();
  const { data: membership, error } = await admin
    .from("resident_memberships")
    .select("user_id,email,role,status,created_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!hasMembershipAccess(membership, requiredRole)) return null;

  return {
    user,
    membership: membership as ResidentMembership,
    admin,
  };
}

export async function requireResidentAccess(
  requiredRole: MembershipRole = "resident",
  returnTo = "/resident-documents",
) {
  const access = await getResidentAccess(requiredRole);
  if (!access) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  return access;
}
