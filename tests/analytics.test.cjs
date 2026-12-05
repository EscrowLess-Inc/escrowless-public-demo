const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = require('node:path').resolve(__dirname, '..') + '/';
const childSource = fs.readFileSync(root + 'analytics-frame.js', 'utf8');
const parentSource = fs.readFileSync(root + 'analytics.js', 'utf8');
const childListeners = {};
const parentListeners = {};
const childWindow = { dataLayer: [], addEventListener: (type, fn) => { childListeners[type] = fn; } };
const parentWindow = { addEventListener: (type, fn) => { parentListeners[type] = fn; } };
const location = { hostname: 'escrowless.net', pathname: '/', origin: 'https://escrowless.net' };
const scripts = [];
const store = new Map();
const localStorage = { getItem: (key) => store.get(key) || null, setItem: (key, value) => store.set(key, value) };
let iframe;
let removed = false;
let started = false;
let currentSession = 123456;
function processQueue() {
  while (childWindow.dataLayer.length) {
    const args = childWindow.dataLayer.shift();
    if (args[0] === 'get' && args[2] === 'session_id') args[3](currentSession);
    else calls.push(Array.from(args));
  }
}
const calls = [];
const parentDocument = {
  referrer: 'https://www.google.com/search?q=PRIVATE_FORM_DATA',
  createElement: () => (iframe = { contentWindow: childWindow, remove: () => { removed = true; } }),
  body: { appendChild: () => {} },
};
const childDocument = { createElement: () => ({}), head: { appendChild: (el) => { scripts.push(el.src); } } };
parentWindow.postMessage = (data, origin) => parentListeners.message({ origin, source: childWindow, data });
childWindow.postMessage = (data, origin) => {
  childListeners.message({ origin, source: parentWindow, data });
  if (started) processQueue();
};
childWindow.parent = parentWindow;
vm.runInNewContext(parentSource, { window: parentWindow, location, document: parentDocument, URL, Set, Map });
vm.runInNewContext(childSource, { window: childWindow, location, document: childDocument, localStorage, Date, Set });
started = true;
processQueue();
assert.equal(scripts.length, 1);
assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'page_view').length, 1);
const config = calls.find((x) => x[0] === 'config')[2];
assert.equal(config.page_location, 'https://escrowless.net/');
assert.equal(config.page_title, 'EscrowLess public demo');
assert.equal(config.page_referrer, 'https://www.google.com/');
assert.equal(JSON.stringify(calls).includes('PRIVATE_FORM_DATA'), false);

function captureReferral(referrer) {
  const listeners = {};
  const messages = [];
  const isolatedChild = { postMessage: (data) => messages.push(data) };
  const isolatedWindow = { addEventListener: (type, fn) => { listeners[type] = fn; } };
  const isolatedDocument = {
    referrer,
    createElement: () => ({ contentWindow: isolatedChild }),
    body: { appendChild() {} },
  };
  vm.runInNewContext(parentSource, { window: isolatedWindow, location, document: isolatedDocument, URL, Set, Map });
  listeners.message({ origin: location.origin, source: isolatedChild, data: { type: 'analytics-ready' } });
  return messages[0];
}
const unknownReferral = captureReferral('https://private-name.example/search?email=private@example.test');
assert.equal(unknownReferral.referrer, '');
assert.equal(unknownReferral.otherReferral, true);
assert.equal(JSON.stringify(unknownReferral).includes('private'), false);
assert.equal(captureReferral('').otherReferral, false);
assert.equal(captureReferral('https://www.escrowless.net/anything').otherReferral, false);

function captureConfig(startMessage) {
  const handlers = {};
  const parent = { postMessage() {} };
  const child = { parent, dataLayer: [], addEventListener: (type, fn) => { handlers[type] = fn; } };
  const doc = { createElement: () => ({}), head: { appendChild() {} } };
  vm.runInNewContext(childSource, { window: child, location, document: doc, localStorage, Date, Set });
  handlers.message({ origin: location.origin, source: parent, data: startMessage });
  return Array.from(child.dataLayer.find((entry) => entry[0] === 'config'))[2];
}
const groupedConfig = captureConfig(unknownReferral);
assert.equal(groupedConfig.campaign_source, 'other_referral');
assert.equal(groupedConfig.campaign_medium, 'referral');
assert.equal(JSON.stringify(groupedConfig).includes('private'), false);
parentWindow.EscrowLessAnalytics.demoOpen();
parentWindow.EscrowLessAnalytics.demoOpen();
assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'demo_open').length, 1);
currentSession = 123457;
parentWindow.EscrowLessAnalytics.demoOpen();
assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'demo_open').length, 2);
childListeners.message({ origin: 'https://untrusted.example', source: parentWindow, data: { type: 'demo-open' } });
processQueue();
assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'demo_open').length, 2);
parentWindow.EscrowLessAnalytics.stop();
parentWindow.EscrowLessAnalytics.demoOpen();
assert.equal(removed, true);
assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'demo_open').length, 2);
const app = fs.readFileSync(root + 'app.js', 'utf8');
assert.match(app, /if \(name !== "home"\) window\.EscrowLessAnalytics\?\.stop\(\)/);
assert.match(app, /function openAgreement[\s\S]{0,150}EscrowLessAnalytics\?\.stop\(\)/);
assert.match(app, /action === "close-disclosure"[\s\S]{0,100}demoOpen\(\)/);
const demoConfig = fs.readFileSync(root + 'demo-config.js', 'utf8');
const safety = fs.readFileSync(root + 'demo-safety.js', 'utf8');
assert.match(demoConfig, /analytics: true/);
assert.match(safety, /allowedBrowserFeatures = new Set\(\["publicContactForm", "analytics"\]\)/);

function testSafety(extraEnabled) {
  const sandbox = {
    window: {
      location: { origin: 'https://escrowless.net' },
      fetch: (url) => url,
    },
    navigator: {},
    document: { addEventListener() {} },
    URL,
  };
  vm.runInNewContext(demoConfig, sandbox);
  if (extraEnabled) {
    sandbox.window.ESCROWLESS_CONFIG = {
      ...sandbox.window.ESCROWLESS_CONFIG,
      features: { ...sandbox.window.ESCROWLESS_CONFIG.features, paymentsOrEscrow: true },
    };
  }
  vm.runInNewContext(safety, sandbox);
  return sandbox;
}
const safeSandbox = testSafety(false);
assert.equal(safeSandbox.window.fetch('/api/contact', { method: 'POST' }), '/api/contact');
assert.throws(() => safeSandbox.window.fetch('https://untrusted.example/', { method: 'POST' }), /disabled/);
assert.throws(() => testSafety(true), /safety configuration is invalid/);
console.log('PASS: one landing, one demo_open for two launches, sanitized referral, and tracker removal');
