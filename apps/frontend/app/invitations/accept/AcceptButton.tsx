"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { apiFetch } from "@/lib/api";

interface Props { token: string; }

export default function AcceptButton({ token }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setError("");
    setLoading(true);
    try {
      await apiFetch("/invitations/accept", { method: "POST", body: { token } });
      router.push("/influencer");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept invitation");
      setLoading(false);
    }
  }

  return (
    <div>
      <Button fullWidth isLoading={loading} onClick={accept}>
        Accept invitation
      </Button>
      {error && <p className="text-xs text-status-danger mt-2">{error}</p>}
    </div>
  );
}
