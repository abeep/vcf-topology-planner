import { apiBaseUrl } from "../../config";

function joinUrl(path: string): string {
  const base = apiBaseUrl.replace(/\/$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = joinUrl(path);
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (e) {
    if (e instanceof TypeError) {
      throw new Error(
        `Cannot reach API at ${url}. Start the backend (e.g. uvicorn on port 8000). In dev, leave VITE_API_BASE_URL unset so requests use the Vite proxy (/api → :8000).`,
      );
    }
    throw e;
  }
  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  if (!res.ok) {
    let message = text || res.statusText || `HTTP ${res.status}`;
    if (text) {
      try {
        const j = JSON.parse(text) as { detail?: unknown };
        if (j.detail !== undefined) {
          message = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
        }
      } catch {
        /* keep combined message */
      }
    }
    throw new Error(message);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}
