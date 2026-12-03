import Link from "next/link";
import {
  FileText,
  Zap,
  DollarSign,
  Eye,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import SampleDataBanner from "@/components/ui/SampleDataBanner";
import {
  DEMO_CAMPAIGNS,
  DEMO_BRAND_STATS,
  formatNGN,
  formatNumber,
  type CampaignStatus,
} from "@/lib/demo-data";

function statusToBadgeVariant(
  status: CampaignStatus
): "draft" | "active" | "review" | "finalized" {
  const map: Record<CampaignStatus, "draft" | "active" | "review" | "finalized"> = {
    DRAFT: "draft",
    ACTIVE: "active",
    UNDER_REVIEW: "review",
    FINALIZED: "finalized",
  };
  return map[status];
}

function statusLabel(status: CampaignStatus): string {
  const labels: Record<CampaignStatus, string> = {
    DRAFT: "Draft",
    ACTIVE: "Active",
    UNDER_REVIEW: "Under Review",
    FINALIZED: "Finalized",
  };
  return labels[status];
}

export default function BrandDashboardPage() {
  return (
    <DashboardShell role="brand">
      <PageHeader
        title="Overview"
        subtitle="Your campaigns and performance at a glance"
        action={
          <Link href="/campaigns/new">
            <Button size="md">New campaign</Button>
          </Link>
        }
      />

      <SampleDataBanner />

      {/* ── Stat cards ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total campaigns"
          value={DEMO_BRAND_STATS.totalCampaigns}
          icon={<FileText size={16} />}
        />
        <StatCard
          label="Active"
          value={DEMO_BRAND_STATS.activeCampaigns}
          icon={<Zap size={16} />}
          accent
        />
        <StatCard
          label="Total budget"
          value={formatNGN(DEMO_BRAND_STATS.totalBudgetNGN)}
          note="Across all campaigns"
          icon={<DollarSign size={16} />}
        />
        <StatCard
          label="Reported reach"
          value={formatNumber(DEMO_BRAND_STATS.totalReportedReach)}
          note="Illustrative — not verified"
          icon={<Eye size={16} />}
        />
      </div>

      {/* ── Recent campaigns ─────────────────────────────────────────── */}
      <Card padding="none">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-text">Recent campaigns</h2>
          <Link href="/campaigns">
            <Button variant="ghost" size="sm">View all</Button>
          </Link>
        </div>

        <div className="divide-y divide-border">
          {DEMO_CAMPAIGNS.map((campaign) => (
            <div
              key={campaign.id}
              className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-sunken transition-colors"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-text truncate">{campaign.name}</p>
                <p className="text-xs text-text-tertiary mt-0.5">
                  {campaign.platform} · {campaign.influencer}
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-5 text-sm text-text-secondary flex-shrink-0">
                <span>{formatNGN(campaign.budget)}</span>
                <Badge
                  variant={statusToBadgeVariant(campaign.status)}
                  label={statusLabel(campaign.status)}
                />
              </div>
              <Link href={`/campaigns/${campaign.id}`}>
                <Button variant="secondary" size="sm">View</Button>
              </Link>
            </div>
          ))}
        </div>
      </Card>
    </DashboardShell>
  );
}
