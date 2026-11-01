"use client";

import { startTransition, useActionState } from "react";
import { updateIntroductionAction } from "@/app/admin/actions";
import { SelectField, TextAreaField, TextField } from "@/app/components/form/fields";
import type { AdminFieldErrors, AdminFormState } from "@/lib/admin/forms";
import type { IntroWithMatch } from "@/lib/admin/queries";
import { INTRO_OUTCOMES } from "@/lib/admin/schema";
import { outlineButton, primaryButton } from "./ui";

const initial: AdminFormState = { status: "idle" };

function party(name: string | undefined, email: string | undefined) {
  if (!name && !email) return "Unknown";
  if (name && email) return `${name} <${email}>`;
  return name || email || "Unknown";
}

export function IntroEditor({ intro }: { intro: IntroWithMatch }) {
  const [state, formAction, pending] = useActionState(updateIntroductionAction.bind(null, intro.id), initial);
  const errors: AdminFieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const client = intro.match?.client;
  const partner = intro.match?.partner;
  const subject = `Introduction: ${client?.company_name ?? "client"} and ${partner?.company_name ?? "partner"}`;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const formData = new FormData(event.currentTarget, submitter instanceof HTMLElement ? submitter : undefined);
        startTransition(() => formAction(formData));
      }}
      className="flex flex-col gap-5 px-5 py-5"
    >
      <div className="rounded-lg bg-[#f4f7f8] px-4 py-3 text-sm text-[#3d4c5c]">
        <p>
          <span className="text-[#6d7885]">To </span>
          {party(client?.contact_name, client?.email)} and {party(partner?.contact_name, partner?.email)}
        </p>
        <p className="mt-1">
          <span className="text-[#6d7885]">Subject </span>
          {subject}
        </p>
        <p className="mt-2 text-[#6d7885]">The subject is shown here only. The saved email is the draft below.</p>
      </div>

      <TextAreaField
        name="email_draft"
        label="Intro email"
        rows={8}
        hint="Edit the note you would send. Saving does not email anyone."
        errors={errors.email_draft}
        defaultValue={intro.email_draft ?? intro.final_email ?? undefined}
      />

      {intro.final_email ? (
        <div>
          <p className="text-sm font-medium">Recorded when marked sent</p>
          <p className="mt-1 whitespace-pre-line text-sm text-[#3d4c5c]">{intro.final_email}</p>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <DateField name="sent_at" label="Sent on" errors={errors.sent_at} defaultValue={intro.sent_at?.slice(0, 10)} />
        <SelectField
          name="outcome"
          label="Outcome"
          options={INTRO_OUTCOMES}
          placeholder="Not set"
          errors={errors.outcome}
          defaultValue={intro.outcome ?? ""}
        />
        <TextField name="deal_value" label="Deal value ($)" placeholder="250000" errors={errors.deal_value} defaultValue={intro.deal_value?.toString()} />
        <TextField
          name="referral_fee"
          label="Referral fee ($)"
          placeholder="12500"
          errors={errors.referral_fee}
          defaultValue={intro.referral_fee?.toString()}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        {state.status === "saved" ? (
          <p role="status" className="text-sm text-[#2f6b45] sm:mr-auto">
            {state.message}
          </p>
        ) : null}
        {state.status === "error" ? (
          <p role="alert" className="text-sm text-red-700 sm:mr-auto">
            {state.message}
          </p>
        ) : null}
        <button type="submit" name="intent" value="save" disabled={pending} className={outlineButton}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="submit" name="intent" value="mark_sent" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Mark as sent"}
        </button>
      </div>
      <p className="text-sm text-[#6d7885]">
        Mark as sent stores the draft and the date. It does not deliver the email. Sending through Resend can be connected when those keys are available.
      </p>
    </form>
  );
}

function DateField({ name, label, errors, defaultValue }: { name: string; label: string; errors?: string[]; defaultValue?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label} <span className="text-foreground/50">(optional)</span>
      </label>
      <input
        id={name}
        name={name}
        type="date"
        defaultValue={defaultValue}
        aria-invalid={!!errors?.length}
        className="w-full rounded-md border border-foreground/20 bg-background px-3 py-2 text-base text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
      />
      {errors?.length ? <p className="text-sm text-red-600">{errors[0]}</p> : null}
    </div>
  );
}
