import { Link } from "react-router-dom";

const SOCIAL_LINKS = [
  { label: "Facebook", href: "https://facebook.com" },
  { label: "Instagram", href: "https://instagram.com" },
  { label: "LinkedIn", href: "https://linkedin.com" },
  { label: "YouTube", href: "https://youtube.com" },
];

export default function Footer() {
  return (
    <footer className="tn-footer">
      <div className="tn-footer-inner">
        <div className="tn-footer-col tn-footer-brand-col">
          <Link to="/" className="tn-brand tn-footer-brand-lockup">
            <span className="tn-brand-monogram">TN</span>
            <span className="tn-brand-divider" aria-hidden="true" />
            <div className="tn-brand-text">
              <span className="tn-brand-name">TN Marketing</span>
              <span className="tn-brand-tagline">Powered by Trades Nexus</span>
            </div>
          </Link>

          <ul className="tn-footer-info-list">
            <li>IK Tower, E-11/3, Islamabad, Pakistan</li>
            <li>
              <a href="mailto:Shahid@tradesnexus.net">Shahid@tradesnexus.net</a>
            </li>
            <li>
              <a href="tel:+923048641786">+92 304 8641786</a>
            </li>
          </ul>

          <div className="tn-footer-socials" aria-label="Social Media">
            {SOCIAL_LINKS.map((social, index) => (
              <span key={social.label} className="tn-social-item">
                <a href={social.href} target="_blank" rel="noopener noreferrer">
                  {social.label}
                </a>
                {index < SOCIAL_LINKS.length - 1 && (
                  <span className="tn-social-sep">|</span>
                )}
              </span>
            ))}
          </div>
        </div>

        <div className="tn-footer-col">
          <h4>Marketing &amp; Listings</h4>
          <ul>
            <li><Link to="/properties">Signature Properties</Link></li>
            <li><Link to="/services">Project Launches</Link></li>
            <li><Link to="/services">Property Branding</Link></li>
            <li><Link to="/agents">Our Agents</Link></li>
            <li><Link to="/blog">Market Insights</Link></li>
          </ul>
        </div>

        <div className="tn-footer-col">
          <h4>Direct Connect</h4>
          <ul>
            <li>
              <a
                href="https://wa.me/923048641786"
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp Us (+92 304 8641786)
              </a>
            </li>
            <li>
              <a href="tel:+923048641786">Call Now</a>
            </li>
            <li>
              <a href="mailto:Shahid@tradesnexus.net">
                Email Us (Shahid@tradesnexus.net)
              </a>
            </li>
            <li>
              <a
                href="https://www.google.com/maps/search/?api=1&query=IK+Tower+E-11%2F3+Islamabad+Pakistan"
                target="_blank"
                rel="noopener noreferrer"
              >
                Get Directions
              </a>
            </li>
          </ul>
        </div>

        <div className="tn-footer-col">
          <h4>Legal</h4>
          <ul>
            <li><Link to="/privacy-policy">Privacy Policy</Link></li>
            <li><Link to="/terms-of-service">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}