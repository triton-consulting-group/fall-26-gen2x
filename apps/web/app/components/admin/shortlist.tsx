import Link from "next/link";
import { labelFor, type PartnerRow } from "@/lib/admin/schema";
import { AVAILABILITY_OPTIONS, EXPERTISE_OPTIONS } from "@/lib/forms/partner-application";
import { SHORTLIST_SIZE, type PrefilterResult } from "@/lib/matching/prefilter";
import { Panel, Pill } from "./ui";

/** The pre-filtered partner pool for one client: who Claude would score, and who was left out. */
export function PartnerShortlist({ result }: { result: PrefilterResult<PartnerRow> }) {
  const { candidates, excluded, notes } = result;

  return (
    <Panel title={`Pre-score shortlist (${candidates.length})`}>
      <p className="px-5 text-sm text-[#6d7885]">
        The approved partners Claude would score for this client, best first. Partners must pass the checks for expertise,
        availability, timeline, and deal size, then are ranked by needs covered, credentials their website mentions, and
        words their profile shares with the project. Only the top {SHORTLIST_SIZE} go on. Website data can only help a
        partner: nothing it leaves out counts against them.
      </p>
      {notes.length ? (
        <ul className="mt-2 px-5 text-sm text-[#8a6d1f]">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}

      {candidates.length === 0 ? (
        <p className="px-5 py-4 text-sm text-[#6d7885]">No approved partner made the shortlist. See the notes above and the partners left out below.</p>
      ) : (
        <ul className="mt-2 divide-y divide-[#eef2f5]">
          {candidates.map(({ partner, matchedAreas, fromDossier, signals }) => (
            <li key={partner.id} className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/partners/${partner.id}`} className="font-semibold hover:underline">
                    {partner.company_name}
                  </Link>
                  {matchedAreas.map((a) => (
                    <Pill key={a} tone="info">
                      {labelFor(EXPERTISE_OPTIONS, a)}
                      {fromDossier.includes(a) ? " (from website)" : ""}
                    </Pill>
                  ))}
                </div>
                {signals.length ? <span className="text-xs text-[#6d7885]">{signals.join(" · ")}</span> : null}
              </div>
              <span className="shrink-0 text-[#6d7885]">{labelFor(AVAILABILITY_OPTIONS, partner.availability)}</span>
            </li>
          ))}
        </ul>
      )}

      {excluded.length ? (
        <details className="border-t border-[#eef2f5] px-5 py-3 text-sm">
          <summary className="cursor-pointer text-[#3d6c96]">
            {excluded.length} {excluded.length === 1 ? "partner" : "partners"} left out
          </summary>
          <ul className="mt-2 flex flex-col gap-2">
            {excluded.map(({ partner, reasons }) => (
              <li key={partner.id}>
                <Link href={`/admin/partners/${partner.id}`} className="font-semibold hover:underline">
                  {partner.company_name}
                </Link>
                <span className="text-[#6d7885]"> · {reasons.map((r) => r.label).join("; ")}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Panel>
  );
}
