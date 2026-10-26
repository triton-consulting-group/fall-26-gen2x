"use client";

import { useEffect } from "react";
import { outlineButton, PageHeader, Panel } from "@/app/components/admin/ui";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Couldn't load this page" />
      <Panel className="max-w-xl px-5 py-6 text-sm leading-6 text-[#3d4c5c]">
        <p>
          The dashboard couldn&apos;t read from the database. Check that NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
          are set, and that the Supabase project is running.
        </p>
        <button type="button" onClick={() => retry()} className={`${outlineButton} mt-4`}>
          Try again
        </button>
      </Panel>
    </div>
  );
}
