import type { Metadata } from "next";
import { SectionPlaceholder } from "@/app/components/admin/section-placeholder";

export const metadata: Metadata = {
  title: "Intros | Match.Bio",
};

export default function IntrosPage() {
  return (
    <SectionPlaceholder
      title="Intros"
      note="Introduction stages, sent emails, and referral outcomes will live on this screen. Overdue follow-ups are listed on Home."
    />
  );
}
