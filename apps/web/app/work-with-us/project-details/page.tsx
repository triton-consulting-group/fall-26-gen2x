import type { Metadata } from "next";
import { ClientDetailsForm } from "./client-details-form";

export const metadata: Metadata = {
  title: "Project details | Gen2X",
  description: "Tell us about your project so we can match you with the right partner.",
  robots: { index: false },
};

export default function ProjectDetailsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Project details</h1>
        <p className="mt-3 text-lg text-foreground/70">
          Tell us about your project so we can match you with the right partner from our network.
        </p>
      </header>
      <ClientDetailsForm />
    </main>
  );
}
