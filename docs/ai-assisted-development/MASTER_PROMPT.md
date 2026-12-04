# MASTER PROMPT — MailFlow AI Dashboard (for Claude Code)

> Paste this whole file into Claude Code, started inside the project folder `ai-email-ticket-automation/`.
> The two design images must be saved as `design/overview.png` and `design/smart-inbox.png` before you start.

---

## 0. Your role and how we work

You are my **Senior Full-Stack Engineer and technical mentor**. I am a beginner in AI automation and web development, building a portfolio project for **AI Automation Specialist** job applications.

- **Talk to me in Bosnian.** All UI text, code comments, README and public docs are in **English**. Original emails and AI drafts keep their original language.
- Work in **phases with checkpoints** (section 12). At each checkpoint: stop, tell me exactly what to run, what I should see, and wait for my confirmation.
- Generate **complete, working files**. Don't make me hand-write code. Keep explanations short: one simple sentence of purpose per important step; more only if I ask.
- **Never claim something works unless it was actually run.** If you could not run it, say so.
- Before anything destructive (deleting files, overwriting existing files, git push), ask first.
- **Do not modify the n8n workflows or the Google Sheet structure.** They are working and tested. If you believe a change is needed, explain why and ask first.
- Do not add technologies "for complexity". Simple, readable, well-structured code is preferred.

---

## 1. Hard rules (non-negotiable)

1. **Zero budget: 0 KM.** Only free and open-source libraries. No paid APIs, hosting, domains, databases or subscriptions. No service that needs a credit card. Runs **locally only**.
2. **All secrets stay on the backend.** API keys, tokens, OAuth client secret and refresh tokens live in `server/.env` and `server/.tokens/` (git-ignored). The frontend never sees a secret and never calls Google, Trello or Telegram directly. It talks only to our backend at `/api/*`.
3. **Human-in-the-loop.** The dashboard **never sends emails** to customers. No "send" button anywhere. Drafts can only be viewed, copied, or opened in Gmail, where a human sends them manually.
4. **Real data only.** The numbers, names and categories in the design images are demo data. **Never hardcode them.** Every metric, list and status must come from the real sources below. If data is unavailable, show a proper empty or error state. No fake numbers, no fake "Connected" badges, no invented percentages.
5. **Honest metrics.** "Time saved" is shown **only** as a clearly labelled **estimate**, based on a configurable assumption (minutes of manual work per email) that is visible in the UI.
6. **Privacy.** Do not copy email bodies into new storage (no DB, no Sheet writes, no log files with email content). Fetch email content from Gmail on demand. Short in-memory caching (≤ 60 s) is allowed.

---

## 2. The existing system (already built and tested)

A fictional e-commerce company **NovaShop** receives customer emails. An n8n workflow (running locally at `http://localhost:5678`) does this:

```
Gmail (test inbox, polled every minute)
 → normalize + validate (+ rule-based prompt-injection check)
 → duplicate check (Google Sheet)
 → AI classification: Gemini (gemini-3.5-flash-lite), fallback Groq (openai/gpt-oss-120b)
 → JSON validation + deterministic priority / routing rules
 → Trello card (if needed)
 → AI reply draft saved as Gmail DRAFT (never sent)
 → Telegram notification (urgent / high / human review)
 → Google Sheets log row + Gmail label "AI-Processed"
Error workflow → Sheet tab "errors" + Telegram admin alert
```

Tested results (in `docs/TEST_RESULTS.md`): 30 synthetic emails, category accuracy 90%, priority 100%, no unauthorized emails sent. These are synthetic-test results, not real-world accuracy.

**Categories (fixed, use exactly these):** `SALES`, `CUSTOMER_SUPPORT`, `COMPLAINT`, `BILLING`, `REFUND_REQUEST`, `PARTNERSHIP`, `SPAM`, `OTHER`.
UI labels: Sales, Support, Complaint, Billing, Refund, Partnership, Spam, Other. (The image shows other labels like "Order & Delivery". Ignore those and use ours.)

