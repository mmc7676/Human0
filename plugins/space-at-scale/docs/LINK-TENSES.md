# Link names and their tenses

Made from `server/link-tenses.js`, the only list. The property names on a renamed link stay as they were, unless a line below says otherwise.

| Now | Was | Tense | Reads as |
|---|---|---|---|
| `ORBITS` | same | present | Place is bound by the gravity of, and goes around Place |
| `IS_INSIDE` | INSIDE | present | Place is held in a place, or lies in a region Place |
| `HAS_ORBIT` | same | present | Place has these orbit numbers Orbit |
| `IS_AROUND` | AROUND | present | Orbit is an orbit around Place |
| `IS_MEMBER_OF` | MEMBER_OF | present | Place/Signal is on the list of Space |
| `HAS_EVENT` | HAD_EVENT | present | Place has this dated event; the date on the event says whether it has happened yet Event |
| `HAPPENS_AT` | AT_PLACE | present | Event is an event at Place |
| `LEAVES` | CROSSED_FROM | present | Event is a crossing out of Place |
| `ENTERS` | CROSSED_TO | present | Event is a crossing into Place |
| `HEADS_FOR` | GOING_TO | present | Craft is on its way to Place |
| `HOLDS_IN` | EVALUATED with applies: true, turned around | present | Law is a law that holds in Space |
| `DOES_NOT_HOLD_IN` | EVALUATED with applies: false, turned around | present | Law is a law that does not hold in, for the reason in why Space |
| `GIVES` | same | present | Law gives this value, at the date in jd, for Place/Signal/Event/Orbit |
| `USES` | new | present | Law uses the constants of Law |
| `GOVERNS` | new | present | InheritanceRule says how a child space takes on Law |
| `PERTURBS` | same | present | Place turns the orbit of Place |
| `RAISES_TIDE_ON` | same | present | Place stretches Place |
| `RESONATES_WITH` | RESONANT_WITH | present | Place keeps step with the orbit of Place |
| `HAS_NEXT_ORBIT_OUT` | NEXT_ORBIT_OUT | present | Place has as its next neighbor outward Place |
| `IS_IN_MISSION_SCW` | IN_MISSION_SCW | present | Place/Event/Evaluation is simulated, and held in the mission space MissionScw |
| `IS_STORED_IN` | new | present | OutsideTable keeps its rows in OutsideDatabase |
| `IS_COLUMN_OF` | new | present | OutsideColumn is a column of OutsideTable |
| `MEANS` | new | present | OutsideColumn is the column that holds Meaning |
| `IDENTIFIES` | new | present | OutsideColumn is the column that names, with the value in key, Star/Mission |
| `HOLDS_ROWS_FOR` | new | present | OutsideTable holds the rows, by the flight and the dates on this link, of Event |
| `ASKS_ABOUT` | new | present | OutsideQuestion is a question about Event |
| `WORKS_IN` | new | present | Agent acts only inside AgentScw |
| `LIES_WITHIN` | new | present | AgentScw is an SCW with its outer edge at Space |
| `PERMITS_READING` | new | present | AgentScw lets its agents read OutsideColumn |
| `BELONGS_TO_TEAM` | new | present | MissionScw/Agent sits inside the space of its team MissionScw |
| `RESTS_ON` | new | present | Skill rests, by the words in evidence, on Law |
| `NESTED_IN` | same | passive | Space is nested in Space |
| `ANCHORED_TO` | same | passive | LagrangePoint is anchored to Place |
| `SCOPED_TO` | same | passive | Law/InheritanceRule/RelationType/LinkType applies from this space down, and is scoped to Space |
| `JOINED_BY` | new | passive | Space is joined to its parent by RelationType |
| `SOURCED_FROM` | new | passive | Place/Signal/Orbit has values sourced from Dataset |
| `DERIVED_FROM` | same | passive | Law is derived from Law |
| `SENT_BY` | same | passive | Signal is sent by Place |
| `LINKED_TO` | same | passive | Craft is linked by radio to Place |
| `AIMED_AT` | TARGETS | passive | Mission is aimed at Place |
| `BASED_ON` | new | passive | Evaluation/RelationType is based on Law |
| `APPLIED_TO` | new | passive | Evaluation is applied to Place |
| `ANSWERED_FROM` | new | passive | OutsideQuestion is answered from the rows of OutsideColumn |
| `CONCLUDED_FROM` | new | passive | Evaluation is concluded from the answer to OutsideQuestion |
| `GUIDED_BY` | new | passive | Event/Mission is guided, by the agent's own word, by Skill |
| `CHECKED_BY` | new | passive | Event is checked against a law by Evaluation |
| `FLEW` | ON_MISSION | past | Agent flew Mission |
| `DECIDED` | HAD_EVENT, for the steps an agent chose | past | Agent decided on this step Event |
| `FILMED` | new | past | Agent filmed this event Event |
| `EVALUATED` | new | past | Agent evaluated a law for a place, with this result Evaluation |
| `ASSIGNED` | new | past | Agent assigned this mission to a craft of its team Mission |
| `SENT` | new | past | Agent sent this message to its team Event |
| `RECEIVED` | new | past | Agent received this message, no sooner than light could carry it Event |
| `ASKED` | new | past | Agent asked an outside database this question OutsideQuestion |
| `PLANS_TO_VISIT` | new | future | Agent plans to visit Place |

## What changes besides the name

- `EVALUATED` between a place and a law is gone. `(:Law)-[:HOLDS_IN {why}]->(:Space)` and `(:Law)-[:DOES_NOT_HOLD_IN {why}]->(:Space)` replace it: turned around, and without `applies`.
- `EVALUATED` now means what it says: `(:Agent)-[:EVALUATED {agentId, done_at, jd, read}]->(:Evaluation)`, and the evaluation is `BASED_ON` a law and `APPLIED_TO` a place, with its result on the node.
- A past link needs `agentId` (the agent it starts from), `done_at` (when it was done, on our calendar), `jd` (the date in the simulation) and `read` (what the agent read, a list). A future link needs `agentId`, `planned_at`, `jd` and `mission`. The tense goes by `done_at`, never by `jd`.
- The test flight's decisions are `DECIDED` links. Its crossings stay `HAS_EVENT`.
- To add a link type, add its line to the table first. A name whose shape does not match its tense is refused when the file loads.
- No node stands alone. Every law is `DERIVED_FROM` another or carries `root: true` and `root_why`. The export stops at a node with no link, and a check looks for one.

## Links of a changed history

`IS_A_UNIVERSE_IN`, `LACKS`, `COPIED_FROM`, `CAUSED_BY`, `SHAPED_BY`, `SUPPORTS`, `DISPUTES`, `CITED_FROM`, `HOLDS_ONLY_IN`, `IS_ABOUT`, `BACKED_BY`,
`WORKED_OUT_BY`, `FOLLOWS_FROM`, `READS`, `IS_STEP_OF` and `PLANNED_IN` are present or passive: they say what a paper, a universe or a plan is, not what an
agent did. `docs/agents/WHAT-IF-HISTORY.md` shows where each one runs. The mission program writes their `LinkType` nodes with the first save.

## For whoever builds the next map

The outside database add-on writes its twelve `LinkType` nodes itself, labeled `SavedRecord`, because map 1.2.0 does not have them. The mission program does the same for the four of a team and the three of the skills. A later map made from this table has them too, and Neo4j refuses two `LinkType` nodes with one name. So before that map's loader creates nodes, it must remove `(:SavedRecord:LinkType)`. It should also put the links of `OutsideQuestion` back from `links_json`, as it does for missions. Until then, `run-outside.js setup` does that.
