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

/**
 * Merges `productUrls` and legacy `productUrl` into a deduplicated, safe HTTP/HTTPS list.
 */
export function getTransactionProductUrls(
  item?: { productUrl?: string | null; productUrls?: string[] | null } | null
): string[] {
  if (!item) return [];
  const rawCandidates: string[] = [];

  if (Array.isArray(item.productUrls)) {
    for (const u of item.productUrls) {
      if (typeof u === "string" && u.trim()) {
        rawCandidates.push(u);
      }
    }
  }
  if (typeof item.productUrl === "string" && item.productUrl.trim()) {
    rawCandidates.push(item.productUrl);
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawCandidates) {
    const safe = normalizeSafeHttpUrl(raw);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      result.push(safe);
    }
  }
  return result;
}
