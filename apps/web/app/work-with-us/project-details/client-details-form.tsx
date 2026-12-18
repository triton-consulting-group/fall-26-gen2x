"use client";

import { ContactFields } from "@/app/components/form/contact-fields";
import { FormShell } from "@/app/components/form/form-shell";
import { SelectField, TextAreaField } from "@/app/components/form/fields";
import { BUDGET_OPTIONS, INDUSTRY_OPTIONS, TIMELINE_OPTIONS } from "@/lib/forms/client-intake";
import { submitClientDetails } from "../actions";

/** With a `token` the lead already exists, so only the project fields are shown. */
export function ClientDetailsForm({ source, token }: { source?: string; token?: string }) {
  return (
    <FormShell
      action={submitClientDetails}
      submitLabel="Submit project details"
      successTitle="Thanks, we've got your project details."
      successMessage="Our team will review your project and follow up by email."
      footnote="We only use these details to match you with partners."
      hiddenFields={{ source, detail_token: token }}
    >
      {(errors, values) => (
        <>
          {!token && (
            <fieldset className="flex flex-col gap-5">
              <legend className="mb-4 text-lg font-semibold">About you</legend>
              <ContactFields errors={errors} values={values} />
              <SelectField name="industry" label="Industry" required options={INDUSTRY_OPTIONS} errors={errors.industry} defaultValue={values.industry} />
            </fieldset>
          )}

          <fieldset className="flex flex-col gap-5">
            <legend className="mb-4 text-lg font-semibold">Your project</legend>
            <TextAreaField
              name="project_scope"
              label="Project scope"
              required
              rows={5}
              hint="What do you need help with? For example: process development for a monoclonal antibody, a GLP tox study, or regulatory strategy."
              errors={errors.project_scope}
              defaultValue={values.project_scope}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField name="budget_range" label="Budget range" required options={BUDGET_OPTIONS} errors={errors.budget_range} defaultValue={values.budget_range} />
              <SelectField name="timeline" label="Timeline" required options={TIMELINE_OPTIONS} errors={errors.timeline} defaultValue={values.timeline} />
            </div>
            <TextAreaField
              name="technical_requirements"
              label="Technical requirements"
              hint="Modality, scale, quality standards (GMP/GLP), location preferences, or anything else a partner should know."
              errors={errors.technical_requirements}
              defaultValue={values.technical_requirements}
            />
          </fieldset>
        </>
      )}
    </FormShell>
  );
}
