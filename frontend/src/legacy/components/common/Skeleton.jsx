export function Skeleton({ className = "", style, ...props }) {
  return (
    <div
      className={`tn-skeleton ${className}`.trim()}
      style={style}
      aria-hidden="true"
      {...props}
    />
  );
}

export function SkeletonText({ lines = 1, className = "" }) {
  return (
    <div className={`tn-skeleton-text ${className}`.trim()}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className="tn-skeleton-line"
          style={{ width: index === lines - 1 ? "72%" : "100%" }}
        />
      ))}
    </div>
  );
}

export function SkeletonBox({ className = "", style }) {
  return <Skeleton className={`tn-skeleton-box ${className}`.trim()} style={style} />;
}

export function SkeletonImage({ className = "" }) {
  return <Skeleton className={`tn-skeleton-image ${className}`.trim()} />;
}

export function SkeletonCard({ className = "" }) {
  return (
    <article className={`tn-skeleton-card ${className}`.trim()}>
      <SkeletonImage className="tn-skeleton-card-media" />
      <div className="tn-skeleton-card-body">
        <Skeleton className="tn-skeleton-line tn-skeleton-line--short" />
        <SkeletonText lines={2} />
        <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
      </div>
    </article>
  );
}

export function GridSkeleton({
  className = "",
  count = 6,
  cardClassName = "",
  bare = false,
}) {
  const cards = Array.from({ length: count }, (_, index) => (
    <SkeletonCard key={index} className={cardClassName} />
  ));

  if (bare) return <>{cards}</>;

  return <div className={className}>{cards}</div>;
}

export function PropertyCardSkeleton() {
  return (
    <article className="tn-prop-card tn-skeleton-prop-card">
      <div className="tn-prop-media tn-skeleton-media">
        <Skeleton className="tn-skeleton-fill" />
      </div>
      <div className="tn-prop-body">
        <Skeleton className="tn-skeleton-line tn-skeleton-line--price" />
        <SkeletonText lines={2} />
        <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
        <div className="tn-skeleton-specs">
          <Skeleton className="tn-skeleton-chip" />
          <Skeleton className="tn-skeleton-chip" />
          <Skeleton className="tn-skeleton-chip" />
        </div>
      </div>
    </article>
  );
}

