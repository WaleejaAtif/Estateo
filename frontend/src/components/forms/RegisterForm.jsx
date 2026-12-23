import { useState } from "react";
import { Link } from "react-router-dom";
import Input from "../common/Input";
import Select from "../common/Select";
import Button from "../common/Button";

const ROLE_OPTIONS = [
  { value: "buyer", label: "Buyer / Investor" },
  { value: "seller", label: "Seller / Property Owner / Agent" },
  { value: "admin", label: "Admin (Invite Only)" },
];

export default function RegisterForm({
  onSubmit,
  loading = false,
  serverError = "",
}) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    whatsapp: "",
    cnic: "",
    city: "",
    role: "buyer",
    password: "",
    confirmPassword: "",
    adminInviteCode: "",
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
    if (!formData.name.trim()) {
      nextErrors.name = "Full name is required.";
    }

    if (!formData.email.trim()) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!formData.phone.trim()) {
      nextErrors.phone = "Phone number is required.";
    } else if (formData.phone.trim().replace(/\D/g, "").length < 7) {
      nextErrors.phone = "Enter a valid phone number.";
    }

    if (formData.role === "buyer") {
      if (!formData.whatsapp.trim()) {
        nextErrors.whatsapp = "WhatsApp number is required.";
      } else if (formData.whatsapp.trim().replace(/\D/g, "").length < 7) {
        nextErrors.whatsapp = "Enter a valid WhatsApp number.";
      }
      if (!formData.city.trim()) {
        nextErrors.city = "City is required.";
      }
      if (
        formData.cnic.trim() &&
        !/^(?:\d{13}|\d{5}-\d{7}-\d{1})$/.test(formData.cnic.trim())
      ) {
        nextErrors.cnic = "Enter CNIC as 13 digits or 12345-1234567-1.";
      }
    }

    if (!formData.password) {
      nextErrors.password = "Password is required.";
    } else if (formData.password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    } else if (
      !/[A-Za-z]/.test(formData.password) ||
      !/[0-9]/.test(formData.password)
    ) {
      nextErrors.password =
        "Password must contain at least one letter and one number.";
    }

    if (formData.confirmPassword !== formData.password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (formData.role === "admin" && !formData.adminInviteCode.trim()) {
      nextErrors.adminInviteCode = "An admin invite code is required.";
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
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      role: formData.role,
      password: formData.password,
      ...(formData.role === "buyer"
        ? {
            whatsapp: formData.whatsapp.trim(),
            cnic: formData.cnic.trim(),
            city: formData.city.trim(),
          }
        : {}),
      ...(formData.role === "admin"
        ? { adminInviteCode: formData.adminInviteCode }
        : {}),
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
        label="Full Name"
        name="name"
        placeholder="Your full name"
        value={formData.name}
        onChange={handleChange}
        error={errors.name}
        required
      />

      {formData.role === "admin" && (
        <Input
          label="Admin Invite Code"
          type="password"
          name="adminInviteCode"
          placeholder="Enter the invite code provided by an administrator"
          value={formData.adminInviteCode}
          onChange={handleChange}
          error={errors.adminInviteCode}
          helperText="Admin access requires a valid invite code."
          autoComplete="off"
          required
        />
      )}

      <div className="tn-form-grid-2">
        <Input
          label="Email Address"
          type="email"
          name="email"
          placeholder="name@example.com"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
          required
        />

        <Input
          label="Phone Number"
          type="tel"
          name="phone"
          placeholder="+92 304 8641786"
          value={formData.phone}
          onChange={handleChange}
          error={errors.phone}
          required
        />
      </div>

      <Select
        label="Account Type"
        name="role"
        placeholder=""
        options={ROLE_OPTIONS}
        value={formData.role}
        onChange={handleChange}
        required
      />

      {formData.role === "buyer" && (
        <>
          <div className="tn-form-grid-2">
            <Input
              label="WhatsApp Number"
              type="tel"
              name="whatsapp"
              placeholder="+92 304 8641786"
              value={formData.whatsapp}
              onChange={handleChange}
              error={errors.whatsapp}
              required
            />
            <Input
              label="City"
              name="city"
              placeholder="Islamabad"
              value={formData.city}
              onChange={handleChange}
              error={errors.city}
              required
            />
          </div>
          <Input
            label="CNIC (Optional)"
            name="cnic"
            placeholder="12345-1234567-1"
            value={formData.cnic}
            onChange={handleChange}
            error={errors.cnic}
            helperText="Used for account verification; it is kept private."
            autoComplete="off"
          />
        </>
      )}

      <div className="tn-form-grid-2">
        <Input
          label="Password"
          type="password"
          name="password"
          placeholder="8+ characters, including a letter and number"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          required
          showPasswordToggle
        />

        <Input
          label="Confirm Password"
          type="password"
          name="confirmPassword"
          placeholder="Re-enter password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          required
          showPasswordToggle
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={loading}
      >
        Create Account
      </Button>

      <p className="tn-form-footer-text">
        Already have an account?{" "}
        <Link to="/login" className="tn-form-link">
          Sign In
        </Link>
      </p>
    </form>
  );
}