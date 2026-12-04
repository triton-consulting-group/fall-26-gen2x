"use client";

import { useActionState } from "react";
import { runMatchingAction, type RunMatchingState } from "@/app/admin/matching-actions";
import { Panel, primaryButton } from "./ui";

/** Run matching for one client, with an optional note for Claude. A run takes several seconds. */
export function RunMatching({ clientId, hasMatches }: { clientId: string; hasMatches: boolean }) {
  const [state, action, pending] = useActionState<RunMatchingState, FormData>(runMatchingAction, { status: "idle" });

  return (
    <Panel title="Matching">
      <form action={action} className="flex flex-col gap-3 px-5 pb-4 pt-2">
        <input type="hidden" name="client_id" value={clientId} />
        <p className="text-sm text-[#6d7885]">
          Claude scores the shortlisted partners below on capability, stage fit, budget, timing and track record.
          {hasMatches ? " Partners already matched with this client are skipped." : ""}
        </p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-[#1c2430]">Note for this run (optional)</span>
          <textarea
            name="extra_context"
            rows={2}
            maxLength={2000}
            placeholder="e.g. Client prefers a US partner, and needs to start before March."
            className="rounded-lg border border-[#d7dee6] px-3 py-1.5 text-sm text-[#1c2430] placeholder:text-[#9aa5b1] focus:border-[#3d6c96] focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={primaryButton} disabled={pending}>
            {pending ? "Scoring partners…" : hasMatches ? "Run matching again" : "Run matching"}
          </button>
          {pending ? <span className="text-sm text-[#6d7885]">This takes a few seconds.</span> : null}
        </div>

        <div aria-live="polite">
          {state.status === "error" ? (
            <div className="text-sm text-[#9a3b31]">
              <p>{state.message}</p>
              {state.details?.length ? (
                <ul className="mt-1 list-disc pl-5">
                  {state.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {state.status === "done" ? (
            <p className="text-sm text-[#2f6b45]">
              Scored {state.matches} {state.matches === 1 ? "partner" : "partners"}
              {state.recommended ? `, ${state.recommended} recommended` : ", none recommended"}. Review them under Matches.
            </p>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}
