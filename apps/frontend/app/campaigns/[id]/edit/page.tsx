"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { apiFetch, type Campaign } from "@/lib/api";

type Platform = "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "TWITTER" | "OTHER";

interface TargetRow {
  id: string;
  metricName: string;
  operator: "GTE" | "LTE" | "EQ";
  targetValue: string;
}

const PLATFORMS: { value: Platform; label: string }[] = [
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "YOUTUBE", label: "YouTube" },
  { value: "TWITTER", label: "Twitter / X" },
  { value: "OTHER", label: "Other" },
];

const METRIC_OPTIONS = [
  { value: "REACH", label: "Reach" },
  { value: "IMPRESSIONS", label: "Impressions" },
  { value: "ENGAGEMENT_RATE", label: "Engagement Rate (%)" },
  { value: "CLICKS", label: "Clicks" },
  { value: "VIEWS", label: "Views" },
  { value: "LIKES", label: "Likes" },
  { value: "COMMENTS", label: "Comments" },
];

const selectClass =
  "w-full rounded-lg border border-border bg-surface-sunken px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors";

function makeTarget(
  partial: Partial<TargetRow> = {}
): TargetRow {
  return {
    id: Math.random().toString(36).slice(2),
    metricName: "REACH",
    operator: "GTE",
    targetValue: "",
    ...partial,
  };
}

export default function EditCampaignPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [_campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Form state — initialised from campaign once loaded
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [platform, setPlatform] = useState<Platform>("INSTAGRAM");
  const [budget, setBudget] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [targets, setTargets] = useState<TargetRow[]>([makeTarget()]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    apiFetch<Campaign>(`/campaigns/${campaignId}`)
      .then((c) => {
        if (c.status !== "DRAFT") {
          setLoadError(
            `This campaign is ${c.status.toLowerCase()} and can no longer be edited.`
          );
          setCampaign(c);
          return;
        }
        setCampaign(c);
        setName(c.name);
        setDescription(c.description ?? "");
        setPlatform(c.platform as Platform);
        setBudget(String(c.budget));
        // Dates come as ISO strings — slice to YYYY-MM-DD for <input type="date">
        setStartDate(c.startDate.slice(0, 10));
        setEndDate(c.endDate.slice(0, 10));
        setTargets(
          c.targets.length > 0
            ? c.targets.map((t) =>
                makeTarget({
                  metricName: t.metricName,
                  operator: t.operator as "GTE" | "LTE" | "EQ",
                  targetValue: String(t.targetValue),
                })
              )
            : [makeTarget()]
        );
      })
      .catch((err) =>
        setLoadError(err instanceof Error ? err.message : "Failed to load campaign")
      )
      .finally(() => setLoading(false));
  }, [campaignId]);

  function addTarget() {
    setTargets((prev) => [...prev, makeTarget()]);
  }
  function removeTarget(id: string) {
    setTargets((prev) => prev.filter((t) => t.id !== id));
  }
  function updateTarget(
    id: string,
    field: keyof Omit<TargetRow, "id">,
    value: string
  ) {
    setTargets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaveError("");
    setSaving(true);
    try {
      await apiFetch(`/campaigns/${campaignId}`, {
        method: "PATCH",
        body: {
          name: name.trim(),
          description: description.trim() || undefined,
          platform,
          startDate,
          endDate,
          budget: Number(budget),
          targets: targets.map((t) => ({
            metricName: t.metricName,
            operator: t.operator,
            targetValue: Number(t.targetValue),
          })),
        },
      });
      router.push(`/campaigns/${campaignId}`);
      router.refresh();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save campaign");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <DashboardShell role="brand">
        <p className="text-sm text-text-secondary p-8">Loading campaign…</p>
      </DashboardShell>
    );
  }

  if (loadError) {
    return (
      <DashboardShell role="brand">
        <div className="max-w-lg p-8">
          <p className="text-sm text-status-danger mb-4">{loadError}</p>
          <Link href={`/campaigns/${campaignId}`}>
            <Button variant="secondary">Back to campaign</Button>
          </Link>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell role="brand">
      <PageHeader
        title="Edit campaign"
        subtitle="Update your campaign brief and performance targets"
        action={
          <Link href={`/campaigns/${campaignId}`}>
            <Button variant="secondary" size="sm">Cancel</Button>
          </Link>
        }
      />

      {saveError && (
        <div className="mb-5 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
          {saveError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-2xl flex flex-col gap-6">
        {/* Campaign details */}
        <Card>
          <h2 className="text-sm font-semibold text-text mb-4">Campaign details</h2>
          <div className="flex flex-col gap-4">
            <Input
              label="Campaign name"
              placeholder="e.g. Ramadan Collection 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Textarea
              label="Description"
              placeholder="Describe what this campaign is about."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-text">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform)}
                className={selectClass}
              >
                {PLATFORMS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <Input
              label="Budget (NGN)"
              type="number"
              placeholder="e.g. 500000"
              min="1"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              required
              hint="Enter amount in Nigerian Naira."
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Start date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                label="End date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>
        </Card>

        {/* Performance targets */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-text">Performance targets</h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Replacing targets replaces all previous targets for this campaign.
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={addTarget}>
              <Plus size={14} aria-hidden="true" /> Add target
            </Button>
          </div>
          <div className="flex flex-col gap-3">
            {targets.map((target, idx) => (
              <div
                key={target.id}
                className="flex items-end gap-3 p-3 rounded-lg bg-surface-sunken border border-border"
              >
                <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                  <label className="text-xs font-medium text-text-secondary">Metric</label>
                  <select
                    value={target.metricName}
                    onChange={(e) => updateTarget(target.id, "metricName", e.target.value)}
                    className={selectClass}
                  >
                    {METRIC_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div className="w-24 flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-secondary">Rule</label>
                  <select
                    value={target.operator}
                    onChange={(e) => updateTarget(target.id, "operator", e.target.value)}
                    className={selectClass}
                  >
                    <option value="GTE">≥ at least</option>
                    <option value="LTE">≤ at most</option>
                    <option value="EQ">= exactly</option>
                  </select>
                </div>
                <div className="w-28 flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-secondary">Value</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 50000"
                    value={target.targetValue}
                    onChange={(e) => updateTarget(target.id, "targetValue", e.target.value)}
                    className={selectClass}
                    required
                  />
                </div>
                {targets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTarget(target.id)}
                    className="mb-0.5 text-text-tertiary hover:text-status-danger transition-colors cursor-pointer"
                    aria-label={`Remove target ${idx + 1}`}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <div className="flex justify-end gap-3 pb-6">
          <Link href={`/campaigns/${campaignId}`}>
            <Button variant="secondary" type="button">Cancel</Button>
          </Link>
          <Button type="submit" isLoading={saving}>Save changes</Button>
        </div>
      </form>
    </DashboardShell>
  );
}
