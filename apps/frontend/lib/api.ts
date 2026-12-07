const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

// ─── Shared fetch wrapper ─────────────────────────────────────────────────────

type ApiOptions = {
  method?: string;
  body?: unknown;
  /** Extra headers (e.g. forwarded cookie from a server component). */
  headers?: Record<string, string>;
};

/** Thin fetch wrapper — includes cookies and sets Content-Type. */
export async function apiFetch<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers ?? {}),
    },
    body: opts.body != null ? JSON.stringify(opts.body) : undefined,
  });

  if (!res.ok) {
    let message = `Request failed: ${res.status}`;
    try {
      const json = await res.json();
      message = json?.message ?? message;
    } catch {}
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

/**
 * Server-side fetch — forwards the incoming request cookie so the
 * NestJS JWT guard recognises the session.  Only call from Server
 * Components or Route Handlers (they have access to `headers()`).
 */
export async function serverFetch<T>(
  path: string,
  cookie: string,
  opts: ApiOptions = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      ...(opts.headers ?? {}),
    },
    body: opts.body != null ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed: ${res.status}`;
    try {
      const json = await res.json();
      message = json?.message ?? message;
    } catch {}
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export type SafeUser = {
  id: string;
  email: string;
  name: string;
  role: "BRAND" | "INFLUENCER";
};

export type AuthResponse = { user: SafeUser };

// ─── Campaigns ────────────────────────────────────────────────────────────────

export type CampaignStatus = "DRAFT" | "ACTIVE" | "UNDER_REVIEW" | "FINALIZED";
export type CampaignPlatform =
  | "INSTAGRAM"
  | "TIKTOK"
  | "YOUTUBE"
  | "TWITTER"
  | "OTHER";

export interface PerformanceTarget {
  id: string;
  metricName: string;
  operator: "GTE" | "LTE" | "EQ";
  targetValue: string | number;
}

export interface CampaignParticipant {
  userId: string;
  email: string;
  name: string;
  joinedAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  description: string | null;
  platform: CampaignPlatform;
  startDate: string;
  endDate: string;
  budget: string | number;
  currency: string;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  targets: PerformanceTarget[];
  participants: CampaignParticipant[];
  submissionCount: number;
}

export interface CreateCampaignPayload {
  name: string;
  description?: string;
  platform: CampaignPlatform;
  startDate: string;
  endDate: string;
  budget: number;
  currency?: string;
  targets: { metricName: string; operator: string; targetValue: number }[];
}

// ─── Invitations ──────────────────────────────────────────────────────────────

export interface Invitation {
  id: string;
  campaignId: string;
  campaignName: string;
  invitedEmail: string;
  status: "PENDING" | "ACCEPTED" | "EXPIRED";
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  accepted: boolean;
  acceptUrl?: string;
}

export interface InvitationPreview {
  token: string;
  campaignId: string;
  campaignName: string;
  campaignDescription: string | null;
  platform: CampaignPlatform;
  invitedEmail: string;
  expiresAt: string;
}

// ─── Submissions ─────────────────────────────────────────────────────────────

export interface EvidenceFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface AssessmentResult {
  id: string;
  metricName: string;
  operator: string;
  targetValue: string | number;
  submittedValue: string | number | null;
  result: "MET" | "PARTIALLY_MET" | "NOT_MET" | "MISSING";
  flag: string | null;
  assessedAt: string;
}

export interface Submission {
  id: string;
  campaignId: string;
  campaignName: string;
  version: number;
  postUrls: string[];
  metrics: Record<string, number>;
  notes: string | null;
  submittedAt: string;
  evidenceFiles: number | EvidenceFile[];
  assessment: string;
}

// ─── Reports ─────────────────────────────────────────────────────────────────

export interface Report {
  id: string;
  campaignId: string;
  reportJson: unknown;
  reportHash: string | null;
  finalizedAt: string | null;
  chainStatus: "NOT_SUBMITTED" | "PENDING" | "CONFIRMED" | "FAILED";
  retryCount: number;
  txHash: string | null;
  blockNumber: string | null;
  contractAddress: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function formatNGN(amount: number | string): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

export function statusLabel(status: CampaignStatus): string {
  return {
    DRAFT: "Draft",
    ACTIVE: "Active",
    UNDER_REVIEW: "Under Review",
    FINALIZED: "Finalized",
  }[status];
}

export function statusToBadgeVariant(
  status: CampaignStatus,
): "draft" | "active" | "review" | "finalized" {
  return {
    DRAFT: "draft" as const,
    ACTIVE: "active" as const,
    UNDER_REVIEW: "review" as const,
    FINALIZED: "finalized" as const,
  }[status];
}
