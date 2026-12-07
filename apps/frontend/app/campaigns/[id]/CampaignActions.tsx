"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { apiFetch, type CampaignStatus } from "@/lib/api";

const NEXT_STATUS: Record<CampaignStatus, CampaignStatus | null> = {
  DRAFT: "ACTIVE",
  ACTIVE: "UNDER_REVIEW",
  UNDER_REVIEW: "FINALIZED",
  FINALIZED: null,
};

const ACTION_LABEL: Record<CampaignStatus, string> = {
  DRAFT: "Activate campaign",
  ACTIVE: "Move to review",
  UNDER_REVIEW: "Finalize campaign",
  FINALIZED: "",
};

interface Props {
  campaignId: string;
  currentStatus: CampaignStatus;
}

export default function CampaignActions({ campaignId, currentStatus }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const next = NEXT_STATUS[currentStatus];
  if (!next) return null;

  async function advance() {
    setError("");
    setLoading(true);
    try {
      await apiFetch(`/campaigns/${campaignId}/status`, {
        method: "POST",
        body: { status: next },
      });
      // If finalizing, also run assessment then finalize report
      if (currentStatus === "UNDER_REVIEW") {
        await apiFetch(`/campaigns/${campaignId}/assess`, { method: "POST" });
        await apiFetch(`/reports/finalize/${campaignId}`, { method: "POST" });
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" isLoading={loading} onClick={advance}>
        {ACTION_LABEL[currentStatus]}
      </Button>
      {error && <p className="text-xs text-status-danger max-w-xs text-right">{error}</p>}
    </div>
  );
}
