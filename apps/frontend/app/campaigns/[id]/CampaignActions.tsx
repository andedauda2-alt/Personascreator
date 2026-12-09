"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { apiFetch, type CampaignStatus } from "@/lib/api";

/**
 * Maps each status to the next status reached via a simple status-transition
 * call. UNDER_REVIEW is handled separately (assess + finalize) so it maps
 * to null here — the finalization endpoint handles the transition internally.
 */
const NEXT_STATUS: Record<CampaignStatus, CampaignStatus | null> = {
  DRAFT: "ACTIVE",
  ACTIVE: "UNDER_REVIEW",
  UNDER_REVIEW: null, // finalization transition is handled by the backend
  FINALIZED: null,
};

const ACTION_LABEL: Record<CampaignStatus, string> = {
  DRAFT: "Activate campaign",
  ACTIVE: "Move to review",
  UNDER_REVIEW: "Finalize campaign",
  FINALIZED: "",
};

type Step = "idle" | "assessing" | "finalizing" | "done";

const STEP_LABEL: Record<Step, string> = {
  idle: "",
  assessing: "Running assessment…",
  finalizing: "Finalizing report…",
  done: "Done",
};

interface Props {
  campaignId: string;
  currentStatus: CampaignStatus;
}

export default function CampaignActions({ campaignId, currentStatus }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState("");

  // No action available for FINALIZED
  if (currentStatus === "FINALIZED") return null;

  async function advance() {
    setError("");
    setLoading(true);

    try {
      if (currentStatus === "UNDER_REVIEW") {
        /**
         * Finalization path:
         * 1. Run assessment (campaign must be UNDER_REVIEW — it still is here).
         * 2. Finalize report — the backend transitions campaign to FINALIZED
         *    inside its own transaction, so we never call /status ourselves.
         *
         * If assessment fails, finalization is never attempted and the campaign
         * stays UNDER_REVIEW (consistent state).
         * If finalization fails after assessment, the campaign also stays
         * UNDER_REVIEW and assessment rows can be re-run on retry.
         */
        setStep("assessing");
        await apiFetch(`/campaigns/${campaignId}/assess`, { method: "POST" });

        setStep("finalizing");
        await apiFetch(`/reports/finalize/${campaignId}`, { method: "POST" });

        setStep("done");
      } else {
        // DRAFT → ACTIVE or ACTIVE → UNDER_REVIEW: simple status transition
        const next = NEXT_STATUS[currentStatus];
        if (!next) return;
        await apiFetch(`/campaigns/${campaignId}/status`, {
          method: "POST",
          body: { status: next },
        });
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setLoading(false);
      setStep("idle");
    }
  }

  const label = ACTION_LABEL[currentStatus];
  const stepLabel = step !== "idle" && step !== "done" ? STEP_LABEL[step] : label;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" isLoading={loading} onClick={advance}>
        {stepLabel}
      </Button>
      {error && (
        <p className="text-xs text-status-danger max-w-xs text-right">{error}</p>
      )}
    </div>
  );
}
