import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../services/api";

const CONTACT_TOPICS = [
  { value: "private_tour", label: "Book Private Tour" },
  { value: "property_buying", label: "Buying / Investment Inquiry" },
  { value: "project_marketing", label: "Property & Project Marketing" },
  { value: "general", label: "General Question" },
];

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  topic: "property_buying",
  message: "",
};

const ADDRESS = "IK Tower, E-11/3, Islamabad, Pakistan";
const EMAIL = "Shahid@tradesnexus.net";
const PHONE = "+92 304 8641786";
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=IK+Tower+E-11%2F3+Islamabad+Pakistan";

export default function Contact() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    topic:
      searchParams.get("tour") === "private"
        ? "private_tour"
        : EMPTY_FORM.topic,
  }));
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState("");
  const [loading, setLoading] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState("");

  const handleChange = (event) => {
    setForm((previousForm) => ({
      ...previousForm,
      [event.target.name]: event.target.value,
    }));
    setStatus("");
    setStatusType("");
  };

  const handleTopicSelect = (topic) => {
    setForm((previousForm) => ({ ...previousForm, topic }));
  };

  const handleCopy = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyFeedback(`${label} copied`);
    } catch (error) {
      console.error("Unable to copy contact detail:", error);
      setCopyFeedback("Copy unavailable");
    }

    window.setTimeout(() => setCopyFeedback(""), 1800);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setStatus("");
    setStatusType("");

    try {
      const response = await fetch(`${API_BASE_URL}/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          topic: form.topic,
          message: form.message.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to submit your inquiry. Please try again."
        );
      }

      setStatus(data.message || "Your message has been submitted successfully.");
      setStatusType("success");
      setForm((previousForm) => ({
        ...EMPTY_FORM,
        topic: previousForm.topic,
      }));
    } catch (error) {
      console.error("Contact form submission error:", error);
      setStatus(
        error.message ||
          "Something went wrong. Please check your connection and try again."
      );
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tn-contact-page">
      <header className="tn-page-banner tn-contact-hero">
        <div className="tn-contact-hero-media" aria-hidden="true">
          <img
            src="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85"
            alt=""
            className="tn-contact-hero-img"
          />
          <div className="tn-contact-hero-overlay" />
        </div>

        <div className="tn-container tn-contact-hero-center">
          <span className="tn-section-kicker">Get in touch</span>
          <h1>Contact Trades Nexus</h1>
          <p>
            Reach out for private property viewings, listings, or real estate
            marketing consultations.
          </p>
          <div className="tn-contact-hero-pills" aria-label="Choose an inquiry">
            {CONTACT_TOPICS.map((topic) => (
              <button
                key={topic.value}
                type="button"
                className={`tn-contact-topic-pill ${
                  form.topic === topic.value ? "is-active" : ""
                }`}
                aria-pressed={form.topic === topic.value}
                onClick={() => handleTopicSelect(topic.value)}
              >
                {topic.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="tn-section tn-contact-main">
        <div className="tn-container">
          <div className="tn-contact-grid">
            <article className="tn-contact-info-card tn-contact-anim-up">
              <div className="tn-contact-card-head">
                <h2>Office &amp; Direct Channels</h2>
                {copyFeedback && (
                  <span className="tn-copy-toast" role="status">
                    {copyFeedback}
                  </span>
                )}
              </div>

              <ul className="tn-contact-details-list">
                <li>
                  <span>Office Address</span>
                  <strong>{ADDRESS}</strong>
                </li>
                <li>
                  <span>Email</span>
                  <div className="tn-contact-value-row">
                    <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
                    <button
                      type="button"
                      className="tn-copy-btn"
                      onClick={() => handleCopy("Email", EMAIL)}
                    >
                      Copy
                    </button>
                  </div>
                </li>
                <li>
                  <span>Phone / WhatsApp</span>
                  <div className="tn-contact-value-row">
                    <a href="tel:+923048641786">{PHONE}</a>
                    <button
                      type="button"
                      className="tn-copy-btn"
                      onClick={() => handleCopy("Phone", PHONE)}
                    >
                      Copy
                    </button>
                  </div>
                </li>
              </ul>

              <div className="tn-contact-quick-links">
                <a
                  className="tn-quick-pill"
                  href="https://wa.me/923048641786"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp Us
                </a>
                <a className="tn-quick-pill" href="tel:+923048641786">
                  Call Now
                </a>
                <a
                  className="tn-quick-pill"
                  href={MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Get Directions
                </a>
              </div>
            </article>

            <form
              className="tn-contact-form-card tn-form tn-contact-anim-up tn-contact-delay-1"
              onSubmit={handleSubmit}
            >
              <h2>Send a Message</h2>

              <div className="tn-form-grid-2">
                <div className="tn-field">
                  <label className="tn-label" htmlFor="contact-name">
                    Full Name <span className="tn-required">*</span>
                  </label>
                  <input
                    className="tn-input"
                    id="contact-name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                    maxLength={100}
                  />
                </div>

                <div className="tn-field">
                  <label className="tn-label" htmlFor="contact-email">
                    Email Address <span className="tn-required">*</span>
                  </label>
                  <input
                    className="tn-input"
                    id="contact-email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="name@example.com"
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="tn-field">
                  <label className="tn-label" htmlFor="contact-phone">
                    Phone / WhatsApp <span className="tn-required">*</span>
                  </label>
                  <input
                    className="tn-input"
                    id="contact-phone"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+92 304 8641786"
                    autoComplete="tel"
                    required
                    maxLength={25}
                  />
                </div>

                <div className="tn-field">
                  <label className="tn-label" htmlFor="contact-topic">
                    Topic <span className="tn-required">*</span>
                  </label>
                  <select
                    className="tn-select"
                    id="contact-topic"
                    name="topic"
                    value={form.topic}
                    onChange={handleChange}
                    required
                  >
                    {CONTACT_TOPICS.map((topic) => (
                      <option key={topic.value} value={topic.value}>
                        {topic.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="tn-field">
                <label className="tn-label" htmlFor="contact-message">
                  Message <span className="tn-required">*</span>
                </label>
                <textarea
                  className="tn-textarea"
                  id="contact-message"
                  name="message"
                  rows={3}
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Share preferred property location, tour timing, or marketing goals..."
                  required
                  minLength={5}
                  maxLength={5000}
                />
              </div>

              <button
                type="submit"
                className="tn-btn-gold full-width tn-contact-submit"
                disabled={loading}
              >
                {loading ? "Sending..." : "Submit Request"}
              </button>

              {status && (
                <p
                  className={`tn-form-alert ${
                    statusType === "success"
                      ? "tn-form-alert--success"
                      : "tn-form-alert--error"
                  }`}
                  role="status"
                >
                  {status}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
