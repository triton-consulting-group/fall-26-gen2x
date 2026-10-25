import type { Metadata } from "next";
import { SectionPlaceholder } from "@/app/components/admin/section-placeholder";

export const metadata: Metadata = {
  title: "Settings | Match.Bio",
};

export default function SettingsPage() {
  return (
    <SectionPlaceholder
      title="Settings"
      note="Admin preferences will live on this screen. Sign-in is not part of this overview prototype, so these pages are open while the layout is in review."
    />
  );
}
