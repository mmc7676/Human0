---
name: my-usage
description: Reports Claude subscription usage. It measures Claude Code token usage per request from the session files on this machine, and records the plan usage-meter percentages the user types in, which cover Claude, Claude Duet and Claude Code together because they share one set of plan limits. Use when the user runs /my-usage or asks how much of their Claude plan they have used, where their Claude Code tokens went, or wants a usage dashboard. Not for Claude Platform API (Console) usage.
argument-hint: "[report | reading | demo] [--since YYYY-MM-DD] [--tz ZONE]"
license: MIT
---

# /my-usage

Shows how a Claude subscription is being used, from two sources only:

1. **Claude Code session files on this machine**: measured token counts per request (input, output, cache write, cache read), with model, session, project folder and main session vs subagent.
2. **Plan usage-meter readings the user types in**: the percent used of the session limit and the weekly limit (and any model-specific limit) shown by Claude's usage bars or Claude Code's `/usage` screen. Claude and Claude Code share these limits, so one reading covers Claude (web, desktop, mobile), Claude Duet and Claude Code together.

Never read or search chat history, memory, conversation summaries or uploaded chat files to fill gaps, and never open the session files yourself. The script parses the session files but discards message text and tool contents in memory; it stores and prints only usage metadata, and nothing leaves the machine.

## The script

`${CLAUDE_SKILL_DIR}/scripts/my_usage.py` (Python 3.9+, standard library only). If `${CLAUDE_SKILL_DIR}` is not substituted on this surface, use the base directory shown when this skill loaded. Run it with `python3`.

| Command | What it does |
|---|---|
| `scan` | Adds Claude Code requests from `$CLAUDE_CONFIG_DIR/projects` (default `~/.claude/projects`) to the ledger, de-duplicated by message and request id. |
| `reading --where claude-app\|claude-code --session-pct N --weekly-pct N` | Records one meter reading. Optional: `--extra-label NAME --extra-pct N` for a model-specific weekly limit, `--session-resets TEXT`, `--weekly-resets TEXT`, `--at ISO-TIME`. |
| `report [--since D] [--until D] [--tz ZONE] [--html FILE] [--json]` | Summarizes the ledger and readings, with checks that the day, model, project folder and main/subagent views each sum to the totals and that the ledger has no duplicates. |
| `demo [--html FILE]` | Runs scan and report on the bundled synthetic sample. |
| `paths` | Shows where the ledger (`~/.my-usage/ledger.csv`) and readings are kept. |

## Procedure

1. **Scope first.** Start every answer with the scope lines the report prints, in a sentence or two: what is measured, what comes only from readings, what is not covered.
2. **Scan.** Run `scan`. If it finds no session folder (for example on the Claude app, or in a cloud session), say that Claude Code usage on this machine can't be measured here, and continue with readings.
3. **Readings, only from the user.** If the user gave usage percentages in this conversation (typed, or pasted from the usage bars or `/usage`), record each with `reading`, using `--where claude-app` for bars read in Claude and `--where claude-code` for `/usage`. Never invent, estimate or carry over a reading. If they gave none, say they can paste their usage bars to add one, and go on without it.
4. **Report.** Run `report` with the user's time zone if they gave one (`--tz America/Los_Angeles`). Use `--since`/`--until` when they ask about a period.
5. **Answer.** Give, in this order:
   - one coverage line: date range, requests, sessions, total tokens;
   - up to three findings drawn only from the report's numbers (for example the cache-read share, the busiest day, the heaviest session or model);
   - the readings, if any, as they were typed;
   - the check result.
   Offer the HTML dashboard (`report --html my-usage-report.html`) and the ledger CSV as files the user can keep.

## Rules

- Label numbers by source: **Measured** for Claude Code ledger counts, **Reading** for meter percentages. Never add them together and never convert tokens into a plan percentage; plan limits are not published as token counts.
- If the report's checks fail, say so and show the failing check; do not present the numbers as correct.
- Claude Code keeps session files for 30 days by default. Suggest running `/my-usage:my-usage` at least monthly so the ledger keeps the history.
- The ledger holds only timestamps, session ids, project folder names, model names and token counts. If the user wants it gone, tell them the path from `paths`; deleting it is their action.
- If the session file format changes and `scan` reports many unreadable or zero-usage lines, say the counts may be incomplete.

## Examples

- "/my-usage:my-usage" → scan, report for all dates, three findings.
- "How much of my Claude plan did I use this week? My bars say session 40%, weekly 72%, resets Monday 9 AM." → record the reading (`--where claude-app`), scan, report `--since` the start of the week.
- "Which Claude Code projects used the most tokens in November? Make me a dashboard." → scan, report `--since 2026-11-01 --until 2026-11-30 --html`, list the top project folders.
- "Show me what this does without my data." → `demo`.
