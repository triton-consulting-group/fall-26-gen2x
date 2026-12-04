import Link from "next/link";
import { createIntroductionAction, setMatchStatusAction } from "@/app/admin/actions";
import type { MatchWithPartner } from "@/lib/admin/queries";
import { labelFor, MATCH_STATUSES } from "@/lib/admin/schema";
import { BUDGET_OPTIONS, TIMELINE_OPTIONS } from "@/lib/forms/client-intake";
import { AVAILABILITY_OPTIONS, EXPERTISE_OPTIONS, GEOGRAPHIC_FOCUS_OPTIONS } from "@/lib/forms/partner-application";
import type { ClientCategories } from "@/lib/intake/categorize";
import { criterionRows, evidenceCounts, formatCriterionScore } from "@/lib/matching/match-display";
import { StatusButton } from "./status-button";
import { matchStatusTone, Panel, Pill } from "./ui";

export function ClientNeeds({
  categories,
  projectScope,
  budgetRange,
  timeline,
}: {
  categories: ClientCategories;
  projectScope: string | null;
  budgetRange: string | null;
  timeline: string | null;
}) {
  return (
    <Panel title={categories.needs.length ? `Needs (${categories.needs.length})` : "Needs"}>
      {categories.needs.length === 0 ? (
        <p className="px-5 pt-2 text-sm text-[#6d7885]">
          Project details did not match a known capability. Budget, timeline, and scope are still listed below.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[#eef2f5]">
          {categories.needs.map((area) => (
            <li key={area} className="px-5 py-3">
              <Pill tone="info">{labelFor(EXPERTISE_OPTIONS, area)}</Pill>
              <p className="mt-1.5 text-sm text-[#6d7885]">
                Read from the project description
                {categories.evidence[area]?.length ? `: ${categories.evidence[area].join(", ")}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
      <dl className="grid gap-4 border-t border-[#eef2f5] px-5 py-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[#6d7885]">Budget</dt>
          <dd className="mt-0.5 text-[#1c2430]">{labelFor(BUDGET_OPTIONS, budgetRange)}</dd>
        </div>
        <div>
          <dt className="text-[#6d7885]">Timeline</dt>
          <dd className="mt-0.5 text-[#1c2430]">{labelFor(TIMELINE_OPTIONS, timeline)}</dd>
        </div>
        <div className="sm:col-span-3">
          <dt className="text-[#6d7885]">Project scope</dt>
          <dd className="mt-0.5 whitespace-pre-line text-[#1c2430]">{projectScope || "—"}</dd>
        </div>
      </dl>
    </Panel>
  );
}

export function MatchReview({ matches, introducedMatchIds }: { matches: MatchWithPartner[]; introducedMatchIds: Set<string> }) {
  return (
    <Panel title={`Matches (${matches.length})`}>
      {matches.length === 0 ? (
        <p className="px-5 py-4 text-sm text-[#6d7885]">
          No matches yet. Click Run matching above to score the shortlisted partners.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[#eef2f5]">
          {matches.map((match) => (
            <MatchCard key={match.id} match={match} introduced={introducedMatchIds.has(match.id)} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function MatchCard({ match, introduced }: { match: MatchWithPartner; introduced: boolean }) {
  const partner = match.partner;
  const name = partner?.company_name ?? "Unknown partner";

  return (
    <li className="flex flex-col gap-4 px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1c2430]">
            {partner ? (
              <Link href={`/admin/partners/${partner.id}`} className="hover:underline">
                {partner.company_name}
              </Link>
            ) : (
              name
            )}
            <Pill tone={matchStatusTone[match.status] ?? "neutral"}>{labelFor(MATCH_STATUSES, match.status)}</Pill>
          </p>
          {partner?.expertise?.length ? (
            <p className="mt-1 flex flex-wrap gap-1.5">
              {partner.expertise.map((area) => (
                <Pill key={area} tone="neutral">
                  {labelFor(EXPERTISE_OPTIONS, area)}
                </Pill>
              ))}
            </p>
          ) : (
            <p className="mt-1 text-sm text-[#6d7885]">No expertise stored for this partner.</p>
          )}
          <p className="mt-1 text-sm text-[#6d7885]">
            {labelFor(AVAILABILITY_OPTIONS, partner?.availability)}
            {" · "}
            {labelFor(GEOGRAPHIC_FOCUS_OPTIONS, partner?.geographic_focus)}
          </p>
          {partner?.capabilities ? <p className="mt-2 line-clamp-3 max-w-prose text-sm text-[#3d4c5c]">{partner.capabilities}</p> : null}
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="text-xs text-[#6d7885]">Fit score</p>
          {match.fit_score !== null ? (
            <p className="text-2xl font-semibold tracking-tight text-[#1c2430]">
              {match.fit_score}
              <span className="text-sm font-normal text-[#6d7885]">/100</span>
            </p>
          ) : (
            <p className="mt-1 max-w-xs text-sm text-[#6d7885]">Not scored</p>
          )}
        </div>
      </div>

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[#7b8794]">Summary</p>
        {match.match_rationale ? (
          <p className="mt-1 max-w-prose whitespace-pre-line text-sm text-[#1c2430]">{match.match_rationale}</p>
        ) : (
          <p className="mt-1 max-w-prose text-sm text-[#6d7885]">No summary saved for this match.</p>
        )}
      </div>

      <ScoreBreakdown match={match} />

      <div className="flex flex-wrap justify-end gap-2">
        {match.status !== "rejected" ? (
          <StatusButton action={setMatchStatusAction} id={match.id} status="rejected" label="Reject" ariaLabel={`Reject ${name}`} />
        ) : null}
        {match.status !== "approved" ? (
          <StatusButton action={setMatchStatusAction} id={match.id} status="approved" label="Approve" primary ariaLabel={`Approve ${name}`} />
        ) : null}
        {match.status === "approved" && !introduced ? (
          <StatusButton action={createIntroductionAction} id={match.id} idField="match_id" label="Start intro" />
        ) : null}
        {introduced ? (
          <Link href="/admin/intros" className="self-center text-sm text-[#3d6c96] hover:underline">
            Intro started →
          </Link>
        ) : null}
      </div>
    </li>
  );
}

/** Per-criterion scores with reasons, then risks and questions for the client. Hidden for unscored matches. */
function ScoreBreakdown({ match }: { match: MatchWithPartner }) {
  const rows = criterionRows(match);
  if (!rows.length) return null;
  const counts = evidenceCounts(match);
  const risks = match.risks ?? [];
  const questions = match.questions ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[#7b8794]">Scores</p>
        <ul className="mt-1.5 divide-y divide-[#eef2f5] rounded-lg border border-[#eef2f5]">
          {rows.map((r) => (
            <li key={r.key} className="grid gap-1 px-3 py-2 text-sm sm:grid-cols-[8rem_4.5rem_1fr] sm:gap-3">
              <span className="font-medium text-[#1c2430]">{r.label}</span>
              <span className={r.score === null ? "text-[#8a6d1f]" : "font-semibold text-[#1c2430]"}>{formatCriterionScore(r.score)}</span>
              <span className="text-[#3d4c5c]">
                {r.reason}
                {r.sources ? <span className="text-[#7b8794]"> ({r.sources} {r.sources === 1 ? "source" : "sources"})</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-[#7b8794]">
          Based on {counts.public} public {counts.public === 1 ? "fact" : "facts"}
          {counts.private ? ` and ${counts.private} private ${counts.private === 1 ? "note" : "notes"}` : ""} from the dossiers.
        </p>
      </div>

      {risks.length || questions.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {risks.length ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#7b8794]">Risks</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-[#1c2430]">
                {risks.map((r) => (
                  <li key={r.risk}>{r.risk}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {questions.length ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#7b8794]">Ask the client</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-[#1c2430]">
                {questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
