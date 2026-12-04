import type { Metadata } from "next";
import { AdminShell, type NavCounts } from "@/app/components/admin/admin-shell";
import { getDashboardOverview } from "@/lib/admin/dashboard";

export const metadata: Metadata = {
  title: "Match.Bio admin",
  description: "Pipeline overview for Gen2X administrators.",
};

/** Badges in the sidebar: how many things in each area are waiting on an admin. */
async function navCounts(): Promise<NavCounts> {
  try {
    const o = await getDashboardOverview();
    return {
      "/admin/clients": o.matchesAwaitingApproval.length + o.newLeads.length,
      "/admin/intros": o.overdueFollowUps.length,
      "/admin/partners": o.partnerApplications.length,
    };
  } catch {
    // Counts are a nicety; never let them take the admin down.
    return {};
  }
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell counts={await navCounts()}>{children}</AdminShell>;
}
