import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import RegisterForm from "../../components/forms/RegisterForm";
import { useAuth } from "../../hooks/useAuth";

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleRegister = async (formValues) => {
    setLoading(true);
    setErrorMsg("");

    try {
      const result = await register(formValues);

      const dashboardByRole = {
        admin: "/admin/dashboard",
        seller: "/seller/dashboard",
        buyer: "/buyer/dashboard",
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
          "Unable to create your account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tn-auth-page">
      <div className="tn-auth-card tn-auth-card--wide">
        <div className="tn-auth-header">
          <Link to="/" className="tn-auth-brand">
            <span className="tn-brand-monogram">TN</span>
            <span className="tn-brand-name">TRADES NEXUS</span>
          </Link>
          <span className="tn-auth-kicker">Create Account</span>
          <h1>Join Trades Nexus</h1>
          <p>
            Register as a buyer or seller, or use an administrator invite code
            to create an admin account.
          </p>
        </div>

        <RegisterForm
          onSubmit={handleRegister}
          loading={loading}
          serverError={errorMsg}
        />
      </div>
    </div>
  );
}