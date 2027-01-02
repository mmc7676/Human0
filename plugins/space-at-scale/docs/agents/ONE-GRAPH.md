# One solar system, one Europa: decomposition and coverage

December 28, 2026. Asked for by Human0. Branch `space-at-scale-0.17-agent-runtime`, not on GitHub.

## Was Human0 right?

Yes. Checked in the code of commit ec24483 before any change:

| Claim | What the code did | Verdict |
|---|---|---|
| The craft was missing from the solar system graph | It was a drawing in a group that was visible only while the mission panel was open. It was not in the app's list of bodies, had no parent and could not be picked | Right |
| There seemed to be a second Europa | The ice view was a separate scene that replaced the solar system on screen | Right: one Europa in the data, but a replacement in the view |
| Missions had no place in the nested graphs | No mission code named a parent, a node or a link | Right |
| The frames covered the mission | Two fixed blocks, no way to move them | Right |

One part stays as it was: the simulator still keeps the truth (ice depth, life) and Claude still sees only its sensors.

## The model

    Multiverse > Universe > Laniakea Supercluster > Local Group > Milky Way
        Milky Way            GALAXY: holds Sagittarius A* and the Local Bubble
        Solar System         SOLAR SYSTEM: orbits the Milky Way, lies inside the Local Bubble
        Jupiter system       PLANET SYSTEM: Jupiter and what orbits it
            Europa > Europa ice (a subgraph under the one Europa)

- Three graphs nest: planet system, solar system, galaxy. Orbits decide the nesting.
- The Local Bubble is a region. It is a cavity in the gas between the stars, and nothing orbits it. So there are two kinds of
  link: `orbits` and `inside`. The solar system has one of each and is still one node. A region is never a parent, so an agent
  passes through the Bubble and does not become its child.
- An agent has one parent at a time. The parent is the body whose gravity rules where the craft is (Laplace's sphere of
  influence: Earth 924,649 km, Jupiter 48,205,582 km, Europa 9,724 km).
- Membership goes up. A craft at Europa is also in the Jupiter system, the solar system, the Local Bubble, the Milky Way,
  the universe and the multiverse.
- Routes go link by link. Europa to Sagittarius A*: Europa, Jupiter, Sun, Solar System, Local Bubble, Milky Way, Sagittarius A*.

## Decomposition

Each sentence of the request, the change it needed, where it is, and what would catch it being wrong.

| # | Asked for | Change | Where | Check |
|---|---|---|---|---|
| 1 | Frames draggable | A title bar on every frame; drag with mouse, touch or pen, arrow keys too | app/frames.js | page: 5 frames dragged, phone and desktop |
| 2 | Frames adjustable | Eight edges and corners resize; Shift and arrow keys too | app/frames.js | page: 5 frames resized |
| 3 | Frames shrinkable | Shrinks to its title bar | app/frames.js | page: 5 frames |
| 4 | Frames expandable | Fills the view, and goes back to exactly where it was | app/frames.js | page: 5 frames |
| 5 | So the mission can be seen | The mission panel shrinks when a flight starts; the subject is centered in the largest uncovered area | app/mission-view.js `refit`, frames.js `free` | drawn frames looked at, both sizes |
| 6 | Agents deployed on the solar system graph | `deploy` puts one agent node on the app's graph; the craft is one of the app's bodies | space-graph.js, mission-view.js | test: one parent in every phase |
| 7 | One Europa | One node per body; a second Europa is refused by name | space-graph.js | test and page |
| 8 | A subgraph on the Europa node is allowed | `attach` hangs Europa ice off Europa | space-graph.js | test |
| 9 | The subgraph is observable on the solar system graph | The ice has its own frame beside the solar system; both read one clock and one craft state; the craft's label carries the probe's depth | mission-view.js `iceFrame`, `doing` | page: same date and depth in both |
| 10 | Multiverse, universe, Milky Way are graphs and nodes | Chain of nodes with the ids the nested SCWs already use | space-graph.js | test: ids and parents match universe.js |
| 11 | The Local Bubble overlaps the Milky Way; both hold the solar system | One solar system node, one link to each | space-graph.js | test |
| 12 | Pass through the Bubble to leave, but not through the solar system when leaving the Bubble | `route` | space-graph.js | test, both directions |
| 13 | In the solar system means in the Bubble and the Milky Way | `memberOf`; the craft is marked at the Sun's place in both views | space-graph.js, mission-view.js `drawOutside` | test and page |
| 14 | Orbit decides nesting | Moons under planets, planets under the Sun, from the app's own tables | space-graph.js | test |
| 15 | Spacecraft written into the solar system graph's interface | Drawn, labeled, clickable, in the list of bodies, with a details card | mission-view.js | page: clicked and read |
| 16 | A mission's impact shows on the solar system graph | Path, launch, faults, parent changes, landing, breach, halt and loss are marked there | mission-view.js `drawEvents` | drawn frames looked at |
| 17 | (second message) Planet system, solar system, galaxy as the triple nest | `nest` returns those three; the Bubble became a region | space-graph.js | test |
| 18 | (second message) Take the integration of Space at Scale, the Context Plane, agents and the graph off hold | The mission SCW with read, write and enter lists, planning again on an unexpected find, and the topic generator run in the live flight | mission-scw.js, mission-replan.js, mission-integrate.js, mission-view.js `permissions` | tests with SCW, Find, Generate; page: five worlds flown with a stand-in model |

