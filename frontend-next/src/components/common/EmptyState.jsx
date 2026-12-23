import Button from "./Button";

export default function EmptyState({
  icon = "◈",
  title = "No Records Found",
  description = "There are currently no items matching your criteria.",
  actionLabel = "",
  onAction,
}) {
  return (
    <div className="tn-empty-state">
      <div className="tn-empty-icon" aria-hidden="true">
        {icon}
      </div>
      <h3 className="tn-empty-title">{title}</h3>
      <p className="tn-empty-desc">{description}</p>
      {actionLabel && onAction && (
        <Button variant="outline" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}