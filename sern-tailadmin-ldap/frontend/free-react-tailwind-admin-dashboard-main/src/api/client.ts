// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { getToken } from "../auth/token";

type ApiError = {
  message?: string;
};

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();

  const headers = new Headers(init?.headers || undefined);
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as any;

  if (!res.ok) {
    const err: ApiError = data || {};
    throw new Error(err.message || `Request failed (${res.status})`);
  }

  return data as T;
}
