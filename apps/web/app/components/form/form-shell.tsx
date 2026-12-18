"use client";

import { useActionState, type ReactNode } from "react";
import type { FieldErrors, SubmitState } from "@/lib/forms/shared";
import { Button } from "./button";

type Props = {
  action: (prev: SubmitState, formData: FormData) => Promise<SubmitState>;
  submitLabel: string;
  successTitle: string;
  successMessage: string;
  footnote?: string;
  /** Sent with every submit but never shown, e.g. the lead source or a follow-up link's token. Empty values are left out. */
  hiddenFields?: Record<string, string | undefined>;
  /** Renders the fields, given current errors and the values to restore after a failed submit. */
  children: (errors: FieldErrors, values: Record<string, string>) => ReactNode;
};

const initialState: SubmitState = { status: "idle" };

/** Shared wrapper for public intake forms: error banner, spam honeypot, submit button and thank-you screen. */
export function FormShell({ action, submitLabel, successTitle, successMessage, footnote, hiddenFields = {}, children }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-lg border border-foreground/15 p-8 text-center">
        <h2 className="text-xl font-semibold">{successTitle}</h2>
        <p className="mt-2 text-foreground/70">{successMessage}</p>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values ?? {} : {};
  // Re-key the form after a failed submit so fields re-render with what the person typed.
  const formKey = state.status === "error" ? JSON.stringify(values) : "initial";

  return (
    <form key={formKey} action={formAction} noValidate className="flex flex-col gap-8">
      {state.status === "error" && (
        <p role="alert" className="rounded-md border border-red-600/30 bg-red-600/5 px-4 py-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      {children(errors, values)}

      {Object.entries(hiddenFields).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}

      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="hp_field">Leave this empty</label>
        <input id="hp_field" name="hp_field" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {footnote ? <p className="text-sm text-foreground/60">{footnote}</p> : <span />}
        <Button type="submit" pending={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
