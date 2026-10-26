"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { adminNav, isAdminNavActive } from "@/lib/admin/navigation";

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {adminNav.map((item) => {
        const active = isAdminNavActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={
                "block rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430] " +
                (active ? "bg-[#e7eef3] font-medium text-[#1c2430]" : "text-[#1c2430] hover:bg-[#f4f7f9]")
              }
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Brand() {
  return (
    <div>
      <p className="text-[15px] font-semibold tracking-tight text-[#1c2430]">Match.Bio</p>
      <p className="mt-0.5 text-xs text-[#7b8794]">Gen2X admin</p>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const menuOpen = openPath === pathname;

  return (
    <div className="min-h-screen bg-[#f3f6f8] font-sans [--background:#ffffff] [--foreground:#1c2430] text-[#1c2430] md:grid md:grid-cols-[13.75rem_minmax(0,1fr)]">
      <header className="flex items-center justify-between border-b border-[#e6edf2] bg-white px-4 py-3 md:hidden">
        <Brand />
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setOpenPath(menuOpen ? null : pathname)}
          className="rounded-lg border border-[#d7dee6] bg-white px-3 py-1.5 text-sm font-medium hover:bg-[#f7f9fb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430]"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>
      {menuOpen ? (
        <nav id="admin-nav" aria-label="Admin" className="border-b border-[#e6edf2] bg-white px-3 py-3 md:hidden">
          <NavLinks pathname={pathname} onNavigate={() => setOpenPath(null)} />
        </nav>
      ) : null}
      <aside className="hidden min-h-screen border-r border-[#e6edf2] bg-white md:block">
        <div className="px-5 pb-6 pt-6">
          <Brand />
        </div>
        <nav aria-label="Admin" className="px-3">
          <NavLinks pathname={pathname} />
        </nav>
      </aside>
      <div className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">{children}</div>
    </div>
  );
}
