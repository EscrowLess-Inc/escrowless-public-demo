"use strict";

(() => {
  if (window.parent === window || !["escrowless.net", "www.escrowless.net"].includes(location.hostname)) return;

  const measurementId = "G-FKN32WM916";
  const allowedReferrers = new Set([
    "https://www.google.com/", "https://www.bing.com/", "https://duckduckgo.com/",
    "https://www.linkedin.com/", "https://www.facebook.com/", "https://www.instagram.com/",
    "https://www.youtube.com/", "https://x.com/", "https://www.reddit.com/",
  ]);
  let started = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };

  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === "analytics-start" && !started) {
      started = true;
      const referrer = allowedReferrers.has(event.data.referrer) ? event.data.referrer : "";
      window.gtag("js", new Date());
      window.gtag("config", measurementId, {
        send_page_view: false,
        page_location: "https://escrowless.net/",
        page_title: "EscrowLess public demo",
        page_referrer: referrer,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        ...(event.data.otherReferral === true && !referrer
          ? { campaign_source: "other_referral", campaign_medium: "referral" }
          : {}),
      });
      window.gtag("event", "page_view");
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);
    }
    if (event.data?.type === "demo-open" && started) {
      window.gtag("get", measurementId, "session_id", (sessionId) => {
        if (!sessionId) return;
        try {
          const key = "escrowless_demo_open_session";
          if (localStorage.getItem(key) === String(sessionId)) return;
          localStorage.setItem(key, String(sessionId));
          window.gtag("event", "demo_open");
        } catch {
          // Do not risk counting the same visit twice if storage is unavailable.
        }
      });
    }
  });

  window.parent.postMessage({ type: "analytics-ready" }, location.origin);
})();
