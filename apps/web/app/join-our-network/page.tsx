import type { Metadata } from "next";
import { PartnerIntakeForm } from "./partner-intake-form";

export const metadata: Metadata = {
  title: "Join our network | Gen2X",
  description: "Tell us about your organization and the services you offer.",
};

export default function JoinOurNetworkPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Join our network</h1>
        <p className="mt-3 text-lg text-foreground/70">
          Tell us about your organization and what you offer. We&apos;ll be in touch about working together.
        </p>
      </header>
      <PartnerIntakeForm />
    </main>
  );
}
