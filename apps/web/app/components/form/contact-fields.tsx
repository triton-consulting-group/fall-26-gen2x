import type { FieldErrors } from "@/lib/forms/shared";
import { TextField } from "./fields";

/** Company, full name and work email: the first three fields on every intake form. */
export function ContactFields({ errors, values }: { errors: FieldErrors; values: Record<string, string> }) {
  return (
    <>
      <TextField name="company_name" label="Company" required autoComplete="organization" errors={errors.company_name} defaultValue={values.company_name} />
      <TextField name="contact_name" label="Full name" required autoComplete="name" errors={errors.contact_name} defaultValue={values.contact_name} />
      <TextField name="email" type="email" label="Work email" required autoComplete="email" errors={errors.email} defaultValue={values.email} />
    </>
  );
}
