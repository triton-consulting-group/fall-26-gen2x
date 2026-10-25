"use client";

import { useState } from "react";
import type { DashboardOverview } from "@/lib/admin/dashboard";

const outlineButton =
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-[#d7dee6] bg-white px-3.5 py-1.5 text-sm font-medium text-[#1c2430] shadow-[0_1px_1px_rgba(16,24,40,0.04)] hover:bg-[#f7f9fb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430]";

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function TimeGreeting() {
  const greeting = greetingForHour(new Date().getHours());
  return (
    <h1 suppressHydrationWarning className="text-3xl font-semibold tracking-tight text-[#1c2430]">
      {greeting}
    </h1>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[#e7eef2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <h2 className="px-5 pt-4 text-[15px] font-semibold text-[#1c2430]">{title}</h2>
      <ul className="mt-2 divide-y divide-[#eef2f5]">{children}</ul>
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <li className="flex items-center justify-between gap-4 px-5 py-3.5">{children}</li>;
}

function Pill({ tone, children }: { tone: "neutral" | "warning" | "info"; children: React.ReactNode }) {
  const tones = {
    neutral: "bg-[#eef1f4] text-[#5c6773]",
    warning: "bg-[#f6efd4] text-[#8a6a1d]",
    info: "bg-[#e6f0fa] text-[#3d6c96]",
  };
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <li className="px-5 py-4 text-sm text-[#6d7885]">{children}</li>;
}

export function DashboardHome({ overview }: { overview: DashboardOverview }) {
  const [notice, setNotice] = useState<string | null>(null);

  function sample(message: string) {
    setNotice(`${message} Nothing was saved.`);
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <TimeGreeting />
          <p className="mt-1 text-sm text-[#6d7885]">What needs attention today · sample data</p>
        </div>
        <button type="button" className={outlineButton} onClick={() => sample("Add client is a sample action.")}>
          Add client
        </button>
      </header>

      {notice ? (
        <p role="status" className="rounded-lg border border-[#d7e3f0] bg-white px-4 py-3 text-sm text-[#3d4c5c]">
          {notice}
        </p>
      ) : null}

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
                    {match.capability} → {match.partnerName}
                  </p>
                </div>
                <button
                  type="button"
                  className={outlineButton}
                  aria-label={`Review match for ${match.clientName}`}
                  onClick={() => sample(`Review for ${match.clientName} is a sample action.`)}
                >
                  Review
                </button>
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
                    {item.clientName} ↔ {item.partnerName}
                  </p>
                  <p className="text-sm text-[#6d7885]">{item.stageNote}</p>
                </div>
                <Pill tone="warning">{item.ageLabel}</Pill>
              </Row>
            ))
          )}
        </Card>

        <Card title="New leads">
          {overview.newLeads.length === 0 ? (
            <Empty>No new leads.</Empty>
          ) : (
            overview.newLeads.map((lead) => (
              <Row key={lead.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">{lead.companyName}</p>
                  <p className="text-sm text-[#6d7885]">
                    {lead.contactName} · {lead.industry}
                  </p>
                </div>
                <Pill tone="neutral">{lead.source}</Pill>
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
                <button
                  type="button"
                  className={outlineButton}
                  aria-label={`Resend link to ${request.companyName}`}
                  onClick={() => sample(`Resend link for ${request.companyName} is a sample action.`)}
                >
                  Resend link
                </button>
              </Row>
            ))
          )}
        </Card>

        <Card title="Failed matching runs">
          {overview.failedMatchingRuns.length === 0 ? (
            <Empty>No matching runs failed.</Empty>
          ) : (
            overview.failedMatchingRuns.map((run) => (
              <Row key={run.id}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c2430]">
                    {run.clientName} · {run.needLabel}
                  </p>
                  <p className="text-sm text-[#6d7885]">{run.detail}</p>
                </div>
                <button
                  type="button"
                  className={outlineButton}
                  aria-label={`Retry matching for ${run.clientName}`}
                  onClick={() => sample(`Retry for ${run.clientName} is a sample action.`)}
                >
                  Retry
                </button>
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
                  <p className="text-sm font-semibold text-[#1c2430]">{application.companyName}</p>
                  <p className="text-sm text-[#6d7885]">{application.summary}</p>
                </div>
                <Pill tone="info">{application.status}</Pill>
              </Row>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
