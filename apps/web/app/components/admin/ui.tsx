import Link from "next/link";
import type { ReactNode } from "react";

export const outlineButton =
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-[#d7dee6] bg-white px-3.5 py-1.5 text-sm font-medium text-[#14104c] shadow-[0_1px_1px_rgba(16,24,40,0.04)] hover:bg-[#f7f9fb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14104c] disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton =
  "inline-flex shrink-0 items-center justify-center rounded-lg bg-[#14104c] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[#251e7a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14104c] disabled:cursor-not-allowed disabled:opacity-60";

export function PageHeader({ title, subtitle, action, badge }: { title: string; subtitle?: ReactNode; action?: ReactNode; badge?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-[#14104c]">{title}</h1>
          {badge}
        </div>
        {subtitle ? <p className="mt-1 text-sm text-[#6d7885]">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

/** Tabs as plain links (?tab=…), so each tab has its own URL and survives a refresh. */
export function Tabs({ tabs, active }: { tabs: { key: string; label: string; href: string; count?: number }[]; active: string }) {
  return (
    <nav aria-label="Sections" className="-mb-px flex gap-6 overflow-x-auto border-b border-[#e3e9ef]">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            href={t.href}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={
              "flex shrink-0 items-center gap-1.5 border-b-2 px-0.5 pb-2.5 text-sm transition-colors " +
              (on ? "border-[#0f8b8d] font-medium text-[#14104c]" : "border-transparent text-[#6d7885] hover:text-[#14104c]")
            }
          >
            {t.label}
            {t.count !== undefined ? (
              <span className={"rounded-full px-1.5 text-xs " + (on ? "bg-[#14104c] text-white" : "bg-[#eef1f4] text-[#5c6773]")}>{t.count}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** A small labelled value, for summary strips. */
export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[#7b8794]">{label}</dt>
      <dd className="mt-0.5 text-sm text-[#14104c]">{children || "—"}</dd>
    </div>
  );
}

const RATING_WORDS = ["", "Poor", "Weak", "Okay", "Good", "Excellent"];

/** Gen2X's 1-5 partner rating as stars, e.g. ★★★★☆ Good. */
export function Rating({ value }: { value: number | null | undefined }) {
  if (!value) return <span className="text-[#7b8794]">Not rated</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" aria-label={`Rated ${value} out of 5`}>
      <span aria-hidden className="tracking-tight text-[#0f8b8d]">
        {"★".repeat(value)}
        <span className="text-[#d3dde3]">{"★".repeat(5 - value)}</span>
      </span>
      <span className="text-[#3d4c5c]">{RATING_WORDS[value]}</span>
    </span>
  );
}

export function Notice({ tone = "warning", children }: { tone?: "warning" | "info"; children: ReactNode }) {
  const cls = tone === "warning" ? "border-[#efe2b8] bg-[#fbf7e9] text-[#6f5718]" : "border-[#bfe3df] bg-[#eef8f7] text-[#0b5c60]";
  return <div className={`rounded-lg border px-4 py-2.5 text-sm ${cls}`}>{children}</div>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm text-[#0b7377] hover:underline">
      ← {children}
    </Link>
  );
}

export function Panel({
  title,
  count,
  action,
  children,
  className = "",
}: {
  title?: string;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-[#e7eef2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
      {title ? (
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <h2 className="text-[15px] font-semibold text-[#14104c]">
            {title}
            {count !== undefined ? <span className="ml-1.5 font-normal text-[#7b8794]">{count}</span> : null}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel title={title}>
      <ul className="mt-2 divide-y divide-[#eef2f5]">{children}</ul>
    </Panel>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <li className="flex items-center justify-between gap-4 px-5 py-3.5">{children}</li>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <li className="px-5 py-4 text-sm text-[#6d7885]">{children}</li>;
}

export type Tone = "neutral" | "warning" | "info" | "success" | "danger";

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    neutral: "bg-[#eef1f4] text-[#5c6773]",
    warning: "bg-[#f6efd4] text-[#8a6a1d]",
    info: "bg-[#dff3f1] text-[#0b7377]",
    success: "bg-[#e3f3e8] text-[#2f6b45]",
    danger: "bg-[#f8e5e3] text-[#9a3b31]",
  };
  return <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/** Simple responsive table: scrolls sideways on small screens instead of squashing. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="border-b border-[#eef2f5] text-xs uppercase tracking-wide text-[#7b8794]">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-5 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef2f5]">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`px-5 py-3.5 align-top text-[#14104c] ${className}`}>{children}</td>;
}

export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
      {items.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-[#6d7885]">{term}</dt>
          <dd className="whitespace-pre-line text-[#14104c]">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatMoney(n: number | null) {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export const clientStatusTone: Record<string, Tone> = {
  new: "info",
  details_requested: "warning",
  details_received: "info",
  matching: "neutral",
  matched: "success",
  closed: "neutral",
};

export const partnerStatusTone: Record<string, Tone> = {
  pending: "info",
  reviewing: "warning",
  approved: "success",
  rejected: "danger",
};

export const matchStatusTone: Record<string, Tone> = {
  suggested: "warning",
  approved: "success",
  rejected: "danger",
};

export const outcomeTone: Record<string, Tone> = {
  in_progress: "info",
  won: "success",
  lost: "danger",
  no_response: "warning",
};
