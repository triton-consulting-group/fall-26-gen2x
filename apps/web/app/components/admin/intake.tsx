import Link from "next/link";
import { labelFor } from "@/lib/admin/schema";
import { EXPERTISE_OPTIONS } from "@/lib/forms/partner-application";
import { DUPLICATE_REASON_LABELS, type DuplicateHint } from "@/lib/intake/duplicates";
import { isPersonalEmail } from "@/lib/intake/normalize";
import { Notice, Pill } from "./ui";

/** Short flags for list rows. */
export function IntakeFlagPills({ duplicates, email }: { duplicates: DuplicateHint[] | undefined; email: string }) {
  return (
    <>
      {duplicates?.length ? <Pill tone="warning">Possible duplicate</Pill> : null}
      {isPersonalEmail(email) ? <Pill tone="neutral">Personal email</Pill> : null}
    </>
  );
}

export function needLabels(needs: readonly string[]) {
  return needs.map((n) => labelFor(EXPERTISE_OPTIONS, n));
}

/** Warnings from intake processing (possible duplicate, personal email). Renders nothing when clean. */
export function IntakeChecks({ kind, duplicates, email }: { kind: "client" | "partner"; duplicates: DuplicateHint[]; email: string }) {
  const personal = isPersonalEmail(email);
  if (!duplicates.length && !personal) return null;
  const base = kind === "client" ? "/admin/clients" : "/admin/partners";

  return (
    <Notice>
      <ul className="flex flex-col gap-1">
        {duplicates.map((d) => (
          <li key={d.id}>
            <span className="font-medium">Possible duplicate</span> of{" "}
            <Link href={`${base}/${d.id}`} className="font-medium underline underline-offset-2">
              {d.company_name}
            </Link>{" "}
            ({DUPLICATE_REASON_LABELS[d.reason]}).
          </li>
        ))}
        {personal ? (
          <li>
            <span className="font-medium">Personal email.</span> The company can&apos;t be confirmed from the email address.
          </li>
        ) : null}
      </ul>
    </Notice>
  );
}
