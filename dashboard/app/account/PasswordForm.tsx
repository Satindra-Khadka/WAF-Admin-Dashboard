"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";

const input =
  "mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export default function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);

  return (
    <form
      action={action}
      className="max-w-sm space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
    >
      <h2 className="font-semibold">Change password</h2>

      <label className="block text-sm">
        Current password
        <input name="current" type="password" autoComplete="current-password" required className={input} />
      </label>
      <label className="block text-sm">
        New password (12+ characters)
        <input name="next" type="password" autoComplete="new-password" required minLength={12} className={input} />
      </label>
      <label className="block text-sm">
        Confirm new password
        <input name="confirm" type="password" autoComplete="new-password" required minLength={12} className={input} />
      </label>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && (
        <p className="text-sm text-emerald-600">
          Password changed. Other sessions were signed out.
        </p>
      )}

      <button
        disabled={pending}
        className="w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {pending ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}