import {
  addDossierFactAction,
  deleteDossierFactAction,
  hideDossierFactAction,
  restoreDossierFactAction,
  updateDossierFactAction,
} from "@/app/admin/dossier-actions";
import { labelFor } from "@/lib/admin/schema";
import { isStale } from "@/lib/dossier/refresh";
import { activeSources, sourceLabels, type SourceConfig } from "@/lib/dossier/sources";
import { STALE_AFTER_DAYS, type CompanyType, type DossierFact } from "@/lib/dossier/types";
import { websiteFromEmail, type AreaEvidence } from "@/lib/dossier/website";
import { EXPERTISE_OPTIONS } from "@/lib/forms/partner-application";
import { DossierRefresh } from "./dossier-refresh";
import { formatDate, outlineButton, Panel, Pill } from "./ui";

const CATEGORY_LABELS: Record<string, string> = {
  summary: "Summary",
  service: "Service",
  therapeutic_area: "Therapeutic area",
  modality: "Modality",
  certification: "Certification",
  stage: "Stage",
  location: "Location",
  trial: "Trial",
  device_clearance: "510(k)",
  publication: "Paper",
  article: "Article",
  note: "Note",
  other: "Other",
};

const inputClass =
  "w-full rounded-lg border border-[#d7dee6] px-3 py-1.5 text-sm text-[#1c2430] focus:border-[#3d6c96] focus:outline-none";

/**
 * The public half of a company dossier: facts from public sources, each linked to where it came from.
 * `facts` should already leave out sources that are turned off (activeFacts).
 */
