interface StatCardProps {
  label: string;
  value: string | number;
  note?: string;
  icon?: React.ReactNode;
  accent?: boolean;
}

export default function StatCard({
  label,
  value,
  note,
  icon,
  accent = false,
}: StatCardProps) {
  return (
    <div
      className={`rounded-xl border p-5 shadow-card ${
        accent
          ? "bg-accent border-accent text-white"
          : "bg-surface-raised border-border text-text"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-medium uppercase tracking-wide mb-1 ${
              accent ? "text-blue-100" : "text-text-secondary"
            }`}
          >
            {label}
          </p>
          <p
            className={`text-2xl font-semibold leading-none ${
              accent ? "text-white" : "text-text"
            }`}
          >
            {value}
          </p>
          {note && (
            <p
              className={`text-xs mt-1.5 ${
                accent ? "text-blue-200" : "text-text-tertiary"
              }`}
            >
              {note}
            </p>
          )}
        </div>
        {icon && (
          <div
            className={`flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${
              accent ? "bg-white/20" : "bg-accent-light dark:bg-accent/15"
            }`}
            aria-hidden="true"
          >
            <span className={accent ? "text-white" : "text-accent"}>{icon}</span>
          </div>
        )}
      </div>
    </div>
  );
}
