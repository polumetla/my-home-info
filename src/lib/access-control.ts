export type MembershipRole = "resident" | "admin";
export type MembershipStatus = "pending" | "active" | "suspended" | "revoked";

export type MembershipAccess = {
  role: MembershipRole;
  status: MembershipStatus;
};

export function hasMembershipAccess(
  membership: MembershipAccess | null | undefined,
  requiredRole: MembershipRole = "resident",
): boolean {
  return (
    membership?.status === "active" &&
    (requiredRole === "resident" || membership.role === "admin")
  );
}
