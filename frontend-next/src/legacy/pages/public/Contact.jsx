
import { useState } from "react";
import { API_BASE_URL } from "../../services/api";

export default function Contact() {
  const initialForm = {
    name: "",
    email: "",
    phone: "",
    subject: "general",
    message: "",
  };

  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusType, setStatusType] = useState("");

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    setStatus("");
    setStatusType("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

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
          topic: form.subject,
          message: form.message.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to submit your inquiry. Please try again."
        );
      }

      setStatus(
        data.message || "Your message has been submitted successfully."
      );
      setStatusType("success");
      setForm(initialForm);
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
    <div className="contact-page">
      {/* HERO */}
      <section className="contact-hero">
        <div className="contact-hero-content">
          <span className="eyebrow">CONTACT TRADE NEXUS</span>

          <h1>
            Let's start a
            <br />
            <em>conversation.</em>
          </h1>

          <p>
            Have a question about buying, selling or renting a property?
            Our team is here to help you take the next step.
          </p>
        </div>

        <div className="contact-hero-image">
          <img
            src="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85"
            alt="Modern luxury property"
          />
        </div>
      </section>

      {/* CONTACT INFORMATION */}
      <section className="contact-information">
        <div className="contact-info-heading">
          <span className="eyebrow">GET IN TOUCH</span>
          <h2>We would love to hear from you.</h2>
          <p>
            Reach out to us for property inquiries, platform assistance
            or any other questions.
          </p>
        </div>

        <div className="contact-info-grid">
          <article className="contact-info-card">
            <span className="contact-icon">☎</span>
            <h3>Call Us</h3>
            <p>Speak with our team directly.</p>
            <a href="tel:+00000000000">[Add Business Phone]</a>
          </article>

          <article className="contact-info-card">
            <span className="contact-icon">✉</span>
            <h3>Email Us</h3>
            <p>Send us your questions anytime.</p>
            <a href="mailto:your-email@example.com">
              [Add Business Email]
            </a>
          </article>

          <article className="contact-info-card">
            <span className="contact-icon">⌖</span>
            <h3>Visit Us</h3>
            <p>We would be happy to connect.</p>
            <span>[Add Office Address]</span>
          </article>

          <article className="contact-info-card">
            <span className="contact-icon">◷</span>
            <h3>Business Hours</h3>
            <p>Our general availability.</p>
            <span>[Add Working Days & Hours]</span>
          </article>
        </div>
      </section>

      {/* CONTACT FORM */}
      <section className="contact-form-section">
        <div className="contact-form-intro">
          <span className="eyebrow">SEND AN INQUIRY</span>

          <h2>
            How can
            <br />
            we help you?
          </h2>

          <p>
            Complete the form and share a few details about your
            inquiry. Our team can follow up using your contact information.
          </p>

          <div className="contact-form-note">
            <strong>Looking for a property?</strong>
            <p>
              Explore our available listings to discover properties
              that match your requirements.
            </p>
          </div>
        </div>

        <form className="contact-form" onSubmit={handleSubmit}>
          <div className="contact-form-row">
            <div className="form-group">
              <label htmlFor="contact-name">Full Name *</label>
              <input
                id="contact-name"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                required
                maxLength={100}
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-email">Email Address *</label>
              <input
                id="contact-email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Enter your email"
                required
              />
            </div>
          </div>

          <div className="contact-form-row">
            <div className="form-group">
              <label htmlFor="contact-phone">Phone Number *</label>
              <input
                id="contact-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="Enter your phone number"
                required
                maxLength={25}
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-subject">Inquiry Type *</label>
              <select
                id="contact-subject"
                name="subject"
                value={form.subject}
                onChange={handleChange}
                required
              >
                <option value="general">General Inquiry</option>
                <option value="property_buying">Buying a Property</option>
                <option value="general">Selling a Property</option>
                <option value="general">Renting a Property</option>
                <option value="general">Listing a Property</option>
                <option value="general">Technical Support</option>
                <option value="general">Other</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="contact-message">Your Message *</label>
            <textarea
              id="contact-message"
              name="message"
              rows="6"
              value={form.message}
              onChange={handleChange}
              placeholder="Tell us how we can help..."
              required
              minLength={5}
              maxLength={5000}
            />
          </div>

          <button
            type="submit"
            className="button button-dark"
            disabled={loading}
          >
            {loading ? "Sending..." : "Send Your Message →"}
          </button>

          {status && (
            <p
              className="contact-form-status"
              role="status"
              style={{
                color: statusType === "success" ? "green" : "red",
                marginTop: "15px",
              }}
            >
              {status}
            </p>
          )}
        </form>
      </section>

      {/* LOCATION */}
      <section className="contact-location">
        <div>
          <span className="eyebrow">OUR LOCATION</span>
          <h2>Find us here.</h2>
          <p>
            [Add your verified office address and Google Maps embed
            after confirming the business location.]
          </p>
        </div>

        <div className="contact-map-placeholder">
          <span>Office location map</span>
          <p>Google Maps embed can be added here.</p>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="contact-cta">
        <span className="eyebrow">TRADE NEXUS</span>
        <h2>
          Your next property
          <br />
          journey starts here.
        </h2>
        <p>
          Explore properties and discover new opportunities with Trade Nexus.
        </p>
        <a href="/properties" className="button button-light">
          Explore Properties
        </a>
      </section>
    </div>
  );
}
