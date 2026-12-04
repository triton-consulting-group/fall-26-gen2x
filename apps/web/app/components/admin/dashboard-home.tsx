import Link from "next/link";
import type { ReactNode } from "react";
import type { DashboardOverview } from "@/lib/admin/dashboard";
import { outlineButton, PageHeader, Pill, primaryButton, type Tone } from "./ui";

type Item = { key: string; href: string; title: ReactNode; detail?: ReactNode; meta?: ReactNode; action?: string };
type Section = { id: string; title: string; tone: Tone; items: Item[] };

/** One to-do list, most urgent first. Empty sections are left out. */
export function DashboardHome({ overview: o }: { overview: DashboardOverview }) {
  const sections: Section[] = [
    {
      id: "review",
      title: "Matches to review",
      tone: "warning",
      items: o.matchesAwaitingApproval.map((m) => ({
        key: m.id,
        href: `/admin/clients/${m.clientId}`,
        title: (
          <>
            {m.clientName} <span className="font-normal text-[#7b8794]">→</span> {m.partnerName}
          </>
        ),
        meta: m.fitScore !== null ? <Score value={m.fitScore} /> : null,
        action: "Review",
      })),
    },
    {
      id: "applications",
      title: "Partner applications",
      tone: "info",
      items: o.partnerApplications.map((a) => ({
        key: a.id,
        href: `/admin/partners/${a.id}`,
        title: a.companyName,
        detail: a.summary,
        meta: <Pill tone="neutral">{a.status}</Pill>,
        action: "Review",
      })),
    },
    {
      id: "follow-ups",
      title: "Intros with no outcome",
      tone: "warning",
      items: o.overdueFollowUps.map((f) => ({
        key: f.id,
        href: "/admin/intros",
        title: `${f.clientName} ↔ ${f.partnerName}`,
        detail: f.stageNote,
        meta: <Pill tone="warning">{f.ageLabel}</Pill>,
        action: "Update",
      })),
    },
    {
      id: "no-reply",
      title: "Waiting on client details",
      tone: "neutral",
      items: o.detailRequests.map((r) => ({ key: r.id, href: `/admin/clients/${r.id}`, title: r.companyName, detail: r.sentLabel, action: "Open" })),
    },
    {
      id: "unmatched",
      title: "Clients without a match",
      tone: "neutral",
      items: o.openGaps.map((g) => ({ key: g.id, href: `/admin/clients/${g.id}`, title: g.clientName, detail: g.detail, action: "Match" })),
    },
    {
      id: "new",
      title: "New this week",
      tone: "info",
      items: o.newLeads.map((l) => ({
        key: l.id,
        href: `/admin/clients/${l.id}`,
        title: l.companyName,
        detail: `${l.contactName} · ${l.industry}`,
        meta: <span className="text-xs text-[#7b8794]">{l.receivedLabel}</span>,
        action: "Open",
      })),
    },
    {
      id: "duplicates",
      title: "Possible duplicates",
      tone: "neutral",
      items: o.possibleDuplicates.map((d) => ({ key: d.id, href: d.href, title: d.companyName, detail: d.detail, action: "Check" })),
    },
  ];
  const open = sections.filter((s) => s.items.length);
  const total = open.reduce((n, s) => n + s.items.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="To do"
        subtitle={total ? `${total} ${total === 1 ? "item needs" : "items need"} attention` : "Nothing waiting on you"}
        action={
          <Link href="/admin/clients/new" className={primaryButton}>
            Add client
          </Link>
        }
      />

      {open.length ? (
        <nav aria-label="Jump to" className="flex flex-wrap gap-2">
          {open.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="inline-flex items-center gap-2 rounded-full border border-[#dfe6ec] bg-white px-3 py-1 text-sm text-[#14104c] hover:border-[#b9c4ce]">
              {s.title}
              <span className="font-semibold">{s.items.length}</span>
            </a>
          ))}
        </nav>
      ) : null}

      {open.length === 0 ? (
        <section className="rounded-xl border border-[#e7eef2] bg-white px-6 py-10 text-center">
          <p className="font-medium text-[#14104c]">You&apos;re all caught up.</p>
          <p className="mt-1 text-sm text-[#6d7885]">New form submissions and matches will show up here.</p>
        </section>
      ) : (
        open.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-6 overflow-hidden rounded-xl border border-[#e7eef2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <h2 className="flex items-center gap-2 border-b border-[#eef2f5] bg-[#fafbfc] px-5 py-2.5 text-sm font-semibold text-[#14104c]">
              {s.title}
              <Pill tone={s.tone}>{s.items.length}</Pill>
            </h2>
            <ul className="divide-y divide-[#eef2f5]">
              {s.items.map((item) => (
                <li key={item.key}>
                  <Link href={item.href} className="group flex items-center gap-4 px-5 py-3 hover:bg-[#f9fbfc]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#14104c]">{item.title}</p>
                      {item.detail ? <p className="truncate text-sm text-[#6d7885]">{item.detail}</p> : null}
                    </div>
                    {item.meta}
                    {item.action ? <span className={`${outlineButton} group-hover:bg-[#f2f5f8]`}>{item.action}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function Score({ value }: { value: number }) {
  return (
    <span className="text-sm tabular-nums text-[#3d4c5c]">
      <span className="font-semibold text-[#14104c]">{value}</span>
      <span className="text-[#9aa5b1]">/100</span>
    </span>
  );
}
