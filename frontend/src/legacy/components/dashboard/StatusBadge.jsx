const VARIANT_MAP = {
  approved: "success",
  active: "success",
  published: "success",
  completed: "success",
  resolved: "success",
  pending: "warning",
  pending_verification: "warning",
  review: "warning",
  scheduled: "warning",
  verified: "success",
  rejected: "danger",
  cancelled: "danger",
  suspended: "danger",
  inactive: "muted",
  draft: "muted",
  buyer: "success",
  seller: "warning",
  guest: "muted",
};

export default function StatusBadge({
  status = "Pending",
  variant,
  className = "",
}) {
  const normalized = String(status).toLowerCase().trim();
  const resolvedVariant = variant || VARIANT_MAP[normalized] || "gold";

  return (
    <span
      className={`tn-status-badge tn-status-badge--${resolvedVariant} ${className}`.trim()}
    >
      {status}
    </span>
  );
}