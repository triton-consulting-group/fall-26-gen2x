import "server-only";
import { INDUSTRY_OPTIONS } from "@/lib/forms/client-intake";
import { EXPERTISE_OPTIONS } from "@/lib/forms/partner-application";
import { DUPLICATE_REASON_LABELS, findDuplicates, type IntakeIdentity } from "@/lib/intake/duplicates";
import { requireAdminDb } from "./db";
import { expertiseFromDb, labelFor, PARTNER_STATUSES, type ClientRow, type IntroductionRow, type MatchRow, type PartnerRow } from "./schema";

export type DashboardKpi = {
  id: "new-leads" | "matches-to-review" | "overdue-follow-ups" | "open-gaps" | "partner-applications";
  label: string;
  value: number;
};

export type MatchPendingApproval = {
  id: string;
  clientId: string;
  clientName: string;
  partnerName: string;
  fitScore: number | null;
};

export type OverdueFollowUp = {
  id: string;
  clientName: string;
  partnerName: string;
  stageNote: string;
  ageLabel: string;
};

export type NewLead = {
  id: string;
  companyName: string;
  contactName: string;
  industry: string;
  receivedLabel: string;
};

export type DetailRequest = {
  id: string;
  companyName: string;
  sentLabel: string;
};

export type OpenGap = {
  id: string;
  clientName: string;
  detail: string;
};

export type PartnerApplicationSummary = {
  id: string;
  companyName: string;
  summary: string;
  status: string;
};

export type PossibleDuplicate = {
  id: string;
  href: string;
  companyName: string;
  detail: string;
};

export type DashboardOverview = {
  kpis: DashboardKpi[];
  matchesAwaitingApproval: MatchPendingApproval[];
  overdueFollowUps: OverdueFollowUp[];
  newLeads: NewLead[];
  detailRequests: DetailRequest[];
  openGaps: OpenGap[];
  partnerApplications: PartnerApplicationSummary[];
  possibleDuplicates: PossibleDuplicate[];
};

const DAY = 24 * 60 * 60 * 1000;
/** An intro with no outcome this many days after sending counts as overdue. */
const FOLLOW_UP_DAYS = 14;
/** A detail request with no reply this many days later is flagged. */
const DETAIL_REPLY_DAYS = 7;

const daysSince = (iso: string, now: number) => Math.floor((now - new Date(iso).getTime()) / DAY);
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

type MatchWithNames = MatchRow & {
  client: Pick<ClientRow, "company_name"> | null;
  partner: Pick<PartnerRow, "company_name"> | null;
};
type IntroWithNames = IntroductionRow & { match: MatchWithNames | null };

