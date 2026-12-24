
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
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());

  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  // Verify the actual backend cookie session.
  const refreshUser = useCallback(async () => {
    setLoading(true);

    try {
      const currentUser = await authService.getMe();

      if (!currentUser) {
        throw new Error("Unable to verify user session.");
      }

      setStoredUser(currentUser);
      setUser(currentUser);
      setIsAuthenticated(true);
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

      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Check session when application starts.
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);
      setLoading(false);
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, []);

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
    } catch (err) {
      setError(err?.message || "Server logout could not be confirmed.");
    } finally {
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);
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
