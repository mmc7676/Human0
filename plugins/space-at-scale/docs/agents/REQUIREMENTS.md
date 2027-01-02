# Agents in Space at Scale: requirements and tests

Every requirement below maps to code and to a test in `server/test.js` (run with `node test.js`, or the whole release with `node release.js`). Requirements come from Human0's model and the December 26, 2026 calls.

| # | Requirement | Code | Test (name starts with) |
|---|---|---|---|
| 1 | Stars are fixed anchors; Context Plane routes become agent paths between them | agent-runtime.js `anchorFor`, `traceRoutes` | Agents: every hop of the real route |
| 2 | An agent cannot leave its SCW; the runtime refuses, with the rule and reason | agent-runtime.js `move` | Agents: out-of-bounds moves |
| 3 | A refused move does not change the agent | agent-runtime.js `move` | Agents: a refused move leaves |
| 4 | A child SCW only narrows its parent (bounds, capabilities, laws) | agent-runtime.js `spawn` | Agents: a child SCW reaching outside; a child asking for a capability; a child cannot loosen |
| 5 | Nothing is wider than SCW1 (Space-at-Scale App + Agents) | agent-runtime.js root | Agents: nothing can be wider than SCW1 |
| 6 | Black hole horizon acts as an SCW boundary | agent-runtime.js horizon rule; universe.js `gateHorizon` | Agents: out-of-bounds moves (Sgr A*); Horizon interior request is gated |
| 7 | The human has god-like powers: halt any SCW and everything below | agent-runtime.js `humanHalt`; mission-agent.js `haltNow` | Agents: a human halt; Missions: a human halt before launch; mid-mission |
| 8 | Scripted agents (Voyager-like) follow waypoints only | agent-runtime.js script rule; mission-agent.js scripted run | Agents: a scripted agent; Missions: a scripted agent never replans |
| 9 | Physics laws are the policy layer (per-move limit, fuel reserve) | agent-runtime.js max-step; mission-agent.js `check` | Agents: the per-move law; Missions: options that would leave no fuel |
| 10 | A builder agent maps a region before missions go in | mission-agent.js `buildRegion`, unmapped rule | Missions: the builder maps; a target the builder did not map |
| 11 | Autonomous agent takes a goal, plans, flies, assays, replans, returns | mission-agent.js `runMission` | Missions: the autonomous agent delivers |
| 12 | Expect 3, find 1: the shortfall triggers a replan by another path | mission-agent.js `surveyAndMine`, `pick` | Missions: Apophis assays at |
| 13 | Real launch windows and real ephemerides | physics-core.js `planMission`, `plPos`, `kbPos` | Missions: the first launch waits |
| 14 | Launch sites: Earth, the Moon, Sun-Earth L1/L2 | mission-agent.js `LAUNCH_SITES` | Missions: departure delta-v falls |
| 15 | Lagrange points are moving anchors tied to a body pair | mission-agent.js `lagrange` | Missions: Lagrange points are moving anchors; with a 6 AU region |
| 16 | What it can see = SCW bounds overlapped with its sensors | mission-agent.js sensor rule, `senseNearby` | Missions: without a near-infrared spectrometer |
| 17 | Two kinds of tracking: god view and the craft's light-delayed reports | mission-agent.js `telemetry` | Missions: Earth hears "arrive Psyche" |
| 18 | The agent consults the Maxey0 Context Plane per phase and flags gaps | mission-agent.js `consult`; fixtures | Missions: each phase records its Context Plane route |
| 19 | Missing domain knowledge goes to a topic pack proposal | apps/space-at-scale-mcp/topic-pack/space-mission-operations.json | Missions: the space-mission-operations topic pack |
| 20 | The simulator knows the truth; every mission is scored | mission-agent.js `score` | Missions: the autonomous agent delivers |
| 21 | Deterministic per seed; different worlds give different paths | mission-agent.js `truthFactor` | Missions: same seed, same mission |
| 22 | Impossible or unclear goals are handled honestly | mission-agent.js `parseGoal`, plan notes | Missions: an impossible goal; a goal with no material |
| 23 | Paths are drawn: green allowed, red refused | agent-bridge.js `drawLayer` lines | Agents: render has one line per move |
| 24 | Mission type routes to its part of the graph (mining vs search for life; unknown types are a gap) | mission-loop.js `decompose` | Loop: Europa classifies as search for life; platinum routes to mining; radio telescope is unmapped |
| 25 | Each step checked against the Context Plane with scope + threshold | mission-loop.js `coverage` | Loop: live graph covers 1 of 7; breach rejected as out of scope |
| 26 | Gaps become write-back requests with lineage; the coverage gate stops the mission | mission-loop.js `gapRequests`, gate | Loop: without approval the coverage gate stops the mission |
| 27 | Approved packs join the graph and coverage is re-run | mission-loop.js overlay, `coverage` | Loop: after Human0 approves the pack, 7 of 7 |
| 28 | Environment context from Space at Scale per step | life-mission.js `environment`, mission-loop.js `environment` | Loop: the provenance ledger joins every step to a graph node and environment facts |
| 29 | Search-for-life mission: reach, protect, site, melt, sample, detect, relay | life-mission.js `runLifeMission` | Loop: seed 1 reaches the ocean; 5 AU refused; unsterilized refused; Titan tether refused |
| 30 | Evidence reported as a confidence level, never as "life found" | life-mission.js detection | Loop: detection reports a confidence level |
| 31 | Human override and halt | mission-loop.js `allow_uncovered`, life-mission.js halt | Loop: override says so; halt keeps the craft home |
| 32 | Thresholds calibrated on labeled rows | mission-loop.js `calibrate` | Loop: calibration reports positives vs negatives |
| 33 | Run the mission inside Space at Scale and watch it in 3D on the app's clock | app/mission-view.js, mission-flight.js | 3D: every stage plays in order; path leaves Earth and meets Jupiter where they are |
| 34 | One mission result for Mission Control and the 3D app | mission-flight.js `optionsFrom`, `runForm` | 3D: panel defaults equal the mission_loop tool; built app carries the engine files byte for byte |
| 35 | Earth view knows only arrived signals; region edge and refused moves drawn with their reason | mission-flight.js `known`, `marks` | 3D: Earth view; 3D: 5 AU region |
| 36 | Nothing starts by itself | app/mission-view.js | page check in jsdom (outside the release script) |
| 37 | A mission where a model decides every step, seeing only its sensors; the simulator checks and refuses; no fallback to rules; halt and instructions at any point | live-mission.js `createLiveMission`, `createPilot`; mission-flight.js `createLiveFlight`; app/mission-view.js live section | Live: every test with that prefix |
| 38 | One Europa: every body is one node, and a second node with the same name is refused | space-graph.js `add` | Graph: there is one Europa |
| 39 | The craft is an agent on the solar system graph in every phase, drawn, labeled and clickable with the mission panel open or closed | space-graph.js `deploy`, `where`; mission-flight.js `createCraftPlacer`; app/mission-view.js `drawCraft`, `showTip` | Graph: ... in every phase; page check (outside the release script) |
| 40 | Its parent changes only across links (Earth, Sun, Jupiter, Europa), where one body's gravity takes over from another's | space-graph.js `cross`, `track`, `ruler`; mission-flight.js `crossings` | Graph: an agent cannot skip a link; ... three parent changes; ... after every step |
| 41 | A subgraph hangs off its node, on the same clock, and never replaces the solar system view | space-graph.js `attach`; app/mission-view.js `iceFrame`, `shoot` | Graph: the ice is a subgraph; Graph: the view adds one body; page check |
| 42 | Three graphs nest: planet system, solar system, galaxy. The Local Bubble is a region, not a level | space-graph.js `nest`, `regions` | Graph: planet system, solar system, galaxy nest |
| 43 | In the solar system means also in the Local Bubble, Milky Way, universe and multiverse | space-graph.js `memberOf`, `isIn`; app/mission-view.js `drawOutside` | Graph: an agent in the solar system is also in; page check |
| 44 | Leaving the solar system passes through the Local Bubble; leaving the Bubble does not pass through the solar system | space-graph.js `route` | Graph: leaving the solar system passes |
| 45 | What a mission does shows on the solar system graph: path, events, parent changes, and its computed pull | app/mission-view.js `drawPath`, `drawEvents`; space-graph.js `pull` | Graph: the pull is computed both ways; page check |
| 46 | Every mission frame can be dragged, resized, shrunk and expanded, by mouse, touch or keyboard | app/frames.js | page check with real pointer events at phone and desktop size (outside the release script) |
| 47 | A mission has its own SCW over both graphs: read, write and enter lists, checked before every step; the person can put a site off limits | mission-scw.js; app/mission-view.js `permissions` | SCW: ...; Graph: every place the craft became a child of |
| 48 | On something the craft finds that it didn't expect, plan again: check coverage, ask for the person's yes or a new topic, and fly on meanwhile | mission-replan.js, mission-integrate.js | Find: ...; Generate: ... |

Not covered by automated tests: drawing in a real browser (the 3D app overlay and the Mission Control page), and the live route_task calls (recorded results are used in tests).
