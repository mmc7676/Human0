# Missions on the Neo4j graph

`region_build`, `mission_run`, `mission_loop` and `mission_fly` read the places, orbits, landing sites and laws they need from Neo4j when the server is connected to it. The app does the math on those numbers. Code: `server/mission-graph.js`.

## Who answers

| `source` | What happens |
|---|---|
| left out | Neo4j when it is connected. If it is paused, unreachable, slow (8 seconds), half loaded or from an older package, the mission stops and says why. The app's own tables answer only when no database is set up |
| `neo4j` | Neo4j, or an error |
| `memory` | the app's own tables, when Human0 picks them for that run |
| `compare` | the mission on both, and whether every decision is the same |

Every run carries `read_from`: who answered, why it was not Neo4j, each step with its source, where Neo4j's numbers differ from the app's, and what is on the graph but not used. Each leg, move and refusal says it too. `graph_status` has `missions.read_from`.

A run is one read of the database, so one flight never mixes two sources. `mission_fly` replays the whole flight on whichever source it names.

## When nothing flies

The graph is right about the universe and the app holds the costs of flying in it, so they have to agree on the places. A mission does not start, whatever the source, when the graph says a body belongs to another parent, Europa has no ocean, a law both holds and does not hold, the Sun or Earth pulls differently, Earth is not at 1 AU, or orbit numbers are for another date.

A missing or impossible number (a negative pull, an orbit stretched past 1) means the graph is half loaded: the mission stops and names it.

## Laws

`MOVES` lists the laws each move rests on and where they must hold. A law with `DOES_NOT_HOLD_IN` at that place, or for an inherited law anywhere above it, refuses the move with rule `law`, the code and the graph's reason. To add a move, add its line there.

The mission's own rules (region, fuel, clean craft, evidence, your stop) are not laws of the universe. They stay in the mission's SCW.

## What still comes from the app

Listed in every run: the pull of the Sun and Earth and the 1 AU start (both checked against the graph), planet masses in slow orbit turning and in Lagrange points, our Moon's position, rock class and density, and the game values. A moon's own orbit is read and checked; none of these four missions uses it yet.

## Landing sites

Eight of the 14 have the published center of the feature they are named for (USGS Gazetteer of Planetary Nomenclature), as `lat_deg`, `lon_west_deg`, `position_of` and `position_source`. The other six are kinds of ground or wide areas, so the graph gives no position and says why. The app's drawing still puts them somewhere; that is an illustration.

## The missions page

A mission flown on the claude.ai page reads the same graph. The page asks Human0's connector, `Space-at-Scale-preview`, for one tool, `mission_places`: every place, orbit, landing site, law and limit in one checked read (about 16 KB). The database login stays on the server. Code: `server/app/graph-link.js` (the read, the check, the words for each failure), `server/mission-tables.js` (the laws and tables both sides share), `server/app/mission-view.js` (the choice and the labels).

- Each run starts on Neo4j. The page reads once, puts the numbers in for the drawing and the mission alike, and shows "Flown on your Neo4j graph" with the time of the read, in the clock, in the log ("Who answered") and in the saved flight.
- If the connector is missing, not allowed or signed out, the server is an older one, or the graph is paused, slow, half loaded, from another version or contradicts the app, nothing flies. The page says what is wrong and how to fix it. `mission_places` never answers from the app's tables.
- The app's memory flies a mission only when Human0 picks it, for that one run, and the whole run is labeled with it.
- The last run is taken off the screen before the next one starts, and the page goes back to its own numbers when nothing flies.
- No craft flies past the edge of the solar system that the graph gives (`reach_km`), live, by fixed rules or mining.
- Bodies the graph has and the page does not draw are named under "Who answered", not used.

What the page must declare when it is published, beside what it has now: `mcp: {servers: [{server: "Space-at-Scale-preview", tools: ["mission_places"]}]}`. The preview server with `mission_places` has to be online first; before that the page says the server is an older version.

The plugin's own app has no connector. It flies from memory and says so on screen.

## Tests

`node test-graph-link.js` checks the page's read with a stand-in connector: every connector error, a paused graph, an answer spoiled one number at a time. With a database set up it also checks the real answer. `node test-missions.js` checks the server's side:


The first part needs no database. With `NEO4J_URI`, `NEO4J_USERNAME` and `NEO4J_PASSWORD` set, it flies the same missions on both sources. It never writes.
