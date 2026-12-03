import type { Metadata } from "next";
import { DossierSources } from "@/app/components/admin/dossier-sources";
import { EmailConnection } from "@/app/components/admin/email-connection";
import { PageHeader, Panel } from "@/app/components/admin/ui";
import { getSources } from "@/lib/dossier/source-store";
import { getGmailStatus } from "@/lib/email/status-store";

export const metadata: Metadata = {
  title: "Settings | Match.Bio",
};

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  const [sources, gmail, params] = await Promise.all([getSources(), getGmailStatus(), searchParams]);
  const result = typeof params.gmail === "string" ? params.gmail : undefined;
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <PageHeader title="Settings" />

      <EmailConnection status={gmail} result={result} />

      <Panel title="Public dossier sources">
        <p className="px-5 pt-1 text-sm text-[#6d7885]">
          Where public dossiers come from. Only sources that are on are looked up, shown on dossiers and used to pick partners.
          Turning one off takes its facts out of matching straight away; changes to what&apos;s looked up apply from each
          company&apos;s next refresh.
        </p>
        <DossierSources sources={sources} />
      </Panel>

      <Panel className="px-5 py-6 text-sm leading-6 text-[#3d4c5c]">
        /admin is protected by a shared password (ADMIN_PASSWORD) until admin sign-in is built.
      </Panel>
    </div>
  );
}
