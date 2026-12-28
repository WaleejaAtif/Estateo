import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import LoginForm from "../../components/forms/LoginForm";
import { useAuth } from "../../hooks/useAuth";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, error: authError, sessionExpired } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(
    location.state?.sessionExpired
      ? "Your session expired due to inactivity. Please sign in again."
      : ""
  );

  const handleLogin = async (formValues) => {
    setLoading(true);
    setErrorMsg("");

    try {
      const result = await login({
        email: formValues.email,
        password: formValues.password,
      });

      const dashboardByRole = {
        admin: "/admin/dashboard",
        super_admin: "/admin/dashboard",
        seller: "/seller/dashboard",
        buyer: "/buyer/dashboard",
        agent: "/agent/dashboard",
      };
      const destination = dashboardByRole[result?.user?.role];

      if (!destination) {
        throw new Error("The account has an unsupported role.");
      }

      navigate(destination, { replace: true });
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tn-auth-page">
      <div className="tn-auth-card">
        <div className="tn-auth-header">
          <Link to="/" className="tn-auth-brand">
            <span className="tn-brand-monogram">TN</span>
            <span className="tn-brand-name">TRADES NEXUS</span>
          </Link>
          <span className="tn-auth-kicker">Account Access</span>
          <h1>Sign In</h1>
          <p>
            Access your Trades Nexus portal for saved listings, inquiries, or
            property management.
          </p>
        </div>

        <LoginForm
          onSubmit={handleLogin}
          loading={loading}
          serverError={
            errorMsg ||
            authError ||
            (sessionExpired
              ? "Your session expired due to inactivity. Please sign in again."
              : "")
          }
        />

        <div className="tn-auth-footer-note">
          <span>Trades Nexus · IK Tower, E-11/3, Islamabad</span>
        </div>
      </div>
    </div>
  );
}