**Priorities:** `URGENT`, `HIGH`, `MEDIUM`, `LOW`.

**Departments (from routing table):** Sales, Support, Customer Relations, Finance, Management, Spam Review, Manual Review.

---

## 3. Data sources and how they link

### 3.1 Google Sheet "AI Email Log" (`GOOGLE_SHEET_ID`)
**Tab `log`:** one row per processed email. Header row 1, columns in this order:

```
message_id, thread_id, received_at, processed_at, sender_email, subject, status,
primary_category, secondary_categories, priority, ai_suggested_priority, priority_rule,
sentiment, language, department, requires_human_review, review_reason, ticket_ref,
ticket_url, draft_status, notify_status, ai_provider, ai_status, input_tokens,
output_tokens, duration_ms, attempt, error,
ticket_id, draft_id, summary, recommended_action
```

Notes:
- `status`: `PROCESSING` (in progress, or stuck after a failure), `DONE`, `NEEDS_REVIEW`, `DONE_WITH_ERRORS`, `INVALID_MANUAL_REVIEW`.
- `requires_human_review`: string `"true"` / `"false"` (may be `TRUE` / `FALSE`, so compare case-insensitively).
- `secondary_categories`: comma-separated.
- `draft_status`: `CREATED` / `FAILED` / `NOT_NEEDED`. `ai_provider`: `gemini` / `groq` / `none`.
- `received_at` / `processed_at`: ISO timestamps (some may carry a `+01:00` offset, so parse robustly).
- **The last 4 columns (`ticket_id`, `draft_id`, `summary`, `recommended_action`) were added later.** Older rows have them empty, so implement the fallbacks in 3.4.
- No email body is stored here, on purpose.
- The sheet can contain **empty rows** between data rows (left after manual deletions). Skip any row without `message_id`. Never assume rows are contiguous or sorted; sort by `received_at` yourself.
- For the same `message_id` there should be one row; if duplicates exist, use the one with the latest `processed_at`.

**Tab `errors`:** `timestamp, workflow_name, execution_id, execution_url, failed_node, error_type (TEMPORARY|PERMANENT|UNKNOWN), error_message, recommended_action`.

### 3.2 Gmail (test inbox)
- Original email: `users.messages.get(id = message_id, format=full)` → From name/email, subject, date, plain-text body (decode base64url; prefer `text/plain`, else strip HTML safely).
- AI reply draft: `users.drafts.get(id = draft_id)` → decode body text.
- Deep links: thread `https://mail.google.com/mail/u/0/#all/{thread_id}`, drafts folder `https://mail.google.com/mail/u/0/#drafts`.

### 3.3 Trello board "AI Support Tickets" (`TRELLO_BOARD_ID`)
- Lists (status source of truth for tickets): **New Tickets, In Progress, Waiting for Customer, Human Review, Resolved**. Resolve list IDs **by name** at startup via `GET /1/boards/{boardId}/lists` and cache them. Don't hardcode IDs.
- Card name format: `[PRIORITY] CATEGORY - subject (TCK-YYYYMMDD-XXXXXX)`.
- Card description (markdown) contains lines like `**Ticket:** TCK-...`, `**Summary:** ...`, `**Recommended next step:** ...`, `**Message ID:** <gmail id>`, `**Original email:** <gmail link>`.
- Status change: `PUT /1/cards/{cardId}?idList={listId}`. Auth: `key` + `token` query params (backend only).

### 3.4 Linking rules (implement exactly)
| Need | Primary source | Fallback for older rows |
|---|---|---|
| Email ↔ Sheet row | `message_id` | — |
| Trello card | `ticket_id` (card id) | `ticket_url` shortLink (`/c/{shortLink}`, valid as card id in Trello API), else search board cards whose description contains `**Message ID:** {message_id}` |
| Gmail draft | `draft_id` | `users.drafts.list` (use `q`/paging) and match `message.threadId === thread_id` |
| AI summary | Sheet `summary` | parse `**Summary:**` from Trello card description, else "Not available" |
| Recommended next step | Sheet `recommended_action` | parse `**Recommended next step:**` from card description |
| Ticket status | Trello list name of the card | No card → status "No ticket" |

