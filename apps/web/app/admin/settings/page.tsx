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

      <Panel title="Dossier sources">
        <p className="px-5 pt-0.5 text-sm text-[#6d7885]">Sources that are off aren&apos;t looked up or used in matching.</p>
        <DossierSources sources={sources} />
      </Panel>

      <p className="text-sm text-[#6d7885]">Admin access uses one shared password (ADMIN_PASSWORD).</p>
    </div>
  );
}
