"use client";

import { ContactFields } from "@/app/components/form/contact-fields";
import { FormShell } from "@/app/components/form/form-shell";
import { SelectField } from "@/app/components/form/fields";
import { EXPERTISE_OPTIONS } from "@/lib/forms/partner-intake";
import { submitPartnerIntro } from "./actions";

export function PartnerIntakeForm({ source }: { source?: string }) {
  return (
    <FormShell
      action={submitPartnerIntro}
      submitLabel="Get in touch"
      successTitle="Thanks for your interest in joining our network."
      successMessage="Someone from Gen2X will follow up with you by email."
      footnote="We only use these details to follow up with you."
      hiddenFields={{ source }}
    >
      {(errors, values) => (
        <fieldset className="flex flex-col gap-5">
          <ContactFields errors={errors} values={values} />
          <SelectField name="expertise" label="Main area of expertise" required options={EXPERTISE_OPTIONS} errors={errors.expertise} defaultValue={values.expertise} />
        </fieldset>
      )}
    </FormShell>
  );
}
