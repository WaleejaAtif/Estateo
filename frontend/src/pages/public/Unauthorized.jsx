import { Link } from "react-router-dom";
import Button from "../../components/common/Button";

export default function Unauthorized() {
  return (
    <div className="tn-status-page">
      <div className="tn-status-card">
        <span className="tn-status-code">403</span>
        <h1>Access Restricted</h1>
        <p>
          You do not have permission to view this section with your current
          account role.
        </p>
        <div className="tn-status-actions">
          <Link to="/">
            <Button variant="primary">Go to Home</Button>
          </Link>
          <Link to="/login">
            <Button variant="outline">Switch Account</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}