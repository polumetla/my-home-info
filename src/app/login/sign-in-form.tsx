"use client";

import { useActionState } from "react";
import { requestSignInLink, type LoginActionState } from "./actions";

const initialState: LoginActionState = { message: "" };

export function SignInForm() {
  const [state, action, pending] = useActionState(requestSignInLink, initialState);

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-sm font-medium text-ink" htmlFor="email">
        Email address
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-ink"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-accent-dark px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      {state.message ? <p role="status" className="text-sm text-ink-muted">{state.message}</p> : null}
    </form>
  );
}
