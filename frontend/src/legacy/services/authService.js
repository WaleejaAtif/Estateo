
import api, {
  setStoredUser,
  clearAuthSession,
  getStoredUser,
} from "./api";

// Backend response normalizer.
function extractUser(response) {
  return (
    response?.user ||
    response?.data?.user ||
    null
  );
}

export const authService = {
  async login(credentials) {
    const response = await api.post(
      "/auth/login",
      credentials,
      { skipAuth: true }
    );

    const user = extractUser(response);

    if (user) {
      setStoredUser(user);
    }

    return {
      user,
      raw: response,
    };
  },

  async register(payload) {
    const response = await api.post(
      "/auth/register",
      payload,
      { skipAuth: true }
    );

    const user = extractUser(response);

    if (user) {
      setStoredUser(user);
    }

    return {
      user,
      raw: response,
    };
  },

  async getMe() {
    const response = await api.get("/auth/me");

    const user = extractUser(response);

    if (user) {
      setStoredUser(user);
    }

    return user;
  },

  touchSession() {
    return api.post("/auth/activity", {});
  },

  async logout() {
    try {
      return await api.post(
        "/auth/logout",
        {},
        { skipAuth: true }
      );
    } finally {
      clearAuthSession();
    }
  },

  async updateProfile(profileData) {
    const response = await api.put(
      "/users/profile",
      profileData
    );

    const user = extractUser(response);

    if (user) {
      setStoredUser(user);
    }

    return user;
  },

  async forgotPassword(email) {
    return api.post(
      "/auth/forgot-password",
      { email },
      { skipAuth: true }
    );
  },

  async resetPassword(payload) {
    return api.post(
      "/auth/reset-password",
      payload,
      { skipAuth: true }
    );
  },

  async changePassword(passwordData) {
    return api.patch(
      "/users/change-password",
      passwordData
    );
  },

  getCurrentUser() {
    return getStoredUser();
  },

  // Cached user is only a UI hint.
  // The server must verify authentication through /auth/me.
  isAuthenticated() {
    return Boolean(getStoredUser());
  },
};

export default authService;
