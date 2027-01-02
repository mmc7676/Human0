# A changed universe beside Human0's own

Human0, December 30, 2026: "I want the same thing to happen in space at scale that would happen in my universe ... I want it to be true for all examples."

Human0's universe is SCW1 and is never written to by a what-if. A what-if is a second universe under SCW0, next to it.

## The record

One plain object, the same whatever was changed (`server/what-if.js`, `universeRecord`):

| Field | Holds |
| --- | --- |
| `id` | `SCW1:what-if-` and a slug of the changes, such as `SCW1:what-if-c-x0.5` or `SCW1:what-if-no-late-heavy-bombardment`. The same changes always give the same id. |
| `name` | In words: "Universe with light speed x 0.5" |
| `type`, `parent`, `copied_from` | `what-if universe`, `SCW0`, `SCW1` |
| `changes` | A list. Each entry is one change, told apart by `kind`: |
| | `{ kind: 'constant', constant: 'c', factor: 0.5, was, now, unit }` |
| | The four constants that take a value have `to` in place of `factor`. |
| | `{ kind: 'event_removed', event: '<event node id>', name, jd }` |
| `held` | What was kept the same, in words. A result means nothing without it. |
| `differences` | Rows: `{ law, place, quantity, before, after, times, unit, basis }`. `basis` is `computed`, `estimate` or `unknown` (nobody can compute it; `after` is null and `why` says so). |
| `breaks` | What no longer holds together, each with the law that says so |

A new kind of change adds a `kind` here and one function that turns it into rows. It does not add a second record.

## On the graph

| Link | Tense | Meaning |
| --- | --- | --- |
| `(what-if)-[:NESTED_IN]->(SCW0)` | passive | a sibling of SCW1, never a child of it |
| `(what-if)-[:COPIED_FROM]->(SCW1)` | passive | everything not named in its changes is as in SCW1 |
| `(what-if)-[:CHANGES {factor, value}]->(:Constant)` | present | a changed constant |
| `(what-if)-[:LACKS]->(:Event)` | present | a removed event. The event stays on the graph: it did happen in SCW1. |
| `(what-if)-[:DIFFERS_IN {place, quantity, before, after, times, unit, basis}]->(:Law)` | present | one result. The place is a property, not a link, so no body of SCW1 ever carries a value from another universe. |
| `(:Law)-[:USES]->(:Constant)` | present | read from the running code, not typed |
| `(:Constant)-[:DERIVED_FROM]->(:Constant)` | passive | such as the Stefan-Boltzmann constant from h, c and kB |

Deleting the what-if node and its links leaves the graph as it was.

## Running it

`node what-if.js` alone lists the 43 constants that can be changed and how many of the 326 laws rest on each. A number after `=` multiplies today's value. Four constants are zero or unknown in Human0's universe, so they take the value itself: `thetaQCD` (radians), `nu1` (eV), `wDE` and `Ok`.

`node what-if.js c=0.5` in `server/` prints what holds, what breaks, by which law, and what nobody can work out. `--place Europa` or `--law A2` lists single values, `--json` prints the record. The server tool is `what_if_universe`; `mission_start` takes the same `constants`, and then the pilot's instruments, signal times, routes and limits are those of that universe. Such a flight is not saved to Neo4j.

A check reads `holds: true`, `false`, or `null` where nobody can say. `test-constants.js` fails if any value of Human0's own universe moves, if a constant is typed outside `constants.js`, or if `constant-uses.json` no longer matches what the laws do.
