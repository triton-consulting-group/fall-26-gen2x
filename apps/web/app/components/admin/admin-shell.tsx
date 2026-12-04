"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { adminNav, isAdminNavActive, type AdminHref } from "@/lib/admin/navigation";

export type NavCounts = Partial<Record<AdminHref, number>>;

function NavLinks({ pathname, counts, onNavigate }: { pathname: string; counts: NavCounts; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {adminNav.map((item) => {
        const active = isAdminNavActive(pathname, item.href);
        const count = counts[item.href];
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={
                "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2ab3a6] " +
                (active
                  ? "bg-white/10 font-medium text-white shadow-[inset_3px_0_0_#2ab3a6]"
                  : "text-white/75 hover:bg-white/5 hover:text-white")
              }
            >
              {item.label}
              {count ? (
                <span className="rounded-full bg-[#2ab3a6] px-2 py-px text-xs font-semibold text-[#14104c]" aria-label={`${count} to do`}>
                  {count}
                </span>
              ) : null}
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
      <p className="text-[15px] font-semibold tracking-tight text-white">
        Match<span className="text-[#2ab3a6]">.Bio</span>
      </p>
      <p className="mt-0.5 text-xs text-white/55">Gen2X admin</p>
    </div>
  );
}

export function AdminShell({ children, counts = {} }: { children: React.ReactNode; counts?: NavCounts }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const menuOpen = openPath === pathname;

  return (
    <div className="min-h-screen bg-[#f2f7f7] font-sans [--background:#ffffff] [--foreground:#14104c] text-[#14104c] md:grid md:grid-cols-[13.75rem_minmax(0,1fr)]">
      <header className="flex items-center justify-between bg-[#14104c] px-4 py-3 md:hidden">
        <Brand />
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setOpenPath(menuOpen ? null : pathname)}
          className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2ab3a6]"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>
      {menuOpen ? (
        <nav id="admin-nav" aria-label="Admin" className="bg-[#14104c] px-3 pb-3 md:hidden">
          <NavLinks pathname={pathname} counts={counts} onNavigate={() => setOpenPath(null)} />
        </nav>
      ) : null}
      <aside className="sticky top-0 hidden h-screen bg-[linear-gradient(180deg,#14104c_0%,#100c3d_70%,#0c2f45_100%)] md:block">
        <div className="px-5 pb-6 pt-6">
          <Brand />
        </div>
        <nav aria-label="Admin" className="px-3">
          <NavLinks pathname={pathname} counts={counts} />
        </nav>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-10 sm:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
