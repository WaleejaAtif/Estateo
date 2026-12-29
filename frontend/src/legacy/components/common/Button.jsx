export default function Button({
  children,
  type = "button",
  variant = "primary", // "primary" | "outline" | "ghost" | "danger"
  size = "md", // "sm" | "md" | "lg"
  loading = false,
  disabled = false,
  fullWidth = false,
  className = "",
  onClick,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      onClick={onClick}
      className={`tn-btn tn-btn--${variant} tn-btn--${size} ${
        fullWidth ? "tn-btn--full" : ""
      } ${className}`.trim()}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className="tn-btn-skeleton" aria-hidden="true" />
      ) : (
        <span className="tn-btn-label">{children}</span>
      )}
    </button>
  );
}