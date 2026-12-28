
const getEnvValue = (key) => {
  if (
    key === "NEXT_PUBLIC_API_URL" &&
    typeof process !== "undefined" &&
    process.env &&
    process.env.NEXT_PUBLIC_API_URL
  ) {
    return process.env.NEXT_PUBLIC_API_URL;
  }

  const env = typeof import.meta !== "undefined" ? import.meta.env : undefined;
  if (env?.[key]) return env[key];
  if (typeof process !== "undefined" && process.env?.[key]) {
    return process.env[key];
  }
  return "";
};

const configuredApiUrl = (
  getEnvValue("NEXT_PUBLIC_API_URL") || getEnvValue("VITE_API_URL") || ""
).trim();
const DEFAULT_API_URL = import.meta.env?.PROD
  ? "/api"
  : "http://localhost:5000/api";
export const API_BASE_URL = (configuredApiUrl || DEFAULT_API_URL).replace(
  /\/+$/,
  ""
);

const TOKEN_KEY = "tn_auth_token";
const USER_KEY = "tn_auth_user";
export const AUTH_USER_STORAGE_KEY = USER_KEY;
export const SESSION_ACTIVITY_STORAGE_KEY = "tn_auth_last_activity";

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function buildUrl(endpoint, params) {
  const cleanEndpoint = endpoint.startsWith("/")
    ? endpoint
    : `/${endpoint}`;

  const path = `${API_BASE_URL}${cleanEndpoint}`;
  const baseUrl =
    typeof window !== "undefined" ? window.location.origin : "http://localhost";
  const url = new URL(path, baseUrl);

  const queryParams = params?.params || params;

  if (queryParams && typeof queryParams === "object") {
    Object.entries(queryParams).forEach(([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ""
      ) {
        url.searchParams.set(key, String(value).trim());
      }
    });
  }

  return url.toString();
}

export async function apiRequest(endpoint, options = {}) {
  const {
    method = "GET",
    body,
    params,
    headers: customHeaders = {},
    skipAuth = false,
  } = options;

  const url = buildUrl(endpoint, params);

  console.log("ESTATEO API REQUEST:", method, url);

  const headers = {
    Accept: "application/json",
    ...customHeaders,
  };

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (
    !isFormData &&
    body !== undefined &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const token = getAuthToken();

  if (!skipAuth && token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    credentials: "include",
    body:
      body === undefined
        ? undefined
        : isFormData
          ? body
          : typeof body === "string"
            ? body
            : JSON.stringify(body),
  });

  let data = null;
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  } else {
    const responseText = await response.text().catch(() => "");
    data = responseText ? { message: responseText } : null;
  }

  console.log("ESTATEO API RESPONSE:", response.status, data);

  if (!response.ok) {
    if (response.status === 401 && !skipAuth) {
      clearAuthSession();
      if (endpoint !== "/auth/me" && typeof window !== "undefined") {
        window.dispatchEvent(new Event("auth:session-expired"));
      }
    }

    const error = new Error(
      data?.message ||
      data?.error ||
      `Request failed with status ${response.status}`
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}

const api = {
  get: (endpoint, params = {}, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "GET",
      params,
    }),

  post: (endpoint, body, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "POST",
      body,
    }),

  put: (endpoint, body, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "PUT",
      body,
    }),

  patch: (endpoint, body, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "PATCH",
      body,
    }),

  delete: (endpoint, options = {}) =>
    apiRequest(endpoint, {
      ...options,
      method: "DELETE",
    }),
};

export default api;
