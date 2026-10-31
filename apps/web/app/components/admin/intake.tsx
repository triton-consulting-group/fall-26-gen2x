import Link from "next/link";
import { labelFor } from "@/lib/admin/schema";
import { EXPERTISE_OPTIONS } from "@/lib/forms/partner-application";
import type { ClientCategories } from "@/lib/intake/categorize";
import { DUPLICATE_REASON_LABELS, type DuplicateHint } from "@/lib/intake/duplicates";
import { isPersonalEmail } from "@/lib/intake/normalize";
import { Panel, Pill } from "./ui";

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

/** What intake processing found on one client or partner: possible duplicates, email type, needs. */
export function IntakeChecks({
  kind,
  duplicates,
  email,
  categories,
}: {
  kind: "client" | "partner";
  duplicates: DuplicateHint[];
  email: string;
  /** Clients only: areas read from the project description. */
  categories?: ClientCategories;
}) {
  const personal = isPersonalEmail(email);
  if (kind === "partner" && !duplicates.length && !personal) return null;
  const base = kind === "client" ? "/admin/clients" : "/admin/partners";

  return (
    <Panel title="Intake checks">
      <ul className="mt-2 flex flex-col gap-3 px-5 pb-4 text-sm text-[#3d4c5c]">
        {duplicates.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-2">
            <Pill tone="warning">Possible duplicate</Pill>
            <span>
              {d.earlier ? "Came in after" : "Came in before"}{" "}
              <Link href={`${base}/${d.id}`} className="font-semibold text-[#1c2430] hover:underline">
                {d.company_name}
              </Link>{" "}
              ({DUPLICATE_REASON_LABELS[d.reason]}).
            </span>
          </li>
        ))}
        {personal ? (
          <li className="flex flex-wrap items-center gap-2">
            <Pill tone="neutral">Personal email</Pill>
            <span>Submitted from a personal address, so the company can&apos;t be confirmed from the email domain.</span>
          </li>
        ) : null}
        {categories ? (
          <li className="flex flex-col gap-1">
            <span className="font-semibold text-[#1c2430]">Needs, read from the project description</span>
            {categories.needs.length ? (
              <span className="flex flex-wrap gap-2">
                {categories.needs.map((n) => (
                  <span key={n} title={`Matched: ${categories.evidence[n]?.join(", ")}`}>
                    <Pill tone="info">{labelFor(EXPERTISE_OPTIONS, n)}</Pill>
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-[#6d7885]">No project details to read yet.</span>
            )}
          </li>
        ) : null}
        {!duplicates.length && !personal && !categories ? <li className="text-[#6d7885]">Nothing flagged.</li> : null}
      </ul>
    </Panel>
  );
}