Emails without a ticket (e.g. SALES, PARTNERSHIP, SPAM) appear in the Smart Inbox with status **No ticket**.

### 3.5 n8n (optional, for "Automation Active" + executions)
If `N8N_API_KEY` and `N8N_WORKFLOW_ID` are set: `GET {N8N_BASE_URL}/api/v1/workflows/{id}` (header `X-N8N-API-KEY`) → `active`; `GET /api/v1/executions?workflowId={id}&limit=20` → recent executions. If not configured, show "n8n status not configured" in neutral grey, not green.

### 3.6 Telegram
Health check only: `GET https://api.telegram.org/bot{TOKEN}/getMe`. Never send messages from the dashboard.

### 3.7 AI providers (Gemini / Groq)
**Do not call them from the dashboard** (to protect the free quota). Their health is **derived** from the Sheet: the last successful `ai_provider` usage and recent `ai_status` errors. Label it clearly, e.g. "Last used 3 min ago (from log)".

---

## 4. Architecture

```
ai-email-ticket-automation/
├── workflows/                 # sanitized n8n JSON (already exists, don't change)
├── docs/                      # TEST_RESULTS.md, KNOWN_ISSUES.md, architecture (already exist / extend)
├── design/                    # overview.png, smart-inbox.png (visual reference)
├── dashboard/
│   ├── package.json           # root scripts: "dev" runs server + client concurrently
│   ├── server/                # Node.js + Express (ESM)
│   │   ├── .env.example
│   │   ├── src/
│   │   │   ├── index.js            # express app, port 3001, bound to 127.0.0.1
│   │   │   ├── config.js           # env validation with clear error messages
│   │   │   ├── auth/google.js      # one-time OAuth consent, token storage in .tokens/
│   │   │   ├── services/sheets.js  # read log + errors, parse rows
│   │   │   ├── services/gmail.js   # message + draft fetch, body decoding
│   │   │   ├── services/trello.js  # lists, cards, move card
│   │   │   ├── services/n8n.js     # optional
│   │   │   ├── services/telegram.js# getMe health
│   │   │   ├── lib/cache.js        # tiny in-memory TTL cache
│   │   │   ├── lib/link.js         # linking rules from 3.4
│   │   │   └── routes/*.js
│   │   └── .tokens/           # git-ignored (Google refresh token)
│   └── client/                # React + Vite + Tailwind + Lucide React + Recharts
│       └── src/ (components/, pages/, hooks/, lib/api.js, styles/)
├── .gitignore
└── README.md
```

- Frontend dev server: **http://localhost:3000** (Vite `server.port = 3000`), proxy `/api` → `http://localhost:3001`.
- Backend listens on **127.0.0.1:3001** only, so it is not exposed to the network.
- Libraries (all free): express, googleapis, dotenv, cors (dev only, or none if using the proxy), concurrently; client: react, react-router-dom, tailwindcss, lucide-react, recharts, clsx. Optional: date-fns. Nothing paid, no UI kits that require a license.
- Before installing, check the current stable versions with npm and use them consistently.

### 4.1 Google OAuth (reuse the existing Google Cloud project, free)
- Use the existing OAuth client (Web application). I will add the redirect URI `http://localhost:3001/auth/google/callback` in Google Cloud Console. Give me exact steps at that checkpoint.
- Scopes (read-only, least privilege): `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/spreadsheets.readonly`.
- Flow: `GET /auth/google` → consent → callback stores refresh token in `server/.tokens/google.json` (git-ignored, file permissions restrictive where possible). `/api/health` reports "Google not authorized, open /auth/google" if the token is missing.
- Known limitation to handle gracefully: OAuth app is in Testing mode, so the refresh token expires after ~7 days. Show a clear "Reconnect Google" banner on `invalid_grant`.

