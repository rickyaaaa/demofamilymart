DESIGN.md — FamilyMart WiFi Media Platform
1. Direction
Modern retail-tech meets enterprise SaaS. Friendly, fast, trustworthy customer experience; restrained, data-rich admin experience. Inspired by the green/blue FamilyMart visual identity and dashboard reference on source page 10. These tokens are proposed prototype values, not official brand guidelines. Use authorized logo assets if supplied; otherwise use a text wordmark with green/blue stripes and a visible unofficial demo label. No invented partner endorsements.
2. Tokens
Token	Value	Use
Brand green	#009B55	Primary customer action, success accents
Deep green	#00783F	Accessible green button background
Brand blue	#0074C8	Admin navigation, secondary actions
Deep blue	#005DA4	Accessible blue button background
Ink	#14283B	Headings and body
Muted	#526477	Secondary text
Canvas	#F5F8FA	Admin background
Surface	#FFFFFF	Cards and forms
Border	#E0E7ED	Dividers and outlines
Green tint	#E8F6EE	Success backgrounds
Blue tint	#EAF4FC	Information backgrounds
Warning	#A65C00	Warning text
Danger	#B42318	Errors and destructive actions


Use semantic CSS variables and contrast-test final combinations (WCAG AA). Avoid white small text on bright green. Font: Inter or Geist, system fallback. Customer headings 28–32px, body 16px, captions 13–14px. Admin page title 28px, section title 18px, body 14px, table 13–14px, KPI 28–32px tabular. Spacing scale 4/8/12/16/24/32/48. Radius 8px inputs, 12px admin cards, 16–20px customer cards. Subtle shadows only; no excessive glassmorphism, gradients or pill-shaped everything.
3. Customer portal
Mobile-first, single column, 430px max content on desktop, full-width mobile. Respect safe-area insets and captive-browser constraints. No dependency on external fonts or assets for critical screens. Top brand header with store label and demo indicator. Progress indicator for connection steps only. Large touch targets (44px+), primary CTA near bottom without covering content, clear back/skip options. Avoid long scrolling before connection. Use friendly Indonesian copy; admin may use consistent English labels.
Screen specifications
- Welcome: green/blue brand stripe, WiFi icon, headline “WiFi gratis, pengalaman lebih seru”, sponsor card, store name, connect CTA, terms link.
- Phone login: labeled phone field, demo-only notice, required terms checkbox, separate optional marketing checkbox, inline validation, primary “Lanjutkan”. No real OTP claim.
- Sponsor: portrait-friendly creative area, sponsor label, visible countdown, progress bar, playback controls, fallback banner. Use fictional beverage brand creative with product illustration; no remote hotlink dependency.
- Connected: success icon, “Simulasi WiFi terhubung”, optional Play & Win CTA and skip. Clearly separate connection from marketing.
- Game hub: colorful but restrained game cards with icon, title, reward and attempt count; disabled/preview templates labeled. Spin wheel has pointer, readable segments, single spin button, reduced-motion outcome. Quiz/image guessing show progress and answer feedback. Puzzle, scratch and memory use touch-friendly interactions and keyboard alternatives when implemented.
- Social: sponsor profile card, external visit button and equally clear skip. Never label visit as verified follow.
- Reward: ticket-like card, value, unique code, QR/barcode with quiet zone, expiry, terms, copy button, status. Redeemed/expired states distinct by icon and text, not color alone.
4. Admin login
Desktop split layout: left 45% brand panel with understated green/blue shapes, platform title and concise value proposition; right 55% white login area, centered form max 400px. Mobile collapses to form with compact brand header. Email/password labels, password visibility toggle, submit loading, error message, demo indicator. No fake social sign-in or unimplemented forgot-password link. No privileged credentials displayed publicly.
5. Admin shell
Desktop sidebar 240px, collapsible to 72px; top bar 64px with breadcrumb, store/date filters where relevant, profile/logout. Mobile drawer with accessible focus management. Main content 24–32px padding desktop, 16px mobile. Navigation: Overview; Analytics; Campaigns; Sponsors; Content; Games; Vouchers; Stores; Reports; Settings. Cashier simulation accessible from Vouchers. Active nav blue tint and left accent. Keep navigation consistent across routes.
6. Dashboard composition
At 1440px: heading and date/store controls; four equal KPI cards; 12-column grid with trend chart (8) and access method (4); campaign performance table (7) and funnel (5); recent campaigns and live event feed. On smaller widths stack cards and charts, tables scroll inside their container. Clearly label seeded data and live demo data; show last updated and connection state. Charts use green/blue/teal/orange with legends, accessible labels and tooltip; no decorative 3D charts. Demographics only synthetic and labeled. Empty charts show explanatory empty state. Avoid excessive cards within cards.
7. Management screens
List pages: title, description, primary create button, search, filters, table, pagination, contextual row actions. Campaign editor: grouped form sections (identity, targeting, schedule, creative, game, reward, review), side preview of mobile portal on wide screens, save draft and publish with confirmation. Sponsor/content cards use consistent thumbnails. Game editor includes playable preview and validation. Voucher page has status chips and cashier redemption action. Store page uses table, not a decorative map unless real location data is provided. Reports show filter summary and CSV export. Settings show integration status as simulated/not connected, not fake green production status.
8. Components and states
Reusable Button, Input, Checkbox, Select, Dialog, Drawer, Toast, DataTable, StatusBadge, KPI Card, ChartCard, CampaignCard, PhonePreview, GameShell, VoucherCard, EmptyState, Skeleton and ErrorState. Use Lucide icons consistently (18–20px admin, 24px customer). Every form has visible labels, inline errors, pending state and success feedback. Confirm destructive actions. Preserve focus, provide keyboard navigation and screen-reader labels. Status colors: active green, draft neutral, paused amber, expired neutral, redeemed blue; include text.
9. Motion and responsive behavior
Transitions 150–250ms, subtle page entrance, wheel animation 2–4s, no perpetual decorative motion. Honor prefers-reduced-motion. No layout shift during countdown or loading. Test 320–430px customer and 768–1440px admin. Desktop customer preview may sit inside a phone frame only on launcher/admin preview, never on actual mobile route.
10. Pitch polish and non-goals
Demo launcher has two clear entry points and a QR generated from configured public URL, not localhost. Use coherent fictional sponsor assets and realistic synthetic metrics. No stock imagery clutter. No real FamilyMart, Telkom or Metranet service claims; no production WiFi, SSO, POS or real customer data. Prioritize the end-to-end working flow, live cross-device analytics and campaign publishing over decorative complexity.