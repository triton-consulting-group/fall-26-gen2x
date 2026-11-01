"use client";

import { useActionState } from "react";
import { Button } from "@/app/components/form/button";
import { CheckboxGroupField, SelectField, TextAreaField, TextField } from "@/app/components/form/fields";
import {
  AVAILABILITY_OPTIONS,
  DEAL_SIZE_OPTIONS,
  EXPERTISE_OPTIONS,
  GEOGRAPHIC_FOCUS_OPTIONS,
} from "@/lib/forms/partner-application";
import { submitPartnerApplication, type FormValues, type SubmitState } from "./actions";

const initialState: SubmitState = { status: "idle" };

/** With a `token` the partner already exists, so only the expertise and fit fields are shown. */
export function PartnerApplicationForm({ source, token }: { source?: string; token?: string }) {
  const [state, formAction, pending] = useActionState(submitPartnerApplication, initialState);

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-lg border border-foreground/15 p-8 text-center">
        <h2 className="text-xl font-semibold">Thanks for applying.</h2>
        <p className="mt-2 text-foreground/70">
          Our team reviews every application and will follow up by email, usually within five business days.
        </p>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values: FormValues = state.status === "error" ? state.values ?? {} : {};
  const text = (key: string) => (typeof values[key] === "string" ? (values[key] as string) : undefined);
  const list = (key: string) => (Array.isArray(values[key]) ? (values[key] as string[]) : []);
  // Re-key the form after a failed submit so fields re-render with what the person typed.
  const formKey = state.status === "error" ? JSON.stringify(values) : "initial";

  return (
    <form key={formKey} action={formAction} noValidate className="flex flex-col gap-8">
      {state.status === "error" && (
        <p role="alert" className="rounded-md border border-red-600/30 bg-red-600/5 px-4 py-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      {!token && (
        <fieldset className="flex flex-col gap-5">
          <legend className="mb-4 text-lg font-semibold">About you</legend>
          <TextField name="contact_name" label="Full name" required autoComplete="name" errors={errors.contact_name} defaultValue={text("contact_name")} />
          <TextField name="company_name" label="Organization" required autoComplete="organization" errors={errors.company_name} defaultValue={text("company_name")} />
          <TextField name="email" type="email" label="Work email" required autoComplete="email" errors={errors.email} defaultValue={text("email")} />
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 text-lg font-semibold">Your expertise</legend>
        <CheckboxGroupField
          name="expertise"
          label="Areas of expertise"
          required
          hint="Choose every stage you support."
          options={EXPERTISE_OPTIONS}
          errors={errors.expertise}
          defaultValues={list("expertise")}
        />
        <TextAreaField
          name="capabilities"
          label="Capabilities"
          required
          rows={5}
          hint="What you do best. For example: mAb cell line development to 2,000L GMP, or FDA pre-IND meeting strategy."
          errors={errors.capabilities}
          defaultValue={text("capabilities")}
        />
        <TextAreaField
          name="previous_engagements"
          label="Previous engagements"
          hint="A few representative projects. Leave out anything confidential; general descriptions are fine."
          errors={errors.previous_engagements}
          defaultValue={text("previous_engagements")}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 text-lg font-semibold">Fit</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField name="preferred_deal_size" label="Typical engagement size" required options={DEAL_SIZE_OPTIONS} errors={errors.preferred_deal_size} defaultValue={text("preferred_deal_size")} />
          <SelectField name="availability" label="Availability" required options={AVAILABILITY_OPTIONS} errors={errors.availability} defaultValue={text("availability")} />
        </div>
        <SelectField name="geographic_focus" label="Geographic focus" required options={GEOGRAPHIC_FOCUS_OPTIONS} errors={errors.geographic_focus} defaultValue={text("geographic_focus")} />
      </fieldset>

      {source && <input type="hidden" name="source" value={source} />}
      {token && <input type="hidden" name="detail_token" value={token} />}

      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-foreground/60">We only use these details to match you with client projects.</p>
        <Button type="submit" pending={pending}>
          Submit application
        </Button>
      </div>
    </form>
  );
}
