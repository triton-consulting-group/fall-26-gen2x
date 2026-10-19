import type { Metadata } from "next";
import { PartnerApplicationForm } from "./partner-application-form";

export const metadata: Metadata = {
  title: "Partner with us | Gen2X",
  description: "Join the Gen2X partner network and get matched with biotech and pharma projects that fit your expertise.",
};

export default function PartnerWithUsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Partner with us</h1>
        <p className="mt-3 text-lg text-foreground/70">
          Join our network of CROs, CDMOs and consultants. We&apos;ll introduce you to client projects that match your
          expertise.
        </p>
      </header>
      <PartnerApplicationForm />
    </main>
  );
}
