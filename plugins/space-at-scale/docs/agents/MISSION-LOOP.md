# The mission loop: Space at Scale + the Maxey0 Context Plane

Human0's process (December 26, 2026), finished and built. Code: `server/mission-loop.js` (the loop),
`server/life-mission.js` (search-for-life executor), `server/mission-agent.js` (mining executor). Tool: `mission_loop`.
Page: Mission Control (built from the same files).

## Two graphs, one rule

| Graph | Answers | Source | When a step is missing |
|---|---|---|---|
| Maxey0 Context Plane (SCW3) | **How**: domain → topic → concept → skill → agents → MCP servers | hosted `route_task`; approved topic packs | a topic-generation agent writes that part of the graph |
| Space at Scale (SCW1/SCW2) | **Where, when, what is allowed**: bodies, positions, launch windows, ice sites, SCW bounds, laws | physics core, ephemerides, builder agents | a builder agent maps that part of space (`region_build`, `densify_region`) |

Neither write is trusted until it is validated and Human0 approves it. On his own computer the mission program does both: see MISSION-PROGRAM.md.

## The steps

| # | Step | What happens | Built |
|---|---|---|---|
| 0 | Bounds | Human0 sets the SCW: region radius, fuel, sensors, laws. Children only narrow. | yes (runtime) |
| 1 | Instructions | His words, e.g. "Reach Europa, breach the surface and search for life". | yes |
| 2 | Decompose | Classify the **mission type** (film an eclipse, mining, search for life). For any other goal Claude gives the steps, and each one is checked like the rest. Film an eclipse: transfer, eclipse, site, land, film, relay, record. Mining: plan, navigate, survey, replan, return. Search for life: classify, transfer, site, protect, breach, detect, relay. | yes (keyword classifier; graph skill `smo-classify-mission-type` drafted) |
| 3 | Knowledge coverage | Each step → `route_task`. Covered only if (a) the path is in scope (spaceflight domain on the live graph, or an approved pack in this mission type's scope) **and** (b) score ≥ threshold. | yes. `route_task` is asked live on every call; if it can't be reached the mission stops. The answers saved in December 2026 are used only when someone asks for `know_how: saved`, and the result says so. The overlay is scored locally |
| 4 | Write-back | Each gap becomes a topic-generation request with lineage: step, task, live result, threshold, instructions. An **agent** drafts the pack (topic-graph-generator skill: concepts, skills, agents, real MCP servers from the registry and the web, with provenance); an **MCP tool** checks it (`validate_topic_pack`). | yes for this mission (packs drafted and validated); the generator now runs inside the loop, see MISSION-SCW.md |
| 5 | Add to graph | Human0 approves → pack joins the graph. Here: a local overlay for the run. Live SCW3: his build and deploy. | overlay yes; live load is his step |
| 6 | Re-run coverage | Same check against live + overlay. **Coverage gate**: every step covered, or Human0 overrides (the run says so). | yes |
| 7 | Environment context | Space at Scale answers per step: is the target in the environment graph, where is it at arrival, which launch windows, which ice sites, which laws. **Environment gate**: a target with no record stops the mission until a builder agent maps it. | yes |
| 8 | Bind the plan | Each step = skill (how) + environment facts (where/when) + laws (may). Fuel for the whole plan is checked before launch. | yes |
| 9 | Execute in the SCW | The runtime checks every move: `scw-boundary`, `fuel-reserve`, `planetary-protection`, `tether`, `human-halt`. Refusals carry the rule and the reason. | yes |
| 10 | In-flight context | Sensors update the environment as the craft flies: orbital radar sounds the ice (±30%), the probe learns the true thickness by melting, assays reveal true grade. | yes |
| 11 | Replan | A surprise inside covered skills replans locally (probe stalls → hop to the next site; asteroid short → next target). A surprise that needs **new knowledge or a new mission type** (e.g. the craft sees gold on a life mission) goes back to step 2 with Human0's gate. | yes, both; see MISSION-SCW.md |
| 12 | Telemetry | Earth hears each report after the light time. God view (truth) vs Earth view (signals). | yes |
| 13 | Provenance + score | Ledger joins every step to its graph node, its environment facts and its outcome. Scores go back as evidence, never as an automatic graph edit. | ledger yes; feedback to the graph proposed |

## Where space context enters (his step 7)

Three times:
1. **At decompose**: the mission type and target must exist in the environment graph (Europa is an ocean world with ice sites; an unknown body is an environment gap).
2. **After the coverage gate, before the plan is fixed**: positions at arrival, launch windows, fuel for the whole plan, SCW bounds, laws, sensors.
3. **Continuously in flight**: radar, assays, the probe's depth. A surprise that existing skills can handle replans in place; one that needs new knowledge goes back through the coverage gate.

## Flying it in 3D (`server/mission-flight.js`, `server/app/mission-view.js`)

**Fly a mission** in Space at Scale opens the mission panel inside the 3D solar system. It runs the same `mission-loop.js`,
`life-mission.js` and `mission-agent.js` as Mission Control, with the same fields and defaults, so both give one result.
`mission-flight.js` is pure: it turns a finished mission into a position, a phase, what Earth has heard, and a camera and
speed for any date. `mission-view.js` is the panel, the drawing and the camera. Nothing runs until Run is pressed.

| Drawn true | Drawn as an illustration, and labeled so on screen |
|---|---|
| planet and moon positions, sizes, dates, the region edge, refused moves, ice depths | craft, probe and lander size; the capture spiral at the planet; the height and speed of the orbit at the moon; surface patterns |

The transfer is drawn as the Hohmann model's ellipse through the real departure and arrival positions; legs whose ends are
not about half a turn apart are drawn as an even sweep. Thera Macula and Conamara Chaos sit at their mapped coordinates
(46.7 S 181.2 W; 9.7 N 272.7 W); other sites are approximate. The page build is `build-mission-3d.js` (kept with the
other page builders, outside this repository).

## Flying it live: a model decides each step (`server/live-mission.js`)

Added after Human0 pointed out that the 3D mission was a playback: `life-mission.js` works out the whole flight when Run is
pressed, by fixed rules, and the 3D view replays it. **Fixed rules** keeps that mode, labeled as such. **Claude, live** is
the default on the page.

1. **Sense**: `observe()` returns only what the craft's sensors have shown. The truth (ice, life, faults) stays in the simulator.
2. **Decide**: one model call returns one action with what it saw, why, and what it passed over.
3. **Act**: the simulator checks that action against physics and the laws, refuses it with the reason, or resolves it and moves time forward. Nothing beyond that step is computed.
4. **Repeat** until the pilot ends the mission, the craft is lost, Human0 halts it, or the call cap (30) is reached.

| Decided by the model | Decided by code |
|---|---|
| launch window and route, fault handling, how to enter orbit, where and how long to scan, plume pass, landing site, melt time and power, second probe, ocean tests, evidence grade, when to report, when to stop | the mission type and coverage gates, whether an action is allowed, what happens when it is taken |

Laws: `scw-boundary`, `fuel-reserve`, `planetary-protection`, `evidence` (a report may not claim more than the data
supports), `human-halt`. If the model cannot be reached the craft waits and says so; there is no rule-based fallback. Three
unusable answers or three refusals in a row stop the flight.

Real: planet positions, launch windows, Hohmann and Lambert transfer energy, light delay, melt physics. Game values: capture
cost, electronics life under radiation, ice, terrain, faults, landing and heater risk, instruments, life. Ocean moons only.
The engine has no network code: the page passes in the model call, so the plugin's own app offers only the fixed-rules mode.
Something the craft finds that it didn't expect can go back to planning in flight: see MISSION-SCW.md.

## MCP tool or agent for topic generation?

Both, split by what each is good at:
- **Agent drafts** (generative, needs search and judgment): the topic-graph-generator skill, pulling from external databases, model APIs and the MCP registry, recording where each piece came from.
- **MCP tool checks and writes** (deterministic, the only write path): `validate_topic_pack` today; a future `add_topic_pack` that versions the graph and stores the lineage record.
- **Human0 approves** between the two. A checker agent that did not draft the pack can review it first.

## Thresholds (measured Dec 26, 2026)

- Live graph: real aerospace matches scored 0.254 to 0.324; off-domain matches scored up to 0.370 (asteroid survey → archaeology). **Score alone cannot separate them**, so scope is checked first. Threshold 0.25.
- Local overlay (TF-IDF over approved packs): lowest real step 0.347, highest uncovered in-domain step 0.353. They overlap by 0.006. Threshold 0.36, above the negatives, because a missed skill costs one write-back and an approval, while a false match flies with the wrong skill.
- Off-domain tasks score up to 0.491 on shared words ("ice", "data", "relay"), so the mission-type classifier and the scope check run before the score.
- `mission_loop` with `include_calibration: true` returns every row.

## Europa, seed 1 (what the tests check)

| Step | Live graph | After approving search-for-life |
|---|---|---|
| classify | no match | overlay 0.531 Classify a Search for Life Mission |
| transfer | covered 0.318 Launch Window Analysis | live |
| site | no match | overlay 0.681 Pick the Landing Site |
| protect | no match | overlay 0.548 Sterilization Check |
| breach | out of scope (Earth oceanography 0.286) | overlay 0.660 Melt Descent Plan |
| detect | out of scope (Earth oceanography 0.278) | overlay 0.503 Ocean Sampling |
| relay | no match | overlay 0.741 Relay and Downlink Plan |

Flight: window 2028-12-28, Jupiter 11.94 km/s, capture 2.5, landing 1.72, total 16.16 of 40 km/s; radar picks
Thera Macula (~3.0 km); the probe melts 4.01 km at 26.77 m/day in 150 days; one of two instruments sees a signal
(confidence level 2: needs an independent check). 1,730 mission days.

## Live, simulated, proposed

- **Live**: the `route_task` and `get_skill` calls, on every mission; `validate_topic_pack` returned ok for all three packs, and the mission program asks it for every new draft. `fixtures/live-coverage-2026-12-26.json` is the saved copy, for tests and for a run that asks for it by name.
- **Simulated**: everything in flight. Ice thickness, life and instrument results are seeded game outcomes. Nobody knows whether Europa has life.
- **Proposed, not loaded**: the search-for-life, space-mission-operations and eclipse-observation packs are not in the live Context Plane.

## Where a mission flies

On the app's own solar system, and nowhere else. `space-graph.js` is the one graph; ONE-GRAPH.md has the model, the full
decomposition and its coverage. A live mission deploys its craft there as an agent node, and the ice view hangs off the
one Europa.
