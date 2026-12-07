import { notFound } from "next/navigation";
import Link from "next/link";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { requireAuth } from "@/lib/auth";
import { serverFetch, type Report } from "@/lib/api";

interface Props {
  params: Promise<{ id: string }>;
}

const chainStatusVariant: Record<string, "finalized" | "active" | "review" | "not-met" | "draft"> = {
  CONFIRMED: "finalized",
  PENDING: "review",
  NOT_SUBMITTED: "draft",
  FAILED: "not-met",
};

export default async function CampaignReportPage({ params }: Props) {
  const { id } = await params;
  const { user, cookie } = await requireAuth();

  let report: Report;
  try {
    report = await serverFetch<Report>(`/reports/campaign/${id}`, cookie);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("404") || msg.includes("403")) notFound();
    throw err;
  }

  const role = user.role === "BRAND" ? "brand" : "influencer";

  return (
    <DashboardShell role={role} user={user}>
      <PageHeader
        title="Campaign Report"
        subtitle="Finalized report with integrity hash"
        action={
          <div className="flex gap-2">
            <Link href={`/campaigns/${id}`}>
              <Button variant="secondary" size="sm">Back to campaign</Button>
            </Link>
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1"}/reports/${report.id}/download`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="sm">Download JSON</Button>
            </a>
          </div>
        }
      />

      <div className="flex flex-col gap-6 max-w-3xl">
        {/* Chain status */}
        <Card>
          <h2 className="text-sm font-semibold text-text mb-3">Blockchain status</h2>
          <div className="flex items-center gap-3 mb-3">
            <Badge
              variant={chainStatusVariant[report.chainStatus] ?? "draft"}
              label={report.chainStatus.replace("_", " ")}
            />
            {report.chainStatus === "PENDING" && (
              <span className="text-xs text-text-tertiary">Recording in progress — retrying automatically.</span>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-text-tertiary mb-0.5">Report hash (SHA-256)</p>
              <p className="font-mono text-xs text-text break-all">{report.reportHash ?? "—"}</p>
            </div>
            {report.txHash && (
              <div>
                <p className="text-xs text-text-tertiary mb-0.5">Transaction hash</p>
                <p className="font-mono text-xs text-text break-all">{report.txHash}</p>
              </div>
            )}
          </div>
          {report.finalizedAt && (
            <p className="text-xs text-text-tertiary mt-3">
              Finalized {new Date(report.finalizedAt).toLocaleString("en-NG")}
            </p>
          )}
        </Card>

        {/* Report content */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-text">Report document</h2>
            <Link href="/verify">
              <Button variant="ghost" size="sm">Verify this report</Button>
            </Link>
          </div>
          <pre className="text-xs text-text-secondary bg-surface-sunken rounded-lg p-4 overflow-x-auto max-h-96 border border-border">
            {JSON.stringify(report.reportJson, null, 2)}
          </pre>
        </Card>
      </div>
    </DashboardShell>
  );
}
