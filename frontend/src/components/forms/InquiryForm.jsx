import { useState } from "react";
import Input from "../common/Input";
import Select from "../common/Select";
import Button from "../common/Button";
import { sendInquiry } from "../../services/inquiryService";

const INITIAL_FORM = {
  name: "",
  email: "",
  phone: "",
  message: "",
  inquiryType: "general",
};

const TYPE_OPTIONS = [
  { value: "private_tour", label: "Request a private tour" },
  { value: "pricing", label: "Pricing and payment details" },
  { value: "lease_buy", label: "Lease or purchase inquiry" },
  { value: "general", label: "General question" },
];

export default function InquiryForm({ propertyId }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const update = (event) => {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await sendInquiry({
        ...form,
        propertyId,
        email: form.email.trim() || undefined,
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to send your inquiry.");
      }

      setSubmitted(true);
      setForm(INITIAL_FORM);
    } catch (submitError) {
      setError(
        submitError?.data?.message ||
          submitError?.message ||
          "Unable to send your inquiry. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="tn-form-alert tn-form-alert--success" role="status">
        Your inquiry has been sent to the property seller.
      </div>
    );
  }

  return (
    <form className="tn-form" onSubmit={submit}>
      <h3>Enquire about this property</h3>
      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}
      <Input
        label="Your name"
        name="name"
        value={form.name}
        onChange={update}
        minLength={2}
        maxLength={100}
        required
        disabled={loading}
      />
      <Input
        label="Phone / WhatsApp"
        name="phone"
        value={form.phone}
        onChange={update}
        minLength={7}
        maxLength={20}
        required
        disabled={loading}
      />
      <Input
        label="Email (optional)"
        name="email"
        type="email"
        value={form.email}
        onChange={update}
        maxLength={254}
        disabled={loading}
      />
      <Select
        label="Inquiry type"
        name="inquiryType"
        value={form.inquiryType}
        options={TYPE_OPTIONS}
        onChange={update}
        disabled={loading}
      />
      <div className="tn-field">
        <label htmlFor="inquiry-form-message" className="tn-label">
          Message
        </label>
        <textarea
          id="inquiry-form-message"
          className="tn-textarea"
          name="message"
          value={form.message}
          onChange={update}
          minLength={5}
          maxLength={2000}
          rows={4}
          required
          disabled={loading}
        />
      </div>
      <Button type="submit" variant="primary" loading={loading} fullWidth>
        Send inquiry
      </Button>
    </form>
  );
}
