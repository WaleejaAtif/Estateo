import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

const MENU_BY_ROLE = {
  buyer: [
    { label: "Dashboard", to: "/buyer/dashboard" },
    { label: "Saved Favorites", to: "/buyer/favorites" },
    { label: "My Inquiries", to: "/buyer/inquiries" },
    { label: "My Visits", to: "/buyer/visits" },
    { label: "My Deals", to: "/buyer/deals" },
    { label: "My Payments", to: "/buyer/payments" },
    { label: "Payment Management", to: "/buyer/payment-management" },
    { label: "Messages", to: "/buyer/messages" },
    { label: "Preferences", to: "/buyer/preferences" },
    { label: "My Reviews", to: "/buyer/reviews" },
    { label: "Profile", to: "/buyer/profile" },
  ],
  seller: [
    { label: "Dashboard", to: "/seller/dashboard" },
    { label: "My Properties", to: "/seller/properties" },
    { label: "My Agents", to: "/seller/agents" },
    { label: "Add Property", to: "/seller/add-property" },
    { label: "Messages", to: "/seller/messages" },
    { label: "Client Inquiries", to: "/seller/inquiries" },
    { label: "Property Visits", to: "/seller/visits" },
    { label: "My Deals", to: "/seller/deals" },
    { label: "Payments", to: "/seller/payments" },
    { label: "Payment Management", to: "/seller/payment-management" },
    { label: "Profile", to: "/seller/profile" },
    { label: "Settings", to: "/seller/settings" },
  ],
  agent: [
    { label: "Dashboard", to: "/agent/dashboard" },
    { label: "My Properties", to: "/agent/properties" },
    { label: "Leads", to: "/agent/leads" },
    { label: "Contact Messages", to: "/agent/contact-messages" },
    { label: "Property Visits", to: "/agent/visits" },
    { label: "Deals", to: "/agent/deals" },
    { label: "Payments", to: "/agent/payments" },
    { label: "Payment Management", to: "/agent/payment-management" },
    { label: "Messages", to: "/agent/messages" },
    { label: "Dy Performance", to: "/agent/performance" },
    { label: "Profile", to: "/agent/profile" },
  ],
  admin: [
    { label: "Overview", to: "/admin/dashboard" },
    { label: "Pending Approvals", to: "/admin/pending-properties" },
    { label: "Manage Properties", to: "/admin/properties" },
    { label: "Manage Users", to: "/admin/users" },
    { label: "Manage Agents", to: "/admin/agents" },
    { label: "Agent Assignments", to: "/admin/agent-assignments" },
    { label: "Inquiries", to: "/admin/inquiries" },
    { label: "Contact Messages", to: "/admin/contact-messages" },
    { label: "Reviews", to: "/admin/reviews" },
    { label: "Agent Reviews", to: "/admin/agent-reviews" },
    { label: "Deals", to: "/admin/deals" },
    { label: "Deal Approvals", to: "/admin/deal-approvals" },
    { label: "Payments", to: "/admin/payments" },
    { label: "Payment Management", to: "/admin/payment-management" },
    { label: "Reports", to: "/admin/reports" },
    { label: "Admin Profile", to: "/admin/profile" },
  ],
  super_admin: [
    { label: "Overview", to: "/admin/dashboard" },
    { label: "Pending Approvals", to: "/admin/pending-properties" },
    { label: "Manage Properties", to: "/admin/properties" },
    { label: "Manage Users", to: "/admin/users" },
    { label: "Manage Agents", to: "/admin/agents" },
    { label: "Manage Admins", to: "/admin/admins" },
    { label: "Agent Assignments", to: "/admin/agent-assignments" },
    { label: "Inquiries", to: "/admin/inquiries" },
    { label: "Contact Messages", to: "/admin/contact-messages" },
    { label: "Reviews", to: "/admin/reviews" },
    { label: "Agent Reviews", to: "/admin/agent-reviews" },
    { label: "Deals", to: "/admin/deals" },
    { label: "Deal Approvals", to: "/admin/deal-approvals" },
    { label: "Payments", to: "/admin/payments" },
    { label: "Payment Management", to: "/admin/payment-management" },
    { label: "Manage Blogs", to: "/admin/blogs" },
    { label: "Manage Services", to: "/admin/services" },
    { label: "Reports", to: "/admin/reports" },
    { label: "Admin Profile", to: "/admin/profile" },
  ],
};

export default function Sidebar({ role = "buyer", user, isOpen, onClose }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const normalizedRole = role.toLowerCase();
  const links = MENU_BY_ROLE[normalizedRole] || MENU_BY_ROLE.buyer;

  const handleLogout = async () => {
    if (onClose) onClose();
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {isOpen && <div className="tn-sidebar-backdrop" onClick={onClose} />}

      <aside className={`tn-sidebar ${isOpen ? "is-open" : ""}`}>
        <div className="tn-sidebar-header">
          <Link to="/" className="tn-sidebar-brand" onClick={onClose}>
            <span className="tn-brand-name">TN Marketing</span>
            <span className="tn-brand-tagline">Powered by Trades Nexus</span>
          </Link>
        </div>

        <div className="tn-sidebar-user">
          <div className="tn-sidebar-avatar">
            {(user?.name || "TN").slice(0, 2).toUpperCase()}
          </div>
          <div className="tn-sidebar-user-info">
            <p className="tn-sidebar-user-name">{user?.name || "Member"}</p>
            <span className="tn-sidebar-user-role">{normalizedRole}</span>
          </div>
        </div>

        <nav className="tn-sidebar-nav" aria-label="Dashboard Navigation">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `tn-sidebar-link ${isActive ? "active" : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="tn-sidebar-footer">
          <Link to="/properties" className="tn-sidebar-secondary" onClick={onClose}>
            Browse Listings
          </Link>
          <button
            type="button"
            className="tn-sidebar-logout"
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}