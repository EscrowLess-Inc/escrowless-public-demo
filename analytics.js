"use strict";

(() => {
  const allowedHosts = new Set(["escrowless.net", "www.escrowless.net"]);
  const allowedPaths = new Set(["/", "/index.html", "/index"]);
  if (!allowedHosts.has(location.hostname) || !allowedPaths.has(location.pathname)) return;

  let frame;
  let ready = false;
  let pendingLaunch = false;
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
  ]);

  function safeReferrer() {
    try {
      return referrers.get(new URL(document.referrer).hostname.toLowerCase()) || "";
    } catch {
      return "";
    }
  }

  function send(type, extra = {}) {
    frame?.contentWindow?.postMessage({ type, ...extra }, location.origin);
  }

  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== frame?.contentWindow || event.data?.type !== "analytics-ready") return;
    ready = true;
    send("analytics-start", { referrer: safeReferrer() });
    if (pendingLaunch) {
      pendingLaunch = false;
      send("demo-open");
    }
  });

  frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Public demo visit measurement";
  frame.referrerPolicy = "no-referrer";
  frame.src = "/analytics-frame.html";
  document.body.appendChild(frame);

  window.EscrowLessAnalytics = Object.freeze({
    demoOpen() {
      if (!frame) return;
      if (ready) send("demo-open");
      else pendingLaunch = true;
    },
    stop() {
      frame?.remove();
      frame = null;
      ready = false;
      pendingLaunch = false;
    },
  });
})();
