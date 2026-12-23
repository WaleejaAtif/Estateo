import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import authService from "../../services/authService";

export default function ResetPassword() {
  const { token = "" } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!/^[a-f\d]{64}$/i.test(token)) {
      setError("This reset link is invalid. Request a new password reset link.");
      return;
    }

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError("Use at least 8 characters, including one letter and one number.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await authService.resetPassword({ token, password });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to reset your password.");
      }
      setSuccess(response.message);
    } catch (requestError) {
      setError(
        requestError?.data?.message ||
          requestError?.message ||
          "Unable to reset your password. Request a new link and try again."
      );
    } finally {
      setSubmitting(false);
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
          <span className="tn-auth-kicker">Account Recovery</span>
          <h1>Reset Password</h1>
          <p>Choose a new password for your Estateo account.</p>
        </div>

        {success ? (
          <div className="tn-auth-recovery-box">
            <div className="tn-form-alert tn-form-alert--success" role="status">
              {success}
            </div>
            <Link to="/login" className="tn-auth-back-link">
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form className="tn-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="tn-form-alert tn-form-alert--error" role="alert">
                {error}
              </div>
            )}

            <Input
              label="New Password"
              type="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
              showPasswordToggle
            />
            <Input
              label="Confirm New Password"
              type="password"
              name="confirmPassword"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
              showPasswordToggle
            />

            <p className="tn-help-text">
              Use at least 8 characters with at least one letter and one number.
              The reset link expires after 30 minutes.
            </p>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
            >
              Reset Password
            </Button>

            <p className="tn-form-footer-text">
              <Link to="/forgot-password" className="tn-form-link">
                Request another reset link
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
