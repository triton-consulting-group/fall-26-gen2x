"use client";

import { useActionState } from "react";
import { refreshDossierAction, type RefreshState } from "@/app/admin/dossier-actions";
import { SOURCE_LABELS, type CompanyType } from "@/lib/dossier/types";
import { primaryButton } from "./ui";

/** Website box plus the "Refresh public data" button, with a per-source result after a run. */
export function DossierRefresh({ type, companyId, website, suggested }: { type: CompanyType; companyId: string; website: string | null; suggested: string | null }) {
  const [state, action, pending] = useActionState<RefreshState, FormData>(refreshDossierAction, { status: "idle" });

  return (
    <form action={action} className="flex flex-col gap-3 px-5 pt-3">
      <input type="hidden" name="company_type" value={type} />
      <input type="hidden" name="company_id" value={companyId} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="font-medium text-[#1c2430]">Website</span>
          <input
            name="website"
            defaultValue={website ?? ""}
            placeholder={suggested ?? "example.com"}
            className="rounded-lg border border-[#d7dee6] px-3 py-1.5 text-sm text-[#1c2430] placeholder:text-[#9aa5b1] focus:border-[#3d6c96] focus:outline-none"
          />
        </label>
        <button type="submit" className={primaryButton} disabled={pending}>
          {pending ? "Looking up…" : "Refresh public data"}
        </button>
      </div>
      <p className="text-xs text-[#6d7885]">
        {website
          ? "Lookups use only public sources: the company website, ClinicalTrials.gov, the FDA 510(k) database and PubMed."
          : suggested
            ? `Leave blank to use ${suggested}, taken from the contact's email domain.`
            : "No website yet, and the contact uses a personal email, so add the website to look it up."}
      </p>

      {state.status === "error" ? <p className="text-sm text-[#9a3b31]">{state.message}</p> : null}
      {state.status === "done" ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-live="polite">
          {state.outcome.results.map((r) => (
            <li key={r.source} className={r.ok ? "text-[#2f6b45]" : "text-[#9a3b31]"}>
              {SOURCE_LABELS[r.source] ?? r.source}: {r.ok ? `${r.count} ${r.count === 1 ? "fact" : "facts"}` : r.error}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
