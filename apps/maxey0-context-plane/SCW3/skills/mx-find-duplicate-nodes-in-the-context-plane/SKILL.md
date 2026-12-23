---
name: mx-find-duplicate-nodes-in-the-context-plane
description: Finds skills, concepts, topics and MCP servers that the Maxey0 Context Plane holds twice, using its own MCP tools er_block, er_resolve and er_unmerge, and turns the result into a short merge list for a pack edit. It scans one kind of node across all 308 topics or one domain or topic, groups duplicates with the reason for each link, sends borderline pairs to review, records Human0's decisions in an append-only log, and splits a group that was wrong. Use after a topic pack or gap-loop run, before a release, or when asked whether the graph has duplicates.
metadata:
  context-plane-concept: mx-memory
  context-plane-label: Find duplicate nodes in the Context Plane
  context-plane-type: procedural
  context-plane-agents: Maxey27:primary Maxey71:checker Maxey394:support
---

# Find duplicate nodes in the Context Plane

The three tools read the served graph and change nothing. The result is a proposal; the graph changes only when a pack is edited and rebuilt.

## Inputs

- **Kind:** `skill` (default), `concept`, `topic` or `mcp`.
- **Scope (optional):** `domain` or `topic`, to check one part of the graph.
- **Log (optional):** the decision log returned by an earlier call. Keep it; send it back to replay decisions.

## Steps

1. **Block.** Call `er_block` with the kind and scope. Check `oversized_blocks_skipped` is empty and `cross_path_pairs` is above zero (duplicates filed under different topics can meet). If a block was skipped, raise `blocking.max_block` or narrow the scope.
2. **Resolve.** Call `er_resolve` with the same arguments and `limit: 500`. Read `summary`: `duplicate_groups`, `nodes_removable` (nodes a merge would remove) and `review_pairs`.
3. **Check each group.** For every group, read `canonical.keep`, `canonical.merge_in` (id, label, path) and each `same_as[].fields`. Keep the group only if the labels and descriptions name the same job. Labels that name different versions or different docs pages never group: the tool already scores them apart.
4. **Decide the review queue.** For each review pair Human0 agrees with, append `{op: "link", a, b, by: "Human0", at, reason}` to the log; for each he rejects, append `{op: "never", a, b, ...}`. Call `er_resolve` again with the log.
5. **Split a wrong group.** Call `er_unmerge` with `group` and `detach` (or `split`). It returns the new log and `undo` (the revokes that reverse the split).
6. **Write the merge list.** One line per group: keep `<canonical.keep>` at `<canonical.path>`; merge in each `merge_in` id. The pack edit moves agents and links from the merged nodes to the kept one, then the build runs.

## Checks

- Same graph and log give the same `state_digest`. Record it with the merge list.
- After the pack edit and rebuild, run `er_resolve` again: every group on the list is gone, and `snapshot_digest` changed.
- No group mixes kinds, and no group is larger than `cluster.max_size` (default 10).

## Sources

- Fellegi, I. P. and Sunter, A. B. (1969), A Theory for Record Linkage, Journal of the American Statistical Association 64(328).
- Server code: apps/maxey0-context-plane/server/src/er.ts; guide: docs/ENTITY_RESOLUTION.md.
