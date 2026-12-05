# MailFlow AI — AI Email & Ticket Automation

An end-to-end, **zero-budget** customer-support automation for a fictional e-commerce shop, **NovaShop**.
Incoming emails are classified by AI, prioritised by deterministic rules, turned into Trello tickets,
answered with **draft** replies (never sent automatically) and logged — and a local **MailFlow AI
dashboard** gives the support team one place to review everything.

> Portfolio project. All customers, emails and orders are **synthetic test data**.
> The n8n automation was built and tested by me with Claude as a mentor; the dashboard was built by
> Claude Code from a master prompt, with my checks at every checkpoint — see
> [AI-assisted development](docs/ai-assisted-development/README.md).

---

## The problem

Small shops answer support email by hand: reading every message, guessing urgency, copying details into a
task board and writing similar replies again and again. Urgent cases (fraud, legal threats, outages) can sit
unnoticed between sales questions and spam.

## The solution

| Layer | What it does |
|---|---|
| **n8n workflow** (local) | Polls a Gmail test inbox every minute, validates input (incl. a rule-based prompt-injection check), skips duplicates, classifies with **Gemini** (fallback **Groq**), validates the JSON, applies **deterministic priority & routing rules**, creates a **Trello card**, saves an **AI reply as a Gmail draft**, sends a **Telegram alert** for urgent/high/review cases and writes one **Google Sheets log row**. A separate error workflow logs failures and alerts the admin. |
| **MailFlow AI dashboard** (local) | React + Express app that reads the log, Gmail, Trello and n8n: KPIs, a Smart Inbox with the original email + AI analysis + ticket + draft, ticket status changes (moves the Trello card), drafts, analytics, logs and honest integration health. |

**Human-in-the-loop by design:** the system never sends an email to a customer. Drafts wait in Gmail until a
person reviews, edits and sends them. The dashboard has no send button.

---

## Features

### Automation (n8n)
- 8 fixed categories: Sales, Support, Complaint, Billing, Refund, Partnership, Spam, Other.
- AI suggests signals; **rules decide** final priority (`URGENT` / `HIGH` / `MEDIUM` / `LOW`), human review and routing (fixed table, never chosen by AI).
- Mandatory human review for financial topics, security/fraud, legal threats, sensitive personal data, low confidence, possible prompt injection.
- Draft guardrail flags risky promises (e.g. "refund approved") for human review.
- Duplicate protection, empty-body validation, error workflow with TEMPORARY/PERMANENT classification.
- **Health-check workflow** (every 6 h, independent of incoming email): verifies the Gmail and Google Sheets credentials and alerts on Telegram if they fail or if no email was processed for 24 h. It catches the "silent trigger" case (expired Gmail credential → no execution → the error workflow never fires). Calls no AI.

### Dashboard (7 pages)
- **Overview** — KPIs (processed, open/resolved tickets, high priority, human-review queue, failed executions), processing trend, category donut, open-ticket priorities, recent tickets, automation activity, integration health, **estimated** time saved, and a warning when no email was processed for N hours (silent trigger, e.g. expired n8n Gmail credential).
- **Smart Inbox** — status tabs with live counts, search, filters, original email (plain text), AI intelligence (summary, categories, priority + the rule that decided it, sentiment, language, review reasons, next step), Trello ticket with status change, AI draft with copy / open in Gmail.
- **Tickets** — table and board view of the 5 Trello lists, search/filter/sort, inline status change with optimistic update and rollback.
- **AI Drafts** — created/failed drafts, on-demand preview, failure reason + "write manually" advice.
- **Analytics** — volume, categories, priorities, AI provider usage (Gemini vs Groq), processing time, tokens, review/draft/ticket rates, languages, sentiment, statuses — all measured from the log.
- **Automation Logs** — workflow errors, stuck runs, partial failures, invalid emails, recent n8n executions.
- **Settings** — integration health, Google (re)connect, configuration status (never values), editable assumptions, quick links, cache refresh.

---

## Architecture