export function DossierPanel({
  type,
  company,
  facts,
  sources,
}: {
  type: CompanyType;
  company: { id: string; email: string; website: string | null };
  facts: DossierFact[];
  sources: SourceConfig[];
}) {
  const active = activeSources(sources, type);
  const labels = sourceLabels(sources);
  const allPublic = facts.filter((f) => f.kind === "public");
  const publicFacts = allPublic.filter((f) => !f.hidden);
  const hiddenFacts = allPublic.filter((f) => f.hidden);
  const lastFetched = publicFacts.filter((f) => f.source !== "manual").map((f) => f.fetched_at).sort().at(-1) ?? null;
  const stale = lastFetched !== null && isStale(publicFacts.filter((f) => f.source !== "manual"), STALE_AFTER_DAYS);
  // Summary first within each source, then the order the query returned (newest source date first).
  const groups = [...active.map((s) => s.key), "manual"].map(
    (source) => [source, publicFacts.filter((f) => f.source === source).sort((a, b) => Number(b.category === "summary") - Number(a.category === "summary"))] as const,
  ).filter(([, list]) => list.length);

  return (
    <Panel title={`Public dossier (${publicFacts.length})`}>
      <p className="px-5 pt-1 text-sm text-[#6d7885]">
        Facts from public sources, each linked to where it came from. Removing a fact keeps it out of matching, and refreshes
        won&apos;t add it back.
      </p>
      <div className="flex flex-wrap items-center gap-2 px-5 pt-2 text-sm text-[#6d7885]">
        {lastFetched ? <span>Last refreshed {formatDate(lastFetched)}</span> : <span>Not looked up yet</span>}
        {stale ? <Pill tone="warning">Due for a refresh</Pill> : null}
      </div>
      <DossierRefresh
        type={type}
        companyId={company.id}
        website={company.website}
        suggested={websiteFromEmail(company.email)}
        sourceNames={active.map((s) => s.name)}
      />

      {groups.length === 0 ? (
        <p className="px-5 py-4 text-sm text-[#6d7885]">No public facts yet. Refresh to look this company up.</p>
      ) : (
        <div className="mt-3 flex flex-col">
          {groups.map(([source, list]) => (
            <section key={source} className="border-t border-[#eef2f5] px-5 py-3">
              <h3 className="text-xs font-medium uppercase tracking-wide text-[#7b8794]">
                {labels[source] ?? source} ({list.length})
              </h3>
              <ul className="mt-2 flex flex-col gap-2.5">
                {list.map((f) => (
                  <FactRow key={f.id} fact={f} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {hiddenFacts.length ? (
        <details className="border-t border-[#eef2f5] px-5 py-3 text-sm">
          <summary className="cursor-pointer text-[#3d6c96]">
            {hiddenFacts.length} removed {hiddenFacts.length === 1 ? "fact" : "facts"}
          </summary>
          <p className="mt-2 text-xs text-[#6d7885]">Removed facts aren&apos;t used for matching. Restore one to use it again.</p>
          <ul className="mt-2 flex flex-col gap-2">
            {hiddenFacts.map((f) => (
              <li key={f.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-[#6d7885] line-through decoration-[#b8c2cc]">
                  {labels[f.source] ?? f.source}: {f.fact}
                </span>
                <form action={restoreDossierFactAction}>
                  <input type="hidden" name="id" value={f.id} />
                  <button type="submit" className="shrink-0 text-xs text-[#3d6c96] hover:underline">
                    Restore
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <details className="border-t border-[#eef2f5] px-5 py-3 text-sm">
        <summary className="cursor-pointer text-[#3d6c96]">Add a fact by hand</summary>
        <form action={addDossierFactAction} className="mt-3 flex flex-col gap-2">
          <input type="hidden" name="company_type" value={type} />
          <input type="hidden" name="company_id" value={company.id} />
          <textarea name="fact" required rows={2} maxLength={2000} placeholder="e.g. GLP-certified rodent toxicology facility in Ohio" className={inputClass} />
          <input name="source_url" type="url" placeholder="Source link (optional)" className={inputClass} />
          <div>
            <button type="submit" className={outlineButton}>
              Add fact
            </button>
          </div>
        </form>
      </details>
    </Panel>
  );
}

function FactRow({ fact: f }: { fact: DossierFact }) {
  return (
    <li className="text-sm">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <Pill tone={f.category === "summary" ? "info" : "neutral"}>{CATEGORY_LABELS[f.category] ?? f.category}</Pill>
        <span className="min-w-0 flex-1 text-[#1c2430]">{f.fact}</span>
      </div>
      {f.category === "summary" && Array.isArray(f.data?.area_evidence) ? <AreaList areas={f.data.area_evidence as AreaEvidence[]} /> : null}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6d7885]">
        {f.source_url ? (
          <a href={f.source_url} target="_blank" rel="noreferrer noopener" className="max-w-[22rem] truncate text-[#3d6c96] hover:underline">
            {f.source_url.replace(/^https?:\/\/(www\.)?/, "")}
          </a>
        ) : null}
        {f.source_date ? <span>{formatDate(`${f.source_date}T12:00:00Z`)}</span> : null}
        {f.edited && f.source !== "manual" ? <span>Edited by an admin</span> : null}
        <details className="group">
          <summary className="cursor-pointer list-none text-[#3d6c96] hover:underline">Edit</summary>
          <form action={updateDossierFactAction} className="mt-2 flex w-full min-w-[16rem] flex-col gap-2 sm:min-w-[28rem]">
            <input type="hidden" name="id" value={f.id} />
            <textarea name="fact" defaultValue={f.fact} required rows={3} maxLength={2000} className={inputClass} />
            <div>
              <button type="submit" className={outlineButton}>
                Save
              </button>
            </div>
          </form>
        </details>
        {/* Like "Remove" on a private note. Hand-added facts are deleted; fetched ones are hidden so a refresh can't bring them back. */}
        <form action={f.source === "manual" ? deleteDossierFactAction : hideDossierFactAction}>
          <input type="hidden" name="id" value={f.id} />
          <button type="submit" className="text-[#9a3b31] hover:underline">
            Remove
          </button>
        </form>
      </div>
    </li>
  );
}

/** The areas Claude read from the website, main offerings first, each with the text that shows it. */
function AreaList({ areas }: { areas: AreaEvidence[] }) {
  if (!areas.length) return null;
  const sorted = [...areas].sort((a, b) => Number(b.level === "main") - Number(a.level === "main"));
  return (
    <ul className="mt-2 flex flex-col gap-1 border-l-2 border-[#e3e9ef] pl-3 text-xs text-[#4a5562]">
      {sorted.map((a) => (
        <li key={`${a.level}-${a.area}`}>
          <span className="font-semibold">{labelFor(EXPERTISE_OPTIONS, a.area)}</span>
          <span className="text-[#6d7885]">{a.level === "main" ? " · main" : " · only mentioned"}</span>
          {" — "}
          {a.evidence}
        </li>
      ))}
    </ul>
  );
}
