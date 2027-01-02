# How Space at Scale works, on the graph

`server/system-graph.js` reads the running code and writes it as nodes labeled `SystemPart`, beside the universe. 281 nodes, 967 links on December 31, 2026. `test-system-graph.js` holds it to the code.

| Label | How many | What it is |
|---|---|---|
| `Program`, `Tool` | 4, 79 | the MCP server, the app, the mission program, the outside data program, and every tool they offer |
| `AgentRole` | 20 | pilots, team lead, builder, mining agent, drafters and readers, the outside data agents, the two agents inside Aura |
| `PermissionScw` | 32 | what an agent may do, each inside one parent up to `scw:SCW0`. `LETS_READ`, `LETS_CHANGE` and `LETS_ENTER` point at real places. These are permissions; the universe's own spaces with the ids SCW1 and SCW2 are places |
| `ScwRule` | 47 | each rule that refuses a move, the program that enforces it, the SCWs it bounds, the moves it was seen to refuse |
| `Move`, `MissionKind`, `MissionStep`, `Find`, `Fault` | 25, 5, 26, 3, 3 | what a craft can do, the kinds of mission with their steps, what can happen on the way |
| `RoutingRule`, `QuestionKind`, `Source` | 1, 5, 5 | who answers which question, and nobody else |
| `Process`, `LoopStep`, `MissionCheck` | 2, 14, 10 | the mission loop and the ten checks |

**It describes the programs; no program reads it.** Changing a node here changes nothing they do.

What it would take for the programs to read the routing rule from the graph: load the rule at the start of each run in `mission-ask.js` and the five places that set up an asker; refuse a rule that names a source with no connector, or that gives a question two sources or none; keep one rule in code, because the program must know Neo4j before it can ask Neo4j for the rule; and take a change only on Human0's yes, because whoever can change that node decides whom every mission believes.

Left out, and why

- Topics and skills: the Context Server is their master, and a copy would go stale.
- The outside database's tables, columns and link types: that program's setup writes them itself, and a map load keeps them.
- Addresses of servers and where things are hosted: they change without the code changing.
- Which moves of a mining flight each rule refuses: seen flights are flights to moons only.

Found on the way, not changed: a route of the Context Server is drawn between stars for 12 of its domains. A path of any other domain is refused, because no star stands for it.
