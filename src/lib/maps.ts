/**
 * Validate that a URL is an http(s) Google Maps link (short or full).
 */
export function isValidGoogleMapsUrl(raw: string): boolean {
  if (!raw) return false;
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (host === "maps.app.goo.gl") {
    return path.length > 1;
  }

  if (host === "goo.gl") {
    return path.startsWith("/maps");
  }

  if (/^(www\.)?maps\.google\.[a-z.]+$/.test(host)) {
    return true;
  }

  if (/^(www\.)?google\.[a-z.]+$/.test(host)) {
    return path.startsWith("/maps");
  }

  return false;
}

export function normalizeMapsUrl(raw: string): string {
  return raw.trim();
}
