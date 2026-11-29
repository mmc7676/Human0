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

## Does it stay active across a session?

No. Invoking it applies it to that turn only, and nothing in it schedules itself or persists. Invoke it again for each later turn where you want it. In Claude Duet, put `/effort-optimizer` on the first line of each brief a thread receives, so every session that does the work loads it. In the author's own Claude Code session logs it ran only when it was invoked by name, and it never invoked itself. Whether its effect lingers over later turns after one load, or survives context compaction, has not been tested, so don't rely on it.

## License

MIT, see [LICENSE](LICENSE).
