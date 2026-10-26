import type { Metadata } from "next";
import Link from "next/link";
import { updateIntroductionAction } from "@/app/admin/actions";
import { IntroForm } from "@/app/components/admin/record-forms";
import { formatDate, formatMoney, outcomeTone, PageHeader, Panel, Pill } from "@/app/components/admin/ui";
import { listIntroductions } from "@/lib/admin/queries";
import { INTRO_OUTCOMES, labelFor } from "@/lib/admin/schema";

export const metadata: Metadata = {
  title: "Intros | Match.Bio",
};

export default async function IntrosPage() {
  const intros = await listIntroductions();
  const won = intros.filter((i) => i.outcome === "won");
  const fees = won.reduce((sum, i) => sum + (i.referral_fee ?? 0), 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Intros"
        subtitle={`${intros.length} introductions · ${won.length} signed · ${formatMoney(fees)} in referral fees`}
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
              <IntroForm action={updateIntroductionAction.bind(null, intro.id)} intro={intro} />
            </Panel>
          );
        })
      )}
    </div>
  );
}
