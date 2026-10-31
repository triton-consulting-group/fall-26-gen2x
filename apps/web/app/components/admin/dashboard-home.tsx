import Link from "next/link";
import type { DashboardOverview } from "@/lib/admin/dashboard";
import { Card, Empty, outlineButton, Pill, Row } from "./ui";
import { TimeGreeting } from "./time-greeting";

export function DashboardHome({ overview }: { overview: DashboardOverview }) {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <TimeGreeting />
          <p className="mt-1 text-sm text-[#6d7885]">What needs attention today</p>
        </div>
        <Link href="/admin/clients/new" className={outlineButton}>
          Add client
        </Link>
      </header>

      <section aria-label="Pipeline summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {overview.kpis.map((kpi) => (
          <article key={kpi.id} className="rounded-xl border border-[#e7eef2] bg-white px-4 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <p className="text-sm text-[#6d7885]">{kpi.label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1c2430]">{kpi.value}</p>
          </article>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Matches awaiting approval">
          {overview.matchesAwaitingApproval.length === 0 ? (
            <Empty>No matches are waiting for review.</Empty>
          ) : (
            overview.matchesAwaitingApproval.map((match) => (
              <Row key={match.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">{match.clientName}</p>
                  <p className="text-sm text-[#6d7885]">
                    → {match.partnerName}
                    {match.fitScore !== null ? ` · confidence ${match.fitScore}` : ""}
                  </p>
                </div>
                <Link href={`/admin/clients/${match.clientId}`} className={outlineButton} aria-label={`Review match for ${match.clientName}`}>
                  Review
                </Link>
              </Row>
            ))
          )}
        </Card>

        <Card title="Overdue follow-ups">
          {overview.overdueFollowUps.length === 0 ? (
            <Empty>No follow-ups are overdue.</Empty>
          ) : (
            overview.overdueFollowUps.map((item) => (
              <Row key={item.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">
                    <Link href="/admin/intros" className="hover:underline">
                      {item.clientName} ↔ {item.partnerName}
                    </Link>
                  </p>
                  <p className="text-sm text-[#6d7885]">{item.stageNote}</p>
                </div>
                <Pill tone="warning">{item.ageLabel}</Pill>
              </Row>
            ))
          )}
        </Card>

        <Card title="New leads this week">
          {overview.newLeads.length === 0 ? (
            <Empty>No new leads.</Empty>
          ) : (
            overview.newLeads.map((lead) => (
              <Row key={lead.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">
                    <Link href={`/admin/clients/${lead.id}`} className="hover:underline">
                      {lead.companyName}
                    </Link>
                  </p>
                  <p className="text-sm text-[#6d7885]">
                    {lead.contactName} · {lead.industry}
                  </p>
                </div>
                <Pill tone="neutral">{lead.receivedLabel}</Pill>
              </Row>
            ))
          )}
        </Card>

        <Card title="Details requested, no reply in 7 days">
          {overview.detailRequests.length === 0 ? (
            <Empty>No detail requests are waiting on a reply.</Empty>
          ) : (
            overview.detailRequests.map((request) => (
              <Row key={request.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">{request.companyName}</p>
                  <p className="text-sm text-[#6d7885]">{request.sentLabel}</p>
                </div>
                <Link href={`/admin/clients/${request.id}`} className={outlineButton} aria-label={`Open ${request.companyName}`}>
                  Open
                </Link>
              </Row>
            ))
          )}
        </Card>

        <Card title="Clients with no match yet">
          {overview.openGaps.length === 0 ? (
            <Empty>Every client with project details has at least one match.</Empty>
          ) : (
            overview.openGaps.map((gap) => (
              <Row key={gap.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">{gap.clientName}</p>
                  <p className="text-sm text-[#6d7885]">{gap.detail}</p>
                </div>
                <Link href={`/admin/clients/${gap.id}`} className={outlineButton} aria-label={`Open ${gap.clientName}`}>
                  Open
                </Link>
              </Row>
            ))
          )}
        </Card>

        <Card title="Partner applications">
          {overview.partnerApplications.length === 0 ? (
            <Empty>No partner applications are waiting.</Empty>
          ) : (
            overview.partnerApplications.map((application) => (
              <Row key={application.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">
                    <Link href={`/admin/partners/${application.id}`} className="hover:underline">
                      {application.companyName}
                    </Link>
                  </p>
                  <p className="text-sm text-[#6d7885]">{application.summary}</p>
                </div>
                <Pill tone="info">{application.status}</Pill>
              </Row>
            ))
          )}
        </Card>

        <Card title="Possible duplicates">
          {overview.possibleDuplicates.length === 0 ? (
            <Empty>No submissions look like an existing client or partner.</Empty>
          ) : (
            overview.possibleDuplicates.map((dup) => (
              <Row key={dup.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">{dup.companyName}</p>
                  <p className="text-sm text-[#6d7885]">{dup.detail}</p>
                </div>
                <Link href={dup.href} className={outlineButton} aria-label={`Open ${dup.companyName}`}>
                  Open
                </Link>
              </Row>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
