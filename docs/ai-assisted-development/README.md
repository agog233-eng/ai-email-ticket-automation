# AI-assisted development

This project was built with AI assistance. This page explains honestly who did what.

## The automation (n8n) — built by me, with Claude as a mentor

I designed, built and tested the n8n workflows step by step myself: the Gmail trigger, validation and
prompt-injection check, duplicate handling, the AI classification prompts, the deterministic priority and
routing rules, Trello, Gmail drafts, Telegram alerts, the Google Sheets log and the error workflow.
Claude acted as a mentor: explaining concepts, reviewing my nodes and helping me debug. I ran every test
myself; the results are in [`../TEST_RESULTS.md`](../TEST_RESULTS.md), including the failures and the fixes.

## The dashboard — built by Claude Code from a master prompt

The MailFlow AI dashboard (`dashboard/`) was implemented by **Claude Code** based on the master prompt in
this folder: [`MASTER_PROMPT.md`](MASTER_PROMPT.md). I wrote the requirements (data sources, linking rules,
security rules, zero-budget constraint, human-in-the-loop, design system) and worked through the build in
phases with a checkpoint after each one. At every checkpoint I ran the app myself against my real n8n
setup, Gmail test inbox, Google Sheet and Trello board, reported problems and approved the next phase.
Several real bugs were found this way (for example a backend restart in the middle of the Google sign-in,
and the n8n Gmail credential expiring silently, which led to the "no emails processed" warning).

## Notes

- `MASTER_PROMPT.md` is kept unchanged as it was used. It refers to the original folder layout
  (`design/*.png` are now in [`../design/`](../design/), and the prompt itself lived in the project root).
- The design images in [`../design/`](../design/) are AI-generated mockups used as a visual reference;
  their numbers and names are demo data, not results.
- All data in the project is synthetic test data.
- Privacy of the log: the Google Sheets log does **not** store the email text (body), but it **does** store
  `sender_email`, `subject` (truncated to 120 characters) and two short fields that I added to the n8n
  workflow for the dashboard: an AI-generated `summary` (max. 300 characters) and `recommended_action`
  (a fixed per-category instruction from the routing rules). Details: the "Privacy: what the log stores"
  section in [`../KNOWN_ISSUES.md`](../KNOWN_ISSUES.md).
