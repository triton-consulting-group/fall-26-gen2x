import type { Metadata } from "next";
import { readFormParams, type FormPageProps } from "@/lib/forms/shared";
import { ClientIntakeForm } from "./client-intake-form";

export const metadata: Metadata = {
  title: "Work with us | Gen2X",
  description: "Get in touch with Gen2X about working together.",
};

export default async function WorkWithUsPage({ searchParams }: FormPageProps) {
  const { source } = await readFormParams(searchParams);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Work with us</h1>
        <p className="mt-3 text-lg text-foreground/70">
          Leave your details and we&apos;ll be in touch. We connect biotech teams with vetted CROs, CDMOs and consultants.
        </p>
      </header>
      <ClientIntakeForm source={source} />
    </main>
  );
}
