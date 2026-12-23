export default function PropertyBadge({
  label,
  variant = "gold", // "gold" | "status" | "featured" | "type"
  className = "",
}) {
  if (!label) return null;

  return (
    <span
      className={`tn-prop-badge tn-prop-badge--${variant} ${className}`.trim()}
    >
      {label}
    </span>
  );
}