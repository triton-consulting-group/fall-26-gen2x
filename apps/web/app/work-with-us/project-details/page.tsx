import type { Metadata } from "next";
import Link from "next/link";
import { readFormParams, type FormPageProps } from "@/lib/forms/shared";
import { getDetailRequest } from "@/lib/forms/submit";
import { ClientDetailsForm } from "./client-details-form";

export const metadata: Metadata = {
  title: "Project details | Gen2X",
  description: "Tell us about your project so we can match you with the right partner.",
  robots: { index: false },
};

// The form's Server Action starts the first match run in after(), which shares this page's time
// limit. A Claude scoring run can take 30-60 seconds, longer than most hosts' default.
export const maxDuration = 120;

export default async function ProjectDetailsPage({ searchParams }: FormPageProps) {
  const { source, token } = await readFormParams(searchParams);
  // A follow-up link (?t=) adds the project to a lead we already have, so we skip the contact fields.
  const lead = token ? await getDetailRequest("get_client_detail_request", token) : null;

  if (token && !lead) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">This link isn&apos;t valid</h1>
        <p className="mt-3 text-lg text-foreground/70">
          It may have been copied incorrectly. Reply to the email it came in, or{" "}
          <Link href="/work-with-us" className="underline">
            get in touch here
          </Link>
          .
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Project details</h1>
        <p className="mt-3 text-lg text-foreground/70">
          {lead
            ? `Thanks, ${lead.contact_name}. Tell us about ${lead.company_name}'s project so we can match you with the right partner from our network.`
            : "Tell us about your project so we can match you with the right partner from our network."}
        </p>
      </header>
      <ClientDetailsForm source={source} token={lead ? token : undefined} />
    </main>
  );
}
