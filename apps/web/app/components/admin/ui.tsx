import Link from "next/link";
import type { ReactNode } from "react";

export const outlineButton =
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-[#d7dee6] bg-white px-3.5 py-1.5 text-sm font-medium text-[#1c2430] shadow-[0_1px_1px_rgba(16,24,40,0.04)] hover:bg-[#f7f9fb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430] disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton =
  "inline-flex shrink-0 items-center justify-center rounded-lg bg-[#1c2430] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[#2c3846] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2430] disabled:cursor-not-allowed disabled:opacity-60";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-[#1c2430]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-[#6d7885]">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm text-[#3d6c96] hover:underline">
      ← {children}
    </Link>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-[#e7eef2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
      {title ? <h2 className="px-5 pt-4 text-[15px] font-semibold text-[#1c2430]">{title}</h2> : null}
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
    info: "bg-[#e6f0fa] text-[#3d6c96]",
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
  return <td className={`px-5 py-3.5 align-top text-[#1c2430] ${className}`}>{children}</td>;
}

export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
      {items.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-[#6d7885]">{term}</dt>
          <dd className="whitespace-pre-line text-[#1c2430]">{value || "—"}</dd>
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
