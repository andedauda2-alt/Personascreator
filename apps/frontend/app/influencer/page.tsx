import { Mail, Zap, Send } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import { requireRole } from "@/lib/auth";
import { serverFetch, formatNGN, type Campaign, type Submission } from "@/lib/api";
import AcceptInvitationButton from "./AcceptInvitationButton";
import SubmitEvidenceForm from "./SubmitEvidenceForm";

export default async function InfluencerDashboardPage() {
  const { user, cookie } = await requireRole("INFLUENCER");

  let campaigns: Campaign[] = [];
  let submissions: Submission[] = [];
  let fetchError = false;

  try {
    campaigns = await serverFetch<Campaign[]>("/campaigns", cookie);
  } catch { fetchError = true; }

  try {
    const { submissions: subs } = await serverFetch<{ submissions: Submission[] }>("/submissions", cookie);
    submissions = subs;
  } catch {}

  const activeCampaigns = campaigns.filter((c) => c.status === "ACTIVE");

  return (
    <DashboardShell role="influencer" user={user}>
      <PageHeader
        title="Overview"
        subtitle={`Welcome back, ${user.name}`}
      />

      {fetchError && (
        <div className="mb-5 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
          Could not load data. Please refresh.
        </div>
      )}

      {/* ── Stats ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <StatCard label="Active campaigns" value={activeCampaigns.length} icon={<Zap size={16} />} accent />
        <StatCard label="Total campaigns" value={campaigns.length} icon={<Mail size={16} />} />
        <StatCard label="Posts submitted" value={submissions.length} icon={<Send size={16} />} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── Active campaigns ────────────────────────────────────────── */}
        <Card padding="none">
          <div className="px-5 pt-4 pb-3 border-b border-border">
            <h2 className="text-sm font-semibold text-text">Active campaigns</h2>
            <p className="text-xs text-text-tertiary mt-0.5">Campaigns you can submit evidence to</p>
          </div>
          <div className="divide-y divide-border">
            {activeCampaigns.length === 0 ? (
              <p className="px-5 py-6 text-sm text-center text-text-tertiary">No active campaigns</p>
            ) : activeCampaigns.map((c) => (
              <div key={c.id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text truncate">{c.name}</p>
                    <p className="text-xs text-text-tertiary mt-0.5">{c.platform} · {formatNGN(c.budget)}</p>
                  </div>
                  <Badge variant="active" label="Active" />
                </div>
                <SubmitEvidenceForm campaignId={c.id} />
              </div>
            ))}
          </div>
        </Card>

        {/* ── Submissions ─────────────────────────────────────────────── */}
        <Card padding="none">
          <div className="px-5 pt-4 pb-3 border-b border-border">
            <h2 className="text-sm font-semibold text-text">Your submissions</h2>
            <p className="text-xs text-text-tertiary mt-0.5">Post submissions and assessment results</p>
          </div>
          <div className="divide-y divide-border">
            {submissions.length === 0 ? (
              <p className="px-5 py-6 text-sm text-center text-text-tertiary">No submissions yet</p>
            ) : submissions.map((s) => (
              <div key={s.id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-3 mb-1">
                  <p className="text-sm font-medium text-text truncate">{s.campaignName}</p>
                  <Badge
                    variant={
                      s.assessment === "MET" ? "met" :
                      s.assessment === "NOT_MET" ? "not-met" :
                      s.assessment === "MISSING" ? "missing" :
                      s.assessment === "PARTIALLY_MET" ? "review" : "pending"
                    }
                    label={
                      s.assessment === "PARTIALLY_MET" ? "Partial" :
                      s.assessment === "PENDING" ? "Pending" :
                      s.assessment ?? "Pending"
                    }
                  />
                </div>
                {s.postUrls?.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline truncate block">
                    {url}
                  </a>
                ))}
                <p className="text-xs text-text-tertiary mt-0.5">
                  v{s.version} · {new Date(s.submittedAt).toLocaleDateString("en-NG")} ·{" "}
                  {typeof s.evidenceFiles === "number" ? s.evidenceFiles : (s.evidenceFiles as unknown[]).length} file(s)
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* ── All campaigns ─────────────────────────────────────────────── */}
      {campaigns.filter(c => c.status !== "ACTIVE").length > 0 && (
        <Card padding="none" className="mt-6">
          <div className="px-5 pt-4 pb-3 border-b border-border">
            <h2 className="text-sm font-semibold text-text">All campaigns</h2>
          </div>
          <div className="divide-y divide-border">
            {campaigns.filter(c => c.status !== "ACTIVE").map((c) => (
              <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text truncate">{c.name}</p>
                  <p className="text-xs text-text-tertiary">{c.platform} · {formatNGN(c.budget)}</p>
                </div>
                <Badge
                  variant={c.status === "FINALIZED" ? "finalized" : c.status === "UNDER_REVIEW" ? "review" : "draft"}
                  label={c.status === "UNDER_REVIEW" ? "Under Review" : c.status === "FINALIZED" ? "Finalized" : "Draft"}
                />
              </div>
            ))}
          </div>
        </Card>
      )}
    </DashboardShell>
  );
}
