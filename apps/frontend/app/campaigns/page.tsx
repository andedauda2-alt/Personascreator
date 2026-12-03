import Link from "next/link";
import { Plus } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import SampleDataBanner from "@/components/ui/SampleDataBanner";
import {
  DEMO_CAMPAIGNS,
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
  return { DRAFT: "Draft", ACTIVE: "Active", UNDER_REVIEW: "Under Review", FINALIZED: "Finalized" }[status];
}

export default function CampaignListPage() {
  return (
    <DashboardShell role="brand">
      <PageHeader
        title="Campaigns"
        subtitle="All campaigns you have created"
        action={
          <Link href="/campaigns/new">
            <Button>
              <Plus size={16} aria-hidden="true" />
              New campaign
            </Button>
          </Link>
        }
      />

      <SampleDataBanner />

      <Card padding="none">
        {/* Header row */}
        <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 text-xs font-medium text-text-tertiary uppercase tracking-wide border-b border-border">
          <span>Campaign</span>
          <span>Budget</span>
          <span>Target reach</span>
          <span>Status</span>
          <span />
        </div>

        <div className="divide-y divide-border">
          {DEMO_CAMPAIGNS.map((c) => (
            <div
              key={c.id}
              className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 sm:gap-4 items-center px-5 py-3.5 hover:bg-surface-sunken transition-colors"
            >
              {/* Name + platform */}
              <div className="min-w-0">
                <p className="text-sm font-medium text-text truncate">{c.name}</p>
                <p className="text-xs text-text-tertiary mt-0.5">{c.platform}</p>
              </div>

              <p className="text-sm text-text">{formatNGN(c.budget)}</p>

              <p className="text-sm text-text">{formatNumber(c.targetReach)}</p>

              <Badge
                variant={statusToBadgeVariant(c.status)}
                label={statusLabel(c.status)}
              />

              <Link href={`/campaigns/${c.id}`}>
                <Button variant="secondary" size="sm">View details</Button>
              </Link>
            </div>
          ))}
        </div>
      </Card>
    </DashboardShell>
  );
}