Coverage: 18 of 18 have code and a check. Rows 5 and 16 rest on looking at drawn frames, not on an automatic check.

## Integration: what each file is allowed to do

| Part | Owns | May not |
|---|---|---|
| space-graph.js | Which nodes exist, which links join them, which crossings are allowed | Know the clock on screen, draw, or use the network |
| live-mission.js | The truth, the rules of flight, asking for a crossing | Skip a link: the graph refuses it |
| Claude | One action at a time from sensor readings | Move the craft, change the graph, or see hidden truth |
| mission-flight.js | Where the craft is on a date, and the date each crossing happens | Decide anything |
| mission-view.js | Drawing, the camera, the frames | Add a body other than the craft |

## Two files, one graph

`universe.js` is the graph the MCP server answers from (152 nodes, with members, laws and views). `space-graph.js` is the part a
flight needs, small enough to run in the page, with the craft on it. Both read the same body tables. A test compares every node
they share: same id, same parent, same regions, and the same way out to Sagittarius A*. If one changes alone, the test fails.

The mission's own SCW (MISSION-SCW.md) sits over this graph as a layer of permissions and adds no bodies. The craft enters only
places on its enter list, and a test compares that list with the craft's real parent changes.

The simulator and the drawn path work out the craft's parent separately. If they ever disagree the page reports an error, and a
test fails.

## What is computed and what is an illustration

- Computed: the transfer path, planet and moon positions, the spheres of influence, crossing dates, the craft's pull on its
  parent. At Europa's surface a 2,000 kg craft pulls on Europa with 5.5e-20 m/s^2, so it does not move it, and the page says so.
  The craft's effect on the graph is its presence, path, parent changes and events, not gravity.
- Illustration: the craft's size, its loops around Jupiter before Europa, the height and speed of its orbit at Europa, the
  surface patterns. Because the loops are an illustration, passing another moon on them is not counted as a crossing.

## Not built

- Flights beyond the solar system. The route there is shown; no craft flies it.
- The hosted MCP server has no tool for this graph yet.

## Zero to one: from opening the page to the craft at Europa on the solar system graph

Page: Space at Scale missions. Private to Human0.

1. Open the page. You should see: the solar system with "Mission craft: on Earth", and the Mission panel open.
2. Leave the instructions as they are, tick **Approve the Search for Life pack**, press **Start the live mission**. You should
   see: the panel shrinks to its title bar and "Claude's steps" opens.
3. Watch the craft leave Earth. You should see: the label change to "orbiting the Sun".
4. At Jupiter the view moves in. You should see: "Solar system" open as its own frame, with the same craft at Jupiter.
5. Drag any frame by its title bar, resize it from an edge or corner, and use the buttons at its top right to shrink or expand it.
6. After landing you should see: "Inside Europa's ice" beside Europa, both on the same date.
7. Press **Close** on the mission clock. You should see: the plain solar system with the craft still on it and still flying. The
   small bar at the bottom has **Pause** and **Show mission**.
8. Click the craft. You should see: its details, with "Parent on the graph: Europa" and everything it is also in.
9. Press **Show mission**, then **Panel**, then **Graph**. You should see: where the craft is, the date of each parent change,
   and the way from there to Sagittarius A*.
10. If Claude finds something it didn't expect, "1 thing waits for your yes" appears in its frame. The craft keeps flying either way.
