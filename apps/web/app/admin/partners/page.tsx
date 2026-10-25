import type { Metadata } from "next";
import { SectionPlaceholder } from "@/app/components/admin/section-placeholder";

export const metadata: Metadata = {
  title: "Partners | Match.Bio",
};

export default function PartnersPage() {
  return (
    <SectionPlaceholder
      title="Partners"
      note="The partner directory and application review queue will live on this screen. New applications are summarized on Home."
    />
  );
}
