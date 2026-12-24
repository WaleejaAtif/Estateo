import { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Properties", to: "/properties" },
  { label: "Services", to: "/services" },
  { label: "Agents", to: "/agents" },
  { label: "Blog", to: "/blog" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const isContactPage = pathname === "/contact";
  const isAuthenticated = Boolean(localStorage.getItem("tn_token"));

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header
      className={`tn-navbar-wrap ${scrolled ? "is-scrolled" : ""} ${
        isContactPage ? "is-contact" : ""
      }`}
    >
      <nav className="tn-navbar" aria-label="Primary Navigation">
        {/* Brand: TN | TRADES NEXUS */}
        <Link to="/" className="tn-brand" onClick={closeMenu}>
          <span className="tn-brand-monogram">TN</span>
          <span className="tn-brand-divider" aria-hidden="true" />
          <div className="tn-brand-text">
            <span className="tn-brand-name">TN Marketing</span>
            <span className="tn-brand-tagline">Powered by Trades Nexus</span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <ul className="tn-nav-links">
          {NAV_LINKS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `tn-nav-link ${isActive ? "active" : ""}`
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Right Actions */}
        <div className="tn-nav-actions">
          <Link
            to={isAuthenticated ? "/buyer/dashboard" : "/login"}
            className="tn-nav-auth"
          >
            {isAuthenticated ? "Dashboard" : "Sign In"}
          </Link>

          <button
            type="button"
            className="tn-btn-gold"
            onClick={() => navigate("/contact?tour=private")}
          >
            Book Private Tour
          </button>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          className="tn-hamburger"
          aria-label="Toggle Menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="tn-mobile-drawer">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `tn-mobile-link ${isActive ? "active" : ""}`
              }
              onClick={closeMenu}
            >
              {item.label}
            </NavLink>
          ))}
          <div className="tn-mobile-actions">
            <Link
              to={isAuthenticated ? "/buyer/dashboard" : "/login"}
              className="tn-mobile-auth"
              onClick={closeMenu}
            >
              {isAuthenticated ? "Dashboard" : "Sign In"}
            </Link>
            <button
              type="button"
              className="tn-btn-gold full-width"
              onClick={() => {
                closeMenu();
                navigate("/contact?tour=private");
              }}
            >
              Book Private Tour
            </button>
          </div>
        </div>
      )}
    </header>
  );
}