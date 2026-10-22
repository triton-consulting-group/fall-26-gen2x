import type { Metadata } from "next";
import { ClientIntakeForm } from "./client-intake-form";

export const metadata: Metadata = {
  title: "Work with us | Gen2X",
  description: "Tell us about your project and we'll connect you with the right partners.",
};

export default function WorkWithUsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Work with us</h1>
        <p className="mt-3 text-lg text-foreground/70">
          Tell us about your project. We&apos;ll match you with vetted CROs, CDMOs and consultants from our network.
        </p>
      </header>
      <ClientIntakeForm />
    </main>
  );
}
