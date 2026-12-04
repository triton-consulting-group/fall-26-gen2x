export const adminNav = [
  { href: "/admin", label: "Home" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/partners", label: "Partners" },
  { href: "/admin/intros", label: "Intros" },
  { href: "/admin/settings", label: "Settings" },
] as const;

export type AdminHref = (typeof adminNav)[number]["href"];

export function isAdminNavActive(pathname: string, href: AdminHref) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}
