"use client";

import { ContactFields } from "@/app/components/form/contact-fields";
import { FormShell } from "@/app/components/form/form-shell";
import { SelectField } from "@/app/components/form/fields";
import { INDUSTRY_OPTIONS } from "@/lib/forms/client-intake";
import { submitClientIntro } from "./actions";

export function ClientIntakeForm({ source }: { source?: string }) {
  return (
    <FormShell
      action={submitClientIntro}
      submitLabel="Get in touch"
      successTitle="Thanks, we've got your details."
      successMessage="Someone from Gen2X will follow up with you by email."
      footnote="We only use these details to follow up with you."
      hiddenFields={{ source }}
    >
      {(errors, values) => (
        <fieldset className="flex flex-col gap-5">
          <ContactFields errors={errors} values={values} />
          <SelectField name="industry" label="Industry" required options={INDUSTRY_OPTIONS} errors={errors.industry} defaultValue={values.industry} />
        </fieldset>
      )}
    </FormShell>
  );
}
