/**
 * Sample pipeline overview for the admin home prototype.
 * Pages should call `getDashboardOverview` rather than reading this object.
 * That function can later query Supabase and return the same shape.
 */

export type DashboardKpi = {
  id: "new-leads" | "matches-to-review" | "overdue-follow-ups" | "open-gaps" | "partner-applications";
  label: string;
  value: number;
};

export type MatchPendingApproval = {
  id: string;
  clientName: string;
  capability: string;
  partnerName: string;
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
  source: string;
};

export type DetailRequest = {
  id: string;
  companyName: string;
  sentLabel: string;
};

export type FailedMatchingRun = {
  id: string;
  clientName: string;
  needLabel: string;
  detail: string;
};

export type PartnerApplicationSummary = {
  id: string;
  companyName: string;
  summary: string;
  status: "Applied" | "Reviewing";
};

export type DashboardOverview = {
  kpis: DashboardKpi[];
  matchesAwaitingApproval: MatchPendingApproval[];
  overdueFollowUps: OverdueFollowUp[];
  newLeads: NewLead[];
  detailRequests: DetailRequest[];
  failedMatchingRuns: FailedMatchingRun[];
  partnerApplications: PartnerApplicationSummary[];
};

const sampleDashboard: DashboardOverview = {
  kpis: [
    { id: "new-leads", label: "New leads this week", value: 6 },
    { id: "matches-to-review", label: "Matches to review", value: 3 },
    { id: "overdue-follow-ups", label: "Overdue follow-ups", value: 3 },
    { id: "open-gaps", label: "Open gaps", value: 2 },
    { id: "partner-applications", label: "Partner applications", value: 2 },
  ],
  matchesAwaitingApproval: [
    {
      id: "match-aurora",
      clientName: "Aurora Therapeutics",
      capability: "Phage display",
      partnerName: "Helix Phage Labs",
    },
    {
      id: "match-kestrel",
      clientName: "Kestrel Oncology",
      capability: "Medicinal chemistry",
      partnerName: "Alpine MedChem",
    },
    {
      id: "match-bayline",
      clientName: "Bayline Bio",
      capability: "DMPK",
      partnerName: "Meridian ADME",
    },
  ],
  overdueFollowUps: [
    {
      id: "follow-solace",
      clientName: "Solace Rx",
      partnerName: "Alpine MedChem",
      stageNote: "Intro sent · no reply logged",
      ageLabel: "16 days",
    },
    {
      id: "follow-torrey",
      clientName: "Torrey Genomics",
      partnerName: "Helix Phage Labs",
      stageNote: "CDA · follow-up was Oct 18",
      ageLabel: "3 days late",
    },
    {
      id: "follow-vireo",
      clientName: "Vireo Health",
      partnerName: "Meridian ADME",
      stageNote: "MSA · no stage change",
      ageLabel: "21 days",
    },
  ],
  newLeads: [
    {
      id: "lead-pinecrest",
      companyName: "Pinecrest Biologics",
      contactName: "Dana Ruiz",
      industry: "Biotech",
      source: "bio2026",
    },
    {
      id: "lead-halcyon",
      companyName: "Halcyon Diagnostics",
      contactName: "Sam Okafor",
      industry: "Diagnostics",
      source: "website",
    },
    {
      id: "lead-marlowe",
      companyName: "Marlowe Pharma",
      contactName: "Priya Nair",
      industry: "Pharma",
      source: "bio2026",
    },
  ],
  detailRequests: [
    { id: "detail-quill", companyName: "Quill Therapeutics", sentLabel: "Link sent Oct 9" },
    { id: "detail-ridgeway", companyName: "Ridgeway Bio", sentLabel: "Link sent Oct 12" },
  ],
  failedMatchingRuns: [
    {
      id: "run-northwind",
      clientName: "Northwind Bio",
      needLabel: "need #2",
      detail: "Claude output failed validation after 3 attempts",
    },
  ],
  partnerApplications: [
    {
      id: "partner-cedar",
      companyName: "Cedar Tox Labs",
      summary: "GLP toxicology · fills an open gap",
      status: "Applied",
    },
    {
      id: "partner-lumen",
      companyName: "Lumen Assays",
      summary: "Assay development",
      status: "Reviewing",
    },
  ],
};

export function getDashboardOverview(): DashboardOverview {
  return sampleDashboard;
}
