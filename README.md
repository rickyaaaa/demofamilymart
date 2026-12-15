# FamilyMart WiFi Media Platform

Unofficial corporate pitching prototype for a proposed FamilyMart, Telkom Indonesia, and Metranet discussion. A store-specific portal lets visitors consent, view sponsor content, play for rewards, and redeem vouchers with authorized cashier staff. Sponsors, stores, and history are illustrative. The portal accepts sample phone numbers and simulates WiFi authorization.

## Run locally

Requires Node.js 22.18+ and npm. The local setup creates unique role passwords and a signing secret in ignored `.env.local`.

```sh
npm ci
npm run demo:local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Read the staff sign-in details in `.env.local`. The initial usernames are `admin@familymart.demo`, `presenter@familymart.demo`, and `viewer@familymart.demo`. A visitor can use the portal without a staff account. On an isolated workstation, `LOCAL_SHOW_RESET_LINK=true` lets the demo operator retrieve a short-lived recovery link from the terminal.

Local mode uses `.demo/state.json` and `.demo/uploads`. Run one app instance per data directory. For phone access on a private network, configure `APP_PUBLIC_URL` to the laptop's reachable address and bind the app to `0.0.0.0`. For a public pitch and device camera access, use the public HTTPS deployment.

## Hostinger Cloud deployment

This project runs as a server-side Next.js app. Hostinger's Cloud plans support Next.js with a hosted MySQL database. Register the project as a **Node.js Web App** in hPanel. [Hostinger's Next.js deployment guide](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/), [Hostinger's MySQL connection guide](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/).

1. In hPanel, create a MySQL database and an assigned database user for this app. Save the complete database and username shown in hPanel.
2. Connect the repository or upload a source ZIP with `package.json` and `package-lock.json` at the project root. Exclude `node_modules`, `.next`, `.demo`, test outputs, and all environment files with values. Select **Next.js**, Node 22 or 24, and the project's `npm run build` build command.
3. Configure runtime environment variables using [.env.example](./.env.example). Set `APP_MODE=mysql`, `APP_PUBLIC_URL=https://your-demo-domain.example`, a private random `APP_SECRET` of 32 or more characters, and the DB credentials. On Hostinger Cloud use `DB_HOST=127.0.0.1` and `DB_PORT=3306`. Keep the same `APP_SECRET` across releases. [hPanel environment variable instructions](https://www.hostinger.com/support/how-to-edit-or-add-environment-variables-after-deployment/).
4. Apply [the MySQL schema](./database/migrations/001_platform.mysql.sql) through phpMyAdmin, or run `npm run db:migrate` from a secure shell that can reach the database. The schema works with MySQL-compatible MariaDB.
5. From that shell, configure the same `DB_*` settings, `APP_MODE=mysql`, and unique `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD`. Optionally configure Presenter and Viewer credentials too. Run `npm run demo:account`. It seeds 12 illustrative stores, fictional sponsor profiles, 90 days of synthetic history, six campaigns, and the selected staff accounts. Re-running preserves password hashes and workspace edits. Account provisioning requires the seeding script and database access.
6. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` for password recovery. Seed accounts with real staff inboxes for this test. The sender must be allowed by the SMTP provider. An optional `DEMO_ADMIN_LOGIN_ALIAS` lets the hosted demo admin sign in by username. Set `DEMO_ADMIN_EMAIL` to that account's email in the runtime environment when it differs from `admin@familymart.demo`.
7. Deploy or restart the app, then verify the full pitch scenario below. Use the canonical hostname configured in `APP_PUBLIC_URL` for links and login. Check the public URL from a separate physical phone, HTTPS camera permission, staff sign-in, SMTP reset, and the activity feed. The QR encodes the configured public URL and is hidden for loopback addresses.

Uploads are stored in MySQL in deployed mode and survive app releases. The hosted form caps uploads at 4 MiB. Encode short sponsored videos accordingly. Staff can validate with manual code entry when the cashier device blocks camera access.

## Staff roles

| Role | Access |
| --- | --- |
| Admin | Analytics, campaign publishing, sponsor/store/content management, portal configuration, voucher cancellation, audit logs, cashier redemption, and live demo reset |
| Presenter | Analytics, campaign actions, campaign preview, store QR, live presentation, and cashier redemption |
| Viewer | Read-only analytics and reports |

Sessions use server-validated signed cookies. The server issues one-time recovery tokens stored as hashes and expires them after 15 minutes. A password change invalidates earlier sessions. Public account registration is absent. Credentials and permission checks run on the server, with a dedicated database user. MySQL has no direct browser access.

## Pitch walkthrough

1. Sign in as Admin or Presenter. In **Campaigns**, review **Kopi Loka Spin & Win** and activate it if needed. Eligible campaigns are selected by store and Jakarta date, then by descending priority, newest start date, and ID.
2. Open **Presentation mode**, choose **Sudirman Central**, and show the store QR. The phone frame is an isolated campaign preview. Open the QR in a separate browser or phone to produce live activity.
3. On the phone, select **Hubungkan sekarang**. Pick **Isi nomor contoh**, accept the required terms and privacy consent, and continue. After the sponsor countdown, complete simulated WiFi authorization.
4. Select **Main & Menang** and spin. The server chooses a weighted result and issues at most one reward per campaign and demo visitor. Save the voucher code or show its QR and barcode. FM-DEMO-005 uses the seeded quiz when no higher-priority campaign targets it. **Kopi Loka Product Discovery** can be activated to demonstrate Guess the Product.
5. On the laptop, watch the impression, simulated connection, game, and voucher events appear in the feed. Open **Cashier**, scan or enter the code, select an eligible store, validate, and confirm.
6. Verify **Voucher redeemed** in the feed. Attempt a repeat redemption to demonstrate the one-use rule. An Admin can reset live demo sessions, vouchers, and events. Campaign configuration, historical metrics, and staff audit history survive the reset.

### Additional game demos

| Store code | Game | How to play |
| --- | --- | --- |
| FM-DEMO-009 | Scratch Card | Scratch the panel or choose **Ungkap hadiah**. The campaign prize weight and stock determine the result. |
| FM-DEMO-010 | Memory Game | Flip cards and match all eight pairs within the attempt limit. |
| FM-DEMO-011 | Puzzle Game | Slide tiles into the blank space within the move limit. Tap a tile or use the arrow keys. |

Open `/connect?store=FM-DEMO-009` with the corresponding store code, or choose **Open demo** in **Game Management**. The **Try preview** controls simulate the games without customer activity or vouchers. The campaign editor controls scratch prize weights, memory images and attempts, and puzzle art, shuffle steps, and move limits. The server saves each board in the existing session record for reloads. This uses the current MySQL schema.

## Architecture

- **Routes.** `/` is the launcher. `/connect` is the Indonesian customer portal. `/login`, `/forgot-password`, and `/reset-password` handle staff identity. `/dashboard` provides the analytics and management modules, CSV export, and live presentation. `/redeem` is the cashier.
- **Application.** Next.js App Router, strict TypeScript, Tailwind, a locally owned shadcn-style Button with Radix dialogs, Lucide, Motion, Recharts, Zod, and self-hosted Inter.
- **Database.** MySQL/InnoDB stores staff, reset tokens, stores, sponsors, campaigns, sessions, vouchers, analytics events, assets, sample aggregates, and audit records. Private entity documents hold campaign questions, rewards, and consent configuration. Foreign keys and unique indexes protect entity links and codes. Transactions lock the workspace row while applying business rules and committing updates. Inventory and redemptions are atomic across concurrent requests. Local mode shares the same rules with serialized file writes.
- **Privacy.** An opaque portal cookie resumes a demo session. The validated sample phone number is reduced to a keyed fingerprint, and the raw number is discarded. Analytics expose aggregates and staff activity labels without customer fingerprints or voucher codes.
- **Live synchronization.** Authenticated server-sent events carry a revision number, and dashboard clients request the current aggregates. A 2.5-second shared-server refresh covers buffered or interrupted streams. Independent devices use the same MySQL state. The application does not require inbound WebSockets. [Hostinger's Node.js limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/).
- **External systems.** The WiFi gateway and demo number verification are simulations. Interfaces for RADIUS, Telkom SSO, SMS OTP, POS, and sponsor verification are in [integrations.ts](./src/lib/integrations.ts). Outbound link clicks record an event without verifying a social follow. An issued voucher is one use, and expired or cancelled vouchers cannot be redeemed.

### KPI definitions

| Metric | Definition |
| --- | --- |
| Total WiFi users | Synthetic daily visitor aggregates plus distinct connected live visitor fingerprints in scope |
| New connections | Synthetic first-time counts plus first recorded live connections in scope |
| Average session duration | Weighted synthetic duration and the duration of ended live sessions |
| Campaign engagement | Completed games. The rate divides completions by impressions |
| Ad impressions | Once per session when sponsored content is displayed |
| Voucher claims | Once per server-issued voucher |
| Voucher redemptions | Once per successful cashier confirmation, attributed to the redemption store |
| Active sessions | Connected live sessions during the last 30 minutes without a recorded end |

Synthetic history and live events are labeled independently. **Live events only** omits historical samples. The combined trend chart uses completed days, while live KPIs and the activity feed include the ongoing demonstration.

## Verification

```sh
npm run typecheck
npm run build
npx playwright install chromium
npm test
```

By default, Playwright creates a separate local state directory and starts its own app on port 3210. Set `PITCH_PORT` to use a different port, and `PITCH_SCREENSHOT_DIR` to collect visual evidence. To run against the MySQL adapter, use a fresh test database, apply the SQL migration, seed it with the test credentials from `tests/pitch.spec.ts`, then set `PITCH_MYSQL=1` and the test database connection environment variables for Playwright. The tests reset and modify demo records, so use an isolated database.

Check HTTPS camera scanning, SMTP delivery, and public phone connectivity after the Hostinger deployment.

### Recorded verification

- Strict TypeScript and the Next.js production build passed.
- The schema and account provisioning ran on an isolated MariaDB 11.4.10 instance.
- The earlier MySQL-backed Chromium suite passed all five cases for the original game set. It verified staff permissions, campaign publication, the mobile WiFi journey, media upload, one-time password recovery, voucher issuance, competing redemption attempts, and live activity.
- After the additional games were added, Chromium passed nine cases on the local adapter at port 3070. The MySQL-only recovery fixture was skipped. The new cases cover Scratch Card, Memory Game, Puzzle Game, resumed boards, rejected moves, move limits, stock exhaustion, one-time redemption, and admin previews.
- The new customer games were checked at 320px and 390px, alongside the desktop Game Management view.
- Visual review covered desktop and mobile, including no horizontal portal overflow at 320px. QR generation was verified with a reserved test hostname, and the workstation preview returned HTTP 200.
