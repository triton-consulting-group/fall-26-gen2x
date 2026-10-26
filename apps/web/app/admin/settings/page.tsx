import type { Metadata } from "next";
import { PageHeader, Panel } from "@/app/components/admin/ui";

export const metadata: Metadata = {
  title: "Settings | Match.Bio",
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" />
      <Panel className="max-w-xl px-5 py-6 text-sm leading-6 text-[#3d4c5c]">
        Admin preferences will live on this screen. For now /admin is protected by a shared password (ADMIN_PASSWORD) until
        admin sign-in is built.
      </Panel>
    </div>
  );
}