export function PropertyGridSkeleton({ count = 6 }) {
  return (
    <div className="tn-prop-grid">
      {Array.from({ length: count }, (_, index) => (
        <PropertyCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function TableSkeleton({ columns = 5, rows = 6 }) {
  return (
    <div className="tn-table-wrap tn-skeleton-table">
      <table className="tn-table">
        <thead>
          <tr>
            {Array.from({ length: columns }, (_, index) => (
              <th key={index}>
                <Skeleton
                  className="tn-skeleton-line"
                  style={{ width: `${52 + ((index * 13) % 36)}%` }}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, rowIndex) => (
            <tr key={rowIndex}>
              {Array.from({ length: columns }, (_, colIndex) => (
                <td key={colIndex}>
                  <Skeleton
                    className="tn-skeleton-line"
                    style={{ width: `${58 + ((rowIndex * 11 + colIndex * 17) % 34)}%` }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FormSkeleton({ fields = 4 }) {
  return (
    <div className="tn-form tn-skeleton-form">
      {Array.from({ length: fields }, (_, index) => (
        <div className="tn-field" key={index}>
          <Skeleton className="tn-skeleton-line tn-skeleton-line--label" />
          <Skeleton className="tn-skeleton-input" />
        </div>
      ))}
      <div className="tn-form-actions">
        <Skeleton className="tn-skeleton-button" />
        <Skeleton className="tn-skeleton-button tn-skeleton-button--ghost" />
      </div>
    </div>
  );
}

export function ListSkeleton({ count = 4, className = "" }) {
  return (
    <div className={`tn-skeleton-list ${className}`.trim()}>
      {Array.from({ length: count }, (_, index) => (
        <div className="tn-skeleton-list-item" key={index}>
          <Skeleton className="tn-skeleton-avatar" />
          <div className="tn-skeleton-list-copy">
            <Skeleton className="tn-skeleton-line" />
            <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PropertyDetailSkeleton() {
  return (
    <div className="tn-skeleton-detail">
      <div className="tn-container">
        <div className="tn-pd-header">
          <SkeletonText lines={2} />
        </div>
        <div className="tn-pd-gallery-card">
          <div className="tn-pd-stage">
            <Skeleton className="tn-skeleton-fill" />
          </div>
          <div className="tn-pd-thumbs">
            {[0, 1, 2, 3].map((item) => (
              <div className="tn-pd-thumb" key={item}>
                <Skeleton className="tn-skeleton-fill" />
              </div>
            ))}
          </div>
        </div>
        <div className="tn-skeleton-detail-grid">
          <div className="tn-skeleton-detail-main">
            <Skeleton className="tn-skeleton-line tn-skeleton-line--short" />
            <SkeletonText lines={3} />
            <Skeleton className="tn-skeleton-panel" />
            <Skeleton className="tn-skeleton-panel" />
          </div>
          <aside className="tn-skeleton-detail-side">
            <Skeleton className="tn-skeleton-panel" />
            <FormSkeleton fields={3} />
          </aside>
        </div>
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <section className="tn-hero tn-skeleton-hero" aria-hidden="true">
      <Skeleton className="tn-skeleton-hero-bg" />
      <div className="tn-container tn-hero-inner">
        <div className="tn-hero-headline-block">
          <Skeleton className="tn-skeleton-line tn-skeleton-line--label" />
          <Skeleton className="tn-skeleton-hero-title" />
          <Skeleton className="tn-skeleton-hero-title tn-skeleton-hero-title--short" />
          <SkeletonText lines={2} />
        </div>
        <div className="tn-hero-bottom-bar">
          <div className="tn-hero-stats">
            {[0, 1, 2].map((item) => (
              <div className="tn-hero-stat" key={item}>
                <Skeleton className="tn-skeleton-stat-value" />
                <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
              </div>
            ))}
          </div>
          <div className="tn-pro-search tn-skeleton-search">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="tn-skeleton-search-segment" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function AgentCardSkeleton() {
  return (
    <article className="tn-agt-dir-card tn-skeleton-agent-card">
      <div className="tn-agt-photo-col">
        <Skeleton className="tn-skeleton-fill" />
      </div>
      <div className="tn-agt-info-col">
        <div className="tn-agt-card-header">
          <div>
            <Skeleton className="tn-skeleton-line tn-skeleton-line--short" />
            <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
          </div>
          <Skeleton className="tn-skeleton-chip" />
        </div>
        <div className="tn-agt-chips">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="tn-skeleton-chip" />
          ))}
        </div>
        <div className="tn-agt-specs">
          {[0, 1, 2].map((item) => (
            <div key={item}>
              <Skeleton className="tn-skeleton-line tn-skeleton-line--label" />
              <Skeleton className="tn-skeleton-line" />
            </div>
          ))}
        </div>
        <SkeletonText lines={2} />
      </div>
    </article>
  );
}

export function AgentGridSkeleton({ count = 6 }) {
  return (
    <div className="tn-agt-dir-grid">
      {Array.from({ length: count }, (_, index) => (
        <AgentCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function BlogCardSkeleton() {
  return (
    <article className="tn-blog-card tn-skeleton-blog-card">
      <div className="tn-blog-card-media">
        <Skeleton className="tn-skeleton-fill" />
      </div>
      <div className="tn-blog-card-body">
        <div className="tn-blog-meta">
          <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
          <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
        </div>
        <SkeletonText lines={2} />
        <Skeleton className="tn-skeleton-line" />
        <div className="tn-blog-footer">
          <Skeleton className="tn-skeleton-button" />
        </div>
      </div>
    </article>
  );
}

export function BlogGridSkeleton({ count = 6 }) {
  return (
    <div className="tn-blog-grid">
      {Array.from({ length: count }, (_, index) => (
        <BlogCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function StatsGridSkeleton({ count = 4 }) {
  return (
    <div className="tn-stats-grid tn-skeleton-stats">
      {Array.from({ length: count }, (_, index) => (
        <article className="tn-stat-card" key={index}>
          <div className="tn-stat-card-top">
            <Skeleton className="tn-skeleton-line tn-skeleton-line--label" />
            <Skeleton className="tn-skeleton-icon" />
          </div>
          <Skeleton className="tn-skeleton-stat-value" />
          <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
        </article>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="tn-skeleton-dashboard">
      <StatsGridSkeleton count={4} />
      <Skeleton className="tn-skeleton-panel tn-skeleton-panel--tall" />
      <TableSkeleton columns={5} rows={5} />
    </div>
  );
}

export function AppSkeleton() {
  return (
    <div className="tn-skeleton-app" role="status" aria-label="Loading Trades Nexus">
      <div className="tn-skeleton-app-nav">
        <Skeleton className="tn-skeleton-logo" />
        <div className="tn-skeleton-nav-links">
          <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
          <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
          <Skeleton className="tn-skeleton-line tn-skeleton-line--tiny" />
        </div>
      </div>
      <HeroSkeleton />
      <PropertyGridSkeleton count={6} />
    </div>
  );
}
