import type { Metadata } from "next";
import Link from "next/link";
import { IntroDrafter } from "@/app/components/admin/intro-drafter";
import { IntroEditor } from "@/app/components/admin/intro-editor";
import { formatDate, formatMoney, outcomeTone, PageHeader, Panel, Pill, Tabs } from "@/app/components/admin/ui";
import { listIntroductions } from "@/lib/admin/queries";
import { getGmailStatus } from "@/lib/email/status-store";
import { INTRO_OUTCOMES, labelFor } from "@/lib/admin/schema";

/** Short, stable key for a draft's text. */
function draftKey(text: string | null) {
  let h = 0;
  for (const ch of text ?? "") h = (h * 31 + ch.charCodeAt(0)) | 0;
  return String(h);
}

function daysSince(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

export const metadata: Metadata = {
  title: "Intros | Match.Bio",
};

type View = "to_send" | "waiting" | "closed";

function viewOf(i: { sent_at: string | null; outcome: string | null }): View {
  if (!i.sent_at) return "to_send";
  return !i.outcome || i.outcome === "in_progress" ? "waiting" : "closed";
}

export default async function IntrosPage({ searchParams }: PageProps<"/admin/intros">) {
  const [all, gmail, query] = await Promise.all([listIntroductions(), getGmailStatus(), searchParams]);
  const won = all.filter((i) => i.outcome === "won");
  const fees = won.reduce((sum, i) => sum + (i.referral_fee ?? 0), 0);
  const count = (v: View) => all.filter((i) => viewOf(i) === v).length;
  const requested = query.view;
  const view: View =
    requested === "to_send" || requested === "waiting" || requested === "closed" ? requested : count("to_send") ? "to_send" : "waiting";
  const intros = all.filter((i) => viewOf(i) === view);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Intros" subtitle={`${won.length} signed · ${formatMoney(fees)} in referral fees`} />
      <Tabs
        active={view}
        tabs={[
          { key: "to_send", label: "To send", href: "/admin/intros?view=to_send", count: count("to_send") },
          { key: "waiting", label: "Waiting on outcome", href: "/admin/intros?view=waiting", count: count("waiting") },
          { key: "closed", label: "Closed", href: "/admin/intros?view=closed", count: count("closed") },
        ]}
      />
      {intros.length === 0 ? (
        <Panel>
          <p className="px-5 py-6 text-sm text-[#6d7885]">
            {all.length === 0 ? "No intros yet. Approve a match on a client's page, then choose Start intro." : "Nothing here."}
          </p>
        </Panel>
      ) : (
        <div className="flex flex-col gap-3">
          {intros.map((intro) => {
            const client = intro.match?.client;
            const partner = intro.match?.partner;
            const waiting = intro.sent_at && (!intro.outcome || intro.outcome === "in_progress");
            return (
              <details
                key={intro.id}
                open={intros.length === 1}
                className="group overflow-hidden rounded-xl border border-[#e7eef2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] open:shadow-[0_4px_12px_rgba(20,16,76,0.08)]"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-4 hover:bg-[#f9fbfc] [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-[#14104c]">
                      {client?.company_name ?? "Unknown client"} <span className="font-normal text-[#7b8794]">↔</span>{" "}
                      {partner?.company_name ?? "Unknown partner"}
                    </span>
                    <span className="block text-sm text-[#6d7885]">
                      {intro.sent_at ? `Sent ${formatDate(intro.sent_at)}` : "Not sent yet"}
                      {intro.deal_value ? ` · ${formatMoney(intro.deal_value)} deal` : ""}
                      {intro.referral_fee ? ` · ${formatMoney(intro.referral_fee)} fee` : ""}
                    </span>
                  </span>
                  {waiting ? <Pill tone="warning">{daysSince(intro.sent_at!)} days, no outcome</Pill> : null}
                  {intro.outcome && intro.outcome !== "in_progress" ? (
                    <Pill tone={outcomeTone[intro.outcome] ?? "neutral"}>{labelFor(INTRO_OUTCOMES, intro.outcome)}</Pill>
                  ) : null}
                  <span aria-hidden className="text-[#7b8794] transition-transform group-open:rotate-90">
                    ›
                  </span>
                </summary>
                <div className="border-t border-[#eef2f5]">
                  <div className="flex flex-wrap gap-x-4 px-5 pt-4 text-sm">
                    {client ? (
                      <Link href={`/admin/clients/${client.id}`} className="text-[#0b7377] hover:underline">
                        Open {client.company_name}
                      </Link>
                    ) : null}
                    {partner ? (
                      <Link href={`/admin/partners/${partner.id}`} className="text-[#0b7377] hover:underline">
                        Open {partner.company_name}
                      </Link>
                    ) : null}
                  </div>
                  {!intro.sent_at ? <IntroDrafter introId={intro.id} hasDraft={Boolean(intro.email_draft?.trim())} /> : null}
                  {/* Keyed on the draft so a new Claude draft replaces what the box shows. */}
                  <IntroEditor key={draftKey(intro.email_draft)} intro={intro} gmail={gmail} />
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
