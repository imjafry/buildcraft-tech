const WEB_SCHEME = /^https?:\/\//i;

/**
 * Live site URLs come from the CRM project editor, so they arrive untrimmed,
 * sometimes without a scheme, and sometimes not a web address at all.
 * Returns a safe http/https URL or null.
 */
export function liveUrlOrNull(value?: string | null): string | null {
  const raw = String(value ?? "").trim();
  if (!raw || /\s/.test(raw)) return null;
  const declaredScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  if (declaredScheme && !WEB_SCHEME.test(raw)) return null;
  const candidate = WEB_SCHEME.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const host = url.hostname;
    if (!host.includes(".") && host !== "localhost") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Short label for a live URL: host without www, e.g. "buildcraft.tech". */
export function liveUrlLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
