"use client";

import { startTransition, useActionState } from "react";
import { addPrivateNoteAction, deletePrivateNoteAction, updatePrivateNoteAction } from "@/app/admin/private-note-actions";
import type { AdminFieldErrors, AdminFormState } from "@/lib/admin/forms";
import type { CompanyType, PrivateNote } from "@/lib/admin/private-notes";
import { formatDate, outlineButton, Panel, primaryButton } from "./ui";

const initial: AdminFormState = { status: "idle" };

const inputClass =
  "w-full rounded-lg border border-[#d7dee6] px-3 py-2 text-sm text-[#1c2430] focus:border-[#3d6c96] focus:outline-none";

export function PrivateNotes({ type, companyId, notes }: { type: CompanyType; companyId: string; notes: PrivateNote[] }) {
  return (
    <Panel title={`Private notes (${notes.length})`}>
      <p className="px-5 pt-1 text-sm text-[#6d7885]">
        Notes for this company only. They stay out of the public dossier and are not used when scoring matches yet.
      </p>
      {notes.length === 0 ? (
        <p className="px-5 py-4 text-sm text-[#6d7885]">No private notes yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#eef2f5]">
          {notes.map((note) => (
            <NoteRow key={`${note.id}:${note.fact}`} type={type} companyId={companyId} note={note} />
          ))}
        </ul>
      )}
      <div className="border-t border-[#eef2f5]">
        <NoteForm
          key={notes[0]?.id ?? "empty"}
          action={addPrivateNoteAction}
          submitLabel="Add note"
          hidden={{ company_type: type, company_id: companyId }}
          placeholder="Add a private note for this company"
        />
      </div>
    </Panel>
  );
}

function NoteRow({ type, companyId, note }: { type: CompanyType; companyId: string; note: PrivateNote }) {
  return (
    <li className="px-5 py-3 text-sm">
      <p className="whitespace-pre-line text-[#1c2430]">{note.fact}</p>
      <p className="mt-1 text-xs text-[#6d7885]">{formatDate(note.created_at)}</p>
      <div className="mt-2 flex flex-wrap items-start gap-4">
        <details className="min-w-0 flex-1">
          <summary className="cursor-pointer text-xs text-[#3d6c96] hover:underline">Edit</summary>
          <NoteForm
            action={updatePrivateNoteAction}
            submitLabel="Save note"
            hidden={{ company_type: type, company_id: companyId, id: note.id }}
            defaultValue={note.fact}
            flush
          />
        </details>
        <DeleteNote type={type} companyId={companyId} noteId={note.id} />
      </div>
    </li>
  );
}

function NoteForm({
  action,
  submitLabel,
  hidden,
  defaultValue = "",
  placeholder,
  flush = false,
}: {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  submitLabel: string;
  hidden: Record<string, string>;
  defaultValue?: string;
  placeholder?: string;
  flush?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const errors: AdminFieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className={flush ? "mt-2 flex flex-col gap-2" : "flex flex-col gap-2 px-5 py-4"}
    >
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <textarea name="fact" required rows={3} maxLength={2000} defaultValue={defaultValue} placeholder={placeholder} className={inputClass} />
      {errors.fact?.[0] ? <p className="text-sm text-red-600">{errors.fact[0]}</p> : null}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {state.status === "saved" ? <p className="text-sm text-[#2f6b45] sm:mr-auto">{state.message}</p> : null}
        {state.status === "error" && !errors.fact?.length ? <p className="text-sm text-red-700 sm:mr-auto">{state.message}</p> : null}
        <button type="submit" disabled={pending} className={submitLabel === "Add note" ? primaryButton : outlineButton}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function DeleteNote({ type, companyId, noteId }: { type: CompanyType; companyId: string; noteId: string }) {
  const [state, formAction, pending] = useActionState(deletePrivateNoteAction, initial);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="pt-0.5"
    >
      <input type="hidden" name="company_type" value={type} />
      <input type="hidden" name="company_id" value={companyId} />
      <input type="hidden" name="id" value={noteId} />
      <button type="submit" disabled={pending} className="text-xs text-[#9a3b31] hover:underline disabled:opacity-60">
        {pending ? "Removing…" : "Remove"}
      </button>
      {state.status === "error" ? <p className="mt-1 text-xs text-red-700">{state.message}</p> : null}
    </form>
  );
}
