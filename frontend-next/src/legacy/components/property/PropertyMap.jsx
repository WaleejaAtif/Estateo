export default function PropertyMap({ location }) { return <div className="empty-state">Map location: {location?.address || location?.area || location?.city || "Not provided"}</div>; }
