import type { Metadata } from "next";
import { DashboardHome } from "@/app/components/admin/dashboard-home";
import { getDashboardOverview } from "@/lib/admin/dashboard";

export const metadata: Metadata = {
  title: "Home | Match.Bio",
};

export default async function AdminHomePage() {
  const overview = await getDashboardOverview();
  return <DashboardHome overview={overview} />;
}