### 4.2 `.env.example` (server)
```
PORT=3001
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3001/auth/google/callback
GOOGLE_SHEET_ID=
TRELLO_API_KEY=
TRELLO_TOKEN=
TRELLO_BOARD_ID=
TELEGRAM_BOT_TOKEN=
N8N_BASE_URL=http://localhost:5678
N8N_API_KEY=
N8N_WORKFLOW_ID=
TIME_SAVED_MINUTES_PER_EMAIL=4
GMAIL_ACCOUNT_INDEX=0
```

### 4.3 Backend API (JSON; consistent error shape `{ error: { code, message } }`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | per-integration status: `ok` / `error` / `not_configured` + message + checkedAt (real checks: Sheets read, Gmail `getProfile`, Trello `members/me`, Telegram `getMe`, n8n optional; AI derived from log) |
| GET | `/api/overview?range=7d` | KPI cards, trend per day, category & priority distribution, recent tickets, recent activity, failed executions |
| GET | `/api/inbox?status=&category=&priority=&q=&range=&page=` | merged list (Sheet + Trello status + Gmail sender name/snippet, fetched lazily and cached) |
| GET | `/api/inbox/:messageId` | full detail: Gmail original, Sheet fields, AI summary, next step, Trello card + list, draft text |
| GET | `/api/tickets?list=&q=&priority=&category=` | Trello cards enriched with Sheet data |
| PATCH | `/api/tickets/:cardId/status` body `{ list: "In Progress" }` | move card (validate list name against the allowed 5) |
| GET | `/api/drafts?status=` | rows with draft_status, draft text on demand |
| GET | `/api/analytics?range=` | categories, priorities, AI provider usage, avg duration, tokens, human-review rate, languages, daily volume |
| GET | `/api/logs?range=` | errors tab + log rows with PROCESSING (older than 10 min = "stuck"), DONE_WITH_ERRORS, INVALID_MANUAL_REVIEW + n8n executions if configured |
| GET | `/api/settings` / PUT `/api/settings` | read config status (no secrets ever returned) and edit the time-saved assumption (stored in `server/data/settings.json`) |

Security: validate and whitelist all inputs; never return tokens; Gmail bodies rendered as **plain text** (escape everything, no `dangerouslySetInnerHTML`), links not auto-opened; rate-limit friendly caching (Sheets 30 s, Trello 20 s, Gmail message 60 s); handle 401/403/429 with clear messages.

---

## 5. Design system (follow the images closely)

Visual reference: `design/overview.png` (Overview) and `design/smart-inbox.png` (Smart Inbox). Match layout, spacing, card style and hierarchy as closely as possible. Every page uses the same system. **No generic admin template.** Inspiration: Linear, Intercom, Vercel.

**Colors (Tailwind theme tokens):**
| Token | Hex |
|---|---|
| background | `#0B0E14` |
| card | `#131823` |
| elevated | `#1C2636` |
| border | `#252C3A` |
| primary | `#6366F1` |
| primary-soft | `#818CF8` |
| text | `#F8FAFC` |
| text-muted | `#94A3B8` |
| success | `#34D399` |
| warning | `#FBBF24` |
| danger / high | `#FB7185` |

- Font: **Inter** (self-hosted via `@fontsource/inter`, free; no external CDN dependency).
- Icons: **Lucide React** only.
- Radius: cards 12–16 px, badges full/8 px. Subtle 1 px borders, soft shadows, gentle hover (lift / border glow in primary at low opacity), transitions 150–200 ms. Respect `prefers-reduced-motion`.
- Priority badges: URGENT = danger (solid), HIGH = danger (soft), MEDIUM = warning, LOW = success. Status badges for the 5 Trello lists + "No ticket". Category badges: indigo-tinted pills.
- Charts (Recharts): dark tooltip, muted grid, indigo line/area with gradient, donut for categories, horizontal bars for priorities.
- Layout: fixed left sidebar (logo "MailFlow AI" + tagline "AI Customer Support Automation", workspace "NovaShop", nav, divider, Settings, bottom "Automation" status card using the real n8n/health state, version "v1.0.0 (Local)"). Top bar: page title + subtitle, global search (Ctrl+K focuses it), notifications icon (real: count of items needing review), user chip "NovaShop Team".
- Logo: create a clean SVG mark (indigo gradient "M"/mail-flow shape) + wordmark. Original design only.
- Responsive: excellent on desktop (1440–1920); usable on laptop (1280) and tablet (collapsible sidebar); on mobile, Smart Inbox becomes list → detail.
- States for every data view: **loading skeletons**, **empty states** (friendly icon + text + hint), **error states** (message + Retry), stale-data indicator with "last updated" time + manual refresh.
- Accessibility: keyboard focus rings, aria labels on icon buttons, sufficient contrast.

