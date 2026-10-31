"use client";

import { useFormStatus } from "react-dom";
import { outlineButton, primaryButton } from "./ui";

/**
 * A one-click status change (approve, reject, …) posted to a Server Action.
 * Renders its own tiny form so it can sit inside table rows and cards.
 */
export function StatusButton({
  action,
  id,
  idField = "id",
  status,
  label,
  primary = false,
  ariaLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  idField?: string;
  status?: string;
  label: string;
  primary?: boolean;
  ariaLabel?: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name={idField} value={id} />
      {status ? <input type="hidden" name="status" value={status} /> : null}
      <Submit label={label} primary={primary} ariaLabel={ariaLabel} />
    </form>
  );
}

function Submit({ label, primary, ariaLabel }: { label: string; primary: boolean; ariaLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-label={ariaLabel} className={primary ? primaryButton : outlineButton}>
      {pending ? "Saving…" : label}
    </button>
  );
}
