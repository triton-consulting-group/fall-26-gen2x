import type { Metadata } from "next";
import Link from "next/link";
import { readFormParams, type FormPageProps } from "@/lib/forms/shared";
import { getDetailRequest } from "@/lib/forms/submit";
import { PartnerApplicationForm } from "./partner-application-form";

export const metadata: Metadata = {
  title: "Partner with us | Gen2X",
  description: "Join the Gen2X partner network and get matched with biotech and pharma projects that fit your expertise.",
};

export default async function PartnerWithUsPage({ searchParams }: FormPageProps) {
  const { source, token } = await readFormParams(searchParams);
  // A follow-up link (?t=) completes a partner who already sent the short /join-our-network form.
  const partner = token ? await getDetailRequest("get_partner_detail_request", token) : null;

  if (token && !partner) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">This link isn&apos;t valid</h1>
        <p className="mt-3 text-lg text-foreground/70">
          It may have been copied incorrectly. Reply to the email it came in, or{" "}
          <Link href="/partner-with-us" className="underline">
            apply here
          </Link>
          .
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Partner with us</h1>
        <p className="mt-3 text-lg text-foreground/70">
          {partner ? (
            `Thanks, ${partner.contact_name}. Tell us more about what ${partner.company_name} offers so we can introduce you to the right client projects.`
          ) : (
            <>
              Join our network of CROs, CDMOs and consultants. We&apos;ll introduce you to client projects that match your
              expertise.
            </>
          )}
        </p>
      </header>
      <PartnerApplicationForm source={source} token={partner ? token : undefined} />
    </main>
  );
}