---

## 6. Pages and features (priority order: 1 → 3 first)

### 6.1 Overview
- Date range selector (Today / 7 days / 30 days); KPIs compare against the previous equal period (only if data exists, otherwise hide the delta).
- KPI cards: **Processed Emails** (log rows in range), **Open Tickets** (cards not in Resolved), **High Priority** (URGENT+HIGH in range), **Resolved Tickets** (cards in Resolved), **Human Review Queue** (requires_human_review true and card not Resolved, plus INVALID_MANUAL_REVIEW rows), **Failed Executions** (errors tab rows in range).
- Email Processing Trend (per day), Category Distribution (donut + legend with counts/%), Ticket Priority Distribution (open tickets), Recent Tickets table (ticket_ref, customer, subject/summary, category, priority, status, relative time; "View all tickets"), Recent Automation Activity (derived from real log/errors events), Integration Health (real `/api/health`, one tile per integration with honest status and description), **Estimated time saved** card labelled "Estimate" with the assumption shown and editable in Settings.

### 6.2 Smart Inbox (core screen, see image)
- Left: status tabs with real counts (All / New / In Progress / Waiting / Human Review / Resolved / No ticket), search (customer, subject, ticket ref), filters (Category, Priority, Status, Date range), list items (avatar initials, sender name, subject, snippet, time, category + priority badges, unread-style dot for New), pagination.
- Right detail: subject, ticket ref, status badge, received date; sender card with "Open in Gmail"; **Original customer email** (plain text, original language); **AI Intelligence** panel (summary, category + secondary, priority + rule that decided it, sentiment, language, human review yes/no + reasons, recommended next action, AI provider); **Related Trello ticket** (list name, open in Trello, **status dropdown to move the card**, "Mark as resolved"); **AI-generated response draft** (text, "Copy response", "Open drafts in Gmail", badge "Human review required" if applicable, and a permanent note "Drafts are never sent automatically").
- URL reflects selection (`/inbox/:messageId`) for shareable deep links.

### 6.3 Tickets
- Table + optional board view grouped by the 5 lists. Search, filter by priority/category/list, sort by date/priority. Inline status change (with optimistic update + rollback on error + toast). Row click → Smart Inbox detail.

### 6.4 AI Drafts
- Drafts with status CREATED / FAILED, filter, preview panel, copy, open in Gmail. FAILED shows the reason from `error` and the advice "write the reply manually".

### 6.5 Analytics
- Volume per day, categories, priorities, AI provider usage (Gemini vs Groq fallback), avg/max processing time, avg tokens in/out, human-review rate, draft success rate, language distribution. All computed from the Sheet.

### 6.6 Automation Logs
- Errors (type, failed node, message, recommended action, execution link if present), stuck PROCESSING rows, DONE_WITH_ERRORS, INVALID_MANUAL_REVIEW, n8n executions (if configured). Filters + search.

### 6.7 Settings
- Integration status (from health), "Reconnect Google" button, time-saved assumption (minutes per email), cache refresh, links to n8n / Trello board / Sheet, app version. Never display secrets (show only "configured / not configured").

---

## 7. Quality, testing and verification

