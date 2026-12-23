import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/admin/login", { replace: true });
    } catch (error) {
      console.error("Admin logout failed:", error);
    }
  };

  const menuItems = [
    { label: "Dashboard", path: "/admin/dashboard", icon: "▦" },
    { label: "Properties", path: "/admin/properties", icon: "⌂" },
    { label: "Users", path: "/admin/users", icon: "♙" },
    { label: "Inquiries", path: "/admin/inquiries", icon: "✉" },
    { label: "Reviews", path: "/admin/reviews", icon: "☆" },
  ];

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <NavLink to="/admin/dashboard" className="admin-brand">
          ESTATEO<span>.</span>
          <small>ADMINISTRATION</small>
        </NavLink>

        <div className="admin-menu-label">MAIN MENU</div>

        <nav className="admin-navigation">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `admin-nav-link ${isActive ? "active" : ""}`
              }
            >
              <span className="admin-nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-user-info">
            <div className="admin-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "A"}
            </div>
            <div>
              <strong>{user?.name || "Administrator"}</strong>
              <small>Administrator</small>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={handleLogout}
          >
            ↪ Sign Out
          </button>

          <NavLink to="/" className="admin-back-link">
            ← Back to Website
          </NavLink>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-topbar-label">ESTATEO MANAGEMENT</span>
            <h2>Admin Panel</h2>
          </div>
          <span className="admin-status">● System Dashboard</span>
        </header>

        <section className="admin-content">
          <Outlet />
        </section>
      </main>
    </div>
  );
}
