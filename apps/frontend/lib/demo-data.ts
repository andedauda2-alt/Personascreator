/**
 * demo-data.ts
 *
 * Illustrative sample data used across all UI pages.
 * These figures are fictional and exist only to demonstrate
 * the platform's layout and features. They are not real campaign
 * results, verified metrics, or blockchain-confirmed data.
 */

export type CampaignStatus = "DRAFT" | "ACTIVE" | "UNDER_REVIEW" | "FINALIZED";
export type Platform = "Instagram" | "TikTok" | "YouTube" | "Twitter";

export interface Campaign {
  id: string;
  name: string;
  platform: Platform;
  budget: number; // NGN
  targetReach: number;
  targetEngagementRate: number; // percentage
  status: CampaignStatus;
  startDate: string;
  endDate: string;
  influencer: string;
  reportedReach?: number;
  reportedEngagementRate?: number;
}

export interface Invitation {
  id: string;
  campaignName: string;
  brand: string;
  platform: Platform;
  budget: number;
  status: "PENDING" | "ACCEPTED";
  invitedAt: string;
}

export interface SubmittedPost {
  id: string;
  campaignName: string;
  postUrl: string;
  platform: Platform;
  submittedAt: string;
  reach: number;
  engagementRate: number;
  evidenceFiles: number;
  assessmentResult: "MET" | "NOT_MET" | "UNDER_REVIEW" | "PENDING";
}

// ─── Brand Dashboard Data ────────────────────────────────────────────────────

/** Sample campaigns owned by a brand. All figures are illustrative. */
export const DEMO_CAMPAIGNS: Campaign[] = [
  {
    id: "cmp-001",
    name: "Ramadan Collection 2026",
    platform: "Instagram",
    budget: 850_000,
    targetReach: 200_000,
    targetEngagementRate: 3.5,
    status: "FINALIZED",
    startDate: "2026-03-10",
    endDate: "2026-04-05",
    influencer: "Amara Okafor",
    reportedReach: 218_400,
    reportedEngagementRate: 4.1,
  },
  {
    id: "cmp-002",
    name: "Back-to-School Push",
    platform: "TikTok",
    budget: 400_000,
    targetReach: 150_000,
    targetEngagementRate: 5.0,
    status: "ACTIVE",
    startDate: "2026-08-15",
    endDate: "2026-09-10",
    influencer: "Chidi Eze",
    reportedReach: 93_200,
    reportedEngagementRate: 5.8,
  },
  {
    id: "cmp-003",
    name: "New Year Promo",
    platform: "Instagram",
    budget: 600_000,
    targetReach: 120_000,
    targetEngagementRate: 3.0,
    status: "UNDER_REVIEW",
    startDate: "2026-12-26",
    endDate: "2027-01-10",
    influencer: "Fatima Yusuf",
    reportedReach: 134_000,
    reportedEngagementRate: 3.2,
  },
  {
    id: "cmp-004",
    name: "Product Launch — SkinLine Pro",
    platform: "YouTube",
    budget: 1_200_000,
    targetReach: 500_000,
    targetEngagementRate: 2.0,
    status: "DRAFT",
    startDate: "2027-02-01",
    endDate: "2027-02-28",
    influencer: "—",
  },
];

export const DEMO_BRAND_STATS = {
  totalCampaigns: 4,
  activeCampaigns: 1,
  totalBudgetNGN: 3_050_000,
  /** Sum of reported reach across finalized campaigns. Illustrative only. */
  totalReportedReach: 218_400,
  /** Average engagement rate across finalized campaigns. Illustrative only. */
  avgEngagementRate: 4.1,
};

// ─── Influencer Dashboard Data ───────────────────────────────────────────────

/** Sample invitations received by an influencer. All figures are illustrative. */
export const DEMO_INVITATIONS: Invitation[] = [
  {
    id: "inv-001",
    campaignName: "Product Launch — SkinLine Pro",
    brand: "BrandX Nigeria",
    platform: "YouTube",
    budget: 1_200_000,
    status: "PENDING",
    invitedAt: "2026-11-20",
  },
  {
    id: "inv-002",
    campaignName: "Festive Season Activation",
    brand: "NaijaMart",
    platform: "Instagram",
    budget: 300_000,
    status: "PENDING",
    invitedAt: "2026-11-18",
  },
];

/** Sample posts submitted by an influencer. All figures are illustrative. */
export const DEMO_SUBMITTED_POSTS: SubmittedPost[] = [
  {
    id: "post-001",
    campaignName: "Back-to-School Push",
    postUrl: "https://www.tiktok.com/@chidieze/sample-post-001",
    platform: "TikTok",
    submittedAt: "2026-08-20",
    reach: 93_200,
    engagementRate: 5.8,
    evidenceFiles: 2,
    assessmentResult: "MET",
  },
  {
    id: "post-002",
    campaignName: "Ramadan Collection 2026",
    postUrl: "https://www.instagram.com/p/sample-post-002",
    platform: "Instagram",
    submittedAt: "2026-03-18",
    reach: 61_000,
    engagementRate: 3.9,
    evidenceFiles: 3,
    assessmentResult: "MET",
  },
];

export const DEMO_INFLUENCER_STATS = {
  pendingInvitations: 2,
  activeCampaigns: 1,
  totalSubmissions: 2,
  /** Illustrative average across submitted posts */
  avgEngagementRate: 4.85,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function formatNGN(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}
