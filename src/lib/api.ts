// src/lib/api.ts
// Token stored exclusively in JS memory (never localStorage/sessionStorage per security rules)
let memoryToken: string | null = null;
let memorySessionNonce: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setSessionNonce(nonce: string | null) {
  memorySessionNonce = nonce;
}

export function getSessionNonce(): string | null {
  return memorySessionNonce;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (memoryToken) {
    headers.set("Authorization", `Bearer ${memoryToken}`);
  }
  if (memorySessionNonce) {
    headers.set("X-Session-Nonce", memorySessionNonce);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errMsg = `Permintaan gagal (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string; code?: string };
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(errMsg);
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export function createProctorWebSocket(params: { examId?: number; sessionId?: number }): WebSocket | null {
  if (!memoryToken) return null;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const qs = new URLSearchParams({ token: memoryToken });
  if (params.examId) qs.set("examId", String(params.examId));
  if (params.sessionId) qs.set("sessionId", String(params.sessionId));
  return new WebSocket(`${proto}//${window.location.host}/ws?${qs.toString()}`);
}