```mermaid
flowchart LR
  subgraph Gmail["Gmail (test inbox)"]
    IN[Incoming email]
    DR[Drafts]
  end

  subgraph N8N["n8n (localhost:5678)"]
    T[Gmail Trigger<br/>every minute] --> V[Normalize + validate<br/>+ injection check]
    V --> D{Duplicate?}
    D -- new --> AI[Gemini classify<br/>fallback: Groq]
    AI --> R[Deterministic priority<br/>& routing rules]
    R --> TR[Create Trello card]
    R --> DRAFT[Gemini draft<br/>→ Gmail draft]
    R --> TG[Telegram alert]
    R --> LOG[Sheets log row<br/>+ label AI-Processed]
    ERR[Error workflow] --> ELOG[Sheets errors tab<br/>+ admin alert]
    HC[Health check<br/>every 6 h] --> HCA[Telegram alert if Gmail/Sheets<br/>fail or log is stale]
  end

  IN --> T
  DRAFT --> DR
  TR --> TRELLO[(Trello board<br/>5 lists)]
  LOG --> SHEET[(Google Sheet<br/>log / errors)]

  subgraph Dash["MailFlow AI dashboard (local only)"]
    UI[React UI<br/>localhost:3000] -- /api --> API[Express API<br/>127.0.0.1:3001]
  end

  API -- read-only --> SHEET
  API -- read-only --> Gmail
  API -- read + move card --> TRELLO
  API -- status --> N8N
  API -- getMe health --> TGAPI[Telegram API]
```

The browser only talks to the local backend (`/api/*`). All keys and tokens stay in `dashboard/server/.env`
and `dashboard/server/.tokens/` (both git-ignored). Details: [`dashboard/README.md`](dashboard/README.md).

---

## Tech stack

| Area | Tools |
|---|---|
| Automation | n8n (self-hosted, local), Gmail, Google Sheets, Trello, Telegram |
| AI | Google Gemini (`gemini-3.5-flash-lite`, free tier), Groq (`openai/gpt-oss-120b`, free tier) as fallback |
| Backend | Node.js 24, Express 5, googleapis, dotenv |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, Recharts 3, Lucide icons, Inter (self-hosted) |
| Quality | Node built-in test runner (72 unit tests), ESLint, Prettier |

## Zero-budget design

Everything runs locally on free tiers: no paid APIs, hosting, domains, databases or subscriptions, and no
service that needs a credit card. The dashboard **never calls Gemini or Groq** (to protect the free quota);
AI health is derived from the log. Short in-memory caches (Sheets 30 s, Trello 20 s, Gmail 60 s) keep API
usage low.

---

## Setup

Prerequisites: Node.js 20+ (tested on 24), a local n8n instance, a Google account for testing, a free
Trello account, a Telegram bot.

> Tested on the author's machine (Windows, n8n 2.32.6 in Docker, Node 24); not yet verified on a clean install.

### 1. Google Sheet, Trello, Gmail, Telegram
1. **Google Sheet "AI Email Log"** with two tabs:
   - `log` — header row: `message_id, thread_id, received_at, processed_at, sender_email, subject, status, primary_category, secondary_categories, priority, ai_suggested_priority, priority_rule, sentiment, language, department, requires_human_review, review_reason, ticket_ref, ticket_url, draft_status, notify_status, ai_provider, ai_status, input_tokens, output_tokens, duration_ms, attempt, error, ticket_id, draft_id, summary, recommended_action`
   - `errors` — header row: `timestamp, workflow_name, execution_id, execution_url, failed_node, error_type, error_message, recommended_action`
2. **Trello board "AI Support Tickets"** with exactly these lists: `New Tickets`, `In Progress`, `Waiting for Customer`, `Human Review`, `Resolved`.
3. **Gmail**: create the label `AI-Processed` in the test inbox.
4. **Telegram**: create a bot with @BotFather and note your chat ID.

