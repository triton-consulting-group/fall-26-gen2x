import type { Metadata } from "next";
import Link from "next/link";
import { IntroEditor } from "@/app/components/admin/intro-editor";
import { formatDate, formatMoney, outcomeTone, PageHeader, Panel, Pill } from "@/app/components/admin/ui";
import { listIntroductions } from "@/lib/admin/queries";
import { getGmailStatus } from "@/lib/email/status-store";
import { INTRO_OUTCOMES, labelFor } from "@/lib/admin/schema";

function daysSince(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

export const metadata: Metadata = {
  title: "Intros | Match.Bio",
};

export default async function IntrosPage() {
  const [intros, gmail] = await Promise.all([listIntroductions(), getGmailStatus()]);
  const won = intros.filter((i) => i.outcome === "won");
  const fees = won.reduce((sum, i) => sum + (i.referral_fee ?? 0), 0);
  const unsent = intros.filter((i) => !i.sent_at).length;
  const awaiting = intros.filter((i) => i.sent_at && (!i.outcome || i.outcome === "in_progress")).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Intros"
        subtitle={`${intros.length} introductions · ${unsent} not sent · ${awaiting} awaiting an outcome · ${won.length} signed · ${formatMoney(fees)} in referral fees`}
      />
      {intros.length === 0 ? (
        <Panel>
          <p className="px-5 py-6 text-sm text-[#6d7885]">
            No introductions yet. Approve a match on a client&apos;s page, then choose Start intro.
          </p>
        </Panel>
      ) : (
        intros.map((intro) => {
          const client = intro.match?.client;
          const partner = intro.match?.partner;
          return (
            <Panel key={intro.id}>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
                <h2 className="text-[15px] font-semibold">
                  {client ? (
                    <Link href={`/admin/clients/${client.id}`} className="hover:underline">
                      {client.company_name}
                    </Link>
                  ) : (
                    "Unknown client"
                  )}{" "}
                  ↔{" "}
                  {partner ? (
                    <Link href={`/admin/partners/${partner.id}`} className="hover:underline">
                      {partner.company_name}
                    </Link>
                  ) : (
                    "Unknown partner"
                  )}
                </h2>
                <div className="flex items-center gap-2 text-sm text-[#6d7885]">
                  {intro.sent_at ? `Sent ${formatDate(intro.sent_at)}` : "Not sent yet"}
                  {intro.outcome ? <Pill tone={outcomeTone[intro.outcome] ?? "neutral"}>{labelFor(INTRO_OUTCOMES, intro.outcome)}</Pill> : null}
                </div>
              </div>
              {intro.sent_at && (!intro.outcome || intro.outcome === "in_progress") ? (
                <p className="px-5 pt-2 text-sm text-[#8a6a1d]">{daysSince(intro.sent_at)} days since it was marked sent, with no outcome yet.</p>
              ) : null}
              <IntroEditor intro={intro} gmail={gmail} />
            </Panel>
          );
        })
      )}
    </div>
  );
}
