import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/common/Button";

const ABOUT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85";

const PILLARS = {
  advisory: {
    label: "Buyer Advisory",
    heading: "Who We Are",
    copy: [
      "Trades Nexus focuses on positioning residential estates, apartments, commercial spaces, and developments with clarity, presentation, and direct client advisory.",
      "Whether you are searching for a signature home or marketing a new development, our approach prioritizes transparency and responsive support.",
    ],
    points: [
      "Verified sector & tower shortlists in Islamabad",
      "Private walkthrough coordination & documentation guidance",
      "Direct communication without middleman friction",
    ],
  },
  launches: {
    label: "Project Launches",
    heading: "Structured Development Marketing",
    copy: [
      "We help developers and landowners launch projects with cohesive visual identity, clear inventory narratives, and high-intent buyer funnels.",
      "From pre-launch positioning to private preview scheduling, every touchpoint is built for long-term credibility.",
    ],
    points: [
      "Editorial launch decks & digital campaign alignment",
      "Segmented investor & end-user outreach",
      "Live inquiry tracking & viewing conversion",
    ],
  },
  commercial: {
    label: "Commercial & Portfolio",
    heading: "Long-Term Asset Positioning",
    copy: [
      "Commercial suites, flagship retail floors, and mixed-use plots require practical underwriting alongside architectural appeal.",
      "Our E-11/3 desk supports portfolio rebalancing, lease readiness, and exit strategy planning.",
    ],
    points: [
      "Footfall, parking & power-backup evaluation",
      "Rental yield & appreciation benchmarking",
      "Dedicated desk support at IK Tower",
    ],
  },
};

export default function About() {
  const [activeTab, setActiveTab] = useState("advisory");
  const current = PILLARS[activeTab];

  return (
    <div className="tn-public-page tn-about-page">
      <header className="tn-page-banner tn-about-hero">
        <div className="tn-about-hero-media" aria-hidden="true">
          <img
            src={ABOUT_HERO_IMAGE}
            alt=""
            className="tn-about-hero-img"
          />
          <div className="tn-about-hero-overlay" />
        </div>

        <div className="tn-container tn-about-hero-inner">
          <div className="tn-about-hero-copy">
            <span className="tn-section-kicker tn-about-anim-up">
              About Trades Nexus
            </span>
            <h1 className="tn-about-anim-up tn-about-delay-1">
              Refined Real Estate Marketing &amp; Advisory
            </h1>
            <p className="tn-about-anim-up tn-about-delay-2">
              Connecting buyers, investors, and developers with high-value
              properties from our office at IK Tower, E-11/3, Islamabad.
            </p>
          </div>

          <div className="tn-about-hero-glass tn-about-anim-up tn-about-delay-2">
            <span className="tn-about-glass-kicker">Headquarters</span>
            <strong>IK Tower, E-11/3</strong>
            <p>
              Islamabad · Private consultations &amp; launch previews by
              appointment.
            </p>
            <div className="tn-about-glass-links">
              <a href="tel:+923048641786">+92 304 8641786</a>
              <span aria-hidden="true">·</span>
              <a href="mailto:Shahid@tradesnexus.net">
                Shahid@tradesnexus.net
              </a>
            </div>
          </div>
        </div>
      </header>

      <section className="tn-section">
        <div className="tn-container tn-about-grid">
          <div className="tn-about-card">
            <div
              className="tn-about-tabs"
              role="tablist"
              aria-label="Trades Nexus capabilities"
            >
              {Object.entries(PILLARS).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  className={`tn-about-tab ${
                    activeTab === key ? "is-active" : ""
                  }`}
                  onClick={() => setActiveTab(key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <h2>{current.heading}</h2>
            {current.copy.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}

            <ul className="tn-about-points">
              {current.points.map((point) => (
                <li key={point}>
                  <span aria-hidden="true">✦</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="tn-about-actions">
              <Link to="/properties">
                <Button variant="primary">View Properties</Button>
              </Link>
              <Link to="/contact">
                <Button variant="outline">Contact Office</Button>
              </Link>
            </div>
          </div>

          <div className="tn-about-highlights">
            <div className="tn-about-stat">
              <strong>Islamabad</strong>
              <span>Headquartered at IK Tower, E-11/3</span>
            </div>
            <div className="tn-about-stat">
              <strong>Curated Listings</strong>
              <span>Villas, penthouses, commercial &amp; plots</span>
            </div>
            <div className="tn-about-stat">
              <strong>Direct Connect</strong>
              <span>+92 304 8641786 · Shahid@tradesnexus.net</span>
            </div>
          </div>
        </div>
      </section>

      <section className="tn-section tn-section--alt">
        <div className="tn-container">
          <div className="tn-cta-banner">
            <div>
              <span className="tn-section-kicker">Private Desk</span>
              <h2>Ready to Discuss a Property or Launch?</h2>
              <p>
                Schedule a tailored walkthrough or connect with our advisory
                team in E-11/3, Islamabad.
              </p>
            </div>
            <div className="tn-cta-banner-actions">
              <Link to="/properties">
                <Button variant="outline" size="lg">
                  Explore Listings
                </Button>
              </Link>
              <Link to="/contact?tour=private">
                <Button variant="primary" size="lg">
                  Book Private Tour
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
