
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";

import authService from "../services/authService";
import {
  getStoredUser,
  clearAuthSession,
  setStoredUser,
  AUTH_USER_STORAGE_KEY,
  SESSION_ACTIVITY_STORAGE_KEY,
} from "../services/api";

const AuthContext = createContext(null);
const SESSION_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const SESSION_SYNC_INTERVAL_MS = 30 * 1000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());

  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);

  // Verify the actual backend cookie session.
  const refreshUser = useCallback(async () => {
    const hadStoredUser = Boolean(getStoredUser());
    setLoading(true);

    try {
      const currentUser = await authService.getMe();

      if (!currentUser) {
        throw new Error("Unable to verify user session.");
      }

      setStoredUser(currentUser);
      setUser(currentUser);
      setIsAuthenticated(true);
      setSessionExpired(false);
      setError("");

      return currentUser;
    } catch (err) {
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);

      setError(
        err?.status === 401
          ? ""
          : err?.message || "Unable to verify your session."
      );
      if (err?.status === 401 && hadStoredUser) {
        setSessionExpired(true);
      }

      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Check session when application starts.
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshUser();
    });

    return () => {
      active = false;
    };
  }, [refreshUser]);

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);
      setLoading(false);
      setSessionExpired(true);
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, []);

  useEffect(() => {
    const handleOtherTabLogout = (event) => {
      if (event.key !== AUTH_USER_STORAGE_KEY || event.newValue !== null) return;
      const lastActivity = Number(localStorage.getItem(SESSION_ACTIVITY_STORAGE_KEY));
      setUser(null);
      setIsAuthenticated(false);
      setLoading(false);
      setSessionExpired(
        Number.isFinite(lastActivity) &&
          lastActivity > 0 &&
          Date.now() - lastActivity >= SESSION_IDLE_TIMEOUT_MS
      );
    };
    window.addEventListener("storage", handleOtherTabLogout);
    return () => window.removeEventListener("storage", handleOtherTabLogout);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let lastActivityAt = Date.now();
    let lastServerSyncAt = 0;
    let serverSyncPending = false;
    let expired = false;
    let timeoutId;

    const readSharedActivity = () => {
      const sharedActivity = Number(localStorage.getItem(SESSION_ACTIVITY_STORAGE_KEY));
      if (Number.isFinite(sharedActivity) && sharedActivity > lastActivityAt) {
        lastActivityAt = sharedActivity;
      }
    };

    const touchServer = async () => {
      const now = Date.now();
      if (
        document.visibilityState === "hidden" ||
        serverSyncPending ||
        now - lastServerSyncAt < SESSION_SYNC_INTERVAL_MS
      ) {
        return;
      }
      serverSyncPending = true;
      try {
        await authService.touchSession();
        lastServerSyncAt = Date.now();
      } catch (sessionError) {
        if (sessionError?.status === 401) {
          window.dispatchEvent(new Event("auth:session-expired"));
        } else {
          console.error("Session activity sync failed:", sessionError?.message || sessionError);
        }
      } finally {
        serverSyncPending = false;
      }
    };

    const expireSession = () => {
      if (expired) return;
      expired = true;
      window.clearTimeout(timeoutId);
      authService.logout().catch((logoutError) => {
        console.error("Expired session revocation failed:", logoutError?.message || logoutError);
      });
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);
      setLoading(false);
      setSessionExpired(true);
    };

    const scheduleExpiry = () => {
      window.clearTimeout(timeoutId);
      readSharedActivity();
      const remaining = lastActivityAt + SESSION_IDLE_TIMEOUT_MS - Date.now();
      if (remaining <= 0) {
        expireSession();
        return;
      }
      timeoutId = window.setTimeout(scheduleExpiry, remaining);
    };

    const recordActivity = () => {
      if (document.visibilityState === "hidden" || expired) return;
      lastActivityAt = Date.now();
      localStorage.setItem(SESSION_ACTIVITY_STORAGE_KEY, String(lastActivityAt));
      scheduleExpiry();
      void touchServer();
    };

    const handleStorage = (event) => {
      if (event.key !== SESSION_ACTIVITY_STORAGE_KEY || !event.newValue) return;
      const sharedActivity = Number(event.newValue);
      if (Number.isFinite(sharedActivity) && sharedActivity > lastActivityAt) {
        lastActivityAt = sharedActivity;
        scheduleExpiry();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      scheduleExpiry();
      if (!expired) recordActivity();
    };

    const activityEvents = ["pointerdown", "keydown", "mousemove", "scroll", "touchstart", "wheel"];
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, recordActivity, { passive: true });
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("storage", handleStorage);

    recordActivity();

    return () => {
      expired = true;
      window.clearTimeout(timeoutId);
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, recordActivity);
      });
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [isAuthenticated]);

  // Login
  const login = useCallback(async (credentials) => {
    setLoading(true);
    setError("");

    try {
      const result = await authService.login(credentials);

      if (!result?.user) {
        throw new Error("Login succeeded but user information was not returned.");
      }

      setUser(result.user);
      setIsAuthenticated(true);
      setSessionExpired(false);

      return result;
    } catch (err) {
      setUser(null);
      setIsAuthenticated(false);

      const message = err?.message || "Unable to sign in.";
      setError(message);

      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Register
  const register = useCallback(async (payload) => {
    setLoading(true);
    setError("");

    try {
      const result = await authService.register(payload);

      if (!result?.user) {
        throw new Error(
          "Registration succeeded but user information was not returned."
        );
      }

      setUser(result.user);
      setIsAuthenticated(true);
      setSessionExpired(false);

      return result;
    } catch (err) {
      setUser(null);
      setIsAuthenticated(false);

      const message =
        err?.message || "Unable to create account.";

      setError(message);

      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Update profile
  const updateProfile = useCallback(async (profileData) => {
    setError("");

    try {
      const updatedUser =
        await authService.updateProfile(profileData);

      if (!updatedUser) {
        throw new Error("Updated user information was not returned.");
      }

      setUser(updatedUser);
      setStoredUser(updatedUser);

      return updatedUser;
    } catch (err) {
      setError(err?.message || "Unable to update profile.");
      throw err;
    }
  }, []);

  // Logout
  const logout = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await authService.logout();
      return true;
    } catch (err) {
      setError(
        err?.message ||
          "The server could not confirm logout. Your local session was cleared."
      );
      return false;
    } finally {
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);
      setSessionExpired(false);
      setLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      token: null,
      role: user?.role || null,
      isAuthenticated,
      loading,
      error,
      sessionExpired,
      setError,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
    }),
    [
      user,
      isAuthenticated,
      loading,
      error,
      sessionExpired,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside an AuthProvider."
    );
  }

  return context;
}

export default AuthContext;
