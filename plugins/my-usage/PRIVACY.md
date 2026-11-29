# My Usage Privacy Policy

Last updated: November 29, 2026

My Usage is a skill and a local Python script. It runs only on the machine where Claude runs it.

## What it reads

- **Claude Code session files** in `$CLAUDE_CONFIG_DIR/projects` (default `~/.claude/projects`), or in a folder you name with `--projects`. It opens only `<project>/<session>.jsonl` and `<project>/<session>/subagents/*.jsonl`, and no other folder there (such as a project's memory folder or saved tool results). These files are Claude Code's transcripts, so they hold conversation content. The script parses each line and keeps only these fields of assistant entries: timestamp, session id, whether the entry came from a subagent, message id, request id, model name, and the four token counts (input, output, cache write, cache read). It also keeps the name of the project folder the file sits in. Message text, tool calls, tool results and file contents are discarded in memory; they are never kept, printed or written.
- **Usage-meter readings you type in**: percentages, the reset times you give, and where you read them.

It does not query Claude's memory or the chat history of the Claude apps, does not read conversation summaries or uploaded files, builds no profile from conversation content, and does not change Claude's behavior across sessions.

**Personal data.** Claude Code names project folders after their local paths, so a project folder name can include your computer's user name. Session ids and model names are not personal data. Usage readings are what you type in.

## What it stores

Two CSV files on your machine, in `~/.my-usage/` or `$MY_USAGE_HOME`: `ledger.csv` (the fields above, one row per Claude Code request) and `readings.csv` (your readings). The HTML dashboard is written only where you ask, and you can delete it like any file. The demo uses a temporary folder and deletes it when it finishes. Nothing else is kept.

## What it sends

Nothing. The script opens no network connection, and the dashboard loads no fonts, scripts or images from the internet. Numbers from the report enter your Claude conversation only when Claude shows them to you, under the same terms as the rest of that conversation.

## Retention and deletion

The files stay until you delete them. Run `python3 skills/my-usage/scripts/my_usage.py paths` from the plugin folder to see where they are, and delete that folder (and any dashboard files you asked for) to remove everything.

## Children

My Usage is not directed at people under 18.

## Contact

Human0, human@maxey0.com, or [GitHub issues](https://github.com/mmc7676/Human0/issues).