/** Everything the admin home needs, in one round of parallel queries. */
export async function getDashboardOverview(): Promise<DashboardOverview> {
  const db = await requireAdminDb();
  const now = Date.now();

  const [clientsRes, partnersRes, matchesRes, introsRes, partnerIdsRes] = await Promise.all([
    db.from("clients").select("*").order("created_at", { ascending: false }),
    db.from("partners").select("*").in("status", ["pending", "reviewing"]).order("created_at", { ascending: false }),
    db
      .from("matches")
      .select("*, client:clients(company_name), partner:partners(company_name)")
      .order("created_at", { ascending: false }),
    db
      .from("introductions")
      .select("*, match:matches(*, client:clients(company_name), partner:partners(company_name))")
      .not("sent_at", "is", null)
      .order("sent_at", { ascending: true }),
    db.from("partners").select("id, company_name, email, created_at"),
  ]);
  for (const res of [clientsRes, partnersRes, matchesRes, introsRes, partnerIdsRes]) if (res.error) throw res.error;

  const clients = clientsRes.data as ClientRow[];
  const partners = partnersRes.data as PartnerRow[];
  const matches = matchesRes.data as MatchWithNames[];
  const intros = introsRes.data as IntroWithNames[];

  const newLeads = clients.filter((c) => c.status === "new" && daysSince(c.created_at, now) < 7);

  const pendingMatches = matches.filter((m) => m.status === "suggested");

  const overdue = intros.filter(
    (i) => i.sent_at && (!i.outcome || i.outcome === "in_progress") && daysSince(i.sent_at, now) >= FOLLOW_UP_DAYS,
  );

  const detailRequests = clients.filter(
    (c) => c.status === "details_requested" && daysSince(c.created_at, now) >= DETAIL_REPLY_DAYS,
  );

  // List only the later row of each pair: that's the one an admin would merge or close.
  const laterDuplicates = (rows: IntakeIdentity[], base: string): PossibleDuplicate[] => {
    const hints = findDuplicates(rows);
    return rows.flatMap((row) => {
      const original = hints.get(row.id)?.find((h) => h.earlier);
      return original
        ? [{ id: row.id, href: `${base}/${row.id}`, companyName: row.company_name, detail: `Looks like ${original.company_name} (${DUPLICATE_REASON_LABELS[original.reason]})` }]
        : [];
    });
  };
  const possibleDuplicates = [
    ...laterDuplicates(clients, "/admin/clients"),
    ...laterDuplicates(partnerIdsRes.data as IntakeIdentity[], "/admin/partners"),
  ];

  const liveMatchClientIds = new Set(matches.filter((m) => m.status !== "rejected").map((m) => m.client_id));
  const openGaps = clients.filter(
    (c) => (c.status === "details_received" || c.status === "matching") && !liveMatchClientIds.has(c.id),
  );

  return {
    kpis: [
      { id: "new-leads", label: "New leads this week", value: newLeads.length },
      { id: "matches-to-review", label: "Matches to review", value: pendingMatches.length },
      { id: "overdue-follow-ups", label: "Overdue follow-ups", value: overdue.length },
      { id: "open-gaps", label: "Clients with no match", value: openGaps.length },
      { id: "partner-applications", label: "Partner applications", value: partners.length },
    ],
    matchesAwaitingApproval: pendingMatches.slice(0, 5).map((m) => ({
      id: m.id,
      clientId: m.client_id,
      clientName: m.client?.company_name ?? "Unknown client",
      partnerName: m.partner?.company_name ?? "Unknown partner",
      fitScore: m.fit_score,
    })),
    overdueFollowUps: overdue.slice(0, 5).map((i) => ({
      id: i.id,
      clientName: i.match?.client?.company_name ?? "Unknown client",
      partnerName: i.match?.partner?.company_name ?? "Unknown partner",
      stageNote: `Intro sent ${shortDate(i.sent_at!)} · no outcome logged`,
      ageLabel: `${daysSince(i.sent_at!, now)} days`,
    })),
    newLeads: newLeads.slice(0, 5).map((c) => ({
      id: c.id,
      companyName: c.company_name,
      contactName: c.contact_name,
      industry: labelFor(INDUSTRY_OPTIONS, c.industry),
      receivedLabel: shortDate(c.created_at),
    })),
    detailRequests: detailRequests.slice(0, 5).map((c) => ({
      id: c.id,
      companyName: c.company_name,
      sentLabel: `Lead since ${shortDate(c.created_at)} · no details yet`,
    })),
    openGaps: openGaps.slice(0, 5).map((c) => ({
      id: c.id,
      clientName: c.company_name,
      detail: c.project_scope ? c.project_scope.slice(0, 80) + (c.project_scope.length > 80 ? "…" : "") : "No project details yet",
    })),
    partnerApplications: partners.slice(0, 5).map((p) => ({
      id: p.id,
      companyName: p.company_name,
      summary: expertiseFromDb(p.expertise).map((e) => labelFor(EXPERTISE_OPTIONS, e)).join(", ") || "No expertise listed",
      status: labelFor(PARTNER_STATUSES, p.status),
    })),
    possibleDuplicates: possibleDuplicates.slice(0, 5),
  };
}
