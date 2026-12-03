import {
  Mail,
  Zap,
  Send,
  TrendingUp,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import SampleDataBanner from "@/components/ui/SampleDataBanner";
import {
  DEMO_INVITATIONS,
  DEMO_SUBMITTED_POSTS,
  DEMO_INFLUENCER_STATS,
  formatNGN,
  formatNumber,
} from "@/lib/demo-data";

type AssessmentResult = "MET" | "NOT_MET" | "UNDER_REVIEW" | "PENDING";

function assessmentBadge(result: AssessmentResult): {
  variant: "met" | "not-met" | "review" | "pending";
  label: string;
} {
  const map = {
    MET: { variant: "met" as const, label: "Met" },
    NOT_MET: { variant: "not-met" as const, label: "Not Met" },
    UNDER_REVIEW: { variant: "review" as const, label: "Under Review" },
    PENDING: { variant: "pending" as const, label: "Pending" },
  };
  return map[result];
}

export default function InfluencerDashboardPage() {
  return (
    <DashboardShell role="influencer">
      <PageHeader
        title="Overview"
        subtitle="Your invitations, active campaigns, and submitted posts"
      />

      <SampleDataBanner />

      {/* ── Stats ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Pending invitations"
          value={DEMO_INFLUENCER_STATS.pendingInvitations}
          icon={<Mail size={16} />}
          accent
        />
        <StatCard
          label="Active campaigns"
          value={DEMO_INFLUENCER_STATS.activeCampaigns}
          icon={<Zap size={16} />}
        />
        <StatCard
          label="Posts submitted"
          value={DEMO_INFLUENCER_STATS.totalSubmissions}
          icon={<Send size={16} />}
        />
        <StatCard
          label="Avg. engagement"
          value={`${DEMO_INFLUENCER_STATS.avgEngagementRate}%`}
          note="Illustrative — not verified"
          icon={<TrendingUp size={16} />}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── Pending invitations ─────────────────────────────────────── */}
        <Card padding="none">
          <div className="px-5 pt-4 pb-3 border-b border-border">
            <h2 className="text-sm font-semibold text-text">Pending invitations</h2>
            <p className="text-xs text-text-tertiary mt-0.5">Campaigns waiting for your response</p>
          </div>
          <div className="divide-y divide-border">
            {DEMO_INVITATIONS.map((inv) => (
              <div key={inv.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text truncate">{inv.campaignName}</p>
                  <p className="text-xs text-text-tertiary mt-0.5">
                    {inv.brand} · {inv.platform} · {formatNGN(inv.budget)}
                  </p>
                  <p className="text-xs text-text-tertiary mt-0.5">Invited {inv.invitedAt}</p>
                </div>
                <div className="flex-shrink-0 flex gap-2">
                  {/* Wired to acceptance API in backend integration */}
                  <Button variant="ghost" size="sm">Decline</Button>
                  <Button size="sm">Accept</Button>
                </div>
              </div>
            ))}
            {DEMO_INVITATIONS.length === 0 && (
              <p className="px-5 py-6 text-sm text-center text-text-tertiary">
                No pending invitations
              </p>
            )}
          </div>
        </Card>

        {/* ── Submitted posts ─────────────────────────────────────────── */}
        <Card padding="none">
          <div className="px-5 pt-4 pb-3 border-b border-border">
            <h2 className="text-sm font-semibold text-text">Submitted posts</h2>
            <p className="text-xs text-text-tertiary mt-0.5">Your post submissions and assessment results</p>
          </div>
          <div className="divide-y divide-border">
            {DEMO_SUBMITTED_POSTS.map((post) => {
              const badge = assessmentBadge(post.assessmentResult);
              return (
                <div key={post.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text truncate">
                        {post.campaignName}
                      </p>
                      <a
                        href={post.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-accent hover:underline truncate block mt-0.5"
                      >
                        {post.postUrl}
                      </a>
                    </div>
                    <Badge variant={badge.variant} label={badge.label} />
                  </div>
                  <div className="flex items-center gap-4 text-xs text-text-secondary">
                    <span>Reach: <strong className="text-text">{formatNumber(post.reach)}</strong></span>
                    <span>Engagement: <strong className="text-text">{post.engagementRate}%</strong></span>
                    <span>{post.evidenceFiles} evidence file{post.evidenceFiles !== 1 ? "s" : ""}</span>
                  </div>
                  <p className="text-xs text-text-tertiary mt-1">Submitted {post.submittedAt}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* ── Performance summary ───────────────────────────────────────── */}
      <Card className="mt-6">
        <h2 className="text-sm font-semibold text-text mb-4">Performance summary</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-lg bg-surface-sunken border border-border p-4 text-center">
            <p className="text-2xl font-semibold text-text">{formatNumber(154_200)}</p>
            <p className="text-xs text-text-secondary mt-1">Total reported reach</p>
            <p className="text-2xs text-text-tertiary mt-0.5">Illustrative — not verified</p>
          </div>
          <div className="rounded-lg bg-surface-sunken border border-border p-4 text-center">
            <p className="text-2xl font-semibold text-text">4.85%</p>
            <p className="text-xs text-text-secondary mt-1">Average engagement rate</p>
            <p className="text-2xs text-text-tertiary mt-0.5">Illustrative — not verified</p>
          </div>
          <div className="rounded-lg bg-surface-sunken border border-border p-4 text-center">
            <p className="text-2xl font-semibold text-status-success">2 / 2</p>
            <p className="text-xs text-text-secondary mt-1">Campaigns with Met status</p>
            <p className="text-2xs text-text-tertiary mt-0.5">Based on submitted data only</p>
          </div>
        </div>
      </Card>
    </DashboardShell>
  );
}
