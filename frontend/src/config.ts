/**
 * API base path or absolute URL.
 * - In dev, default is same-origin `/api/v1` so Vite can proxy to the backend (works on localhost:any port and LAN IP).
 * - Set `VITE_API_BASE_URL` to override (e.g. production backend URL).
 */
export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? "/api/v1" : "http://localhost:8000/api/v1");