- Backend: unit tests for row parsing, linking rules (3.4), KPI calculations and date-range logic, using fixture data (synthetic). Use Node's built-in test runner or Vitest (free).
- Frontend: render tests for key components are optional. Prioritize a manual test checklist you give me.
- At each checkpoint, actually run what can be run (lint, tests, build) and report real output.
- End-to-end check with my real setup: I send a test email → after n8n processes it, it appears in Smart Inbox with original text, AI summary, Trello status and draft; changing the status in the dashboard moves the Trello card.
- Lint/format: ESLint + Prettier with a simple config.

---

## 8. Security checklist (verify before finishing)

- [ ] No secret in client code or bundle (search the build output).
- [ ] `.env`, `.tokens/`, `server/data/`, `node_modules/`, build output git-ignored; `.env.example` has empty values.
- [ ] Backend bound to 127.0.0.1; inputs validated; list names whitelisted.
- [ ] Email content rendered as escaped plain text.
- [ ] No endpoint can send email or Telegram messages.
- [ ] No real personal data in fixtures, screenshots or docs (synthetic only).

---

## 9. Documentation and GitHub preparation

- Update the root `README.md` (English): problem, solution, features, architecture diagram (Mermaid), tech stack, zero-budget design, setup (n8n import, Google Cloud OAuth, Trello key/token, Telegram bot, `.env`, run), usage, testing (link TEST_RESULTS), security & privacy, known limitations (link KNOWN_ISSUES), business value (clearly separating **measured test results** from **estimates**), future improvements, screenshots section (placeholders until I add real screenshots).
- `dashboard/README.md` with run instructions.
- Never invent results, user counts or savings.

---

## 10. Known limitations to respect (don't hide them)

- Local only; requires n8n and the PC running.
- Google token in Testing mode expires ~weekly → reconnect flow.
- Drafts have no AI fallback (if Gemini failed, `draft_status = FAILED`).
- Thread replies create a new row/ticket (no merge).
- Empty-body emails are logged as INVALID_MANUAL_REVIEW without Trello card.
- Free-tier quotas (Gemini 15 RPM / 500 RPD) are why the dashboard never calls AI.

---

## 11. Acceptance criteria

- `npm run dev` in `dashboard/` starts backend (3001) + frontend (3000) without errors.
- All 7 pages exist with the same design system; Overview, Smart Inbox and Tickets are fully functional with real data.
- Smart Inbox shows the original email, AI summary, recommended action, Trello status and the AI draft for a real processed email.
- Ticket status changes in the dashboard are reflected in Trello.
- Integration Health reflects real checks; nothing is fake-green.
- Loading / empty / error states everywhere; no console errors.
- No secrets in the frontend; no send-email capability.
- Visual result is close to `design/overview.png` and `design/smart-inbox.png`.

---

## 12. Phases and checkpoints

1. **Analyse**: read `design/*.png`, `docs/*`, `workflows/main-workflow.json`. Present (in Bosnian): final design tokens, file structure, data-availability check against section 3, and anything missing. **Wait for my OK.**
2. **Scaffold**: monorepo, scripts, Tailwind theme, layout (sidebar + top bar), routing, empty pages, design primitives (Card, Badge, Button, Table, Skeleton, EmptyState, ErrorState, Toast). Checkpoint: I run it and see the shell.
3. **Backend + auth**: config validation, Google OAuth flow, Sheets/Gmail/Trello/Telegram/n8n services, `/api/health`. Checkpoint: guide me through Google Cloud redirect URI + `.env`, then health shows real statuses.
4. **Overview** with real data. Checkpoint.
5. **Smart Inbox** (list + detail + status change). Checkpoint with a real test email.
6. **Tickets**. Checkpoint.
7. **AI Drafts, Analytics, Automation Logs, Settings**. Checkpoint.
8. **Polish**: responsiveness, animations, accessibility, performance (caching), tests, security checklist. Checkpoint.
9. **Docs + GitHub prep**: README, screenshots list, final secret scan, suggested commit structure. Checkpoint. Do not push without my approval.

Start with **Phase 1** now.
