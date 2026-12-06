# EscrowLess Public Demo

## Public landing analytics

The public landing page uses one Google tag for `G-FKN32WM916`. It sends a
manual page view and a `demo_open` event when the visitor clicks "Enter the
public demo". The event is limited to one per Google Analytics session when a
session ID and browser storage are available. In Google Analytics, compare
sessions containing `demo_open` with all sessions to calculate the demo-open
rate; raw event counts are not a substitute for a session-based report.

The tag runs inside a same-origin frame on the public landing page, and after a
successful contact submission. The frame is removed before the application
opens other views or agreements. The
reported page URL and title are fixed; query strings, form values, transaction
details, property addresses, and agreement contents are not passed to the
frame. Only a small allowlist of major referring sites is passed as a source;
other external sources are grouped as `other_referral` without their URLs.

Disable automatic history-based page views and other Enhanced Measurement
events for this stream before enabling the tag, to avoid duplicate or
unintended events. Also disable user-provided data capabilities in the Google
tag settings and user-provided data collection in the Google Analytics
property. Confirm linked destinations and consent settings before publishing.
An `inquiry` event is sent only after the contact endpoint reports success and
the contact fields are cleared; opening the form or a failed submission does
not generate an `inquiry` event.
Google Analytics uses cookies and may be blocked by browser settings. Before
publishing, verify the actual production deployment, consent requirements and
Google-bound requests in a real browser.

For this preview-only branch, test measurement is disabled unless a separate
test property's public measurement ID is configured as
`ANALYTICS_PREVIEW_MEASUREMENT_ID` in the Preview environment and the preview
URL ends in `#analytics-test`. The production measurement ID is rejected for
preview testing. Do not configure production email or Turnstile credentials
for Preview; real contact delivery must remain disabled there. The preview-only
changes must not be merged into the production analytics branch.

This directory is the isolated, public EscrowLess demonstration environment.
It permits temporary mock edits in browser memory so visitors can explore the
workflow, but contains no backend, database, production Supabase connection,
authentication, account creation, persistent storage, file upload, payment,
escrow, or binding-contract capability. The only live backend capability is the
server-side contact endpoint at `/api/contact`, which sends basic contact-form
messages to `info@escrowless.net` and stores no submissions.

Public deployment: https://escrowless.net

Vercel fallback: https://escrowless-public-demo.vercel.app

Open `index.html` directly in a browser, or serve this folder with any simple static web server.

## Demo paths

### Buyer

1. Choose Buy a Property and save or open a sample home.
2. Start a tour or offer and complete the temporary buyer intake.
3. Review the supplied buyer brokerage agreement and use the nonbinding
   mock-acknowledgment control.
4. Schedule a mock tour or complete the guided offer.
5. Review mock market guidance, live offer-strength scoring, and transparent
   EscrowLess fee estimates based on the tranche model.
6. Negotiate unlimited buyer/seller counteroffers and route agreed terms to
   simulated professional review.
7. Open the populated purchase contract and follow every stakeholder milestone
   through provider task portals, safe mock completion gates, and the
   non-recordable mock deed.

### Seller

1. Choose List a Property.
2. Complete the temporary seller intake.
3. Review the supplied seller brokerage agreement now or continue to the
   simulated broker-review screen and review it later.
4. See the ownership, disclosure, representation, licensing, and broker
   approval gates that prevent listing activation.

Visitors can also save sample homes, view both agreements, explore stakeholder
roles, mock-complete vendor/service-provider tasks, preview listing-price
guidance, and send a basic contact message to EscrowLess. The contact form is
not a secure document portal and must not be used for sensitive financial,
legal, identity, escrow, or transaction information.

The prototype uses sample data and does not contain legally valid forms or live
transaction-provider integrations. The contact form uses email and Turnstile;
Google Analytics measures the landing page.

## Safety model

- `demo-config.js` applies a fail-closed policy for transaction features;
  the live contact form and landing-page analytics are separate exceptions.
- `demo-safety.js` refuses to load if the public-demo environment, mock-only
  policy, disabled feature set, or contact-form exception is changed outside
  the approved shape.
- `sandbox-platform.js` provides mock adapter contracts and a redacted,
  in-memory audit trail without exposing internal configuration controls.
- The Content Security Policy allows same-origin contact requests, Turnstile,
  and the isolated analytics frame and Google endpoints it uses; form actions,
  workers, plugins, and unrelated external connections remain blocked.
