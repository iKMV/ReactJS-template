type JwtPayload = {
  sub?: string;
  username?: string;
  displayName?: string | null;
  full_name?: string | null;
  email?: string | null;
  groups?: string[];
  system_id?: string;
  user_level_name?: string | null;
  exp?: number;
};

const TOKEN_KEY = "auth_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function base64UrlDecode(input: string) {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4;
  const padded = pad ? base64 + "=".repeat(4 - pad) : base64;
  return atob(padded);
}

export function decodeToken(token: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const json = base64UrlDecode(parts[1]);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function getCurrentUser(): JwtPayload | null {
  const token = getToken();
  if (!token) return null;
  const payload = decodeToken(token);
  if (!payload) return null;

  if (payload.exp && Date.now() / 1000 >= payload.exp) {
    clearToken();
    return null;
  }

  return payload;
}

export function isAuthenticated() {
  return !!getCurrentUser();
}
