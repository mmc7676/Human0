# The mission SCW, planning again in flight, and the topic generator

Built December 28, 2026 (UTC) after Human0 lifted the hold on joining Space at Scale, the Maxey0 Context Plane, agents and the graph.

## One nest, by orbit

| Graph | Its parent | What decides it |
|---|---|---|
| Planet system (moons around Jupiter) | Solar system | the moons orbit the planet |
| Solar system | Galaxy | the planets orbit the Sun, and the Sun orbits the galaxy |
| Galaxy | Local Group, and above it the universe and the multiverse | already in the graph, unchanged |

The Local Bubble is a region. Nothing orbits it, so it is no node's parent. The solar system **lies inside** it by position, and
so does everything in the solar system. A craft leaving for Sgr A* leaves the solar system first, then crosses the Bubble's edge
(about 660 light years out in that direction), while its parent stays the galaxy. Code: `universe.js` (`orbitChain`, `regionsOf`,
`crossings`, `nestingEvals`). Tool: `scw_relations` with `id` and `to`. Existing ids (SCW4, SCW5, SCW6 and so on) did not change.

## The mission SCW (`server/mission-scw.js`)

A permission layer over two graphs. It holds no bodies, so there is still one Europa.

| List | Meaning | Europa mission |
|---|---|---|
| read | the agent may sense or look up this node | the solar system, Earth, Jupiter, Europa, its four sites, its own craft and log, the Context Plane skills that cover its plan |
| write | the agent may change this node | its craft, its log, the draft queue, the four sites |
| enter | the craft may become a child of this node | the Sun's, Jupiter's and Europa's systems |

- Every action is checked before it happens: `scw-read`, `scw-write`, `scw-enter`, `scw-dates`, `scw-action`, `scw-closed`. A refused action changes nothing.
- Region and fuel limits come from the SCW too.
- The mission SCW is a child of SCW1 (Space-at-Scale App + Agents). A child wider than its parent is not created.
- The agent cannot widen its own SCW. Human0 can, but not past the parent. No list ever lets an agent write a Context Plane skill.
- Ending or halting the mission closes it. Halting the parent stops every mission below it. Logs stay readable.

## Mining missions have the same lists

`createMiningScw` in `server/mission-scw.js`; `mission-agent.js` asks it before every step. No mission flies without one.

| List | Mining mission |
|---|---|
| read | the solar system, Earth, the launch site, every body the builder agent mapped, the planets and Lagrange points in the region, its own craft and log, the Context Plane skills it uses |
| write | its craft, its log, the mapped bodies. Never a planet, the solar system or a skill |
| enter | the solar system, Earth, and every place on the read list it can fly to |

- `keep_off`: bodies the craft may look at, fly to and assay, but never mine. `keep_out`: places it may not even look at, or a skill it may not use (`skill:<id>`). Both are inputs of `mission_run` and `mission_loop`.
- A kept-out body is not on the agent's map, so it never shows in its plan, its sensing or its log.
- The agent plans round what it may not mine. A script is refused at that step, and nothing changes there.
- `not_after_jd` (`mission_run`): the craft must be home by then, or it does not leave.
- The way home cannot be taken away. A misspelled name is an error; on live flights too, where it used to do nothing.
- Lagrange points are positions, not bodies. They are written `SCW6#sel2`, under the solar system.

The scripted moon playback (`mission_loop` on a moon) still has region and fuel limits only, and says so if it is given lists.

Two older faults fixed on the way: a scripted craft that waited for a launch window was aimed at where its first target had been
before the wait, and a trip by way of a Lagrange point could end up to 0.63 km/s over its fuel budget.

## The graph guides the flight

Before, the Context Plane only opened or closed the gate at launch. Now each decision shows the pilot the skills that cover the
stage it is in, in the graph's own words, and the record keeps the graph path of the skill it used.

## Finding something it didn't expect (`server/mission-replan.js`)

Three finds can be hidden in a world: a metallic body, a warm patch, moving cracks. The pilot sees nothing of them until a scan does. Then:

1. The pilot logs it and goes on, or sends it back to planning.
2. Planning turns the find into a step and runs the same coverage check as the first plan.
3. Covered: a study opens once Human0 lets this mission read that skill. Not covered: a request for a new topic.
4. The craft flies its first plan meanwhile. It never waits.

| Find | Live graph, December 28 | What it needs |
|---|---|---|
| warm patch | covered, 0.310, Flow and Heat Transfer Analysis | his yes to add that skill to the mission |
| metallic body | 0.338, Anomaly Forward Modelling, but under Earth geophysics, out of scope | his yes to the drafted Space Mission Operations pack |
| moving cracks | 0.309, Earthquake Location, but under Earth geophysics, out of scope | a new topic |

The scope check rejects two Earth geophysics skills that a person might reuse. That is the rule working as written: allowing
Earth skills for space work is Human0's choice, not the loop's.

## The topic generator inside the loop

One model call drafts the pack. Code checks ids, roles, sizes, whether it covers the step, and that every MCP server is one
already verified. A second call, which never sees the drafter's brief, tries to find what is wrong with it. One repair is
allowed, four calls at most. The result waits for Human0. Nothing joins the graph without him.

First draft: `apps/space-at-scale-mcp/topic-pack/planetary-tidal-cracks.json` (3 concepts, 3 skills, 3 agents, 2 servers). It was
written by hand by a Claude session from the exact prompt the loop sends. It passed the code check here and `validate_topic_pack` on the
live Context Plane (ok, no problems, no warnings). It has had no independent review, and it is not approved or loaded.

## Using it

- **In code**: `mission-integrate.js` `prepareMission()` returns `sim`, `scw`, `waiting()`, `approve(ids, 'Human0')` and `draft(ask)`. `waiting()` is one list, and `approve('all', 'Human0')` takes all of it.
- **Over MCP**: `mission_fly`. Send the decisions so far; it replays them and returns the sensors, the open actions, the skills, the lists and what waits for the human. It stores nothing.
- **In the page**: the engine carries `scw`, `replan`, `integrate` and `finds`; `app/mission-view.js` draws them.

## Limits

- Live flights cover ocean moons only.
- `mission_fly` trusts its caller to pass only approvals Human0 gave. The lists bound the pilot, not a dishonest caller.
- The finds, and what a study returns, are game values.
- With none of this attached the simulator is unchanged: 80 of 80 flights came out identical to the earlier version, prompts included.
