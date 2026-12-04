import { disconnectGmailAction } from "@/app/admin/settings/gmail-actions";
import type { GmailStatus } from "@/lib/email/connection";
import { formatDate, outlineButton, Panel, Pill, primaryButton } from "./ui";

const RESULTS: Record<string, { tone: "success" | "danger"; text: string }> = {
  connected: { tone: "success", text: "Gmail connected." },
  denied: { tone: "danger", text: "Google access wasn't granted, so nothing was connected." },
  expired: { tone: "danger", text: "That sign-in link expired. Try connecting again." },
  failed: { tone: "danger", text: "Couldn't connect Gmail. Try again, and check the server log if it keeps failing." },
  not_configured: { tone: "danger", text: "Gmail isn't set up on this server yet (see below)." },
};

/** Settings panel: connect the Gen2X Gmail inbox that intros are drafted in and sent from. */
export function EmailConnection({ status, result }: { status: GmailStatus; result?: string }) {
  const message = result ? RESULTS[result] : undefined;
  return (
    <Panel title="Email for intros">
      <p className="px-5 pt-1 text-sm text-[#6d7885]">
        Intros are drafted in and sent from the Gen2X Gmail inbox, so they come from Gen2X&apos;s own address and replies land
        there. Match.Bio can only create drafts and send; it can&apos;t read the inbox. System emails (form confirmations)
        are separate.
      </p>
      {message ? <p className={`px-5 pt-3 text-sm ${message.tone === "success" ? "text-[#2f6b45]" : "text-[#9a3b31]"}`}>{message.text}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
        {status.state === "connected" ? (
          <>
            <div className="flex items-center gap-2">
              <Pill tone="success">Connected</Pill>
              <span className="font-medium text-[#14104c]">{status.email}</span>
              <span className="text-[#6d7885]">since {formatDate(status.connectedAt)}</span>
            </div>
            <div className="flex items-center gap-3">
              {/* A full page load, not a client-side link: the route redirects to Google. */}
              <a href="/admin/settings/gmail/connect" className="text-[#0b7377] hover:underline">
                Use a different account
              </a>
              <form action={disconnectGmailAction}>
                <button type="submit" className={outlineButton}>
                  Disconnect
                </button>
              </form>
            </div>
          </>
        ) : status.state === "disconnected" ? (
          <>
            <div className="flex items-center gap-2">
              <Pill tone="neutral">Not connected</Pill>
              <span className="text-[#6d7885]">Sign in with the Gen2X Google account to connect it.</span>
            </div>
            <a href="/admin/settings/gmail/connect" className={primaryButton}>
              Connect Gmail
            </a>
          </>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Pill tone="warning">Not set up</Pill>
              <span className="text-[#6d7885]">A developer needs to add {status.missing.join(", ")} first.</span>
            </div>
            <p className="text-xs text-[#6d7885]">Steps are in docs/gmail-intros.md.</p>
          </div>
        )}
      </div>
    </Panel>
  );
}
