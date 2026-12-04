"use client";

import { useActionState } from "react";
import { runMatchingAction, type RunMatchingState } from "@/app/admin/matching-actions";
import { Panel, primaryButton } from "./ui";

/** Run matching for one client, with an optional note for Claude. A run takes several seconds. */
export function RunMatching({ clientId, hasMatches }: { clientId: string; hasMatches: boolean }) {
  const [state, action, pending] = useActionState<RunMatchingState, FormData>(runMatchingAction, { status: "idle" });

  return (
    <Panel>
      <form action={action} className="flex flex-col gap-3 px-5 py-4">
        <input type="hidden" name="client_id" value={clientId} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#14104c]">{hasMatches ? "Look for more partners" : "Find partners"}</p>
            <p className="text-sm text-[#6d7885]">
              Claude scores the shortlist below.{hasMatches ? " Partners already matched are skipped." : ""}
            </p>
          </div>
          <button type="submit" className={primaryButton} disabled={pending}>
            {pending ? "Scoring…" : hasMatches ? "Run again" : "Run matching"}
          </button>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-[#0b7377]">Add a note for this run</summary>
          <textarea
            name="extra_context"
            rows={2}
            maxLength={2000}
            aria-label="Note for this run"
            placeholder="e.g. Prefers a US partner; needs to start before March."
            className="mt-2 w-full rounded-lg border border-[#d7dee6] px-3 py-1.5 text-sm text-[#14104c] placeholder:text-[#9aa5b1] focus:border-[#0b7377] focus:outline-none"
          />
        </details>

        <div aria-live="polite" className="empty:hidden">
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
              {state.recommended ? `, ${state.recommended} recommended` : ", none recommended"}.
            </p>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}
