import { useState } from "react";
import Input from "../common/Input";
import Button from "../common/Button";

export default function ChangePasswordForm({
  onSubmit,
  loading = false,
  serverError = "",
  successMessage = "",
}) {
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.currentPassword) {
      nextErrors.currentPassword = "Current password is required.";
    }
    if (!formData.newPassword) {
      nextErrors.newPassword = "New password is required.";
    } else if (
      formData.newPassword.length < 8 ||
      formData.newPassword.length > 100 ||
      !/[A-Za-z]/.test(formData.newPassword) ||
      !/[0-9]/.test(formData.newPassword)
    ) {
      nextErrors.newPassword =
        "Use at least 8 characters with at least one letter and one number.";
    } else if (formData.newPassword === formData.currentPassword) {
      nextErrors.newPassword = "New password must be different from current password.";
    }
    if (formData.confirmPassword !== formData.newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const succeeded = await onSubmit?.({
      currentPassword: formData.currentPassword,
      newPassword: formData.newPassword,
    });

    if (succeeded !== false) {
      setFormData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }
  };

  return (
    <form className="tn-form" onSubmit={handleSubmit} noValidate>
      {serverError && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {serverError}
        </div>
      )}

      {successMessage && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          {successMessage}
        </div>
      )}

      <Input
        label="Current Password"
        type="password"
        name="currentPassword"
        placeholder="Enter current password"
        value={formData.currentPassword}
        onChange={handleChange}
        error={errors.currentPassword}
        required
        showPasswordToggle
        autoComplete="current-password"
      />

      <Input
        label="New Password"
        type="password"
        name="newPassword"
        placeholder="At least 8 characters, including a letter and number"
        value={formData.newPassword}
        onChange={handleChange}
        error={errors.newPassword}
        required
        showPasswordToggle
        autoComplete="new-password"
      />

      <Input
        label="Confirm New Password"
        type="password"
        name="confirmPassword"
        placeholder="Re-enter new password"
        value={formData.confirmPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
        showPasswordToggle
        required
        autoComplete="new-password"
      />

      <Button type="submit" variant="primary" size="md" loading={loading}>
        Update Password
      </Button>
    </form>
  );
}