### 2. n8n workflows
1. Import `workflows/main-workflow.json`, `workflows/error-workflow.json`, `workflows/health-check-workflow.json` and (optional) `workflows/test-email-sender.json` (*Workflows → Import from file*).
2. In the main workflow's **Config** node and in the error workflow's **Classify Error** node, replace every `PASTE_…` placeholder (Sheet ID, Gmail label ID, Trello list IDs, Telegram chat ID). In the test sender, replace `your-test-inbox@gmail.com`.
3. Create credentials in n8n: Gmail OAuth2, Google Sheets OAuth2, Trello API, Telegram API, and **Header Auth** credentials for the three HTTP nodes (Gemini Classify, Gemini Draft, Groq Classify) with your free API keys.
4. In the main workflow settings, select the error workflow as **Error Workflow**. Publish/activate both.
5. **Health check:** in `health-check-workflow.json` replace `PASTE_GOOGLE_SHEET_ID` (Check Sheets node) and `PASTE_TELEGRAM_CHAT_ID` (Evaluate Health node, where `stale_hours` is also set, default 24), assign the Gmail, Google Sheets and Telegram credentials, then publish/activate it. To test it, set `stale_hours` temporarily to 1 and run it once.

### 3. Google Cloud OAuth for the dashboard (free)
1. Enable the **Gmail API** and **Google Sheets API** in your Google Cloud project.
2. OAuth consent screen: *Testing* mode, add your test Gmail as a **test user**.
3. Credentials → **OAuth client ID (Web application)** → add the redirect URI `http://localhost:3001/auth/google/callback`.

### 4. Trello key, n8n API key
- Trello API key + token: <https://trello.com/power-ups/admin> (token needs read **and write**, the dashboard moves cards).
- Board ID: from the board URL `trello.com/b/<BOARD_ID>/…`.
- n8n (optional, for "Automation Active" + executions): *Settings → n8n API → Create an API key*; workflow ID from the workflow URL.

### 5. Run the dashboard
```bash
cd dashboard
npm install
cp server/.env.example server/.env    # Windows PowerShell: Copy-Item server/.env.example server/.env
# fill in server/.env
npm run dev
```
Open <http://localhost:3000>, click **Connect Google** and allow read-only access to Gmail and Sheets.
More details and the API reference: [`dashboard/README.md`](dashboard/README.md).

---

## Usage

1. Send an email to the test inbox (or run the *Test Email Sender* workflow).
2. Within 1–3 minutes n8n processes it: Trello card, Gmail draft, Telegram alert (if needed), log row.
3. In the dashboard, open **Smart Inbox**: read the original email and the AI analysis, move the ticket
   (e.g. *In Progress* → *Resolved*), copy the draft or open Gmail Drafts, then edit and send it **manually**.

---

## Testing

- **Automation:** functional tests and a 30-email synthetic suite — see [`docs/TEST_RESULTS.md`](docs/TEST_RESULTS.md).
- **Dashboard:** 72 unit tests (row parsing, linking rules, KPIs, date ranges, inbox/ticket queries, analytics, logs, freshness check, OAuth state, security middleware, error mapping, cache):
  ```bash
  cd dashboard && npm test && npm run lint && npm run build
  ```
- Manual end-to-end check: a new test email appears in Smart Inbox with original text, AI summary, Trello status and draft; changing the status in the dashboard moves the Trello card.

---

## Security & privacy

- Secrets only in `dashboard/server/.env` and `dashboard/server/.tokens/` (git-ignored). The frontend never sees a key and never calls Google, Trello or Telegram directly.
- Backend bound to `127.0.0.1`; Host/Origin checks block DNS-rebinding and cross-site requests; all inputs are validated and whitelisted (e.g. only the 5 Trello list names; only cards on the configured board can be moved).
- Google access is **read-only** (`gmail.readonly`, `spreadsheets.readonly`); OAuth uses a CSRF `state` (stored hashed, 10-minute expiry).
- **What the Google Sheets log stores:** it does **not** store the email text (body). Per email it stores metadata and short derived fields: `sender_email`, `subject` (truncated to 120 characters), classification and routing fields, a short **AI-generated `summary`** (max. 300 characters) and a **`recommended_action`** — both added for the dashboard; the recommended action is a fixed per-category instruction from the routing rules, not AI text. `review_reason` can contain a short AI-written reason (e.g. "contains sensitive personal data").
- Other places with derived data: the Trello card description (summary, customer intent, missing information) and the Gmail draft (the AI reply).
- The dashboard itself stores no email content: it fetches the original email from Gmail on demand, renders it as escaped plain text and keeps it only in memory (≤ 60 s). On disk it keeps only the Google token and its settings.
- No endpoint can send email or Telegram messages; the dashboard never calls AI providers.
- Only synthetic data in fixtures, docs and screenshots. Workflow exports are sanitised (`PASTE_…` placeholders, no credential IDs).

