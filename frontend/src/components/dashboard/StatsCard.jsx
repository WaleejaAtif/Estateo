export default function StatsCard({
  title = "Metric",
  value = 0,
  change = "",
  changeType = "neutral", // "positive" | "negative" | "neutral"
  icon = "◈",
  subtitle = "",
}) {
  return (
    <article className="tn-stat-card">
      <div className="tn-stat-card-top">
        <span className="tn-stat-title">{title}</span>
        <span className="tn-stat-icon" aria-hidden="true">
          {icon}
        </span>
      </div>

      <div className="tn-stat-value">{value}</div>

      {(change || subtitle) && (
        <div className="tn-stat-footer">
          {change && (
            <span className={`tn-stat-change tn-stat-change--${changeType}`}>
              {change}
            </span>
          )}
          {subtitle && <span className="tn-stat-subtitle">{subtitle}</span>}
        </div>
      )}
    </article>
  );
}