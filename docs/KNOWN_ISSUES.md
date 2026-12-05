# Known Issues & Limitations

## Security
- Google OAuth app runs in **Testing** mode with a single test user. Secrets are never committed; only sanitized workflow JSON is in this repo.
- Private n8n backups (with real IDs) stay outside the repository.

## Privacy: what the log stores
- The Google Sheets log does **not** store the email text (body).
- It **does** store per email: `sender_email`, `subject` (truncated to 120 characters), classification and routing fields, a short AI-generated `summary` (max. 300 characters) and `recommended_action` (both added for the dashboard; the recommended action is a fixed per-category instruction from the routing rules, not AI text). `review_reason` can contain a short AI-written reason.
- Trello card descriptions contain the summary, customer intent and missing information; Gmail drafts contain the AI reply. With real customers this is personal data and needs a retention/deletion policy (not part of this MVP).

## Free-tier / platform limits
- OAuth Testing mode → Google refresh token expires about every 7 days → reconnect Gmail + Sheets credentials.
- Gemini free tier: 15 RPM / 500 RPD for `gemini-3.5-flash-lite` (AI Studio, 2026-11-29); limits can change without notice. Free-tier data may be used by Google → synthetic data only.
- Groq Free: returns HTTP 429 at the limit, never charges.
- Trello Free: max 10 boards per workspace.
- Local n8n: runs only while the PC is on; Gmail Trigger polls every minute (1–3 min delay).
- Telegram Trigger / approval buttons need a public HTTPS webhook → not in MVP.

## Functional limitations (MVP)
- Reply drafts have **no fallback provider**: if Gemini fails, classification falls back to Groq but `draft_status = FAILED`.
- Replies in an existing thread create a new row/ticket (no update of an existing ticket).
- A failed run can leave a log row stuck in `PROCESSING` → manual review; the error workflow alerts with execution ID.
- Empty-body emails are logged as `INVALID_MANUAL_REVIEW` only (no Trello card, no Telegram).
- The AI sometimes over-flags human review (e.g. outage emails). This errs on the safe side and is accepted.
- Mixed emails can get a debatable primary category (e.g. delay + refund → COMPLAINT); secondary categories capture the rest.
- AI classification can vary between runs for the same text.
- Attachments and links are not processed.
- Basic quoted-reply stripping (EN/BS patterns only).
- Accuracy figures (90% category, 100% priority) are measured on **30 synthetic emails only**, not real-world accuracy.

## Development pitfalls (manual testing in n8n)
- Pinned node data is reused in manual runs → unpin before end-to-end tests.
- The lock row must be deleted between manual tests of the same email, otherwise it is skipped as a duplicate.
- Each HTTP node has its own credential slot.
- Telegram default Markdown breaks on `_` → Parse Mode HTML + escaping.
- Automatic runs use the **published** workflow version: publish after every change.

## Dashboard (MailFlow AI)
- **Local only:** frontend on `localhost:3000`, backend on `127.0.0.1:3001`; not deployed anywhere.
- **Separate Google login:** the dashboard and n8n each have their own OAuth token. Both expire about every 7 days in Testing mode. The dashboard shows a reconnect banner for its own token; it cannot see n8n's token.
- **Silent trigger failure** (an expired n8n Gmail credential starts no execution, so the error workflow cannot alert): Mitigated by a scheduled health-check workflow (every 6 h) + dashboard freshness warning. Limits: does not run when n8n/PC is off; cannot alert if Telegram itself fails. A genuinely quiet inbox triggers the same "no email processed" warning.
- **Open/Resolved tickets are a snapshot** of the Trello board (no history of card moves), so they have no "vs. previous period" comparison. Period comparisons are shown only once the log covers the whole previous period.
- **Board cards are counted as they are:** cards whose log rows were deleted still count as open tickets until archived in Trello.
- **Search** covers sender email, subject, ticket ref and AI summary — the fields stored in the log. The email body is not searchable because the log does not store it.
- **Sender names and snippets** come from Gmail on demand (current page only, cached 60 s); if Gmail is unreachable the list falls back to the sender email.
- **Status changes** move Trello cards only between the 5 known lists; manual list renames in Trello break that until the names match again.
- **Time saved** is an estimate based on an editable assumption, not a measurement.
- **Data freshness:** caches (Sheets 30 s, Trello 20 s, Gmail 60 s) mean manual edits appear after a short delay; Settings → *Clear cache & reload data* forces a refresh.
- **Bundle size:** charts (Recharts) are lazy-loaded with the Overview and Analytics pages (~125 kB gzip).