## Known limitations

See [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md). Most important:
- Local only — n8n and the PC must be running.
- Google OAuth in Testing mode → refresh tokens expire about every 7 days (for n8n **and** the dashboard). Silent trigger failures are mitigated by the scheduled health-check workflow (every 6 h) and the dashboard's freshness warning; neither runs when n8n/the PC is off, and the health check cannot alert if Telegram itself fails.
- Draft generation has no AI fallback (Gemini failure → `draft_status = FAILED`).
- Replies in an existing thread create a new row/ticket (no merge).
- Free-tier quotas (Gemini 15 RPM / 500 RPD) are why the dashboard never calls AI.

---

## Business value

**Measured (synthetic test suite, 30 emails — not real-world accuracy):**

| Metric | Result |
|---|---|
| Primary category correct | 27/30 (90%) |
| Final priority correct | 30/30 (100%) |
| Draft created/skipped as expected | 30/30 (100%) |
| Emails sent automatically | 0 — by design the system can only create Gmail drafts (human-in-the-loop) |
| Avg processing time per email | 7.6 s (max 10.3 s) |
| Avg tokens per classification | 664 in / 299 out |

Source: [`docs/TEST_RESULTS.md`](docs/TEST_RESULTS.md). The dashboard's Analytics page shows the same kind of
metrics live from the log.

**Estimated (not measured):** "time saved" in the dashboard = automatically handled emails × an editable
assumption of manual minutes per email (default 4). It is labelled *Estimate* everywhere and is not a claim
about real savings.

---

## Future improvements

- Merge thread replies into the existing ticket instead of creating a new one.
- Draft fallback provider and draft regeneration from the dashboard (still human-sent).
- Real order-system lookup (order status) to enrich tickets and drafts.
- Telegram approval buttons (needs a public HTTPS webhook).
- Larger, multilingual evaluation set and per-category accuracy tracking over time.

---

## Screenshots

Real screenshots of the running dashboard with synthetic test emails. Email addresses are masked with the
dashboard's privacy mode (`?privacy=1`).

**Overview**

![Overview](docs/screenshots/overview.png)

**Smart Inbox** — original email, AI intelligence, Trello ticket and draft in one place

![Smart Inbox](docs/screenshots/smart-inbox.png)

**Tickets (board view)**

![Tickets board](docs/screenshots/tickets-board.png)

**Analytics** — measured from the live log

![Analytics](docs/screenshots/analytics.png)

**Settings — Integration Health** (real checks, nothing is fake-green)

![Integration Health](docs/screenshots/integration-health.png)

### Design reference (AI-generated mockups)

The dashboard layout followed two AI-generated mockups. Their numbers, names and categories are demo data,
not results — the real dashboard only shows data from the log, Gmail, Trello and n8n.

| Overview mockup | Smart Inbox mockup |
|---|---|
| ![Overview design reference (AI-generated mockup)](docs/design/overview.png) | ![Smart Inbox design reference (AI-generated mockup)](docs/design/smart-inbox.png) |

---

## AI-assisted development

How this project was built, and who did what:
[`docs/ai-assisted-development/README.md`](docs/ai-assisted-development/README.md) (includes the master
prompt used for the dashboard).

---

## Repository structure

```
ai-email-ticket-automation/
├── workflows/                    sanitised n8n workflow exports (main, error, health check, test email sender)
├── dashboard/                    MailFlow AI dashboard (server: Express API, client: React app)
└── docs/
    ├── TEST_RESULTS.md           measured results of the automation tests
    ├── KNOWN_ISSUES.md           limitations of the automation and the dashboard
    ├── design/                   design reference (AI-generated mockups)
    ├── screenshots/              real screenshots
    └── ai-assisted-development/  how the project was built + the master prompt
```

---

## License

[MIT](LICENSE) © 2026 Admir Gogić
