export const API_BASE =
  typeof window === "undefined"
    ? process.env.NEXT_PUBLIC_API_URL
      ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1`
      : "http://localhost:4000/api/v1"
    : "/api/v1";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("devi_access_token");
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("devi_access_token", token);
  } else {
    localStorage.removeItem("devi_access_token");
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && token) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      const data = (await refreshRes.json()) as { accessToken: string };
      setStoredToken(data.accessToken);
      headers.set("Authorization", `Bearer ${data.accessToken}`);
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: "include",
      });
    }
  }

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    if (contentType.includes("application/json")) {
      const errBody = await res.json();
      throw new Error(errBody.error || `Request failed (${res.status})`);
    }
    const rawText = await res.text();
    const looksLikeHtml = /<!doctype html|<html/i.test(rawText);
    if (looksLikeHtml) {
      throw new Error(
        `API endpoint unreachable (${res.status}). Please ensure the backend service is deployed and running.`
      );
    }
    throw new Error(rawText.slice(0, 240) || `Request failed (${res.status})`);
  }

  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}
