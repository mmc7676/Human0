![Human0](skills/my-usage/assets/human0-logo.jpg)

# My Usage

See how your Claude subscription is being used. My Usage measures your Claude Code tokens request by request from the session files on your own machine, and keeps a dated log of the plan usage-meter readings you give it. Claude and Claude Code share one set of plan limits, so those readings cover Claude (web, desktop, mobile), Claude Duet and Claude Code together. Everything stays on your machine.

Measuring and the ledger work in Claude Code on your own computer. Where My Usage runs without Claude Code's session files, such as in a Claude chat or a cloud session, it can only report the readings you give it, and its files may not be kept after that session.

It does not cover Claude Platform API (Console) usage.

## Why it exists

Human0 built it for the size and scope of Human0's own use of one Claude subscription: long Claude Code sessions, many subagents and Claude Duet threads running in parallel, all against the same plan limits. The usage bars show how much of the plan is gone, but not where it went. My Usage answers that question for the part that can be measured, and keeps the bars' readings next to it. It was built and tested on a Pro plan, using Claude Duet.

## What it measures, and from where

| Surface | What My Usage gets | Label |
|---|---|---|
| Claude Code on your machine (terminal, desktop app, IDE) | Token counts per request: input, output, cache write, cache read, with model, session, project folder, and main session vs subagent | Measured |
| Claude (web, desktop, mobile) and Claude Duet | The plan's usage-meter percentages you type in (session limit, weekly limit, any model-specific limit) | Reading |
| Claude Code sessions that ran in the cloud | Only through the readings; their session files are not on your machine | Reading |
| Claude Platform API (Console) | Not covered | None |

My Usage never converts tokens into a plan percentage: Anthropic does not publish plan limits as token counts. Claude Code keeps session files for 30 days by default, so run `/my-usage:my-usage` at least monthly; the ledger keeps every request it has already seen.

## Install

In Claude Code 2.1.275 or later:

```
/plugin install my-usage --marketplace mmc7676/Human0
```

Once My Usage is listed in the Claude plugin directory, you can also install it from `/plugin`. To try a local copy without installing it, start Claude Code from a clone of the repository with `claude --plugin-dir ./plugins/my-usage`.

## Use it

In Claude Code, after installing the plugin:

```
/my-usage:my-usage
```

Or just ask. Three example prompts:

1. `/my-usage:my-usage` scans your Claude Code session files and reports totals, the busiest days, the heaviest sessions and models, and how much of your usage was cache reads.
2. `How much of my Claude plan did I use this week? My usage bars say session 40%, weekly 72%, resets Monday 9 AM.` records that reading and reports this week's Claude Code usage next to it.
3. `Which of my Claude Code projects used the most tokens in November? Make me a dashboard.` writes a self-contained HTML dashboard with tokens per day, by model, by project folder and top sessions.

To try it without your own data, ask `Show me a My Usage demo` (runs on the bundled synthetic sample).

### Run the script yourself

From the plugin folder:

```
python3 skills/my-usage/scripts/my_usage.py scan
python3 skills/my-usage/scripts/my_usage.py reading --where claude-app --session-pct 40 --weekly-pct 72 --weekly-resets "Mon 9 AM"
python3 skills/my-usage/scripts/my_usage.py report --tz America/Los_Angeles --html my-usage-report.html
python3 skills/my-usage/scripts/my_usage.py demo
```

Python 3.9 or newer, standard library only. The ledger lives in `~/.my-usage/` (or `$MY_USAGE_HOME`); `paths` prints the exact locations.

## Privacy

My Usage opens Claude Code's session files on your machine (`<project>/<session>.jsonl` and their `subagents/` files, nothing else in that folder) and parses each line. From each request it keeps only the timestamp, session id, message and request ids, model name, the subagent flag, the four token counts and the project folder name. Those files also hold your conversation; message text, tool calls and tool results are discarded in memory and never stored or printed. It does not query Claude's memory or the chat history of the Claude apps, and it opens no network connection. See [PRIVACY.md](PRIVACY.md).

## Troubleshooting

- **"No Claude Code session folder found"**: you're on the Claude app or in a cloud session, or `CLAUDE_CONFIG_DIR` points elsewhere. Pass `--projects /path/to/.claude/projects`, or use readings only.
- **Many unreadable or zero-usage lines in `scan` output**: Claude Code's session file format is internal and can change between releases; the counts may be incomplete. Please open an issue.
- **Checks: FAILED** in a report: the day, model, project folder or main/subagent view did not sum to the totals, or the ledger holds duplicate requests. Don't rely on that report; open an issue with the `report --json` checks block.

## Tests

```
python3 -m unittest discover -s tests -v
```

## License

MIT, see [LICENSE](LICENSE). Support: [GitHub issues](https://github.com/mmc7676/Human0/issues).
