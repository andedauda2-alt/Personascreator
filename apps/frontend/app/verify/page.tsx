"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, Upload, CheckCircle2, XCircle, HelpCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { apiFetch } from "@/lib/api";

type VerifyResult = "VERIFIED" | "ALTERED" | "NOT_FOUND" | "PARSE_ERROR" | null;

const RESULT_UI: Record<
  Exclude<VerifyResult, null>,
  { icon: React.ReactNode; color: string; title: string; detail: string }
> = {
  VERIFIED: {
    icon: <CheckCircle2 size={32} />,
    color: "text-status-success",
    title: "Verified",
    detail: "This report matches the recorded hash. It has not been altered since finalization.",
  },
  ALTERED: {
    icon: <XCircle size={32} />,
    color: "text-status-danger",
    title: "Altered",
    detail: "This document does not match the recorded hash. It has been modified after finalization.",
  },
  NOT_FOUND: {
    icon: <HelpCircle size={32} />,
    color: "text-text-secondary",
    title: "Not found",
    detail: "No on-chain or stored record exists for this campaign.",
  },
  PARSE_ERROR: {
    icon: <XCircle size={32} />,
    color: "text-status-warning",
    title: "Parse error",
    detail: "The uploaded file could not be read as a PersonasCreator report JSON.",
  },
};

export default function VerifyPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult>(null);
  const [detail, setDetail] = useState("");
  const [submittedHash, setSubmittedHash] = useState("");
  const [error, setError] = useState("");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(""); setResult(null); setDetail(""); setSubmittedHash("");
    setLoading(true);
    try {
      const text = await f.text();
      const report = JSON.parse(text);
      const res = await apiFetch<{ result: VerifyResult; detail: string; submittedHash: string }>(
        "/verification/check",
        { method: "POST", body: { report } },
      );
      setResult(res.result);
      setDetail(res.detail);
      setSubmittedHash(res.submittedHash ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
      // reset input so the same file can be re-uploaded
      e.target.value = "";
    }
  }

  const ui = result ? RESULT_UI[result] : null;

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
          <ShieldCheck size={16} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-semibold text-text">PersonasCreator</span>
      </Link>

      <Card className="w-full max-w-lg">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-text">Verify a report</h1>
          <p className="text-sm text-text-secondary mt-1">
            Upload the report JSON file you received. The platform will check
            whether it matches the recorded hash — no account required.
          </p>
        </div>

        {/* Upload area */}
        <label className="flex flex-col items-center justify-center gap-3 p-8 rounded-xl border-2 border-dashed border-border hover:border-accent/50 hover:bg-surface-sunken transition-colors cursor-pointer">
          <Upload size={24} className="text-text-tertiary" aria-hidden="true" />
          <span className="text-sm text-text-secondary">
            Click to upload <span className="font-medium text-text">report JSON</span>
          </span>
          <input
            type="file"
            accept="application/json,.json"
            onChange={handleFile}
            className="sr-only"
            aria-label="Upload report JSON"
          />
        </label>

        {loading && (
          <div className="mt-4 text-center text-sm text-text-secondary animate-pulse">
            Verifying…
          </div>
        )}

        {error && (
          <div className="mt-4 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
            {error}
          </div>
        )}

        {ui && (
          <div className="mt-6 flex flex-col items-center gap-3 text-center">
            <div className={ui.color}>{ui.icon}</div>
            <h2 className={`text-lg font-semibold ${ui.color}`}>{ui.title}</h2>
            <p className="text-sm text-text-secondary max-w-sm">{detail || ui.detail}</p>
            {submittedHash && (
              <p className="text-xs text-text-tertiary font-mono break-all mt-1">
                SHA-256: {submittedHash}
              </p>
            )}
          </div>
        )}

        <p className="text-xs text-text-tertiary text-center mt-6">
          Verification checks the report hash against the on-chain record on Ethereum Sepolia.{" "}
          <Link href="/" className="text-accent hover:underline">Learn more</Link>
        </p>
      </Card>
    </div>
  );
}
