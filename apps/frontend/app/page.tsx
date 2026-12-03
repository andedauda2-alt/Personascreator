import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import {
  ArrowRight,
  AlertTriangle,
  FileX,
  ClipboardList,
  Paperclip,
  CheckCircle2,
  FileText,
  Link2,
  Search,
  ShieldCheck,
  Info,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "hsl(var(--surface))" }}>
      <Navbar />

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="bg-[hsl(var(--sidebar-bg))] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-3xl">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-blue-200 mb-6">
              Built for Nigerian brands and creators
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight mb-6">
              Campaign metrics you can{" "}
              <span className="text-blue-400">actually verify</span>
            </h1>
            <p className="text-lg text-blue-100 mb-8 max-w-2xl leading-relaxed">
              PersonasCreator gives brands a tamper-evident record of every
              influencer campaign. Define deliverables, collect evidence, and
              lock the final report to the blockchain — so both sides can trust
              the numbers.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover transition-colors shadow-lg"
              >
                Start free
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/20 text-white font-medium hover:bg-white/10 transition-colors"
              >
                Log in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Problem ───────────────────────────────────────────────────── */}
      <section className="py-16 bg-surface-raised border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-text mb-4">
              The trust gap in influencer marketing
            </h2>
            <p className="text-text-secondary leading-relaxed">
              Brands pay influencers based on metrics that the same influencers
              provide. There is no independent check, no audit trail, and no way
              to prove whether the numbers were accurate after the fact.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              {
                icon: <AlertTriangle size={20} aria-hidden="true" />,
                title: "Unverifiable metrics",
                body: "Reach, impressions, and engagement rates are reported by the party receiving payment — with no independent source.",
              },
              {
                icon: <FileX size={20} aria-hidden="true" />,
                title: "Editable evidence",
                body: "Screenshots and exported CSVs can be altered before submission. Once a campaign closes, discrepancies are almost impossible to prove.",
              },
              {
                icon: <ClipboardList size={20} aria-hidden="true" />,
                title: "No audit trail",
                body: "There is no standard for what evidence is required, how it is evaluated, or what happens when figures are disputed.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-surface-raised rounded-xl border border-border p-6 shadow-card"
              >
                <div className="w-9 h-9 rounded-lg bg-accent-light dark:bg-accent/15 text-accent flex items-center justify-center mb-3">
                  {item.icon}
                </div>
                <h3 className="font-semibold text-text mb-2">{item.title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Solution ──────────────────────────────────────────────────── */}
      <section className="py-16 bg-surface border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-text mb-4">
              An independent verification layer
            </h2>
            <p className="text-text-secondary leading-relaxed">
              PersonasCreator sits between brands and influencers as a neutral
              record-keeper. It does not replace the relationship — it makes the
              evidence permanent.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                title: "Define the campaign",
                body: "Brands set targets, budget, and deliverables. Everything is recorded before work begins.",
              },
              {
                step: "02",
                title: "Submit evidence",
                body: "Influencers attach post URLs, declare metrics, and upload screenshots as supporting evidence.",
              },
              {
                step: "03",
                title: "Assess results",
                body: "The platform compares submitted figures against agreed targets and flags any discrepancies.",
              },
              {
                step: "04",
                title: "Lock the report",
                body: "The final report is hashed and committed to Ethereum Sepolia, creating a permanent, tamper-evident record.",
              },
            ].map((item) => (
              <div key={item.step} className="relative">
                <div className="text-3xl font-bold text-border mb-3 font-mono">{item.step}</div>
                <h3 className="font-semibold text-text mb-2">{item.title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────────── */}
      <section className="py-16 bg-surface-raised border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-text mb-4">
              What the platform does
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: <ClipboardList size={18} aria-hidden="true" />,
                title: "Campaign briefs",
                body: "Define budgets, platforms, start and end dates, and minimum performance targets before work begins.",
              },
              {
                icon: <Paperclip size={18} aria-hidden="true" />,
                title: "Evidence collection",
                body: "Influencers submit post URLs, declare metrics, and attach screenshots or analytics exports as evidence.",
              },
              {
                icon: <CheckCircle2 size={18} aria-hidden="true" />,
                title: "Automated assessment",
                body: "Every submitted metric is compared against agreed targets. Results are marked Met, Not Met, or Missing.",
              },
              {
                icon: <FileText size={18} aria-hidden="true" />,
                title: "Report generation",
                body: "A structured report captures everything: targets, submissions, evidence file counts, and assessment results.",
              },
              {
                icon: <Link2 size={18} aria-hidden="true" />,
                title: "Blockchain integrity",
                body: "The report's SHA-256 hash is committed to Ethereum Sepolia. If the report changes after recording, the hash will not match.",
              },
              {
                icon: <Search size={18} aria-hidden="true" />,
                title: "Public verification",
                body: "Anyone with the report JSON can verify it has not been altered since it was recorded — no account required.",
              },
            ].map((f) => (
              <div key={f.title} className="bg-surface rounded-xl border border-border p-5 shadow-card">
                <div className="w-9 h-9 rounded-lg bg-accent-light dark:bg-accent/15 text-accent flex items-center justify-center mb-3">
                  {f.icon}
                </div>
                <h3 className="font-semibold text-text mb-1.5">{f.title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Integrity disclaimer ──────────────────────────────────────── */}
      <section className="py-10 bg-status-warning-bg dark:bg-yellow-900/20 border-b border-yellow-200 dark:border-yellow-800/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-3 items-start max-w-3xl">
            <Info size={18} aria-hidden="true" className="shrink-0 mt-0.5 text-status-warning" />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">
                What blockchain verification does and does not mean
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400 leading-relaxed">
                The cryptographic hash proves that the submitted report has not
                been modified since it was recorded. It does not verify that any
                metric reflects genuine human engagement, that submitted
                screenshots are authentic, or that any impression came from a
                real person. PersonasCreator makes only the first claim.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────── */}
      <section className="py-16 bg-[hsl(var(--sidebar-bg))] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <ShieldCheck size={40} className="mx-auto mb-4 text-blue-400" aria-hidden="true" />
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">
            Ready to verify your next campaign?
          </h2>
          <p className="text-blue-200 mb-8 max-w-xl mx-auto leading-relaxed">
            Join brands and creators who want a defensible, tamper-evident
            record of every campaign they run.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover transition-colors shadow-lg"
            >
              Create an account
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/20 text-white font-medium hover:bg-white/10 transition-colors"
            >
              Log in
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      <footer className="bg-surface-raised border-t border-border py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-sm text-text-tertiary">
            © 2026 PersonasCreator. MVP demonstration.
          </span>
          <span className="text-xs text-text-tertiary">
            Blockchain network: Ethereum Sepolia testnet
          </span>
        </div>
      </footer>
    </div>
  );
}
