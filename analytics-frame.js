"use strict";

(() => {
  const previewTest = location.hash === "#analytics-test" &&
    /^escrowless-public-demo-live-[a-z0-9-]+\.vercel\.app$/.test(location.hostname);
  if (window.parent === window ||
      (!["escrowless.net", "www.escrowless.net"].includes(location.hostname) && !previewTest)) return;

  const productionMeasurementId = "G-FKN32WM916";
  let measurementId = "";
  const allowedReferrers = new Set([
    "https://www.google.com/", "https://www.bing.com/", "https://duckduckgo.com/",
    "https://www.linkedin.com/", "https://www.facebook.com/", "https://www.instagram.com/",
    "https://www.youtube.com/", "https://x.com/", "https://www.reddit.com/",
  ]);
  let started = false;
  let context = "";
  let pageContext;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };

  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === "analytics-start" && !started) {
      if (!["landing", "contact-success"].includes(event.data.context)) return;
      const previewMeasurementId = String(event.data.previewMeasurementId || "");
      if (previewTest && (!/^G-[A-Z0-9]+$/.test(previewMeasurementId) ||
          previewMeasurementId === productionMeasurementId)) return;
      measurementId = previewTest ? previewMeasurementId : productionMeasurementId;
      started = true;
      context = event.data.context;
      const referrer = allowedReferrers.has(event.data.referrer) ? event.data.referrer : "";
      pageContext = {
        page_location: context === "landing" ? "https://escrowless.net/" : "https://escrowless.net/contact",
        page_title: context === "landing" ? "EscrowLess public demo" : "EscrowLess contact",
        page_referrer: referrer,
      };
      window.gtag("js", new Date());
      window.gtag("config", measurementId, {
        send_page_view: false,
        ...pageContext,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        ...(previewTest ? { debug_mode: true } : {}),
        ...(event.data.otherReferral === true && !referrer
          ? { campaign_source: "other_referral", campaign_medium: "referral" }
          : {}),
      });
      if (context === "landing") window.gtag("event", "page_view", pageContext);
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);
    }
    if (event.data?.type === "demo-open" && started && context === "landing") {
      window.gtag("get", measurementId, "session_id", (sessionId) => {
        if (!sessionId) return;
        try {
          const key = "escrowless_demo_open_session";
          if (localStorage.getItem(key) === String(sessionId)) return;
          localStorage.setItem(key, String(sessionId));
          window.gtag("event", "demo_open", pageContext);
        } catch {
          // Do not risk counting the same visit twice if storage is unavailable.
        }
      });
    }
    if (event.data?.type === "inquiry" && started && context === "contact-success") {
      window.gtag("event", "inquiry", pageContext);
    }
  });

  window.parent.postMessage({ type: "analytics-ready" }, location.origin);
})();
