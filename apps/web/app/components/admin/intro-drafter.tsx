"use client";

import { useActionState } from "react";
import { draftIntroAction, type DraftIntroState } from "@/app/admin/intro-draft-actions";
import { outlineButton } from "./ui";

/** "Draft with Claude": fills the intro email box below with a first draft. Nothing is sent. */
export function IntroDrafter({ introId, hasDraft }: { introId: string; hasDraft: boolean }) {
  const [state, action, pending] = useActionState<DraftIntroState, FormData>(draftIntroAction, { status: "idle" });

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (hasDraft && !window.confirm("Replace the current email with a new draft from Claude?")) event.preventDefault();
      }}
      className="mx-5 mt-4 flex flex-col gap-2 rounded-lg border border-[#bfe3df] bg-[#eef8f7] px-4 py-3"
    >
      <input type="hidden" name="intro_id" value={introId} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#0b5c60]">
          <span className="font-medium">Draft with Claude.</span> Writes a first draft from both intake forms. Review it before sending.
        </p>
        <button type="submit" disabled={pending} className={outlineButton}>
          {pending ? "Drafting…" : hasDraft ? "Redraft" : "Draft email"}
        </button>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-[#0b7377]">Add a note for Claude</summary>
        <input
          name="note"
          maxLength={1000}
          aria-label="Note for Claude"
          placeholder="e.g. Mention we met Jordan at BIO; keep it short"
          className="mt-2 w-full rounded-lg border border-[#d7dee6] bg-white px-3 py-1.5 text-sm text-[#14104c] placeholder:text-[#9aa5b1] focus:border-[#0b7377] focus:outline-none"
        />
      </details>
      <div aria-live="polite" className="empty:hidden">
        {state.status === "error" ? <p className="text-sm text-[#9a3b31]">{state.message}</p> : null}
        {state.status === "done" ? <p className="text-sm text-[#2f6b45]">Draft added below. Read it over and edit before sending.</p> : null}
      </div>
    </form>
  );
}
