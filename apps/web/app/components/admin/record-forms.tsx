"use client";

import { CheckboxGroupField, SelectField, TextAreaField, TextField } from "@/app/components/form/fields";
import type { AdminFormState } from "@/lib/admin/forms";
import { CLIENT_STATUSES, PARTNER_RATINGS, PARTNER_STATUSES, type ClientRow, type PartnerRow } from "@/lib/admin/schema";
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
          <TextAreaField
            name="previous_engagements"
            label="Previous engagements"
            rows={4}
            errors={errors.previous_engagements}
            defaultValue={partner.previous_engagements ?? undefined}
          />
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField name="preferred_deal_size" label="Deal size" options={DEAL_SIZE_OPTIONS} placeholder="Not provided" errors={errors.preferred_deal_size} defaultValue={partner.preferred_deal_size ?? ""} />
            <SelectField name="availability" label="Availability" options={AVAILABILITY_OPTIONS} placeholder="Not provided" errors={errors.availability} defaultValue={partner.availability ?? ""} />
            <SelectField name="geographic_focus" label="Geographic focus" options={GEOGRAPHIC_FOCUS_OPTIONS} placeholder="Not provided" errors={errors.geographic_focus} defaultValue={partner.geographic_focus ?? ""} />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <SelectField name="rating" label="Gen2X rating" options={PARTNER_RATINGS} placeholder="Not rated" errors={errors.rating} defaultValue={partner.rating ? String(partner.rating) : ""} />
            <div className="sm:col-span-2">
              <TextField
                name="rating_note"
                label="Why this rating"
                placeholder="e.g. Delivered the Kestrel study on time; slow to reply"
                errors={errors.rating_note}
                defaultValue={partner.rating_note ?? undefined}
              />
            </div>
          </div>
          <p className="-mt-2 text-sm text-[#6d7885]">Internal only. Claude uses the rating as track-record evidence when scoring matches.</p>
        </>
      )}
    </AdminForm>
  );
}

