"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { updateIntroductionAction } from "@/app/admin/actions";
import { SelectField, TextAreaField, TextField } from "@/app/components/form/fields";
import type { AdminFieldErrors, AdminFormState } from "@/lib/admin/forms";
import type { IntroWithMatch } from "@/lib/admin/queries";
import { INTRO_OUTCOMES } from "@/lib/admin/schema";
import type { GmailStatus } from "@/lib/email/connection";
import { introSubject } from "@/lib/email/intro-format";
import { outlineButton, primaryButton } from "./ui";

const initial: AdminFormState = { status: "idle" };

function party(name: string | undefined, email: string | undefined) {
  if (!name && !email) return "Unknown";
  if (name && email) return `${name} <${email}>`;
  return name || email || "Unknown";
}

/** Columns added by the gmail_intro_sending migration. */
type GmailFields = { gmail_draft_id?: string | null; gmail_message_id?: string | null; sent_from?: string | null };

export function IntroEditor({ intro, gmail }: { intro: IntroWithMatch & GmailFields; gmail: GmailStatus }) {
  const [state, formAction, pending] = useActionState(updateIntroductionAction.bind(null, intro.id), initial);
  const errors: AdminFieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const client = intro.match?.client;
  const partner = intro.match?.partner;
  const subject = introSubject(client?.company_name, partner?.company_name);
  const connected = gmail.state === "connected";
  const sentFromGmail = Boolean(intro.gmail_message_id);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        if (submitter?.getAttribute("value") === "gmail_send" && gmail.state === "connected") {
          const ok = window.confirm(`Send this intro from ${gmail.email} to ${client?.email ?? "the client"} and ${partner?.email ?? "the partner"}? It can't be unsent.`);
          if (!ok) return;
        }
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
        {connected ? (
          <p className="mt-1">
            <span className="text-[#6d7885]">From </span>
            {intro.sent_from ?? gmail.email}
          </p>
        ) : null}
        {intro.gmail_draft_id && !sentFromGmail ? <p className="mt-2 text-[#2f6b45]">A draft of this intro is in the Gen2X Gmail inbox.</p> : null}
      </div>

      <TextAreaField
        name="email_draft"
        label="Intro email"
        rows={8}
        hint="Edit the note you would send. Saving doesn't email anyone."
        errors={errors.email_draft}
        defaultValue={intro.email_draft ?? intro.final_email ?? undefined}
      />

      {intro.final_email ? (
        <div>
          <p className="text-sm font-medium">{sentFromGmail ? `Sent from ${intro.sent_from ?? "Gmail"}` : "Recorded when marked sent"}</p>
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
        {!sentFromGmail ? (
          <button type="submit" name="intent" value="mark_sent" disabled={pending} className={outlineButton}>
            Mark as sent
          </button>
        ) : null}
        {!intro.sent_at ? (
          <>
            <button type="submit" name="intent" value="gmail_draft" disabled={pending || !connected} className={outlineButton}>
              {intro.gmail_draft_id ? "Update Gmail draft" : "Create Gmail draft"}
            </button>
            <button type="submit" name="intent" value="gmail_send" disabled={pending || !connected} className={primaryButton}>
              {pending ? "Working…" : "Send from Gmail"}
            </button>
          </>
        ) : null}
      </div>
      <p className="text-sm text-[#6d7885]">
        {sentFromGmail ? (
          "Sent from the Gen2X inbox; replies go there."
        ) : intro.sent_at ? (
          "Already recorded as sent, so it can't be sent again from here."
        ) : connected ? (
          <>
            Send from Gmail emails both contacts from {gmail.email}. Create a draft to look it over in Gmail first. Mark as sent only
            records an intro that went out some other way.
          </>
        ) : (
          <>
            <Link href="/admin/settings" className="text-[#3d6c96] hover:underline">
              Connect the Gen2X Gmail inbox
            </Link>{" "}
            to draft and send intros from here. Until then, Mark as sent records an intro that went out some other way.
          </>
        )}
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
