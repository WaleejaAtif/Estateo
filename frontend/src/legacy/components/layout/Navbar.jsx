import { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

const DASHBOARD_BY_ROLE = {
  admin: "/admin/dashboard",
  super_admin: "/admin/dashboard",
  seller: "/seller/dashboard",
  buyer: "/buyer/dashboard",
  agent: "/agent/dashboard",
};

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
  const { isAuthenticated, loading: authLoading, user } = useAuth();

  const isContactPage = pathname === "/contact";
  const dashboardPath = DASHBOARD_BY_ROLE[user?.role];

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
          {!authLoading &&
            (isAuthenticated && dashboardPath ? (
              <Link to={dashboardPath} className="tn-nav-auth">
                Back to Dashboard
              </Link>
            ) : !isAuthenticated ? (
              <Link to="/login" className="tn-nav-auth">
                Sign In
              </Link>
            ) : null)}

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
            {!authLoading &&
              (isAuthenticated && dashboardPath ? (
                <Link
                  to={dashboardPath}
                  className="tn-mobile-auth"
                  onClick={closeMenu}
                >
                  Back to Dashboard
                </Link>
              ) : !isAuthenticated ? (
                <Link
                  to="/login"
                  className="tn-mobile-auth"
                  onClick={closeMenu}
                >
                  Sign In
                </Link>
              ) : null)}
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