"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { apiFetch } from "@/lib/api";

interface Props {
  token: string;
}

export default function AcceptInvitationButton({ token }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setError("");
    setLoading(true);
    try {
      await apiFetch("/invitations/accept", { method: "POST", body: { token } });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button size="sm" isLoading={loading} onClick={accept}>Accept</Button>
      {error && <p className="text-xs text-status-danger mt-1">{error}</p>}
    </div>
  );
}
