import Link from "next/link";
import { FileText, Zap, DollarSign, Eye } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { requireRole } from "@/lib/auth";
import { serverFetch, formatNGN, statusToBadgeVariant, statusLabel, type Campaign } from "@/lib/api";

export default async function BrandDashboardPage() {
  const { user, cookie } = await requireRole("BRAND");

  let campaigns: Campaign[] = [];
  let fetchError = false;
  try {
    campaigns = await serverFetch<Campaign[]>("/campaigns", cookie);
  } catch {
    fetchError = true;
  }

  // Compute stats from real data
  const total = campaigns.length;
  const active = campaigns.filter((c) => c.status === "ACTIVE").length;
  const totalBudget = campaigns.reduce((sum, c) => sum + Number(c.budget), 0);
  const recent = campaigns.slice(0, 5);

  return (
    <DashboardShell role="brand" user={user}>
      <PageHeader
        title="Overview"
        subtitle={`Welcome back, ${user.name}`}
        action={
          <Link href="/campaigns/new">
            <Button size="md">New campaign</Button>
          </Link>
        }
      />

      {fetchError && (
        <div className="mb-5 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
          Could not load campaigns. Check your connection and refresh.
        </div>
      )}

      {/* ── Stat cards ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total campaigns"
          value={total}
          icon={<FileText size={16} />}
        />
        <StatCard
          label="Active"
          value={active}
          icon={<Zap size={16} />}
          accent
        />
        <StatCard
          label="Total budget"
          value={formatNGN(totalBudget)}
          note="Across all campaigns"
          icon={<DollarSign size={16} />}
        />
        <StatCard
          label="Under review"
          value={campaigns.filter((c) => c.status === "UNDER_REVIEW").length}
          note="Awaiting assessment"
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

        {campaigns.length === 0 && !fetchError ? (
          <p className="px-5 py-10 text-sm text-center text-text-tertiary">
            No campaigns yet.{" "}
            <Link href="/campaigns/new" className="text-accent hover:underline">
              Create your first campaign
            </Link>
          </p>
        ) : (
          <div className="divide-y divide-border">
            {recent.map((campaign) => (
              <div
                key={campaign.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-sunken transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text truncate">{campaign.name}</p>
                  <p className="text-xs text-text-tertiary mt-0.5">
                    {campaign.platform} · {campaign.participants.length} participant{campaign.participants.length !== 1 ? "s" : ""}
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
        )}
      </Card>
    </DashboardShell>
  );
}
