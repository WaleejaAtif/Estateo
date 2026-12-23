import { Link } from "react-router-dom";
import Button from "../../components/common/Button";

const HERO_IMAGE_URL =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80";

const PROCESS_STEPS = [
  {
    step: "Step 01",
    title: "Market & Sector Audit",
    desc: "Target buyer profiles, sector demand, and pricing positioning across Islamabad & Rawalpindi.",
  },
  {
    step: "Step 02",
    title: "Campaign & Launch Execution",
    desc: "High-intent lead funnels, visual pitch assets, and private launch positioning.",
  },
  {
    step: "Step 03",
    title: "Private Viewings & Closing",
    desc: "Curated walkthroughs at IK Tower, E-11/3 and direct advisory for serious buyers.",
  },
];

const SERVICES = [
  {
    id: "srv-1",
    tag: "01 · Campaigns",
    title: "Real Estate Marketing & Lead Generation",
    description:
      "Targeted digital campaigns, buyer outreach, and high-intent inquiry funnels for residential and commercial properties.",
    deliverables: [
      "Audience & sector targeting",
      "Campaign creative & copy",
      "Qualified buyer & investor leads",
    ],
    ctaLabel: "Request Consultation",
    ctaTo: "/contact?tour=private&service=marketing",
  },
  {
    id: "srv-2",
    tag: "02 · Launches",
    title: "Project Launches & Positioning",
    description:
      "End-to-end launch strategy for new housing societies, towers, and developments across Islamabad and Rawalpindi.",
    deliverables: [
      "Launch roadmap & pricing narrative",
      "Visual showcase & pitch decks",
      "Private preview & booking flow",
    ],
    ctaLabel: "Plan a Launch",
    ctaTo: "/contact?tour=private&service=launches",
  },
  {
    id: "srv-3",
    tag: "03 · Advisory",
    title: "Property Branding & Private Viewings",
    description:
      "Editorial presentation, curated listing positioning, and scheduled private tours for signature homes and suites.",
    deliverables: [
      "Property positioning & highlights",
      "Private tour coordination",
      "Direct advisory with our team",
    ],
    ctaLabel: "Book Advisory",
    ctaTo: "/contact?tour=private&service=advisory",
  },
];

export default function Services() {
  return (
    <div className="tn-public-page tn-services-page">
      {/* Animated Hero / Page Banner */}
      <header className="tn-page-banner tn-services-hero">
        <div className="tn-services-hero-media" aria-hidden="true">
          <img
            src={HERO_IMAGE_URL}
            alt="Modern luxury architecture and real estate advisory"
            className="tn-services-hero-img"
          />
          <div className="tn-services-hero-overlay" />
        </div>

        <div className="tn-container tn-services-hero-inner">
          <div className="tn-services-hero-content">
            <span className="tn-section-kicker tn-srv-anim-up">
              Trades Nexus Solutions
            </span>
            <h1 className="tn-srv-anim-up tn-srv-delay-1">
              Real Estate Marketing &amp; Advisory Services
            </h1>
            <p className="tn-srv-anim-up tn-srv-delay-2">
              Structured marketing, project launch support, and private tour
              coordination from our office at IK Tower, E-11/3, Islamabad.
            </p>
          </div>

          <div className="tn-services-hero-card tn-srv-anim-up tn-srv-delay-2">
            <span className="tn-hero-card-label">Islamabad Advisory Desk</span>
            <strong>IK Tower, E-11/3</strong>
            <p>
              Campaign strategy, launch positioning, and private client
              viewings tailored for developers and property owners.
            </p>
            <div className="tn-hero-card-actions">
              <Link to="/contact?tour=private">
                <Button variant="primary" size="sm">
                  Book Private Tour
                </Button>
              </Link>
              <Link to="/properties" className="tn-hero-card-link">
                Explore Properties →
              </Link>
            </div>
          </div>
        </div>
      </header>

      <section className="tn-section tn-services-body-section">
        <div className="tn-container">
          <div className="tn-services-section-head">
            <span className="tn-section-kicker">Core Capabilities</span>
            <h2>Tailored Solutions for Developers &amp; Property Owners</h2>
            <p>
              From high-intent digital campaigns to private walkthroughs, every
              engagement is structured for clarity and measurable outreach.
            </p>
          </div>

          <div className="tn-services-process-strip">
            {PROCESS_STEPS.map((item) => (
              <div key={item.step} className="tn-process-step-card">
                <span className="tn-process-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="tn-services-grid">
            {SERVICES.map((service, idx) => (
              <article
                key={service.id}
                className="tn-service-card tn-srv-anim-up"
                style={{ animationDelay: `${0.08 * (idx + 1)}s` }}
              >
                <div className="tn-service-card-top">
                  <span className="tn-service-tag">{service.tag}</span>
                  <span className="tn-service-index">Advisory</span>
                </div>

                <h2>{service.title}</h2>
                <p>{service.description}</p>

                <ul className="tn-service-list">
                  {service.deliverables.map((item) => (
                    <li key={item}>
                      <span className="tn-feature-bullet" aria-hidden="true">
                        ✦
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="tn-service-footer">
                  <Link to={service.ctaTo} className="tn-service-cta-link">
                    <Button variant="outline" size="sm">
                      {service.ctaLabel}
                    </Button>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="tn-section tn-section--alt">
        <div className="tn-container">
          <div className="tn-cta-banner tn-services-cta-banner">
            <div className="tn-services-cta-copy">
              <span className="tn-section-kicker">Direct Connect</span>
              <h2>Ready to Market Your Property or Development?</h2>
              <p>
                Call or WhatsApp +92 304 8641786, email Shahid@tradesnexus.net,
                or visit IK Tower, E-11/3, Islamabad.
              </p>
            </div>

            <div className="tn-cta-banner-actions">
              <Link to="/properties">
                <Button variant="outline" size="lg">
                  Browse Listings
                </Button>
              </Link>
              <Link to="/contact">
                <Button variant="primary" size="lg">
                  Contact Office
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
