import { useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import NotificationBell from "./NotificationBell";
import { useAuth } from "../../hooks/useAuth";

export default function DashboardLayout({ role: propRole }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const routeRole = pathname.split("/")[1];
  const activeRole =
    propRole ||
    user?.role ||
    (["buyer", "seller", "admin", "agent"].includes(routeRole)
      ? routeRole
      : "buyer");

  return (
    <div className="tn-dashboard-layout">
      <Sidebar
        role={activeRole}
        user={user}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="tn-dashboard-main">
        <header className="tn-dashboard-topbar">
          <div className="tn-topbar-left">
            <button
              type="button"
              className="tn-sidebar-toggle"
              aria-label="Open Sidebar"
              onClick={() => setSidebarOpen(true)}
            >
              <span />
              <span />
              <span />
            </button>
            <span className="tn-topbar-title">
              {activeRole.charAt(0).toUpperCase() + activeRole.slice(1)} Workspace
            </span>
          </div>

          <div className="tn-topbar-right">
            <NotificationBell />
            <Link to="/" className="tn-topbar-home-link">
              Back to Website
            </Link>
          </div>
        </header>

        <main className="tn-dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}