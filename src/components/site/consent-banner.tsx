import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { applyConsent, CONSENT_EVENT, readConsent } from "@/lib/consent";

export function reopenConsent() {
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function ConsentBanner() {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const saved = readConsent();
    if (saved) applyConsent(saved);
    else setOpen(true);
    const reopen = () => {
      const current = readConsent();
      setAnalytics(current?.analytics ?? false);
      setMarketing(current?.marketing ?? false);
      setCustom(true);
      setOpen(true);
    };
    window.addEventListener(CONSENT_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_EVENT, reopen);
  }, []);
  const decide = (a: boolean, m: boolean) => {
    applyConsent({
      necessary: true,
      analytics: a,
      marketing: m,
      decidedAt: new Date().toISOString(),
    });
    setOpen(false);
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.section
          className="consent-banner"
          role="dialog"
          aria-labelledby="consent-title"
          aria-describedby="consent-copy"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 id="consent-title">Cookies and privacy</h2>
          <p id="consent-copy">
            We use necessary storage to run this site, and — only with your permission — analytics
            and marketing cookies to improve it. Read our <Link to="/privacy">privacy policy</Link>.
          </p>
          {custom && (
            <div className="consent-options">
              <label>
                <input type="checkbox" checked disabled />
                <span>
                  <strong>Necessary</strong> — keeps the site and your choices working.
                </span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                />
                <span>
                  <strong>Analytics</strong> — anonymous usage statistics.
                </span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                />
                <span>
                  <strong>Marketing</strong> — measuring advertising.
                </span>
              </label>
            </div>
          )}
          <div className="consent-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => decide(true, true)}
            >
              Accept all
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => decide(false, false)}
            >
              Reject optional
            </button>
            {custom ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => decide(analytics, marketing)}
              >
                Save choices
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => setCustom(true)}
              >
                Choose
              </button>
            )}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
