# MailFlow AI Dashboard

Local dashboard for the NovaShop AI email & ticket automation. It reads the n8n results (Google Sheet log,
Gmail, Trello, n8n) and never sends emails. See the [project README](../README.md) for the full picture.

- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4 — <http://localhost:3000>
- **Backend:** Node.js + Express 5 — `127.0.0.1:3001` (local only, not reachable from the network)
- The frontend only calls `/api/*`; Vite proxies it to the backend. Secrets never reach the browser.

## Run

```bash
npm install                            # once (npm workspaces: server + client)
cp server/.env.example server/.env     # Windows PowerShell: Copy-Item server/.env.example server/.env
npm run dev                            # starts backend (3001) + frontend (3000)
```

Then open <http://localhost:3000> and click **Connect Google** (one-time, read-only consent).
Restart `npm run dev` after editing `server/.env` (it is read at startup). After installing new packages,
restart as well.

### Scripts (run in `dashboard/`)

| Script                            | What it does                                                        |
| --------------------------------- | ------------------------------------------------------------------- |
| `npm run dev`                     | Backend (auto-restart on changes in `server/src`) + Vite dev server |
| `npm test`                        | Backend unit tests (Node built-in test runner, synthetic fixtures)  |
| `npm run lint`                    | ESLint for server and client                                        |
| `npm run format` / `format:check` | Prettier                                                            |
| `npm run build`                   | Production build of the client (`client/dist`)                      |

## Configuration (`server/.env`)

| Variable                                            | Required | Notes                                                                                |
| --------------------------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| `PORT`                                              | no       | Backend port, default `3001` (only read from this file; the Vite proxy expects 3001) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`          | yes      | OAuth client of type **Web application**                                             |
| `GOOGLE_REDIRECT_URI`                               | yes      | `http://localhost:3001/auth/google/callback` (must be added in Google Cloud)         |
| `GOOGLE_SHEET_ID`                                   | yes      | ID from the Sheet URL                                                                |
| `TRELLO_API_KEY`, `TRELLO_TOKEN`, `TRELLO_BOARD_ID` | yes      | Token needs read + write (moving cards)                                              |
| `TELEGRAM_BOT_TOKEN`                                | no       | Health check only (`getMe`)                                                          |
| `N8N_BASE_URL`, `N8N_API_KEY`, `N8N_WORKFLOW_ID`    | no       | "Automation Active" status + executions; grey "not configured" otherwise             |
| `TIME_SAVED_MINUTES_PER_EMAIL`                      | no       | Default for the time-saved **estimate** (editable in Settings)                       |
| `GMAIL_ACCOUNT_INDEX`                               | no       | `u/<index>` in Gmail links if you use several Google accounts                        |

Missing values never crash the server: the matching integration shows **Not configured**.

Local files written by the backend (all git-ignored):

- `server/.tokens/google.json` — Google refresh token
- `server/.tokens/oauth-state.json` — hashed OAuth CSRF states (10-minute expiry)
- `server/data/settings.json` — editable settings (time-saved minutes, stale-log threshold)

## API

All responses are JSON; errors use `{ "error": { "code", "message" } }`.

