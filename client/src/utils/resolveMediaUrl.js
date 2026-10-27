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
const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5050/api")
  // strip trailing /api so we can prepend full /api/... paths
  .replace(/\/api$/, "");

export function resolveMediaUrl(url) {
  if (!url) return url;
  // Already absolute (http/https/blob/data)
  if (/^https?:\/\/|^blob:|^data:/.test(url)) return url;
  // Relative /api/... path → prepend server origin
  if (url.startsWith("/api/")) return `${API_BASE}${url}`;
  // Relative path starting with / — same origin
  return url;
}