- Transaction controls use mock data held temporarily in browser memory.
  Analytics may use cookies and browser storage for measurement.
- Persistent top and bottom notices plus an entry dialog display the full demo disclosure.
- The supplied buyer and seller agreement text is view-only, carries a
  conspicuous nonbinding overlay, and cannot capture or apply a signature.
- The contact endpoint validates input server-side, rejects unexpected fields,
  uses a honeypot, verifies Cloudflare Turnstile in production, applies backup
  in-memory rate limits, sends via SMTP credentials stored only in Vercel
  environment variables, and logs only minimal metadata.

## Live contact form

Production browser path:

```text
Visitor browser
-> https://escrowless.net/api/contact
-> Vercel serverless function
-> Cloudflare Turnstile Siteverify
-> Namecheap Private Email SMTP over TLS/SSL
-> info@escrowless.net
```

The browser-facing endpoint is same-origin and relative: `/api/contact`. No
Vercel preview URL or `vercel.app` URL is hard-coded into the frontend.

### Required Vercel environment variables

Create these manually in Vercel. Use Sensitive Environment Variables where
available.

```text
CONTACT_SMTP_USER=<SMTP_USER>
CONTACT_SMTP_PASSWORD=<SMTP_APP_PASSWORD>
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<TURNSTILE_SITE_KEY>
TURNSTILE_SECRET_KEY=<TURNSTILE_SECRET_KEY>
```

Optional:

```text
CONTACT_SMTP_HOST=mail.privateemail.com
CONTACT_SMTP_PORT=465
CONTACT_SMTP_DISABLE_587_FALLBACK=false
```

In production, Turnstile fails closed if either Turnstile environment variable
is missing or token validation fails. The public site key is exposed to the
browser through `/api/public-config`; the Turnstile secret remains server-only.

`info@escrowless.net` may remain an alias. The SMTP username must be a real
EscrowLess mailbox that can authenticate to Namecheap Private Email. The
endpoint still delivers every submission only to `info@escrowless.net`.

The contact message field accepts up to 10,000 characters. The contact form is
still not a secure document portal and must not receive sensitive transaction,
identity, legal, or financial materials.

### Local test plan

1. Do not add real secrets to source code.
2. Install dependencies locally only if needed: `npm install`.
3. Start a local Vercel dev server.
4. Without env vars, submit the form and confirm it fails gracefully without
   exposing backend details.
5. With local test env vars set outside the repo, submit a harmless test message
   and confirm it reaches `info@escrowless.net`.
6. Test invalid email, missing consent, an overlong message, the Turnstile
   challenge, and the hidden honeypot field.

### Production test plan

1. Add the required Vercel env vars manually.
2. Deploy only after review and approval.
3. Open `https://escrowless.net` and use the normal Contact navigation path.
4. Submit a harmless test message using a non-sensitive body.
5. Confirm Turnstile appears and must be completed before submission.
6. Confirm receipt at `info@escrowless.net`.
7. Confirm the reply-to address is the submitted user email.
8. Submit a second test to an alias-like scenario only after the direct
   `info@escrowless.net` path works.
9. Confirm the website, property flow, offer strength, and saved-property
   interactions still work.

### Rollback

If the contact form causes trouble:

1. Revert the deployment to the previous Vercel deployment.
2. Or remove the Vercel env vars so SMTP cannot send.
3. Or remove the Turnstile env vars to intentionally fail closed while you
   investigate.
4. Or revert the commit that added `/api/contact`, `/api/public-config`, the
   contact frontend changes, and the CSP Turnstile allowances.
5. No DNS rollback is required; this implementation does not alter Vercel
   domain routing, Namecheap nameservers, A records, CNAME records, MX records,
   SPF, DKIM, or DMARC.

### Phase 2 encryption design

Phase 2 is intentionally not implemented yet. The approved design should:

- Generate an offline public/private keypair outside GitHub, Vercel, Codex, and
  the application code.
- Store only the public encryption key in the backend environment.
- Encrypt the validated message payload server-side before email delivery.
- Keep the private key offline and under EscrowLess control.
- Provide a separate decryption workflow for authorized EscrowLess recipients.
- Avoid storing plaintext message bodies in logs, databases, or durable queues.

## Production separation

This directory must never be repurposed into production by changing individual
flags. A production system must be a separate private application and
deployment created only after licensing, broker, legal, security, vendor,
privacy, and compliance approvals. Internal provider and environment controls
are intentionally absent from this repository and deployment.
