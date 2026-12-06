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

function previewFrameCount(hostname, hash, measurementId) {
  let count = 0;
  const previewWindow = { ESCROWLESS_PUBLIC_CONFIG: { analyticsPreviewMeasurementId: measurementId }, addEventListener() {} };
  const previewLocation = { hostname, hash, pathname: '/', origin: `https://${hostname}` };
  const doc = { createElement: () => ({}), body: { appendChild() { count += 1; } } };
  vm.runInNewContext(parentSource, { window: previewWindow, location: previewLocation, document: doc, URL, Set, Map });
  return count;
}
assert.equal(previewFrameCount('escrowless-public-demo-live-git-test-escrow-less.vercel.app', ''), 0);
assert.equal(previewFrameCount('escrowless-public-demo-live-git-test-escrow-less.vercel.app', '#analytics-test'), 0);
assert.equal(previewFrameCount('escrowless-public-demo-live-git-test-escrow-less.vercel.app', '#analytics-test', 'G-FKN32WM916'), 0);
assert.equal(previewFrameCount('escrowless-public-demo-live-git-test-escrow-less.vercel.app', '#analytics-test', 'G-TESTPREVIEW'), 1);
assert.equal(previewFrameCount('not-escrowless.vercel.app', '#analytics-test', 'G-TESTPREVIEW'), 0);

function previewFrameTarget(previewMeasurementId) {
  const handlers = {};
  const targetScripts = [];
  const parent = { postMessage() {} };
  const child = { parent, dataLayer: [], addEventListener: (type, fn) => { handlers[type] = fn; } };
  const previewLocation = {
    hostname: 'escrowless-public-demo-live-git-test-escrow-less.vercel.app',
    hash: '#analytics-test',
    origin: 'https://escrowless-public-demo-live-git-test-escrow-less.vercel.app',
  };
  const doc = { createElement: () => ({}), head: { appendChild: (el) => targetScripts.push(el.src) } };
  vm.runInNewContext(childSource, { window: child, location: previewLocation, document: doc, localStorage, Date, Set });
  handlers.message({ origin: previewLocation.origin, source: parent, data: { type: 'analytics-start', context: 'landing', previewMeasurementId } });
  return targetScripts;
}
assert.equal(previewFrameTarget('G-FKN32WM916').length, 0);
assert.equal(previewFrameTarget('').length, 0);
assert.equal(previewFrameTarget('G-TESTPREVIEW')[0], 'https://www.googletagmanager.com/gtag/js?id=G-TESTPREVIEW');

function publicPreviewConfig(environment, previewId) {
  const source = fs.readFileSync(root + 'api/public-config.js', 'utf8');
  const fakeModule = { exports: {} };
  const fakeProcess = { env: { VERCEL_ENV: environment, ANALYTICS_PREVIEW_MEASUREMENT_ID: previewId, NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'test-site-key' } };
  let body = '';
  const res = { setHeader() {}, end(value) { body = value; } };
  vm.runInNewContext(source, { module: fakeModule, process: fakeProcess, Set, JSON });
  fakeModule.exports({ headers: { host: 'escrowless-public-demo-live-git-test-escrow-less.vercel.app' } }, res);
  const fakeWindow = {};
  vm.runInNewContext(body, { window: fakeWindow, Object });
  return fakeWindow.ESCROWLESS_PUBLIC_CONFIG;
}
assert.equal(publicPreviewConfig('preview', 'G-TESTPREVIEW').analyticsPreviewMeasurementId, 'G-TESTPREVIEW');
assert.equal(publicPreviewConfig('preview', 'G-FKN32WM916').analyticsPreviewMeasurementId, null);
assert.equal(publicPreviewConfig('production', 'G-TESTPREVIEW').analyticsPreviewMeasurementId, null);
assert.equal(publicPreviewConfig('preview', 'G-TESTPREVIEW').turnstileSiteKey, null);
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
const pageView = calls.find((x) => x[0] === 'event' && x[1] === 'page_view');
assert.equal(pageView[2].page_location, 'https://escrowless.net/');
assert.equal(pageView[2].page_title, 'EscrowLess public demo');
assert.equal(pageView[2].page_referrer, 'https://www.google.com/');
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

function captureContactEvents() {
  const handlers = {};
  const parent = { postMessage() {} };
  const child = { parent, dataLayer: [], addEventListener: (type, fn) => { handlers[type] = fn; } };
  const doc = { createElement: () => ({}), head: { appendChild() {} } };
  vm.runInNewContext(childSource, { window: child, location, document: doc, localStorage, Date, Set });
  const message = (type) => handlers.message({ origin: location.origin, source: parent, data: { type, context: 'contact-success' } });
  message('analytics-start');
  assert.equal(child.dataLayer.filter((entry) => entry[0] === 'event').length, 0);
  message('demo-open');
  assert.equal(child.dataLayer.filter((entry) => entry[0] === 'event').length, 0);
  message('inquiry');
  return child.dataLayer.filter((entry) => entry[0] === 'event').map((entry) => Array.from(entry));
}
const contactEvents = captureContactEvents();
assert.equal(contactEvents.length, 1);
assert.equal(contactEvents[0][1], 'inquiry');
assert.equal(contactEvents[0][2].page_location, 'https://escrowless.net/contact');
assert.equal(contactEvents[0][2].page_title, 'EscrowLess contact');
parentWindow.EscrowLessAnalytics.demoOpen();
parentWindow.EscrowLessAnalytics.demoOpen();
assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'demo_open').length, 1);
assert.equal(calls.find((x) => x[0] === 'event' && x[1] === 'demo_open')[2].page_location, 'https://escrowless.net/');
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

