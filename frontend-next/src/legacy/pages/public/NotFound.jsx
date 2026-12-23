import { Link } from "react-router-dom";
import Button from "../../components/common/Button";

export default function NotFound() {
  return (
    <div className="tn-status-page">
      <div className="tn-status-card">
        <span className="tn-status-code">404</span>
        <h1>Page Not Found</h1>
        <p>
          The page or listing you are looking for doesn&apos;t exist or may have
          been moved.
        </p>
        <div className="tn-status-actions">
          <Link to="/">
            <Button variant="primary">Back to Home</Button>
          </Link>
          <Link to="/properties">
            <Button variant="outline">Browse Properties</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}