import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import api from "../../services/api";

export default function ActivateAgent() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!token) {
      setError("This activation link is missing its token.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must contain at least one letter and one number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post(
        "/agents/activate",
        { token, password },
        { skipAuth: true }
      );
      if (!response?.success) {
        throw new Error(response?.message || "Activation failed.");
      }
      setSuccess(response.message || "Account activated successfully.");
    } catch (err) {
      setError(
        err?.data?.message || err?.message || "Unable to activate account."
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
          <span className="tn-auth-kicker">Agent Account</span>
          <h1>Activate Your Account</h1>
          <p>Set a password to activate your Estateo agent account.</p>
        </div>

        {error && (
          <div className="tn-form-alert tn-form-alert--error" role="alert">
            {error}
          </div>
        )}
        {success && (
          <div className="tn-form-alert tn-form-alert--success" role="status">
            {success}{" "}
            <Link to="/login">Sign in to your account</Link>
          </div>
        )}

        {!success && (
          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="New Password"
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 8 characters"
              showPasswordToggle
              required
              maxLength={128}
            />
            <Input
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Repeat your password"
              showPasswordToggle
              required
              maxLength={128}
            />
            <Button type="submit" variant="primary" loading={loading} fullWidth>
              Activate Account
            </Button>
          </form>
        )}

        <div className="tn-auth-footer-note">
          <span>
            Already activated? <Link to="/login">Sign In</Link>
          </span>
        </div>
      </div>
    </div>
  );
}
