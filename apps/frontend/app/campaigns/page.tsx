import Link from "next/link";
import { Plus } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { requireRole } from "@/lib/auth";
import {
  serverFetch,
  formatNGN,
  statusToBadgeVariant,
  statusLabel,
  type Campaign,
} from "@/lib/api";

export default async function CampaignListPage() {
  const { user, cookie } = await requireRole("BRAND");

  let campaigns: Campaign[] = [];
  let fetchError = false;
  try {
    campaigns = await serverFetch<Campaign[]>("/campaigns", cookie);
  } catch {
    fetchError = true;
  }

  return (
    <DashboardShell role="brand" user={user}>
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

      {fetchError && (
        <div className="mb-5 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
          Could not load campaigns. Please refresh.
        </div>
      )}

      <Card padding="none">
        <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 text-xs font-medium text-text-tertiary uppercase tracking-wide border-b border-border">
          <span>Campaign</span>
          <span>Budget</span>
          <span>Participants</span>
          <span>Status</span>
          <span />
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
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 sm:gap-4 items-center px-5 py-3.5 hover:bg-surface-sunken transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text truncate">{c.name}</p>
                  <p className="text-xs text-text-tertiary mt-0.5">{c.platform}</p>
                </div>
                <p className="text-sm text-text">{formatNGN(c.budget)}</p>
                <p className="text-sm text-text">{c.participants.length}</p>
                <Badge variant={statusToBadgeVariant(c.status)} label={statusLabel(c.status)} />
                <Link href={`/campaigns/${c.id}`}>
                  <Button variant="secondary" size="sm">View details</Button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>
    </DashboardShell>
  );
}