| Method    | Path                                                     | Purpose                                                                                                       |
| --------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| GET       | `/api/health`                                            | Real checks per integration (`ok` / `error` / `not_configured` / `unknown`), Google auth state, log freshness |
| GET       | `/api/overview?range=today\|7d\|30d`                     | KPIs, trend, categories, open-ticket priorities, recent tickets, activity, time-saved estimate                |
| GET       | `/api/inbox?status=&category=&priority=&q=&range=&page=` | Merged list (Sheet + Trello status + Gmail sender/snippet) with tab counts                                    |
| GET       | `/api/inbox/counts`                                      | New tickets + human-review queue (sidebar badge, bell)                                                        |
| GET       | `/api/inbox/:messageId`                                  | Original email, AI fields, Trello card, draft                                                                 |
| GET       | `/api/tickets?list=&q=&priority=&category=&sort=`        | Trello cards enriched with log data                                                                           |
| PATCH     | `/api/tickets/:cardId/status`                            | Body `{ "list": "In Progress" }` — only the 5 lists, only cards on the configured board                       |
| GET       | `/api/drafts?status=&q=` / `/api/drafts/:messageId`      | Draft list / one draft's text (on demand)                                                                     |
| GET       | `/api/analytics?range=today\|7d\|30d\|all`               | Metrics measured from the log                                                                                 |
| GET       | `/api/logs?range=&kind=&q=`                              | Errors tab, stuck/partial/invalid rows, n8n executions                                                        |
| GET / PUT | `/api/settings`                                          | Editable settings + configuration status (never secrets)                                                      |
| POST      | `/api/settings/cache/clear`                              | Drop in-memory caches                                                                                         |
| GET       | `/auth/google`, `/auth/google/callback`                  | One-time OAuth consent                                                                                        |

## What data is stored where

- **Google Sheets log (written by n8n):** no email text (body). Per email it stores `sender_email`, `subject`
  (truncated to 120 characters), classification and routing fields, a short AI-generated `summary`
  (max. 300 characters) and `recommended_action` — both added for this dashboard; the recommended action is a
  fixed per-category instruction from the routing rules, not AI text. `review_reason` can contain a short
  AI-written reason.
- **Dashboard:** stores no email content. The original email and the draft are fetched from Gmail on demand,
  rendered as escaped plain text and kept in memory for at most 60 s. On disk it only keeps the Google token,
  hashed OAuth states and its settings (all git-ignored).

## Data linking (how the pieces connect)

| Need                   | Primary                                | Fallback for older log rows                                        |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------ |
| Trello card            | `ticket_id`                            | `ticket_url` shortLink → `**Message ID:**` in the card description |
| Gmail draft            | `draft_id`                             | draft in the same `thread_id`                                      |
| AI summary / next step | Sheet `summary` / `recommended_action` | `**Summary:**` / `**Recommended next step:**` in the card          |
| Ticket status          | Trello list of the card                | no card → "No ticket"                                              |

Implemented in `server/src/lib/link.js` (unit-tested).

## Project structure

```
dashboard/
├── server/
│   ├── src/
│   │   ├── index.js          Express app (127.0.0.1), security middleware, routes
│   │   ├── config.js         .env validation (never logs secrets)
│   │   ├── auth/google.js    OAuth flow + token storage
│   │   ├── services/         sheets, gmail, trello, telegram, n8n (all I/O)
│   │   ├── lib/              pure logic: parsing, linking, KPIs, analytics, logs, cache, security
│   │   └── routes/           one file per API area
│   └── test/                 unit tests with synthetic fixtures
└── client/
    └── src/
        ├── pages/            7 pages (lazy-loaded)
        ├── components/       ui primitives, layout, page widgets
        ├── hooks/            data fetching, health/counts providers, ticket moves
        └── lib/              API client, formatting, labels, constants
```

## Privacy mode (demos & screenshots)

Open any page with `?privacy=1` to mask every email address on screen (`•••••@•••••`, including tooltips).
It is remembered for the browser tab; `?privacy=0` turns it off. Display-only: no data is changed or sent.

## Troubleshooting

| Symptom                                                    | Fix                                                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Blank page / "Invalid hook call" after installing packages | Stop `npm run dev`, delete `client/node_modules/.vite`, start again, hard-reload the browser |
| "Google not authorized" / "Reconnect Google" banner        | Click it; Testing-mode tokens expire after ~7 days                                           |
| "Google sign-in expired or was invalid"                    | Start again from **Connect Google** (a sign-in request is valid for 10 minutes)              |
| Port 3001 already in use                                   | An old backend is still running; stop it (Task Manager → node.exe) and start again           |
| "No emails processed in the last 24 h"                     | Check that n8n runs and its Gmail credential is valid; the threshold is in Settings          |
