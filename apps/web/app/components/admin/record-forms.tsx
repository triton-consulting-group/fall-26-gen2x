"use client";

import { CheckboxGroupField, SelectField, TextAreaField, TextField } from "@/app/components/form/fields";
import type { AdminFormState } from "@/lib/admin/forms";
import { CLIENT_STATUSES, INTRO_OUTCOMES, PARTNER_STATUSES, type ClientRow, type IntroductionRow, type PartnerRow } from "@/lib/admin/schema";
import { BUDGET_OPTIONS, INDUSTRY_OPTIONS, TIMELINE_OPTIONS } from "@/lib/forms/client-intake";
import {
  AVAILABILITY_OPTIONS,
  DEAL_SIZE_OPTIONS,
  EXPERTISE_OPTIONS,
  GEOGRAPHIC_FOCUS_OPTIONS,
} from "@/lib/forms/partner-application";
import { AdminForm } from "./admin-form";

type Action = (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;

/** Add or edit a client. With no `client`, it's the "Add client" form. */
export function ClientForm({ action, client }: { action: Action; client?: ClientRow }) {
  return (
    <AdminForm action={action} submitLabel={client ? "Save client" : "Add client"}>
      {(errors) => (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="company_name" label="Company" required errors={errors.company_name} defaultValue={client?.company_name} />
            <TextField name="contact_name" label="Contact name" required errors={errors.contact_name} defaultValue={client?.contact_name} />
            <TextField name="email" type="email" label="Email" required errors={errors.email} defaultValue={client?.email} />
            <SelectField name="industry" label="Industry" required options={INDUSTRY_OPTIONS} errors={errors.industry} defaultValue={client?.industry ?? undefined} />
          </div>
          <TextAreaField name="project_scope" label="Project scope" errors={errors.project_scope} defaultValue={client?.project_scope ?? undefined} />
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField name="budget_range" label="Budget range" options={BUDGET_OPTIONS} placeholder="Not provided" errors={errors.budget_range} defaultValue={client?.budget_range ?? ""} />
            <SelectField name="timeline" label="Timeline" options={TIMELINE_OPTIONS} placeholder="Not provided" errors={errors.timeline} defaultValue={client?.timeline ?? ""} />
            <SelectField name="status" label="Status" required options={CLIENT_STATUSES} errors={errors.status} defaultValue={client?.status ?? "new"} />
          </div>
          <TextAreaField name="technical_requirements" label="Technical requirements" rows={3} errors={errors.technical_requirements} defaultValue={client?.technical_requirements ?? undefined} />
        </>
      )}
    </AdminForm>
  );
}

export function PartnerForm({ action, partner }: { action: Action; partner: PartnerRow }) {
  return (
    <AdminForm action={action} submitLabel="Save partner">
      {(errors) => (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="company_name" label="Organization" required errors={errors.company_name} defaultValue={partner.company_name} />
            <TextField name="contact_name" label="Contact name" required errors={errors.contact_name} defaultValue={partner.contact_name} />
            <TextField name="email" type="email" label="Email" required errors={errors.email} defaultValue={partner.email} />
            <SelectField name="status" label="Status" required options={PARTNER_STATUSES} errors={errors.status} defaultValue={partner.status} />
          </div>
          <CheckboxGroupField name="expertise" label="Areas of expertise" options={EXPERTISE_OPTIONS} errors={errors.expertise} defaultValues={partner.expertise ?? []} />
          <TextAreaField name="capabilities" label="Capabilities" rows={5} errors={errors.capabilities} defaultValue={partner.capabilities ?? undefined} />
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField name="preferred_deal_size" label="Deal size" options={DEAL_SIZE_OPTIONS} placeholder="Not provided" errors={errors.preferred_deal_size} defaultValue={partner.preferred_deal_size ?? ""} />
            <SelectField name="availability" label="Availability" options={AVAILABILITY_OPTIONS} placeholder="Not provided" errors={errors.availability} defaultValue={partner.availability ?? ""} />
            <SelectField name="geographic_focus" label="Geographic focus" options={GEOGRAPHIC_FOCUS_OPTIONS} placeholder="Not provided" errors={errors.geographic_focus} defaultValue={partner.geographic_focus ?? ""} />
          </div>
        </>
      )}
    </AdminForm>
  );
}

export function IntroForm({ action, intro }: { action: Action; intro: IntroductionRow }) {
  return (
    <AdminForm action={action} submitLabel="Save">
      {(errors) => (
        <>
          <div className="grid gap-5 sm:grid-cols-4">
            <DateField name="sent_at" label="Sent on" errors={errors.sent_at} defaultValue={intro.sent_at?.slice(0, 10)} />
            <SelectField name="outcome" label="Outcome" options={INTRO_OUTCOMES} placeholder="Not set" errors={errors.outcome} defaultValue={intro.outcome ?? ""} />
            <TextField name="deal_value" label="Deal value ($)" placeholder="250000" errors={errors.deal_value} defaultValue={intro.deal_value?.toString()} />
            <TextField name="referral_fee" label="Referral fee ($)" placeholder="12500" errors={errors.referral_fee} defaultValue={intro.referral_fee?.toString()} />
          </div>
          <TextAreaField name="final_email" label="Intro email" rows={4} hint="The email as sent. Drafting and sending from here come later." errors={errors.final_email} defaultValue={intro.final_email ?? intro.email_draft ?? undefined} />
        </>
      )}
    </AdminForm>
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
