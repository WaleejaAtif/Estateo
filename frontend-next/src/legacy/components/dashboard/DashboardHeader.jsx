export default function DashboardHeader({
  title = "Dashboard",
  subtitle = "",
  breadcrumb = "",
  actions = null,
}) {
  return (
    <div className="tn-dash-header">
      <div className="tn-dash-header-left">
        {breadcrumb && <span className="tn-dash-breadcrumb">{breadcrumb}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>

      {actions && <div className="tn-dash-header-actions">{actions}</div>}
    </div>
  );
}