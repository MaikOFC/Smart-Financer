/**
 * Normalizes and validates optional HTTP/HTTPS URLs for Planning & Goals items.
 * Returns "" when empty or invalid/unsafe (e.g. javascript:, data:).
 */
export function normalizeSafeHttpUrl(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";

  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    if (!parsed.hostname || (!parsed.hostname.includes(".") && parsed.hostname !== "localhost")) {
      return "";
    }
    // Encode square brackets so [link:...] note serialization never breaks
    return parsed.toString().replace(/\[/g, "%5B").replace(/\]/g, "%5D");
  } catch {
    return "";
  }
}

export function formatUrlDisplayHost(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return urlStr;
  }
}
