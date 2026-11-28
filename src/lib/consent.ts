export interface ConsentChoice {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  decidedAt: string;
}
export const CONSENT_KEY = "buildcraft-consent-v1";
export const CONSENT_EVENT = "buildcraft:consent-open";

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

export function readConsent(): ConsentChoice | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    return raw ? (JSON.parse(raw) as ConsentChoice) : null;
  } catch {
    return null;
  }
}

/** Google Consent Mode v2 update + lazy GA4 load only after analytics consent. */
export function applyConsent(choice: ConsentChoice) {
  window.localStorage.setItem(CONSENT_KEY, JSON.stringify(choice));
  window.dataLayer = window.dataLayer ?? [];
  const gtag: Gtag =
    window.gtag ??
    function (...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  window.gtag = gtag;
  gtag("consent", "update", {
    analytics_storage: choice.analytics ? "granted" : "denied",
    ad_storage: choice.marketing ? "granted" : "denied",
    ad_user_data: choice.marketing ? "granted" : "denied",
    ad_personalization: choice.marketing ? "granted" : "denied",
  });
  const id = import.meta.env["VITE_GA_MEASUREMENT_ID"] as string | undefined;
  if (choice.analytics && id && !document.getElementById("ga4-script")) {
    const script = document.createElement("script");
    script.id = "ga4-script";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
    gtag("js", new Date());
    gtag("config", id, { anonymize_ip: true });
  }
}

/**
 * Sends a GA4 event through gtag. Events only leave the browser once the visitor has granted
 * analytics consent (GA4 is loaded only then); before that they queue in the dataLayer.
 * Never pass personal data (names, emails, messages) as parameters.
 */
export function trackEvent(name: string, params: Record<string, string | number> = {}) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}
