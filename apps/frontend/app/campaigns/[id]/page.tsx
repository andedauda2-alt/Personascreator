import { notFound } from "next/navigation";
import Link from "next/link";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { requireAuth } from "@/lib/auth";
import {
  serverFetch,
  formatNGN,
  statusToBadgeVariant,
  statusLabel,
  type Campaign,
  type Invitation,
  type Submission,
} from "@/lib/api";
import CampaignActions from "./CampaignActions";
import InviteForm from "./InviteForm";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CampaignDetailPage({ params }: Props) {
  const { id } = await params;
  const { user, cookie } = await requireAuth();

  let campaign: Campaign;
  try {
    campaign = await serverFetch<Campaign>(`/campaigns/${id}`, cookie);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("404") || msg.includes("403")) notFound();
    throw err;
  }

  const isBrand = user.role === "BRAND";

  // Brand-only: invitations and submissions
  let invitations: Invitation[] = [];
  let submissions: Submission[] = [];
  if (isBrand) {
    try {
      invitations = await serverFetch<Invitation[]>(`/campaigns/${id}/invitations`, cookie);
    } catch {}
    try {
      const { submissions: subs } = await serverFetch<{ submissions: Submission[] }>(
        `/submissions?campaignId=${id}`,
        cookie,
      );
      submissions = subs;
    } catch {}
  } else {
    // Influencer: own submissions for this campaign
    try {
      const { submissions: subs } = await serverFetch<{ submissions: Submission[] }>(
        `/submissions?campaignId=${id}`,
        cookie,
      );
      submissions = subs;
    } catch {}
  }

  const role = user.role === "BRAND" ? "brand" : "influencer";

  return (
    <DashboardShell role={role} user={user}>
      <PageHeader
        title={campaign.name}
        subtitle={`${campaign.platform} · ${formatNGN(campaign.budget)} · ${campaign.currency}`}
        action={
          <div className="flex gap-2">
            {isBrand && campaign.status === "DRAFT" && (
              <Link href={`/campaigns/${campaign.id}/edit`}>
                <Button variant="secondary" size="sm">Edit</Button>
              </Link>
            )}
            <Link href={isBrand ? "/campaigns" : "/influencer"}>
              <Button variant="secondary" size="sm">Back</Button>
            </Link>
          </div>
        }
      />

      <div className="flex flex-col gap-6">
        {/* ── Status + summary ──────────────────────────────────────── */}
        <Card>
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-text mb-1">Campaign status</h2>
              <Badge variant={statusToBadgeVariant(campaign.status)} label={statusLabel(campaign.status)} />
            </div>
            {isBrand && (
              <CampaignActions campaignId={campaign.id} currentStatus={campaign.status} />
            )}
          </div>

          {campaign.description && (
            <p className="text-sm text-text-secondary mb-4">{campaign.description}</p>
          )}

          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-text-tertiary mb-0.5">Start date</p>
              <p className="text-text">{new Date(campaign.startDate).toLocaleDateString("en-NG")}</p>
            </div>
            <div>
              <p className="text-xs text-text-tertiary mb-0.5">End date</p>
              <p className="text-text">{new Date(campaign.endDate).toLocaleDateString("en-NG")}</p>
            </div>
            <div>
              <p className="text-xs text-text-tertiary mb-0.5">Submissions</p>
              <p className="text-text">{campaign.submissionCount}</p>
            </div>
          </div>
        </Card>

        {/* ── Performance targets ───────────────────────────────────── */}
        <Card>
          <h2 className="text-sm font-semibold text-text mb-4">Performance targets</h2>
          {campaign.targets.length === 0 ? (
            <p className="text-sm text-text-tertiary">No targets defined.</p>
          ) : (
            <div className="divide-y divide-border">
              {campaign.targets.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-text font-medium">{t.metricName}</span>
                  <span className="text-text-secondary">
                    {t.operator === "GTE" ? "≥" : t.operator === "LTE" ? "≤" : "="}{" "}
                    {Number(t.targetValue).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ── Participants ─────────────────────────────────────────── */}
        <Card>
          <h2 className="text-sm font-semibold text-text mb-4">Participants</h2>
          {campaign.participants.length === 0 ? (
            <p className="text-sm text-text-tertiary">No participants yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {campaign.participants.map((p) => (
                <div key={p.userId} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="text-text font-medium">{p.name}</p>
                    <p className="text-xs text-text-tertiary">{p.email}</p>
                  </div>
                  <p className="text-xs text-text-tertiary">
                    Joined {new Date(p.joinedAt).toLocaleDateString("en-NG")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ── Invitations (brand only) ─────────────────────────────── */}
        {isBrand && (
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-text">Invitations</h2>
            </div>
            <InviteForm campaignId={campaign.id} campaignStatus={campaign.status} />
            {invitations.length > 0 && (
              <div className="mt-4 divide-y divide-border">
                {invitations.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="text-text">{inv.invitedEmail}</span>
                    <Badge
                      variant={inv.status === "ACCEPTED" ? "finalized" : inv.status === "EXPIRED" ? "not-met" : "pending"}
                      label={inv.status}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* ── Submissions ───────────────────────────────────────────── */}
        <Card>
          <h2 className="text-sm font-semibold text-text mb-4">
            {isBrand ? "Submissions" : "Your submissions"}
          </h2>
          {submissions.length === 0 ? (
            <p className="text-sm text-text-tertiary">No submissions yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {submissions.map((s) => (
                <div key={s.id} className="py-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-text">Version {s.version}</span>
                    <Badge
                      variant={
                        s.assessment === "MET" ? "met" :
                        s.assessment === "NOT_MET" ? "not-met" :
                        s.assessment === "MISSING" ? "missing" :
                        s.assessment === "PARTIALLY_MET" ? "review" : "pending"
                      }
                      label={s.assessment === "PARTIALLY_MET" ? "Partial" : s.assessment ?? "Pending"}
                    />
                  </div>
                  <p className="text-xs text-text-tertiary">
                    {new Date(s.submittedAt).toLocaleString("en-NG")} ·{" "}
                    {typeof s.evidenceFiles === "number" ? s.evidenceFiles : (s.evidenceFiles as unknown[]).length} evidence file(s)
                  </p>
                  {s.postUrls?.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline block truncate">
                      {url}
                    </a>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ── Report (finalized only) ──────────────────────────────── */}
        {campaign.status === "FINALIZED" && (
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-text mb-1">Campaign report</h2>
                <p className="text-xs text-text-tertiary">This campaign has been finalized.</p>
              </div>
              <Link href={`/campaigns/${campaign.id}/report`}>
                <Button variant="secondary" size="sm">View report</Button>
              </Link>
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
