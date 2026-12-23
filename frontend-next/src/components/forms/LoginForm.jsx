import { useState } from "react";
import { Link } from "react-router-dom";
import Input from "../common/Input";
import Button from "../common/Button";

export default function LoginForm({
  onSubmit,
  loading = false,
  serverError = "",
}) {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.email.trim()) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!formData.password) {
      nextErrors.password = "Password is required.";
    }
    return nextErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmit?.({
      email: formData.email.trim(),
      password: formData.password,
      rememberMe: formData.rememberMe,
    });
  };

  return (
    <form className="tn-form" onSubmit={handleSubmit} noValidate>
      {serverError && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {serverError}
        </div>
      )}

      <Input
        label="Email Address"
        type="email"
        name="email"
        placeholder="name@example.com"
        value={formData.email}
        onChange={handleChange}
        error={errors.email}
        required
        autoComplete="email"
      />

      <Input
        label="Password"
        type="password"
        name="password"
        placeholder="Enter your password"
        value={formData.password}
        onChange={handleChange}
        error={errors.password}
        required
        showPasswordToggle
        autoComplete="current-password"
      />

      <div className="tn-form-meta-row">
        <label className="tn-checkbox-label">
          <input
            type="checkbox"
            name="rememberMe"
            checked={formData.rememberMe}
            onChange={handleChange}
          />
          <span>Remember me</span>
        </label>

        <Link to="/forgot-password" className="tn-form-link">
          Forgot Password?
        </Link>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={loading}
      >
        Sign In
      </Button>

      <p className="tn-form-footer-text">
        New to Trades Nexus?{" "}
        <Link to="/register" className="tn-form-link">
          Create an account
        </Link>
      </p>
    </form>
  );
}