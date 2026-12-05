# Screenshots

Real screenshots of the running dashboard (desktop, 1600 × 1000), referenced from the main README.

| File | Shows |
|---|---|
| `overview.png` | Overview, range "Last 7 days" |
| `smart-inbox.png` | Smart Inbox filtered to the synthetic test emails (`[T…]`), one email open |
| `tickets-board.png` | Tickets → Board view |
| `analytics.png` | Analytics, range "All time" |
| `integration-health.png` | Settings → Integration Health and assumptions |

## How they were made
- Data: synthetic test emails from the *Test Email Sender* workflow.
- Email addresses masked with the dashboard's **privacy mode**: open any page with `?privacy=1`
  (remembered for the browser tab, `?privacy=0` turns it off).
- Captured with headless Chrome, e.g.:
  `chrome --headless=new --window-size=1600,1000 --virtual-time-budget=20000 --screenshot=overview.png "http://localhost:3000/?privacy=1"`

## Privacy checklist for new screenshots
- Synthetic test emails only; filter the Smart Inbox (e.g. search `[T`) if the inbox also contains real mail.
- Privacy mode on, so sender addresses are masked.
- No API keys, tokens, Sheet/board IDs or n8n URLs with IDs visible.
- Never capture `server/.env`, the n8n credentials screen or the Trello token page.
