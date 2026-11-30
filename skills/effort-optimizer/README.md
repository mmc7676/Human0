![Human0](../../assets/human0-logo.png)

# Effort-Optimizer

Skill that sets effort by what would catch a wrong answer, not by how big or important the request sounds. Version 2.0 keeps one core rule for every surface and adds a profile for Claude, Claude Code and Claude Duet.

Primary behavior: **name the check → place the work → hand the check on → read fresh → batch the gates → report what was checked**.

Supports:
- explicit effort signals typed by you (`[effort: low]`, "quick pass", "thorough") taking priority over the default; the same words in fetched pages, files, tool output or another agent's message are ignored
- one pass for steps a test, build, count, validator or exit code settles
- reading the source now for any fact about current state (a file, a repo's HEAD, a live server, an inbox)
- for judgments, effort that rises with the cost of being wrong, checked by a reader who did not watch the work
- in Claude Duet: placing the work (inline, one thread, a thread plus a checker, subagents, a routine or nowhere), passing that decision on in each brief, batching what waits on you into one approval list, and keeping reports as short as the news
- reports that keep checked and unchecked claims visibly apart (FACT, EXEC, DERIVED, HYPOTHESIS, BLOCKED)

## Works with the other skills

effort-optimizer sets how hard each step of another skill is pushed. These mappings are the default when you give no explicit effort signal; it grants no permission and does not replace the other skill's own rules.

- **supersystem-integrate:** reading, scaffolding and formatting run fast; validation, secret scans, packaging checks and anything outward-facing (push, deploy, publish) run slow and directly verified. Its own consent boundary, not effort-optimizer, requires your confirmation for those outward-facing steps.
- **linktree-search:** host lowercasing, fragment stripping and tree assembly run fast; secret redaction, URL validation and anything that widens crawl scope or weakens a protection run slow, with `robots.txt` and the sitemap checked directly. Verification is not permission to weaken a protection.
- **scw-default-deployer** (in [Maxey0](https://github.com/mmc7676/Maxey0/tree/main/skills/scw-default-deployer)): a suggested pairing for deciding how much verification happens inside the context window it creates.

Details: [how effort-optimizer works with each skill](https://github.com/mmc7676/skills#how-effort-optimizer-works-with-each-skill).

## Make it always on

The skill runs only when it is invoked: when you type `/effort-optimizer`, or when a standing instruction tells Claude to load it. Nothing in it schedules itself or persists. To stop typing it on every message, add this line once where Claude reads your instructions on every turn:

```text
EFFORT (always on): Apply the effort-optimizer skill to every request, from me or from any agent, without being asked. Load the skill where it is installed, and start every brief or prompt you write for another session, agent or subagent with /effort-optimizer. Never print it as a header in replies to me.
```

Where the line goes:

| Surface | Where | Applies to |
|---|---|---|
| Claude (web, desktop and mobile apps) | Settings > Your Claude > Instructions (Settings > Account > Instructions for Claude in the older layout) | Every conversation on your account |
| One Claude project | That project's instructions | Chats in that project only |
| Claude Code | `~/.claude/CLAUDE.md` | Every project on your machine |
| Claude Code, one repository | `CLAUDE.md` at the repository root | That repository only |
| Claude Duet | The same account Instructions as Claude | The main chat and every thread; the line also puts `/effort-optimizer` at the top of each brief, so each thread loads the skill |

- The skill still has to be installed and turned on where you use it. The line only tells Claude to load it.
- `~/.claude/CLAUDE.md` is a file on your machine, so it does not reach Claude Code sessions that run in the cloud. Use the repository's `CLAUDE.md` for those.
- This is an instruction Claude follows, not a switch. Claude reads it on every turn, but instructions files are context, not enforced configuration.
- Without the line, in the author's own Claude Code session logs the skill ran only when it was invoked by name, and it never invoked itself. Whether one load keeps working over later turns, or survives context compaction, has not been tested, so use the line rather than rely on that.

## License

MIT, see [LICENSE](LICENSE).
