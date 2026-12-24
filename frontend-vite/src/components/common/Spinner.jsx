export default function Spinner({
  size = "md", // "sm" | "md" | "lg"
  label = "Loading...",
  className = "",
}) {
  return (
    <span
      className={`tn-spinner tn-spinner--${size} ${className}`.trim()}
      role="status"
      aria-label={label}
    />
  );
}