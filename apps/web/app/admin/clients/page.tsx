import type { Metadata } from "next";
import { SectionPlaceholder } from "@/app/components/admin/section-placeholder";

export const metadata: Metadata = {
  title: "Clients | Match.Bio",
};

export default function ClientsPage() {
  return (
    <SectionPlaceholder
      title="Clients"
      note="Client records, ranked matches, and approve or reject actions will live on this screen. Home already lists the matches waiting for review."
    />
  );
}
