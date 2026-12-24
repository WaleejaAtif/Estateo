export default function EmptyState({ title = "Nothing here yet", message = "There is no information to display." }) { return <div className="empty-state"><h3>{title}</h3><p>{message}</p></div>; }