function testInquiryBoundary() {
  const handlers = {};
  const messages = [];
  const frames = [];
  let contactActive = false;
  const parent = { addEventListener: (type, fn) => { handlers[type] = fn; } };
  const doc = {
    referrer: '',
    querySelector: () => ({ classList: { contains: () => contactActive } }),
    createElement: () => {
      const child = { postMessage: (data) => messages.push(data) };
      const newFrame = { contentWindow: child, remove() {} };
      frames.push(newFrame);
      return newFrame;
    },
    body: { appendChild() {} },
  };
  vm.runInNewContext(parentSource, { window: parent, location, document: doc, URL, Set, Map });
  parent.EscrowLessAnalytics.stop();
  parent.EscrowLessAnalytics.inquiry();
  assert.equal(frames.length, 1);
  contactActive = true;
  parent.EscrowLessAnalytics.inquiry();
  assert.equal(frames.length, 2);
  handlers.message({ origin: location.origin, source: frames[1].contentWindow, data: { type: 'analytics-ready' } });
  assert.equal(messages[0].context, 'contact-success');
  assert.equal(messages[1].type, 'inquiry');
  assert.deepEqual(Object.keys(messages[1]), ['type']);
}
testInquiryBoundary();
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

const indexHtml = fs.readFileSync(root + 'index.html', 'utf8');
const notFoundHtml = fs.readFileSync(root + '404.html', 'utf8');
const vercelConfig = JSON.parse(fs.readFileSync(root + 'vercel.json', 'utf8'));
const headers = vercelConfig.headers[0].headers;
const csp = headers.find((header) => header.key === 'Content-Security-Policy').value;
assert.match(indexHtml, /frame-src 'self'/);
assert.match(csp, /script-src [^;]*https:\/\/www\.googletagmanager\.com/);
assert.match(csp, /connect-src [^;]*https:\/\/\*\.google-analytics\.com/);
assert.match(csp, /frame-ancestors 'self'/);
assert.doesNotMatch(notFoundHtml, /analytics\.js/);

async function testContactOutcome(ok) {
  const start = app.indexOf('async function submitContactMessage() {');
  const end = app.indexOf('\nfunction renderOfferProperty()', start);
  assert(start >= 0 && end > start);
  let inquiries = 0;
  let inquiryArgs = -1;
  const fields = {
    contactName: 'Test', contactEmail: 'visitor@example.test', contactPhone: '',
    contactTopic: 'General', contactMessage: 'Non-sensitive test', contactWebsite: '', contactBotToken: '',
  };
  const elements = { contactConsent: { checked: true }, contactSubmitButton: { disabled: false } };
  const context = {
    getFieldValue: (name) => fields[name],
    turnstileState: { token: '' },
    isLikelyEmail: () => true,
    contactCategories: ['General'],
    CONTACT_MESSAGE_MAX_LENGTH: 10000,
    isTurnstileRequired: () => false,
    getTurnstileSiteKey: () => '',
    $: (selector) => elements[selector.slice(1)] || { value: '' },
    setContactStatus() {},
    showValidation() { throw new Error('Unexpected validation failure'); },
    audit() {},
    resetTurnstileWidget() {},
    window: { EscrowLessAnalytics: { inquiry(...args) { inquiries += 1; inquiryArgs = args.length; } } },
    fetch: async () => ({ ok, json: async () => ({ ok }) }),
  };
  vm.runInNewContext(app.slice(start, end), context);
  await context.submitContactMessage();
  assert.equal(inquiries, ok ? 1 : 0);
  if (ok) assert.equal(inquiryArgs, 0);
}

async function testPreviewContactDisabled() {
  const source = fs.readFileSync(root + 'api/contact.js', 'utf8');
  const fakeModule = { exports: {} };
  const env = new Proxy({ VERCEL_ENV: 'preview' }, {
    get(target, name) {
      if (name !== 'VERCEL_ENV') throw new Error('Preview accessed a protected variable');
      return target[name];
    },
  });
  const fakeProcess = { env };
  const response = { setHeader() {}, end(value) { this.body = JSON.parse(value); } };
  vm.runInNewContext(source, { module: fakeModule, process: fakeProcess, require: () => ({}), Set, Map, JSON });
  await fakeModule.exports({ method: 'POST', headers: {} }, response);
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.ok, false);
}
Promise.all([testContactOutcome(true), testContactOutcome(false), testPreviewContactDisabled()]).then(() => {
  console.log('PASS: session deduplication, referral privacy, tracker removal, and success-only inquiries');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
