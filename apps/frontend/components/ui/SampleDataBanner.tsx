import { Info } from "lucide-react";

interface SampleDataBannerProps {
  className?: string;
}

export default function SampleDataBanner({ className = "" }: SampleDataBannerProps) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-lg bg-status-warning-bg border border-yellow-200 dark:border-yellow-800/50 dark:bg-yellow-900/20 text-xs text-status-warning mb-5 ${className}`}
    >
      <Info size={14} aria-hidden="true" className="shrink-0" />
      <span>
        <strong>Sample data.</strong> These figures are illustrative and do not represent real campaigns or verified metrics.
      </span>
    </div>
  );
}
