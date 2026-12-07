"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { apiFetch } from "@/lib/api";

const METRIC_OPTIONS = [
  "REACH", "IMPRESSIONS", "ENGAGEMENT_RATE",
  "CLICKS", "VIEWS", "LIKES", "COMMENTS",
];

interface Props {
  campaignId: string;
}

export default function SubmitEvidenceForm({ campaignId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [postUrl, setPostUrl] = useState("");
  const [metricName, setMetricName] = useState("REACH");
  const [metricValue, setMetricValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectClass = "w-full rounded-lg border border-border bg-surface-sunken px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-accent";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const submission = await apiFetch<{ id: string }>("/submissions", {
        method: "POST",
        body: {
          campaignId,
          postUrls: [postUrl.trim()],
          metrics: [{ metricName, value: Number(metricValue) }],
        },
      });

      if (file) {
        const form = new FormData();
        form.append("file", file);
        const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";
        const res = await fetch(`${apiBase}/submissions/${submission.id}/evidence`, {
          method: "POST",
          credentials: "include",
          body: form,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.message ?? "Evidence upload failed");
        }
      }

      setSuccess("Submission recorded.");
      setPostUrl(""); setMetricValue(""); setFile(null); setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Plus size={12} aria-hidden="true" /> Submit evidence
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 flex flex-col gap-2 p-3 rounded-lg bg-surface-sunken border border-border">
      <Input
        label="Post URL"
        type="url"
        placeholder="https://instagram.com/p/..."
        value={postUrl}
        onChange={(e) => setPostUrl(e.target.value)}
        required
      />
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-text-secondary">Metric</label>
          <select value={metricName} onChange={(e) => setMetricName(e.target.value)} className={selectClass}>
            {METRIC_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <Input label="Value" type="number" min="0" placeholder="e.g. 52000" value={metricValue} onChange={(e) => setMetricValue(e.target.value)} required />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-text-secondary">Evidence file (PNG, JPEG or PDF, max 10 MB)</label>
        <input
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-xs text-text-secondary"
        />
      </div>
      {error && <p className="text-xs text-status-danger">{error}</p>}
      {success && <p className="text-xs text-status-success">{success}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" isLoading={loading}>Submit</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
