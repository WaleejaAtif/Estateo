import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import notificationService from "../services/notificationService";
import { useAuth } from "./AuthContext";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message, type = "info", duration = 3600) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => dismissToast(id), duration);
      }
      return id;
    },
    [dismissToast]
  );

  const fetchNotifications = useCallback(async () => {
    if (authLoading) return [];
    if (!user) {
      setNotifications([]);
      setError("");
      return [];
    }

    setLoading(true);
    setError("");
    try {
      const response = await notificationService.getAll();
      if (!response?.success || !Array.isArray(response.notifications)) {
        throw new Error(response?.message || "Unable to load notifications.");
      }
      const list = response.notifications;
      setNotifications(list);
      return list;
    } catch (fetchError) {
      setError(
        fetchError?.data?.message ||
          fetchError?.message ||
          "Unable to load notifications."
      );
      return [];
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?._id]);

  useEffect(() => {
    if (authLoading) return undefined;
    fetchNotifications();
    if (!user) return undefined;

    const refreshVisibleNotifications = () => {
      if (document.visibilityState === "visible") fetchNotifications();
    };
    const intervalId = window.setInterval(refreshVisibleNotifications, 30000);
    window.addEventListener("focus", refreshVisibleNotifications);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshVisibleNotifications);
    };
  }, [authLoading, user, fetchNotifications]);

  const markAsRead = useCallback(async (id) => {
    setError("");
    try {
      const response = await notificationService.markAsRead(id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to mark notification as read.");
      }
      setNotifications((previous) =>
        previous.map((notification) =>
          String(notification._id || notification.id) === String(id)
            ? { ...notification, isRead: true }
            : notification
        )
      );
      return true;
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to mark notification as read."
      );
      return false;
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setError("");
    try {
      const response = await notificationService.markAllAsRead();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to mark notifications as read.");
      }
      setNotifications((previous) =>
        previous.map((notification) => ({ ...notification, isRead: true }))
      );
      return true;
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to mark notifications as read."
      );
      return false;
    }
  }, []);

  const removeNotification = useCallback(async (id) => {
    setError("");
    try {
      const response = await notificationService.remove(id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to delete notification.");
      }
      setNotifications((previous) =>
        previous.filter(
          (notification) =>
            String(notification._id || notification.id) !== String(id)
        )
      );
      return true;
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to delete notification."
      );
      return false;
    }
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      error,
      toasts,
      pushToast,
      dismissToast,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
      removeNotification,
    }),
    [
      notifications,
      unreadCount,
      loading,
      error,
      toasts,
      pushToast,
      dismissToast,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
      removeNotification,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="tn-toast-stack" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`tn-toast tn-toast--${toast.type || "info"}`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                className="tn-toast-close"
                onClick={() => dismissToast(toast.id)}
                aria-label="Close notification"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications must be used inside a NotificationProvider."
    );
  }
  return ctx;
}

export default NotificationContext;