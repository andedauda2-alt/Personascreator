"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { apiFetch, type CampaignStatus } from "@/lib/api";

interface Props {
  campaignId: string;
  campaignStatus: CampaignStatus;
}

export default function InviteForm({ campaignId, campaignStatus }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const disabled = campaignStatus === "FINALIZED";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      await apiFetch(`/campaigns/${campaignId}/invitations`, {
        method: "POST",
        body: { email: email.trim() },
      });
      setSuccess(`Invitation sent to ${email.trim()}`);
      setEmail("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invitation");
    } finally {
      setLoading(false);
    }
  }

  if (disabled) {
    return <p className="text-xs text-text-tertiary">This campaign is finalized — no new invitations can be sent.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 items-end">
      <div className="flex-1">
        <Input
          label="Invite by email"
          type="email"
          placeholder="influencer@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="mb-0.5">
        <Button type="submit" size="sm" isLoading={loading}>Send invite</Button>
      </div>
      {error && <p className="text-xs text-status-danger mt-1">{error}</p>}
      {success && <p className="text-xs text-status-success mt-1">{success}</p>}
    </form>
  );
}
