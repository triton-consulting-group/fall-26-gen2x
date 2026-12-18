import { headers } from "next/headers";

/**
 * The private link that lets a lead finish their details on the existing record instead of
 * creating a duplicate. Shown only on admin pages; anyone holding the link can fill in that
 * record's follow-up fields, so send it only to the lead's own contact.
 */
export async function FollowUpLink({ path, token, source }: { path: string; token: string | null | undefined; source: string | null | undefined }) {
  if (!token && !source) return null;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = token ? `${proto}://${host}${path}?t=${token}` : null;

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[#e3e9ee] bg-white px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:gap-6">
      {url ? (
        <label className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="shrink-0 text-xs text-[#7b8794]">Follow-up link</span>
          <input
            readOnly
            value={url}
            aria-label="Follow-up link"
            className="min-w-0 flex-1 rounded-md border border-[#e3e9ee] bg-[#f7f9fb] px-2.5 py-1.5 font-mono text-xs text-[#14104c]"
          />
        </label>
      ) : null}
      {source ? (
        <span className="shrink-0 text-xs text-[#7b8794]">
          Source <span className="ml-1 text-sm text-[#14104c]">{source}</span>
        </span>
      ) : null}
    </div>
  );
}
