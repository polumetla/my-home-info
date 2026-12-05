"use client";

import { useState } from "react";

export function BootstrapForm() {
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/bootstrap", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${String(formData.get("token") ?? "")}`,
        },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Bootstrap failed.");
      setComplete(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bootstrap failed.");
    } finally {
      setPending(false);
    }
  }

  if (complete) {
    return (
      <div role="status" className="mt-5 rounded-lg bg-emerald-50 p-4 text-emerald-900">
        First admin access is enabled. Remove the bootstrap token from your deployment environment.
      </div>
    );
  }

  return (
    <form action={submit} className="mt-5 space-y-4">
      <label htmlFor="bootstrap-token" className="block text-sm font-medium text-ink">One-time bootstrap token</label>
      <input
        id="bootstrap-token"
        name="token"
        type="password"
        autoComplete="off"
        required
        className="w-full rounded-lg border border-slate-300 px-3 py-2"
      />
      <button disabled={pending} className="rounded-lg bg-accent-dark px-4 py-2 font-semibold text-white disabled:opacity-60">
        {pending ? "Enabling…" : "Enable first admin"}
      </button>
      {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null}
    </form>
  );
}
