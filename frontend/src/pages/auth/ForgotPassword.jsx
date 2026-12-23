import { useState } from "react";
import { Link } from "react-router-dom";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import authService from "../../services/authService";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Please enter your registered email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await authService.forgotPassword(trimmed);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to send reset instructions.");
      }

      setSentTo(trimmed);
    } catch (requestError) {
      setError(
        requestError?.data?.message ||
          requestError?.message ||
          "Unable to send reset instructions. Please try again."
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
          <h1>Forgot Password</h1>
          <p>
            Enter your email address and we&apos;ll send instructions to reset
            your password.
          </p>
        </div>

        {sentTo ? (
          <div className="tn-auth-recovery-box">
            <div className="tn-form-alert tn-form-alert--success" role="status">
              If an account exists for <strong>{sentTo}</strong>, a reset link
              has been sent. Please check your inbox and spam folder.
            </div>
            <div className="tn-auth-recovery-actions">
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => {
                  setSentTo("");
                  setEmail("");
                }}
              >
                Try Another Email
              </Button>
              <Link to="/login" className="tn-auth-back-link">
                ← Back to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <form className="tn-form" onSubmit={handleSubmit} noValidate>
            <Input
              label="Email Address"
              type="email"
              name="email"
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              error={error}
              autoComplete="email"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
            >
              Send Reset Link
            </Button>

            <p className="tn-form-footer-text">
              Remembered your password?{" "}
              <Link to="/login" className="tn-form-link">
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}