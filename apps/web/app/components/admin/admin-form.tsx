"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { AdminFieldErrors, AdminFormState } from "@/lib/admin/forms";
import { primaryButton } from "./ui";

const initial: AdminFormState = { status: "idle" };

/**
 * Wraps an admin edit form: runs the Server Action, shows the saved / error banner,
 * and hands field errors to the fields rendered inside. Submits via onSubmit rather than the
 * form `action` prop so React doesn't reset the fields after a save.
 */
export function AdminForm({
  action,
  submitLabel,
  children,
}: {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  submitLabel: string;
  children: (errors: AdminFieldErrors) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex flex-col gap-5 px-5 py-5">
      {children(errors)}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {state.status === "saved" ? (
          <p role="status" className="text-sm text-[#2f6b45]">
            {state.message}
          </p>
        ) : null}
        {state.status === "error" ? (
          <p role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
