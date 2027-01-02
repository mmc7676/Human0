# Team missions: several agents, one graph

One lead and two to four pilots, each a Claude agent of its own. The lead is the Claude that Human0 talks to: it splits the goal and
never flies. Each craft has one pilot, the `craft-pilot` agent that `node run-missions.js setup` writes for Claude Code.
Everything flown is simulated.

## Who may do what

| Who | May | May not |
|---|---|---|
| Human0 | approve know-how, approve the save, close places to every craft, halt the team | |
| Lead (`team_` tools) | start a team, ask Human0, write to the craft, free the seat of a pilot that is gone, ask for the save | fly |
| Pilot (`craft_` tools, nothing else) | move its own craft, ask Neo4j within its SCW, write to its team | approve, save, halt, run a command, touch another craft |

A pilot's seat has a key. The key opens one craft; only its fingerprint is kept.

## The SCWs

SCW1 (the app and its agents) > the team's SCW > one SCW per craft. Each holds no more than the one around it: what may be read, what may be
changed, where it may go, which actions. What Human0 closes is closed for the team, so for every craft. No two craft may use the same landing site.
A craft without a site is a scout: landing is not offered to it, and its SCW refuses it.

## What a pilot knows

1. Its own sensors.
2. The messages that have reached it. They travel at the speed of light. The program adds the sender's own results, so no reading rests on a pilot's word.
3. Neo4j, through `craft_look_up`: places on its way, its sites, laws, and earlier flights. An earlier flight shows only if it was flown in the same
   simulated world (seed) and had ended by this craft's date. A place outside its SCW is refused (`scw-read`). Each question is on the record.

How a step is done still comes from the Context Server, and never from Neo4j.

## One clock

Each craft has its own simulated date. A craft decides only when no teammate it listens to is earlier in time, so no message can arrive in its past.
`listens_to` says whom it waits for; left out, that is every craft at the same moon. A teammate that makes no move for ten minutes, while nothing
holds it up, is left behind: the craft flies on. What that teammate sent before still arrives, what it says later doesn't, and the record says so
(`flew_on_without`). The lead's word is dated no earlier than the latest thing the lead has looked at, so it can't carry a future back.

## The record

One yes, one write, all or nothing. For each craft the same record as for a single mission, and for the team:

    (lead:Agent)-[:ASSIGNED]->(m:Mission)-[:BELONGS_TO_TEAM]->(team:Mission)
    (craft:Agent)-[:FLEW]->(m)
    (craft)-[:SENT]->(message:Event)<-[:RECEIVED]-(other:Agent)

`ASSIGNED`, `SENT` and `RECEIVED` are past links: agent, `done_at`, `jd` and what was read. `BELONGS_TO_TEAM` is present tense. `setup` adds these four
link types to the graph once (`SavedRecord:LinkType` nodes), so the map needs no reload. A later map load keeps them.

## Not built

The missions page still flies one craft. Mining is not a team goal. No craft can change another craft's state (no docking, no towing).
A gravity assist is not a move yet.

Files: `mission-team.js` (the rules), `team-program.js` (the tools), `team-record.js`, `team-save.js`, `test-team.js`.
