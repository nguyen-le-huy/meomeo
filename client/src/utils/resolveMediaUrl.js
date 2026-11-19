/**
 * Resolve a media URL that may be a relative /api/... path or an absolute URL.
 *
 * Uploaded audio/video files are stored with a path like:
 *   /api/videos/<id>/stream
 *
 * When the frontend and backend run on different ports (e.g. :5173 vs :5050)
 * the browser can't reach /api/... directly — we need to prepend the API base.
 *
 * R2 / Cloudinary / YouTube URLs are already absolute and pass through unchanged.
 */
import { AUTH_STORAGE_KEY } from "../features/auth/stores/authStore.js";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5050/api")
  // strip trailing /api so we can prepend full /api/... paths
  .replace(/\/api$/, "");

function getAccessToken() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw)?.token || "" : "";
  } catch {
    return "";
  }
}

function appendAccessToken(url) {
  const token = getAccessToken();
  if (!token || url.includes("accessToken=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}accessToken=${encodeURIComponent(token)}`;
}

export function resolveMediaUrl(url) {
  if (!url) return url;
  // Already absolute (http/https/blob/data)
  if (/^https?:\/\/|^blob:|^data:/.test(url)) {
    if (API_BASE && url.startsWith(`${API_BASE}/api/`)) {
      return appendAccessToken(url);
    }
    return url;
  }
  // Relative /api/... path → prepend server origin and attach token for protected streams
  if (url.startsWith("/api/")) return appendAccessToken(`${API_BASE}${url}`);
  // Relative path starting with / — same origin
  return url;
}
