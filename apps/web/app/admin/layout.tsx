import type { Metadata } from "next";
import { AdminShell } from "@/app/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Match.Bio admin",
  description: "Pipeline overview for Gen2X administrators.",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
