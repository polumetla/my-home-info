"use client";

import { useState } from "react";

type Invitation = {
  id: string;
  email: string;
  status: string;
  created_at: string;
  expires_at: string;
};

type Membership = {
  user_id: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
};

export function AdminConsole({
  invitations,
  memberships,
}: {
  invitations: Invitation[];
  memberships: Membership[];
}) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submitInvite(formData: FormData) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.get("email") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not send invitation.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send invitation.");
    } finally {
      setPending(false);
    }
  }

  async function revoke(path: string) {
    if (!window.confirm("Revoke this access?")) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(path, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not revoke access.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not revoke access.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-ink">Invite a resident</h2>
        <p className="mt-2 text-sm text-ink-muted">Invitations expire after seven days and can be used once.</p>
        <form action={submitInvite} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="invite-email">Resident email</label>
          <input
            id="invite-email"
            name="email"
            type="email"
            required
            placeholder="resident@example.com"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2"
          />
          <button disabled={pending} className="rounded-lg bg-accent-dark px-4 py-2 font-semibold text-white disabled:opacity-60">
            Send invitation
          </button>
        </form>
      </section>

      {message ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{message}</p> : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-ink">Resident access</h2>
        {memberships.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No resident accounts have accepted invitations.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {memberships.map((member) => (
              <div key={member.user_id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-ink">{member.email}</p>
                  <p className="text-sm text-ink-muted">
                    {member.role} · {member.status} · added {new Date(member.created_at).toLocaleDateString()}
                  </p>
                </div>
                {member.status === "active" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void revoke(`/api/admin/memberships/${member.user_id}/revoke`)}
                    className="self-start rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-800 disabled:opacity-60 sm:self-auto"
                  >
                    Revoke access
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-ink">Invitations</h2>
        {invitations.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No invitations yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {invitations.map((invite) => (
              <div key={invite.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-ink">{invite.email}</p>
                  <p className="text-sm text-ink-muted">
                    {invite.status} · expires {new Date(invite.expires_at).toLocaleDateString()}
                  </p>
                </div>
                {invite.status === "pending" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void revoke(`/api/admin/invitations/${invite.id}/revoke`)}
                    className="self-start rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-800 disabled:opacity-60 sm:self-auto"
                  >
                    Revoke invitation
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
