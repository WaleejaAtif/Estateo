import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, RefreshCw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../context/NotificationContext";
import { useAuth } from "../../hooks/useAuth";
import { ListSkeleton } from "../common/Skeleton";

const formatDate = (date) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? ""
    : parsedDate.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      });
};

const PROFILE_BY_ROLE = {
  buyer: "/buyer/profile",
  seller: "/seller/profile",
  agent: "/agent/profile",
  admin: "/admin/profile",
  super_admin: "/admin/profile",
};

const DASHBOARD_BY_ROLE = {
  buyer: "/buyer/dashboard",
  seller: "/seller/dashboard",
  agent: "/agent/dashboard",
  admin: "/admin/dashboard",
  super_admin: "/admin/dashboard",
};

const resolveNotificationTarget = (notification, role) => {
  const type = notification?.type || "system";
  const title = String(notification?.title || "");
  const messageText = String(notification?.message || "");
  const propertyId =
    notification?.relatedProperty?._id || notification?.relatedProperty || null;
  const propertyPath = propertyId ? `/properties/${propertyId}` : "/properties";
  const dashboardPath = DASHBOARD_BY_ROLE[role] || "/";
  const profilePath = PROFILE_BY_ROLE[role] || dashboardPath;

  if (notification?.relatedContact) {
    if (["admin", "super_admin"].includes(role)) return "/admin/contact-messages";
    if (role === "agent") return "/agent/contact-messages";
  }

  const isMessage = /message/i.test(title) || /message/i.test(messageText);
  const isVisit = /visit/i.test(title);
  const isDeal = /deal|offer|terms confirmed/i.test(title);

  if (isMessage) {
    if (role === "agent") return "/agent/messages";
    if (role === "seller") return "/seller/messages";
    if (role === "buyer") return "/buyer/messages";
    return dashboardPath;
  }

  if (type === "inquiry") {
    if (role === "seller") return "/seller/inquiries";
    if (role === "agent") return "/agent/leads";
    if (["admin", "super_admin"].includes(role)) return "/admin/inquiries";
    return "/buyer/inquiries";
  }

  if (type === "review") {
    if (["admin", "super_admin"].includes(role)) return "/admin/reviews";
    if (role === "agent") return "/agent/performance";
    return "/buyer/reviews";
  }

  if (type === "account") return profilePath;

  if (isDeal) {
    if (role === "agent") return "/agent/deals";
    if (["admin", "super_admin"].includes(role)) return "/admin/deal-approvals";
    if (role === "seller") return "/seller/deals";
    return "/buyer/deals";
  }

  if (isVisit) {
    if (role === "agent") return "/agent/visits";
    if (role === "seller") return "/seller/visits";
    if (role === "buyer") return "/buyer/visits";
  }

  if (type === "property") {
    if (role === "seller") return "/seller/properties";
    if (["admin", "super_admin"].includes(role)) return "/admin/properties";
    if (role === "agent") return "/agent/properties";
    return propertyPath;
  }

  return propertyId ? propertyPath : dashboardPath;
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role || "";
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    loading,
    error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    removeNotification,
  } = useNotifications();

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const openNotifications = () => {
    setIsOpen((open) => !open);
    if (!isOpen) fetchNotifications();
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await markAsRead(notification._id);
    }

    setIsOpen(false);
    navigate(resolveNotificationTarget(notification, role));
  };

  return (
    <div className="tn-notification-menu" ref={containerRef}>
      <button
        type="button"
        className="tn-notification-trigger"
        onClick={openNotifications}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="tn-notification-count">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          className="tn-notification-panel"
          aria-label="Your notifications"
        >
          <header className="tn-notification-header">
            <div>
              <h2>Notifications</h2>
              <span>{unreadCount} unread</span>
            </div>
            <div className="tn-notification-header-actions">
              <button
                type="button"
                onClick={fetchNotifications}
                aria-label="Refresh notifications"
                title="Refresh"
              >
                <RefreshCw size={16} />
              </button>
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={unreadCount === 0}
                aria-label="Mark all notifications as read"
                title="Mark all as read"
              >
                <CheckCheck size={17} />
              </button>
            </div>
          </header>

          {error && (
            <p className="tn-notification-error" role="alert">
              {error}
            </p>
          )}

          {loading && notifications.length === 0 ? (
            <ListSkeleton count={4} />
          ) : notifications.length === 0 ? (
            <p className="tn-notification-empty">You have no notifications yet.</p>
          ) : (
            <div className="tn-notification-list">
              {notifications.map((notification) => (
                <article
                  className={`tn-notification-item ${
                    notification.isRead ? "" : "is-unread"
                  }`}
                  key={notification._id}
                >
                  <button
                    type="button"
                    className="tn-notification-content"
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <span className="tn-notification-title">
                      {notification.title}
                    </span>
                    <span className="tn-notification-message">
                      {notification.message}
                    </span>
                    <time dateTime={notification.createdAt}>
                      {formatDate(notification.createdAt)}
                    </time>
                  </button>
                  <button
                    type="button"
                    className="tn-notification-delete"
                    onClick={() => removeNotification(notification._id)}
                    aria-label={`Delete notification: ${notification.title}`}
                    title="Delete notification"
                  >
                    <Trash2 size={15} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
