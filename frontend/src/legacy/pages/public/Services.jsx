import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/common/Button";
import { GridSkeleton } from "../../components/common/Skeleton";
import api from "../../services/api";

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

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/content/services")
      .then((response) => {
        if (!response?.success || !Array.isArray(response.services)) {
          throw new Error(response?.message || "Unable to load services.");
        }
        if (active) setServices(response.services);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error?.data?.message || error?.message || "Unable to load services."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
            {loading ? (
              <GridSkeleton bare count={6} />
            ) : loadError ? (
              <p role="alert">{loadError}</p>
            ) : services.map((service, idx) => (
              <article
                key={service._id || service.slug}
                className="tn-service-card tn-srv-anim-up"
                style={{ animationDelay: `${0.08 * (idx + 1)}s` }}
              >
                <div className="tn-service-card-top">
                  <span className="tn-service-tag">{service.tag || `0${idx + 1} · Advisory`}</span>
                  {service.image ? (
                    <img
                      src={service.image}
                      alt=""
                      className="tn-service-index"
                      style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 8 }}
                    />
                  ) : (
                    <span className="tn-service-index">Advisory</span>
                  )}
                </div>

                <h2>{service.title}</h2>
                <p>{service.description}</p>

                <ul className="tn-service-list">
                  {(service.deliverables || []).map((item) => (
                    <li key={item}>
                      <span className="tn-feature-bullet" aria-hidden="true">
                        ✦
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="tn-service-footer">
                  <Link to={service.ctaTo || "/contact"} className="tn-service-cta-link">
                    <Button variant="outline" size="sm">
                      {service.ctaLabel || "Request Consultation"}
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
