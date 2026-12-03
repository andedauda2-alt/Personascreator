type BadgeVariant =
  | "draft"
  | "active"
  | "review"
  | "finalized"
  | "pending"
  | "met"
  | "not-met"
  | "missing"
  | "neutral";

interface BadgeProps {
  variant: BadgeVariant;
  label: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  draft:
    "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  active:
    "bg-status-info-bg text-status-info dark:bg-blue-900/40 dark:text-blue-300",
  review:
    "bg-status-warning-bg text-status-warning dark:bg-amber-900/40 dark:text-amber-300",
  finalized:
    "bg-status-success-bg text-status-success dark:bg-green-900/40 dark:text-green-300",
  pending:
    "bg-status-warning-bg text-status-warning dark:bg-amber-900/40 dark:text-amber-300",
  met:
    "bg-status-success-bg text-status-success dark:bg-green-900/40 dark:text-green-300",
  "not-met":
    "bg-status-danger-bg text-status-danger dark:bg-red-900/40 dark:text-red-400",
  missing:
    "bg-status-danger-bg text-status-danger dark:bg-red-900/40 dark:text-red-400",
  neutral:
    "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

export default function Badge({ variant, label }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantClasses[variant]}`}
    >
      {label}
    </span>
  );
}
