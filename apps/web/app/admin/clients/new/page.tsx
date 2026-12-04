import type { Metadata } from "next";
import { createClientAction } from "@/app/admin/actions";
import { ClientForm } from "@/app/components/admin/record-forms";
import { BackLink, PageHeader, Panel } from "@/app/components/admin/ui";

export const metadata: Metadata = {
  title: "Add client | Match.Bio",
};

export default function NewClientPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <BackLink href="/admin/clients">Clients</BackLink>
      <PageHeader title="Add client" subtitle="For leads from email, calls or events." />
      <Panel>
        <ClientForm action={createClientAction} />
      </Panel>
    </div>
  );
}
