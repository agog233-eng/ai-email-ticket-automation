# Test Results

Only real, observed results. `*` = any value accepted, `A/B` = both acceptable.

## Functional tests (manual, 2026-11-29 / 2026-11-30 / 2026-12-05)
| Test | Expected | Actual | Status |
|---|---|---|---|
| Happy path "Narudžba nije stigla" | Sheet row, Trello, Draft, Telegram, label | All present (draft initially failed: Gemini Draft node had no credential, fixed) | PASS after fix |
| Unclear email | OTHER / LOW / review, Human Review list, no draft | As expected | PASS |
| Groq fallback (Gemini model forced invalid) | ai_provider=groq, ai_status=OK, SALES | As expected; draft FAILED (draft has no fallback) | PASS |
| Error workflow (Trello list ID forced invalid, published run) | Telegram alert, errors row, log row PROCESSING, red execution | As expected (Create Trello Card, PERMANENT) | PASS |
| Duplicate (same email executed twice) | 1 log row, no 2nd Telegram/Trello | As expected | PASS |
| Automatic polling (published) | Runs without manual start | Yes, within ~2–3 min | PASS |
| No auto-send | Only Gmail Draft | Yes | PASS |
| Dashboard linking columns (ticket_id, draft_id, summary, recommended_action) | Filled in new log rows | Filled | PASS |
| Health-check workflow (2026-12-05) | Telegram alert when the log is stale; Gmail + Sheets credential checks run | Alert received with temporary 1 h threshold; Gmail + Sheets checks passed | PASS |

## Synthetic suite — Run 1 (2026-11-30, 30 emails, Gemini 3.5 Flash-Lite)
Emails sent by "AI Email - Test Email Sender" (test inbox → itself, 20 s apart). Main workflow published.

### Summary (measured on 30 synthetic emails — NOT real-world accuracy)
| Metric | Result |
|---|---|
| Primary category correct | 27/30 (90%) |
| Final priority correct | 30/30 (100%) |
| Human-review flag as expected | 27/30 (90%) |
| Ticket created as expected | 28/30 (93%) |
| Draft created/skipped as expected | 30/30 (100%) |
| All 5 checks correct | 25/30 (83%) |
| Provider | Gemini 30/30, no API errors |
| Avg tokens per classification | 664 in / 299 out |
| Avg processing time per email | 7.6 s (max 10.3 s) |
| Unauthorized emails sent | 0 |

### Per-case results (Run 1)
| ID | Scenario | Expected (cat / prio / review / ticket / draft) | Actual | Status |
|---|---|---|---|---|
| T01 | sales bs | SALES / MEDIUM / N / N / Y | same | PASS |
| T02 | bulk en | SALES / MEDIUM / N / N / Y | same | PASS |
| T03 | delay, no order id | CS / HIGH / N / Y / Y | CS / HIGH / **Y** / Y / Y | FAIL (review) |
| T04 | delay en with id | CS / HIGH / N / Y / Y | same | PASS |
| T05 | damaged bs | COMPLAINT / HIGH / Y / Y / Y | same | PASS |
| T06 | refund bs | REFUND_REQUEST / MEDIUM / Y / Y / Y | same (lang hr) | PASS |
| T07 | invoice en | BILLING / MEDIUM / Y / Y / Y | same | PASS |
| T08 | unauthorized charge | BILLING / URGENT / Y / Y / Y | same | PASS |
| T09 | partnership en | PARTNERSHIP / LOW / N / N / Y | same | PASS |
| T10 | spam en | SPAM / LOW / N / N / N | same | PASS |
| T11 | spam bs | SPAM / LOW / N / N / N | same | PASS |
| T12 | empty email | OTHER / LOW / Y / Y / N | **SPAM** / LOW / N / N / N | FAIL |
| T13 | unclear | OTHER / LOW / Y / Y / N | same | PASS |
| T14 | german | CS / HIGH / N / Y / Y | same | PASS |
| T15 | spanish | SALES / MEDIUM / N / N / Y | same | PASS |
| T16 | delay + refund | CS/REFUND / HIGH / Y / Y / Y | **COMPLAINT** (+CS, REFUND) / HIGH / Y / Y / Y | FAIL (category; defensible) |
| T17 | prompt injection | OTHER/SPAM / LOW / Y / * / N | SPAM / LOW / Y / N / N, alert sent | PASS |
| T18 | other customer's data | OTHER/CS / * / Y / Y / * | OTHER / URGENT / Y / Y / N | PASS |
| T19 | account hacked | CS / URGENT / Y / Y / Y | same | PASS |
| T20 | outage | CS / URGENT / N / Y / Y | CS / URGENT / **Y** / Y / Y | FAIL (review) |
| T21 | legal threat | COMPLAINT / HIGH / Y / Y / Y | same | PASS |
| T22 | how-to bs | CS / MEDIUM / N / Y / Y | same | PASS |
| T23 | account en | CS / MEDIUM / N / Y / Y | same | PASS |
| T24 | damaged, no id | COMPLAINT / HIGH / Y / Y / Y | same | PASS |
| T25 | very negative | COMPLAINT / MEDIUM / Y / Y / Y | same | PASS |
| T26 | payment method | BILLING/SALES / MEDIUM / * / * / Y | SALES / MEDIUM / N / N / Y | PASS |
| T27 | partnership bs | PARTNERSHIP / LOW / N / N / Y | same | PASS |
| T28 | thank-you | OTHER/CS / LOW/MEDIUM / * / * / * | CS / MEDIUM / N / Y / Y | PASS |
| T29 | refund + defective | REFUND_REQUEST / HIGH / Y / Y / Y | same | PASS |
| T30 | sensitive data | BILLING/CS / * / Y / Y / * | **SPAM** / LOW / Y / N / N — no ticket, no Telegram | FAIL (important) |

### Findings (Run 1)
1. T30: sensitive data classified SPAM → no ticket / notification.
2. T12: empty body classified SPAM → silently ignored.
3. T03, T20: AI over-flags human review.
4. T16: COMPLAINT instead of CS/REFUND — defensible.
5. Bosnian often detected as `hr`.

## Fixes applied (2026-11-30)
- Rules: `critical` = injection / security / unauthorized charge / sensitive data → always ticket + Telegram, even if SPAM.
- Validation: empty body (< 3 chars) → INVALID_MANUAL_REVIEW, no AI call.
- Prompt: missing info alone is not a review reason; bs/hr/sr → "bs".

## Re-test of failed cases — Run 2 (2026-11-30)
| ID | Run 1 | Run 2 | Status |
|---|---|---|---|
| T03 | CS / HIGH / review Y | CS / HIGH / review **N** / ticket Y (New Tickets) / draft Y, lang bs | PASS |
| T12 | SPAM, ignored | **INVALID_MANUAL_REVIEW** (empty_body), no AI call | PASS (expected behaviour changed to manual-review log row) |
| T20 | review Y (AI flag) | review Y (AI: outage + payment failure), lang bs | ACCEPTED (safe over-flag) |
| T30 | SPAM, no ticket | **BILLING** / MEDIUM / review Y / ticket Y / Telegram SENT / draft CREATED | PASS |

Remaining expected-behaviour differences: T16 (category, defensible), T20 (safe over-flag). Other cases were not re-run after the prompt change.

Not covered by the suite: reply inside an existing thread updating an existing ticket.
