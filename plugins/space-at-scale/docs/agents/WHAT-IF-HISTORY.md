# A mission in a history where something never happened

Human0's command, December 30, 2026: "act like the late heavy bombardment never happened. And plan a flyby mission to Mars as it would be if the
late heavy bombardment never happened." It must not be a guess, it must not be made up, and the what-if must not be dropped.

Code: `server/what-if-words.js`, `what-if-heard.js`, `history-sources.js`, `history-core.js`, `history-plan.js`, `history-prompts.js`,
`what-if-program.js`, `what-if-save.js`. Tests: `server/test-what-if-history.js`. The changed universe follows `docs/WHAT-IF-UNIVERSE.md`.

## Who does what

| Step | Who | What stops it |
|---|---|---|
| Hear the what-if | code, on Human0's own message (a hook) and on the goal | an agent leaves it out: Human0 is asked in a box. Words code can't read: it stops. A normal mission never starts with a what-if in its goal |
| Draft the slice of history | an agent, only what this mission needs | the slice's shape, a date that stands in no quote, a fact that leaves out something that goes with the event |
| Look every source up | code: Crossref, Europe PMC, arXiv, ar5iv | no such paper, another title, a quote that is not in it. A register that doesn't answer is never "no such paper" |
| Read quote against claim, claim against answer | a fresh agent that did not draft it | one pair is mixed up on purpose. A reader who passes it does not count |
| Say yes to the history | Human0, in a box that shows what differs, what nobody knows and what is disputed | no answer is not a yes |
| Plan, step by step | an agent | the mission's own SCW (rule `scw-what-if`): a step that does not follow from the what-if is refused, and so is one that reads Human0's own universe. Dates and numbers of the agent's own are refused; code works them out as ranges, or says what must be measured |
| Read the plan | a fresh agent | one step that ignores the what-if is put in on purpose |
| Save | Human0's second yes | nothing of his own universe is changed |

## How an answer is found, in this order

1. Settled before the event began: as it was. The date must stand in a quote.
2. A claim says what is so without the event: that, with how it is known (measured, a published simulation, a review, an estimate).
3. A law can bound it: the most that being hit can change (law P2, momentum), from a published mass.
4. Nothing says: **unknown**, and it stays unknown.

There is one reading for the event alone and one for each proposed cause gone too. Nothing is averaged. What only the event caused goes with it.

## On the graph

    (:WhatIfUniverse)-[:IS_A_UNIVERSE_IN]->(SCW0)   -[:COPIED_FROM]->(SCW1)   -[:LACKS]->(:History)-[:CAUSED_BY]->(:History)
    (:Claim)-[:SUPPORTS|DISPUTES]->(:History)       (:Claim)-[:CITED_FROM {quote}]->(:Paper)      (:Place)-[:SHAPED_BY]->(:History)
    (:ChangedFact)-[:HOLDS_ONLY_IN]->(:WhatIfUniverse), -[:IS_ABOUT]->(:Place), -[:BACKED_BY]->(:Claim), -[:WORKED_OUT_BY]->(:Law)
    (:PlanStep)-[:FOLLOWS_FROM]->(:WhatIfUniverse), -[:READS]->(:ChangedFact), -[:IS_STEP_OF]->(:WhatIfPlan)

A saved what-if universe has the label `WhatIfUniverse` and not `Space`. The live tools count and walk `Space`, and check 55 of the map lets
`NESTED_IN` run only between two of them; with that label Human0's own universe would seem to have grown.

## What the bombardment's slice says

Mars stays. Its crust is dated 4.547 billion years ago, and the widest dates for the bombardment begin 4.2 billion years ago. The bombardment itself is
disputed, and so is the late migration of the giant planets as its cause. Where Mars is on a given date is unknown, so the plan begins by finding it and
gives no launch date.

## What it does not do yet

- Only a flyby, and only past a body that orbits the Sun. Other goals with a what-if stop and say so.
- One event at a time. Only the bombardment has a prepared slice; for any other event the agents draft one, which takes longer.
- Four of the seven steps (find, cruise, pass, look) have no skill on Context Server 1.7.2. The plan says so.
- The crossing is worked out with the home planet on a round orbit, and the height of the pass is the program's own pick.
- A goal that also asks for a landing, a stay or a date stops and says so. Any other word it does not use is shown to Human0 before his yes.
- The plan takes people and telescopes on Earth for granted, and says so. No paper here says whether they would be there.
- The second reader is an agent. It catches a lot and not all: readers of the same slice disagreed on fine points.
- `plan_trip` and the other tools of the public server still drop a what-if without a word.
