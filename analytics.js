"use strict";

(() => {
  const allowedHosts = new Set(["escrowless.net", "www.escrowless.net"]);
  const allowedPaths = new Set(["/", "/index.html", "/index"]);
  const previewMeasurementId = String(window.ESCROWLESS_PUBLIC_CONFIG?.analyticsPreviewMeasurementId || "");
  const previewTest = location.hash === "#analytics-test" &&
    /^escrowless-public-demo-live-[a-z0-9-]+\.vercel\.app$/.test(location.hostname) &&
    /^G-[A-Z0-9]+$/.test(previewMeasurementId) && previewMeasurementId !== "G-FKN32WM916";
  if ((!allowedHosts.has(location.hostname) && !previewTest) || !allowedPaths.has(location.pathname)) return;

  let frame;
  let ready = false;
  let pendingLaunch = false;
  let pendingInquiries = 0;
  let frameContext = "landing";
  const referrers = new Map([
    ["google.com", "https://www.google.com/"],
    ["www.google.com", "https://www.google.com/"],
    ["bing.com", "https://www.bing.com/"],
    ["www.bing.com", "https://www.bing.com/"],
    ["duckduckgo.com", "https://duckduckgo.com/"],
    ["www.linkedin.com", "https://www.linkedin.com/"],
    ["linkedin.com", "https://www.linkedin.com/"],
    ["www.facebook.com", "https://www.facebook.com/"],
    ["m.facebook.com", "https://www.facebook.com/"],
    ["facebook.com", "https://www.facebook.com/"],
    ["www.instagram.com", "https://www.instagram.com/"],
    ["instagram.com", "https://www.instagram.com/"],
    ["www.youtube.com", "https://www.youtube.com/"],
    ["youtube.com", "https://www.youtube.com/"],
    ["x.com", "https://x.com/"],
    ["twitter.com", "https://x.com/"],
    ["www.reddit.com", "https://www.reddit.com/"],
    ["reddit.com", "https://www.reddit.com/"],
  ]);

  function safeReferral() {
    try {
      const hostname = new URL(document.referrer).hostname.toLowerCase();
      if (allowedHosts.has(hostname)) return { referrer: "", otherReferral: false };
      const referrer = referrers.get(hostname) || "";
      return { referrer, otherReferral: !referrer };
    } catch {
      return { referrer: "", otherReferral: false };
    }
  }

  function send(type, extra = {}) {
    frame?.contentWindow?.postMessage({ type, ...extra }, location.origin);
  }

  function createFrame(context) {
    if (frame) return;
    frameContext = context;
    frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "Public demo visit measurement";
    frame.referrerPolicy = "no-referrer";
    frame.src = previewTest ? "/analytics-frame.html#analytics-test" : "/analytics-frame.html";
    document.body.appendChild(frame);
  }

  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== frame?.contentWindow || event.data?.type !== "analytics-ready") return;
    ready = true;
    const referral = frameContext === "landing" ? safeReferral() : { referrer: "", otherReferral: false };
    send("analytics-start", {
      ...referral,
      context: frameContext,
      ...(previewTest ? { previewMeasurementId } : {}),
    });
    if (pendingLaunch) {
      pendingLaunch = false;
      send("demo-open");
    }
    while (pendingInquiries > 0) {
      pendingInquiries -= 1;
      send("inquiry");
    }
  });

  createFrame("landing");

  window.EscrowLessAnalytics = Object.freeze({
    demoOpen() {
      if (!frame) return;
      if (ready) send("demo-open");
      else pendingLaunch = true;
    },
    inquiry() {
      try {
        if (!document.querySelector("#contactView")?.classList.contains("active")) return;
        createFrame("contact-success");
        if (ready) send("inquiry");
        else pendingInquiries += 1;
      } catch {
        // Analytics failures must never change contact delivery behavior.
      }
    },
    stop() {
      frame?.remove();
      frame = null;
      ready = false;
      pendingLaunch = false;
      pendingInquiries = 0;
    },
  });
})();
