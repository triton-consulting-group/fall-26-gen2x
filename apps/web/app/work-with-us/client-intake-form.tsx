"use client";

import { useActionState } from "react";
import { Button } from "@/app/components/form/button";
import { SelectField, TextAreaField, TextField } from "@/app/components/form/fields";
import { BUDGET_OPTIONS, INDUSTRY_OPTIONS, TIMELINE_OPTIONS } from "@/lib/forms/client-intake";
import { submitClientIntake, type SubmitState } from "./actions";

const initialState: SubmitState = { status: "idle" };

export function ClientIntakeForm() {
  const [state, formAction, pending] = useActionState(submitClientIntake, initialState);

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-lg border border-foreground/15 p-8 text-center">
        <h2 className="text-xl font-semibold">Thanks, we&apos;ve got your request.</h2>
        <p className="mt-2 text-foreground/70">
          Our team will review your project and follow up by email, usually within two business days.
        </p>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values ?? {} : {};
  // Re-key the form after a failed submit so fields re-render with what the person typed.
  const formKey = state.status === "error" ? JSON.stringify(values) : "initial";

  return (
    <form key={formKey} action={formAction} noValidate className="flex flex-col gap-8">
      {state.status === "error" && (
        <p role="alert" className="rounded-md border border-red-600/30 bg-red-600/5 px-4 py-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 text-lg font-semibold">About you</legend>
        <TextField name="name" label="Full name" required autoComplete="name" errors={errors.name} defaultValue={values.name} />
        <TextField name="company" label="Company" required autoComplete="organization" errors={errors.company} defaultValue={values.company} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="email" type="email" label="Work email" required autoComplete="email" errors={errors.email} defaultValue={values.email} />
          <TextField name="phone" type="tel" label="Phone" autoComplete="tel" errors={errors.phone} defaultValue={values.phone} />
        </div>
        <SelectField name="industry" label="Industry" required options={INDUSTRY_OPTIONS} errors={errors.industry} defaultValue={values.industry} />
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 text-lg font-semibold">Your project</legend>
        <TextAreaField
          name="project_scope"
          label="Project scope"
          required
          rows={5}
          hint="What do you need help with? For example: process development for a monoclonal antibody, a GLP tox study, or regulatory strategy."
          errors={errors.project_scope}
          defaultValue={values.project_scope}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField name="budget_range" label="Budget range" required options={BUDGET_OPTIONS} errors={errors.budget_range} defaultValue={values.budget_range} />
          <SelectField name="timeline" label="Timeline" required options={TIMELINE_OPTIONS} errors={errors.timeline} defaultValue={values.timeline} />
        </div>
        <TextAreaField
          name="technical_requirements"
          label="Technical requirements"
          hint="Modality, scale, quality standards (GMP/GLP), location preferences, or anything else a partner should know."
          errors={errors.technical_requirements}
          defaultValue={values.technical_requirements}
        />
      </fieldset>

      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-foreground/60">We only use these details to match you with partners.</p>
        <Button type="submit" pending={pending}>
          Submit request
        </Button>
      </div>
    </form>
  );
}
