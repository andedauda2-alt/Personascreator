import { BarChart2, TrendingUp, Eye, Users } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Card from "@/components/ui/Card";
import SampleDataBanner from "@/components/ui/SampleDataBanner";
import { formatNumber, formatNGN } from "@/lib/demo-data";

export default function AnalyticsPage() {
  return (
    <DashboardShell role="brand">
      <PageHeader
        title="Analytics"
        subtitle="Aggregated performance across all your campaigns"
      />

      <SampleDataBanner />

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total reach" value={formatNumber(445_600)} note="Illustrative only" icon={<Eye size={16} />} />
        <StatCard label="Total campaigns" value={4} icon={<BarChart2 size={16} />} />
        <StatCard label="Avg. engagement" value="4.3%" note="Illustrative only" icon={<TrendingUp size={16} />} accent />
        <StatCard label="Creators worked with" value={3} icon={<Users size={16} />} />
      </div>

      {/* Placeholder chart area */}
      <Card className="mb-6">
        <h2 className="text-sm font-semibold text-text mb-1">Reach over time</h2>
        <p className="text-xs text-text-tertiary mb-6">Campaign-level reach across your portfolio</p>
        <div className="h-48 flex items-end justify-around gap-3 px-4">
          {[
            { label: "Mar", value: 70 },
            { label: "Apr", value: 85 },
            { label: "Aug", value: 60 },
            { label: "Dec", value: 90 },
          ].map((bar) => (
            <div key={bar.label} className="flex flex-col items-center gap-2 flex-1">
              <div
                className="w-full rounded-t-md bg-accent/70 hover:bg-accent transition-colors"
                style={{ height: `${bar.value}%` }}
                role="img"
                aria-label={`${bar.label}: ${bar.value}% relative reach`}
              />
              <span className="text-xs text-text-tertiary">{bar.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Budget breakdown */}
      <Card>
        <h2 className="text-sm font-semibold text-text mb-4">Budget allocation</h2>
        <div className="flex flex-col gap-3">
          {[
            { name: "Ramadan Collection 2026", budget: 850_000, pct: 28 },
            { name: "Product Launch — SkinLine Pro", budget: 1_200_000, pct: 39 },
            { name: "New Year Promo", budget: 600_000, pct: 20 },
            { name: "Back-to-School Push", budget: 400_000, pct: 13 },
          ].map((c) => (
            <div key={c.name}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-text truncate max-w-xs">{c.name}</span>
                <span className="text-sm text-text-secondary ml-4 shrink-0">{formatNGN(c.budget)}</span>
              </div>
              <div className="h-2 rounded-full bg-surface-sunken overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${c.pct}%` }}
                  role="img"
                  aria-label={`${c.name}: ${c.pct}% of total budget`}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-text-tertiary mt-4">
          Full analytics charts require backend API data. These figures are illustrative.
        </p>
      </Card>
    </DashboardShell>
  );
}
