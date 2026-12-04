"use client";

import { useActionState } from "react";
import { addSourceAction, removeSourceAction, updateSourceAction, type SourceFormState } from "@/app/admin/settings/source-actions";
import type { AppliesTo, SourceConfig } from "@/lib/dossier/sources";
import { outlineButton, Pill, primaryButton } from "./ui";

const APPLIES_TO: [AppliesTo, string][] = [
  ["both", "Clients and partners"],
  ["client", "Clients only"],
  ["partner", "Partners only"],
];

const BUILT_IN_NOTES: Record<string, string> = {
  website: "Reads the company's own site and summarizes it with Claude.",
  pubmed: "Recent papers that list the company as an author affiliation.",
  clinicaltrials: "Trials the company sponsors. Mostly relevant for clinical-stage work.",
  openfda: "FDA 510(k) device clearances. Mostly relevant for medical devices.",
};

const inputClass =
  "w-full rounded-lg border border-[#d7dee6] px-3 py-1.5 text-sm text-[#14104c] placeholder:text-[#9aa5b1] focus:border-[#0b7377] focus:outline-none";

/** The editable list of public sources on the Settings page. */
export function DossierSources({ sources }: { sources: SourceConfig[] }) {
  return (
    <>
      <ul className="mt-2 divide-y divide-[#eef2f5]">
        {sources.map((s) => (
          <SourceRow key={s.key} source={s} />
        ))}
      </ul>
      <AddSource />
    </>
  );
}

function SourceRow({ source: s }: { source: SourceConfig }) {
  const [state, action, pending] = useActionState<SourceFormState, FormData>(updateSourceAction, { status: "idle" });
  const custom = s.kind === "site_search";

  return (
    <li className="px-5 py-3.5 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <span className="font-semibold text-[#14104c]">{s.name}</span>
          {custom ? (
            <a href={`https://${s.domain}`} target="_blank" rel="noreferrer noopener" className="ml-2 text-xs text-[#0b7377] hover:underline">
              {s.domain}
            </a>
          ) : null}
          <p className="mt-0.5 text-xs text-[#6d7885]">{custom ? (s.focus ?? "Any coverage of the company on this site.") : BUILT_IN_NOTES[s.kind]}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#6d7885]">{APPLIES_TO.find(([v]) => v === s.applies_to)?.[1]}</span>
          <Pill tone={s.enabled ? "success" : "neutral"}>{s.enabled ? "On" : "Off"}</Pill>
        </div>
      </div>

      <details className="mt-1">
        <summary className="cursor-pointer text-xs text-[#0b7377] hover:underline">Edit</summary>
        <form action={action} className="mt-2 grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="key" value={s.key} />
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[#4a5562]">Name</span>
            <input name="name" defaultValue={s.name} required maxLength={80} className={inputClass} />
          </label>
          {custom ? (
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[#4a5562]">Website to search</span>
              <input name="domain" defaultValue={s.domain ?? ""} required className={inputClass} />
            </label>
          ) : null}
          {custom ? (
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#4a5562]">What to look for (optional)</span>
              <input name="focus" defaultValue={s.focus ?? ""} maxLength={300} className={inputClass} />
            </label>
          ) : null}
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[#4a5562]">Use for</span>
            <select name="applies_to" defaultValue={s.applies_to} className={inputClass}>
              {APPLIES_TO.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end pb-1.5">
            <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="h-4 w-4" />
            <span className="text-sm text-[#14104c]">Use this source</span>
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button type="submit" className={outlineButton} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </button>
            {custom ? (
              <button type="submit" formAction={removeSourceAction} formNoValidate className="text-sm text-[#9a3b31] hover:underline">
                Remove source
              </button>
            ) : null}
            <FormMessage state={state} />
          </div>
        </form>
      </details>
    </li>
  );
}

function AddSource() {
  const [state, action, pending] = useActionState<SourceFormState, FormData>(addSourceAction, { status: "idle" });
  return (
    <details className="border-t border-[#eef2f5] px-5 py-3 text-sm" open={state.status === "error"}>
      <summary className="cursor-pointer text-[#0b7377]">Add a source</summary>
      <p className="mt-2 text-xs text-[#6d7885]">
        Claude searches only this site for news about each company and links every fact to the page it came from.
      </p>
      <form action={action} className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[#4a5562]">Name</span>
          <input name="name" required maxLength={80} placeholder="Endpoints News" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[#4a5562]">Website to search</span>
          <input name="domain" required placeholder="endpts.com" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-xs font-medium text-[#4a5562]">What to look for (optional)</span>
          <input name="focus" maxLength={300} placeholder="Funding rounds, partnerships and leadership changes" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[#4a5562]">Use for</span>
          <select name="applies_to" defaultValue="both" className={inputClass}>
            {APPLIES_TO.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-3">
          <button type="submit" className={primaryButton} disabled={pending}>
            {pending ? "Adding…" : "Add source"}
          </button>
        </div>
        <div className="sm:col-span-2">
          <FormMessage state={state} />
        </div>
      </form>
    </details>
  );
}

function FormMessage({ state }: { state: SourceFormState }) {
  if (state.status === "idle") return null;
  return (
    <p className={`text-sm ${state.status === "error" ? "text-[#9a3b31]" : "text-[#2f6b45]"}`} aria-live="polite">
      {state.message}
    </p>
  );
}
