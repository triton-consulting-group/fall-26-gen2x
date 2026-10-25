import type { ReactNode } from "react";

type BaseProps = {
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  errors?: string[];
  defaultValue?: string;
};

const control =
  "w-full rounded-md border border-foreground/20 bg-background px-3 py-2 text-base text-foreground " +
  "placeholder:text-foreground/40 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20 " +
  "aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/20";

function Field({ name, label, required, hint, errors, children }: BaseProps & { children: ReactNode }) {
  const hasError = !!errors?.length;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {required ? <span className="text-red-600"> *</span> : <span className="text-foreground/50"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-foreground/60">
          {hint}
        </p>
      )}
      {children}
      {hasError && (
        <p id={`${name}-error`} className="text-sm text-red-600">
          {errors[0]}
        </p>
      )}
    </div>
  );
}

function describedBy(name: string, hint?: string, errors?: string[]) {
  const ids = [hint && `${name}-hint`, errors?.length && `${name}-error`].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

export function TextField({
  type = "text",
  autoComplete,
  placeholder,
  ...props
}: BaseProps & { type?: "text" | "email" | "tel"; autoComplete?: string; placeholder?: string }) {
  const { name, required, hint, errors, defaultValue } = props;
  return (
    <Field {...props}>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        placeholder={placeholder}
        defaultValue={defaultValue}
        aria-invalid={!!errors?.length}
        aria-describedby={describedBy(name, hint, errors)}
        className={control}
      />
    </Field>
  );
}

export function TextAreaField({ rows = 4, placeholder, ...props }: BaseProps & { rows?: number; placeholder?: string }) {
  const { name, required, hint, errors, defaultValue } = props;
  return (
    <Field {...props}>
      <textarea
        id={name}
        name={name}
        rows={rows}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        aria-invalid={!!errors?.length}
        aria-describedby={describedBy(name, hint, errors)}
        className={control}
      />
    </Field>
  );
}

export function SelectField({
  options,
  placeholder = "Select one",
  ...props
}: BaseProps & { options: readonly { value: string; label: string }[]; placeholder?: string }) {
  const { name, required, hint, errors, defaultValue } = props;
  return (
    <Field {...props}>
      <select
        id={name}
        name={name}
        required={required}
        defaultValue={defaultValue ?? ""}
        aria-invalid={!!errors?.length}
        aria-describedby={describedBy(name, hint, errors)}
        className={control}
      >
        <option value="" disabled={required}>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function CheckboxGroupField({
  options,
  defaultValues = [],
  ...props
}: Omit<BaseProps, "defaultValue"> & { options: readonly { value: string; label: string }[]; defaultValues?: string[] }) {
  const { name, label, required, hint, errors } = props;
  const hasError = !!errors?.length;
  return (
    <fieldset
      aria-invalid={hasError}
      aria-describedby={describedBy(name, hint, errors)}
      className="flex flex-col gap-1.5"
    >
      <legend className="mb-1.5 text-sm font-medium">
        {label}
        {required ? <span className="text-red-600"> *</span> : <span className="text-foreground/50"> (optional)</span>}
      </legend>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-foreground/60">
          {hint}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className="flex items-start gap-2 text-base">
            <input
              type="checkbox"
              name={name}
              value={o.value}
              defaultChecked={defaultValues.includes(o.value)}
              className="mt-1 size-4 accent-foreground"
            />
            {o.label}
          </label>
        ))}
      </div>
      {hasError && (
        <p id={`${name}-error`} className="text-sm text-red-600">
          {errors[0]}
        </p>
      )}
    </fieldset>
  );
}
