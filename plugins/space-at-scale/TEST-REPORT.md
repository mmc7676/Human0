# Test report

Built 2027-01-02T03:51:32.458Z · version 0.17.0

## test.js: 718 passed, 0 failed, 0 not run

```
PASS 43 tools listed: scw_get, scw_children, scw_search, scw_laws, scw_inheritance_rules, graph_status, physics_laws, sim_state, sim_clock, run_evals, inject_interstellar_comet, events, validate_app_dropin, find_mining_targets, plan_mission, generate_universe, find_mining_targets_parallel, generate_exotic_universe, run_extraction_campaign, plan_trip, link_hidden_universe, remove_state, galaxy_field, galaxy_object, energy_ledger, scw_relations, what_if_universe, exoplanet_system, densify_region, build_galaxy, sky_check, stream_catalog_region, route_trigger, sky_region, star_system, agent_route_trace, agent_scw_spawn, mission_places, region_build, mission_run, mission_loop, mission_fly, open_space_at_scale
PASS graph resource has 148 SCWs
PASS Jupiter system SCW holds 4 moons + Juno
PASS Io inherits laws through 8 levels; Newtonian approximation valid
PASS SCW0 holds quantum laws only, no physical constants
PASS Horizon interior request is gated
PASS SCW6 Voyager 1 = 172.33 AU
PASS SCW6 in 1900: no spacecraft in space (16 listed as not launched yet)
PASS SCW6 on 1980-01-01: Voyager 1 is between Earth and its Jupiter flyby path, 7.36 AU from the Sun
PASS Invalid comet rejected: v_inf_kms must be between 0 and 200
PASS Comet injected, state version 2
PASS Milky Way SCW4 sees the new interstellar object
PASS Event log has the state change
PASS All evals pass from SCW0: 454/454
PASS The inline app embeds the exact physics core the server runs
PASS Space at Scale drops into SCW4 (Milky Way) with no flaws: ✓App declares units this SCW supports; ✓App gravitational parameter matches SCW1 constants; ✓App light-year conversion matches SCW1 constants; ✓App runs the same physics core as the harness; ✓All physics evals for SCW4 and the SCWs below it pass
PASS An app with a wrong G·M☉ is rejected
PASS Lithium search: top target Apophis, 21.39 million t of rock
PASS Iron-analog Psyche excluded as a lithium source
PASS Platinum search includes Psyche (iron analog, flagged unsourced)
PASS Unknown material rejected: No element recognized. Try lithium, nickel, cobalt, platinum, palladium, gold, iron or water.
PASS Apophis first window 2028-08-22, total 424M USD
PASS Ceres SCW carries measured density and sourced composition
PASS Chemistry law inherited from SCW1 down to Ceres
PASS Generated Parallel universe Ψ-2026: G × 0.9911, 8 planets, halo 2.68e+11 M☉
PASS Same seed is idempotent
PASS Invalid seed rejected
PASS SCW0 now holds two universes: SCW1, SCW1:psi-2026
PASS Parallel lithium search top target Ψ26-A8, 16.02 million t
PASS Exotic Ω-2026: threshold 5.97 M☉, 38 of 40 black holes float
PASS Exotic black-hole interior is gated too
PASS SCW0 holds three universes: SCW1, SCW1:psi-2026, SCW1:omega-2026
PASS Campaign: 1.839e+7 years, realized 0.303% of headline
PASS Invalid efficiency rejected
PASS Mars trip: first window 2026-12-04, 259 days, 6.32 km/s
PASS Europa resolves to the Jovian moon
PASS Non-trip request rejected with guidance
PASS open_space_at_scale declares its MCP App view
PASS App resource is self-contained HTML (3.56 MB, mcp-app profile)
PASS open_space_at_scale returns its text fallback
PASS All evals pass with all three universes: 473/473
PASS Milky Way children are typed: superposes 5, lies-inside 1, contains 79, passes-through 1, signals 1
PASS SCW4 laws: summed-field law and signal law present; central-mass (Kepler) law switched off
PASS Sgr A* node holds 44 S-stars (S2 pericenter 120 AU) and superposes
PASS Dark halo node: inferred not detected; over half the pull beyond 11.14 kpc
PASS Solar System boundary is its Jacobi radius in the galaxy field: 1.37 pc
PASS Field at the Sun: stellar disk leads, dark matter 41.4%, v_c 231.21 km/s, Jacobi radius 1.3696 pc
PASS Regimes: Sgr A* (black hole) to 0.003694 kpc; nuclear star cluster to 0.9547 kpc; stellar disk to 10.29 kpc; dark matter halo to 213 kpc
PASS At 20 kpc the dark halo leads with 66% of the pull
PASS At 1 pc the black hole leads
PASS Invalid radius rejected: r_kpc must be greater than 0 and at most 5000
PASS LMC: 306.6 km/s, bound only with dark matter
PASS LMC 500 Myr ago: 107.65 kpc from the center, epoch 499,997,974 BCE
PASS S2: period 16.0518 yr, implies 4309000 Msun
PASS SN 1054: exploded 5445 BCE, seen 1054 CE, shell now 7.4719 kly
PASS SN 1054 two thousand years ago: light on its way, not yet at the Sun
PASS Hulse-Taylor binary: merges in 300.7 Myr, decay -2.4021e-12
PASS Crab Pulsar: characteristic age 1257 yr
PASS Cygnus X-1: black hole, interior gated
PASS Unknown galaxy object rejected with guidance
PASS Out-of-range galaxy time rejected: t_myr must be within 14,000 Myr of today
PASS Ledger: GW150914 radiated 5.54e+47 J; Milky Way rest energy 1.8241e+59 J, binding -3.6161e+52 J
PASS SCW4 state: Sun at -8276.993 pc, 251.85 km/s
PASS GW231123: radiated 16 Msun c^2 (2.8593e+48 J), arrived 2023-11-23 13:54:30 UTC
PASS Vela Pulsar: measured motion 247.3 km/s, distance by independent
PASS Ledger includes the 391-event gravitational-wave catalog
PASS Galaxy evals: 29/29, structure 37/37
PASS The inline app embeds the exact galaxy core the server runs
PASS The inline app embeds the exact galaxy data the server serves
PASS The inline app loads no remote script
PASS galaxy.json was built with the same mass model and frame as the core
PASS Galaxy data counts: {"globular_clusters":161,"satellite_galaxies":50,"pulsars":3563,"black_holes":21,"supernovae":9,"s_stars":44,"gw_events":391,"sun":1,"total":4240}
PASS PROVENANCE.json: 188 artifacts match their recorded SHA-256 and byte length
PASS Comet Human0-1 removed
PASS Milky Way no longer sees the removed comet
PASS Parallel universe 2026 removed: SCW1:psi-2026 (34 SCWs)
PASS Clear all removed: SCW1:omega-2026 (41 SCWs)
PASS SCW0 holds only our universe again
PASS Removing a universe that was never generated is rejected
PASS Graph back to its base size: 148 SCWs (was 223)
PASS Simple hidden universe H matches 7 of 7 observations
PASS Mirror hidden universe H matches 0 of 7: 446 km/s; v(20 kpc)/v(Sun) = 0.70; 19 GeV/cm3
PASS Hidden universe state: light blocked, gravity only
PASS H relates to the harness by shares-gravity
PASS Mirror H removed
PASS Clear all removes the simple H too
PASS All evals still pass after clearing: 451/451
PASS Tiers: paid registers 43 tools, free registers 37
PASS Tiers: every paid-only tool (run_evals, generate_universe, find_mining_targets_parallel, build_galaxy, physics_laws, what_if_universe) is left out of free
PASS Agent: exoplanet_system returns Eta Cet b and c from the archive extract
PASS Agent: densify_region draws 326 generated stars at local density
PASS Agent: build_galaxy places M31 769 kpc from the Galactic center
PASS Agent: sky_check Phaethon on October 5, 5 BCE is V 17.3, not naked-eye
PASS Agent: sky_check rejects a bad date
PASS Catalog stream: Gaia rows convert to the catalog frame and keep only stars inside the sphere (2 of 3)
PASS Catalog stream: space velocity from Gaia proper motion and RV matches the catalog velocity of Eta Cet within 5%
PASS Catalog stream: streamed stars are full base-catalog rows (selectable in the app)
PASS Catalog stream: VizieR column names parse the same way
PASS Catalog stream: both services down gives a clear error
PASS Catalog stream: a Magnify cone returns catalog rows
PASS Hook: route_trigger names the agent for an app trigger
PASS Hook: route_trigger returns nothing for ordinary messages
PASS Magnify: sky_region resolves M42, returns Gaia stars, the bright stars Gaia saturates on, and the survey image
PASS Magnify: services down are reported in notes, not thrown
PASS Systems: "Alpha Centauri B" opens the Alpha Centauri system (A, B, Proxima) with Proxima b confirmed
PASS Systems: TRAPPIST-1 has 7 confirmed planets
PASS Systems: unknown names are a clear error
PASS Neighborhood: 250 nearest stars (Proxima first, Alpha Centauri A findable) and 15548 real sky stars
PASS Neighborhood: Proxima sits 4.226 ly from the Sun in the solar system frame
PASS Agents: every hop of the real route "plan a spacecraft trip to Mars with launch windows and delta-v" stays inside its SCWs (3 moves, Vega > Alsafi > 61 Cyg > Achird)
PASS Agents: every hop of the real route "find asteroids rich in platinum and estimate mining value" stays inside its SCWs (3 moves, Pollux > HD 76943 > 37 Gem > Lam Aur)
PASS Agents: every hop of the real route "review a pull request for security vulnerabilities" stays inside its SCWs (9 moves, Rigil Kentaurus > Guniibuu > HD 191408 > Bet Hyi; Rigil Kentaurus > Guniibuu > HD 191408 > Del Pav; Rigil Kentaurus > Guniibuu > HD 191408 > 70 Oph)
PASS Agents: out-of-bounds moves to Vega and into Sgr A* are refused on all 3 security-review routes (Vega is 26.9 ly from the center of SCW1:claude/Maxey1781-1 (Rigil Kentaurus), outside its 23 ly bound. An agent cannot leave its SCW.)
PASS Agents: render has one line per move (9 allowed green, 3 refused red dashed; a horizon has no star to draw to)
PASS Agents: a refused move leaves the agent where it was (Rigil Kentaurus)
PASS Agents: a step that needs an MCP server the SCW does not grant is refused
PASS Agents: a move inside the bound is allowed (to the Sun, 4.3 ly)
PASS Agents: a child SCW reaching outside its parent is refused (A child must sit inside its parent. SCW1:claude/agent would reach 31.9 ly from the center of SCW1:claude, whose bound is 25 ly.)
PASS Agents: a child asking for a capability its parent lacks is refused (A child can only have capabilities its parent has. SCW1:claude does not grant: mcp:Gmail.)
PASS Agents: a narrower child is allowed: SCW1 > SCW1:claude > SCW1:claude/agent
PASS Agents: nothing can be wider than SCW1 (1,000 ly)
PASS Agents: a human halt of the claude region stops every agent below it
PASS Agents: a scripted agent can only take its next waypoint
PASS Agents: the per-move law (5 ly) refuses an 8.6 ly step
PASS Agents: a child cannot loosen its parent's law (asked 500 ly per move, got 100)
PASS Agents: an unknown domain is a clear error
PASS Missions: the builder maps 22 bodies, 4 planets and 4 Lagrange points inside 5 AU
PASS Missions: Lagrange points are moving anchors (SEL2 moves with Earth; Sun-Jupiter L4 sits 60.00 degrees from Jupiter)
PASS Missions: the autonomous agent delivers 2,000 kg by a replanned path Apophis > Psyche > Earth using 27.81 of 40 km/s
PASS Missions: Apophis assays at 339 kg against 1458 kg expected, which triggers the replan
PASS Missions: the first launch waits for the real launch window (2028-08-22)
PASS Missions: each phase records its Context Plane route; navigation and return have no skill and survey routes to archaeology, so they are flagged as gaps
PASS Missions: Earth hears "arrive Psyche" 25.16 minutes after the craft sends it (light time over 3.02 AU)
PASS Missions: options that would leave no fuel to get home are refused with the reason
PASS Missions: a scripted agent never replans, and the Sun-Jupiter L4 waypoint (5.2 AU) is refused outside the 5 AU region
PASS Missions: with a 6 AU region the same script reaches the L4 anchor
PASS Missions: a target the builder did not map is refused
PASS Missions: without a near-infrared spectrometer the agent will not assay or mine
PASS Missions: a human halt before launch keeps the craft home
PASS Missions: a human halt mid-mission stops new targets and brings the craft home with 339 kg
PASS Missions: departure delta-v falls from Earth (2.93) to the Moon (1.03) to Sun-Earth L2 (0.2 km/s)
PASS Missions: same seed, same mission; seed 2 flies Apophis > Phaethon > Earth
PASS Missions: an impossible goal (3 billion tons of gold) is parsed and flagged before flight
PASS Missions: a goal with no material or amount is a clear error
PASS Missions: a goal or waypoints is required
PASS Missions: the space-mission-operations topic pack proposal has 7 concepts and one primary and one checker per skill
PASS Loop: Europa instructions classify as search for life, 7 steps
PASS Loop: live graph covers 1 of 7 steps; the ice breach routes to Earth oceanography and is rejected as out of scope
PASS Loop: without approval the coverage gate stops the mission; 6 write-back requests point at the drafted pack
PASS Loop: after Human0 approves the pack, re-run coverage is 7 of 7 and the mission flies
PASS Loop: seed 1 lands at Thera Macula, melts through 4.01 km and reaches the ocean, inside its SCW
PASS Loop: the provenance ledger joins every step to a graph node and environment facts
PASS Loop: detection reports a confidence level (2), never "life found"
PASS Loop: a 5 AU region refuses the trip (Jupiter is outside it at arrival)
PASS Loop: an unsterilized craft is refused the landing (planetary protection law)
PASS Loop: a 12 km/s budget cannot pay for the plan; refused before launch
PASS Loop: a human halt before launch keeps the craft home
PASS Loop: the human can override the coverage gate, and the run says so
PASS Loop: platinum instructions route to the mining part of the graph and deliver 2,000 kg
PASS Loop: instructions that fit no mission type fly nothing yet, and Claude is asked for the steps
PASS Loop: Titan's ice is far thicker than the tether; the probe is refused
PASS Loop: calibration reports positives 0.347 min vs in-domain negatives 0.352 max; threshold in use 0.36
PASS Loop: melt rate for a 10 kW, 0.2 m probe at 60% is 26.77 m/day
PASS Loop: the search-for-life pack has 7 concepts, 14 skills, one primary and one checker each, and the server copy matches it
PASS 3D: with nothing approved the gate is closed and nothing flies
PASS 3D: the panel's defaults give the mission the mission_loop tool gives (16.16 km/s, Thera Macula, 4.01 km, 1730 days)
PASS 3D: launch Dec 28, 2028, on a transfer ellipse (eccentricity 0.69)
PASS 3D: the path leaves Earth and meets Jupiter where the planets really are on those dates
PASS 3D: the craft climbs steadily outward, slows as it leaves the Sun, and stays inside the region
PASS 3D: the clock plays every stage in order: wait, cruise, tour, orbit, melt, ocean, done
PASS 3D: halfway through the melt the probe is halfway down; radar (3.02 km) had read the 4.01 km ice thin
PASS 3D: Earth view knows only signals that have arrived (the breach is news about 40 minutes later), and by the end has heard them all
PASS 3D: with a 5 AU region the refused trip is drawn past the edge (5.25 AU) and nothing launches
PASS 3D: an unsterilized craft stays in orbit
PASS 3D: a tether too short for the true ice stops the probe, and the view says so
PASS 3D: the mining mission flies too, home with 2,000 kg
PASS 3D: a scripted craft follows its waypoints
PASS 3D: the built app carries the same engine files, byte for byte
PASS Live: the fast route is a real two-body arc; integrated under the Sun's gravity it meets Jupiter to within 150 km
PASS Live: before the first decision nothing has been computed or flown
PASS Live: the live engine never calls the fixed-rule mission and has no network code
PASS Live: worlds that differ only in life, contamination and unscanned ice give the pilot the same 6 prompts, so the truth does not leak
PASS Live: no prompt holds the simulator's truth fields
PASS Live: a launch out of the region is refused by the SCW and no time passes
PASS Live: a route the fuel cannot pay for is refused
PASS Live: an unsterilized landing is refused, and the pilot is told why before it decides again
PASS Live: a report that claims more than the data supports is refused; the honest one is sent
PASS Live: the strongest claim is accepted exactly when both instruments saw a signal and the blank test was clean
PASS Live: a bad choice can fail: melting 20 km of ice kills the craft and its unsent results are lost
PASS Live: a fault nobody announced stops the cruise, and the pilot decides what to do about it
PASS Live: when the model cannot be reached the craft waits; no rule takes over
PASS Live: the human can ask the model again
PASS Live: on the missions page an answer without a reason is sent back, and the craft does not move on it
PASS Live: three unusable answers stop the flight, and each one is told what was wrong
PASS Live: the call cap holds
PASS Live: a halt halfway down stops the probe there, keeps what lay ahead hidden, and no further call is made
PASS Live: an instruction that arrives while the model is thinking makes it decide again with it
PASS Live: the 3D clock plays the steps taken so far: wait, cruise, tour, orbit, melt, ocean
PASS Live: while melting only God view shows the true ice; Claude's view learns it on breaking through
PASS Live: different worlds bring different events (fault:leak, fault:radar, arrival:null, fault:storm)
PASS Graph: there is one Europa, it orbits Jupiter, and a second one is refused
PASS Graph: planet system, solar system, galaxy nest; the Local Bubble is a region and not a level
PASS Graph: the solar system is one node that lies inside the Bubble and orbits the galaxy
PASS Graph: the flight graph and the universe graph give all 64 shared nodes the same id, the same parent and the same regions
PASS Graph: both graphs leave the same places in the same order on the way to Sagittarius A*: SCW8:jupiter/europa, SCW7:jupiter, SCW6, SCW5
PASS Graph: leaving the solar system passes through the Local Bubble; leaving the Bubble does not pass through the solar system
PASS Graph: a region is never an agent's parent
PASS Graph: an agent cannot skip a link, and a refused crossing moves nothing
PASS Graph: an agent in the solar system is also in the Bubble, the Milky Way, the universe and the multiverse
PASS Graph: a body that holds an agent cannot be taken away
PASS Graph: direct, two landings: after every step the simulator's agent sits where the craft really is (Jupiter, Europa)
PASS Graph: direct, two landings: three parent changes, in order, each on the date it happens: Dec 24, 2028 Sun, Jul 9, 2030 Jupiter, Sep 23, 2030 Europa
PASS Graph: direct, two landings: the craft is on the solar system graph, with one parent, in every phase (wait, cruise, tour, orbit, melt, ocean)
PASS Graph: direct, two landings: it never jumps; its fastest quarter day averages 39.9 km/s
PASS Graph: direct, two landings: it ends on the surface of Europa
PASS Graph: moon tour: after every step the simulator's agent sits where the craft really is (Jupiter, Europa)
PASS Graph: moon tour: three parent changes, in order, each on the date it happens: Dec 30, 2028 Sun, Jun 29, 2031 Jupiter, Mar 20, 2032 Europa
PASS Graph: moon tour: the craft is on the solar system graph, with one parent, in every phase (wait, cruise, tour, orbit, melt)
PASS Graph: moon tour: it never jumps; its fastest quarter day averages 35.1 km/s
PASS Graph: moon tour: it ends on the surface of Europa
PASS Graph: every place the craft became a child of is on its mission SCW's enter list, and nothing else was entered
PASS Graph: the ice is a subgraph hanging off the one Europa, and opening it again returns the same node
PASS Graph: the pull is computed both ways: Europa on the craft 1.315 m/s^2, the craft on Europa 5.5e-20
PASS Graph: the pilot is told where it is on the graph, and nothing the simulator hides
PASS Graph: the view adds one body, the craft, and draws the ice only in its own frame
PASS Graph: the built app carries the same graph and frames files, byte for byte
PASS Live: the built app carries the same live engine, byte for byte
PASS Nest: Nesting follows orbits: Europa > Jupiter system > Solar System > Milky Way (SCW0 > SCW1 > SCW2 > SCW3 > SCW4 > SCW6 > SCW7:jupiter > SCW8:jupiter/europa)
PASS Nest: No region is a parent: a region binds nothing (0 nodes parented to a region)
PASS Nest: The Solar System lies inside the Local Bubble by position, and Europa with it (Sun is 396 ly from the nearest edge)
PASS Nest: Each star system is listed inside the Local Bubble only if its star is there (73 systems inside)
PASS Nest: There is one Europa (SCW8:jupiter/europa)
PASS Nest: The way from the Solar System to Sgr A* passes out through the Local Bubble (leave-orbit SCW6, leave-region SCW5, enter-orbit SCW4:sgr-a-star)
PASS Nest: the tool shows Europa's orbits, its region, and the way out to Sgr A*
PASS Nest: the Local Bubble holds 73 systems by position and is parent to none
PASS Mining: a mission may change only its craft, its log and the 22 bodies the builder mapped; never a planet, the solar system or a skill
PASS Mining: every place on the lists is a node of the one universe graph; Lagrange points are positions under the solar system
PASS Mining: with nothing taken away the mission flies as it did before the lists
PASS Mining: the agent plans round a body it may look at but not mine (Apophis>Eunomia>Earth)
PASS Mining: read without write: the craft flies to Apophis and assays it, the mining is refused, and nothing changes there
PASS Mining: a place off the read list never shows: not in the plan, the sensing, the log or the map
PASS Mining: asking for it by name is refused as off the list, and the craft stays home
PASS Mining: the lists cover the Context Plane too: a skill off the read list is not used
PASS Mining: the craft is home by the mission's last date, or does not leave
PASS Mining: the way home cannot be taken away, and a misspelled name is an error, not a list that silently does nothing
PASS Mining: the agent cannot widen its lists; Human0 can, but never past the parent
PASS Mining: halting the parent stops the mission below it
PASS Mining: no mission flies without its SCW
PASS Mining: on 173 legs, scripted ones too, the craft ends where the target really is that day
PASS Mining: 150 trips to Lagrange points on tight fuel all keep enough to get home
PASS Mining: the page's switches reach the flight, and its frame says what was taken away
PASS 3D: the page hands the mission code every physics function it calls
PASS Mining: the MCP tool takes keep_off and returns the lists
PASS Mining: the full loop applies them too
PASS Mining: the scripted moon playback says it has no lists instead of ignoring them
PASS SCW: a misspelled landing site is an error on a live flight too
PASS SCW: a mission may change only its craft, its log, the draft queue and its sites; it may enter the Sun's, Jupiter's and Europa's systems; one Europa on the list
PASS SCW: every body on the lists is a node of the one universe graph, not a copy
PASS SCW: read without write: the craft may scan a site and is refused the landing, and nothing changes
PASS SCW: a site off the read list is not shown to the pilot, and asking for it by name is refused
PASS SCW: a craft may not become a child of a system that is not on its enter list
PASS SCW: a trip that would arrive after the mission's last date is refused at launch
PASS SCW: the agent cannot widen its own SCW; Human0 can, but never past the parent, and no list lets an agent write a skill
PASS SCW: a child wider than its parent is not created (5 reasons)
PASS SCW: when the mission ends the agent can change nothing more, and its log stays readable
PASS SCW: halting the parent stops the mission below it
PASS Guide: the pilot is given the graph's skill for the stage it is in, not the whole graph
PASS Guide: each decision records the graph path of the skill it used; a skill that was not offered is not recorded
PASS Find: nothing the pilot is shown hints at a find before a sensor sees it
PASS Find: without planning attached the simulator behaves as before
PASS Find: the live graph covers a warm patch, but the study opens only after Human0 adds that skill to the mission
PASS Find: a metal body needs a drafted pack he has not approved; the craft lands on its first plan while that waits
PASS Generate: two calls draft and review a pack for a step no pack covers, and it joins nothing until Human0 approves
PASS Generate: after his yes the step is covered by the new topic, and the craft does the study
PASS Generate: the checker gets the pack and the step, not the drafter's brief
PASS Generate: a server that was never verified is refused by code, and the drafter is told why
PASS Generate: code refuses a skill checked by its own agent, a pack that misses the step, and an id already on the graph
PASS Generate: a draft the checker sends back is repaired, and the drafter is handed that draft and every problem in full
PASS Generate: a pack the checker rejects never reaches approval, and calls stop at 4; a model that cannot be reached is reported
PASS Fly: the tool opens with the sensors, the open actions and the graph's skill, and keeps the coverage gate
PASS Fly: the same decisions replay to the same flight, inside the lists the human narrowed
PASS SCW: the built app carries mission-scw.js, byte for byte
PASS SCW: the built app carries mission-replan.js, byte for byte
PASS SCW: the built app carries mission-integrate.js, byte for byte
PASS SCW: the built app carries app/mission-scw-view.js, byte for byte
PASS JPL: Mercury within 0.02 degrees (worst 0.00342 over 16 dates)
PASS JPL: Venus within 0.02 degrees (worst 0.00505 over 16 dates)
PASS JPL: Mars within 0.05 degrees (worst 0.0214 over 16 dates)
PASS JPL: Jupiter within 0.2 degrees (worst 0.0835 over 16 dates)
PASS JPL: Saturn within 0.3 degrees (worst 0.205 over 16 dates)
PASS JPL: Uranus within 0.05 degrees (worst 0.0306 over 16 dates)
PASS JPL: Neptune within 0.03 degrees (worst 0.0163 over 16 dates)
PASS JPL: Pluto within 0.03 degrees (worst 0.0106 over 16 dates)
PASS JPL: Earth within 0.02 degrees (worst 0.00602 over 16 dates)
PASS JPL: Moon within 0.15 degrees (worst 0.0783 over 16 dates)
PASS JPL: Io within 0.4 degrees (worst 0.22 over 3 dates)
PASS JPL: Europa within 0.3 degrees (worst 0.104 over 3 dates)
PASS JPL: Ganymede within 0.3 degrees (worst 0.0729 over 3 dates)
PASS JPL: Callisto within 0.3 degrees (worst 0.167 over 3 dates)
PASS JPL: Enceladus within 1.5 degrees (worst 0.935 over 8 dates)
PASS JPL: Titania within 0.4 degrees (worst 0.207 over 3 dates)
PASS JPL: Oberon within 0.4 degrees (worst 0.181 over 3 dates)
PASS JPL: Phobos within 0.6 degrees (worst 0.164 over 8 dates)
PASS JPL: Deimos within 0.5 degrees (worst 0.298 over 3 dates)
PASS JPL: Triton within 0.7 degrees (worst 0.475 over 8 dates)
PASS JPL: Charon within 0.3 degrees (worst 0.128 over 3 dates)
PASS JPL: Titan within 0.6 degrees (worst 0.39 over 8 dates)
PASS JPL: Miranda within 1.5 degrees (worst 0.939 over 3 dates)
PASS JPL: Rhea within 0.8 degrees (worst 0.542 over 8 dates)
PASS JPL: Iapetus within 1.5 degrees (worst 1.14 over 8 dates)
PASS JPL: Apophis before April 13, 2029 within 0.01 AU (worst 0.000921 over 8 dates)
PASS JPL: Apophis after April 13, 2029 within 0.01 AU (worst 0.00616 over 7 dates)
PASS JPL: Saturn's orbit over 17,600 years: stretch within 0.006 eccentricity (worst 0.00314 over 9 dates)
PASS JPL: Saturn's orbit over 17,600 years: tilt within 0.1 degrees (worst 0.0365 over 9 dates)
PASS JPL: Saturn's orbit over 17,600 years: direction within 6 degrees (worst 2.92 over 9 dates)
PASS JPL: the test catches the old made-up starting angles (15 of 15 moons fail with them)
PASS JPL: the test catches an Apophis that Earth never bent
PASS Laws: every planet has a real orbit at 144 dates from 4.567 billion years ago to 4.6 billion ahead
PASS Laws: 326 on the graph: 13 enforced, 297 computed, 16 only stated
PASS Laws: 326 laws, each with its own name and with parents that exist: {"total":326,"enforced":13,"computed":297,"stated":16,"from_measured_numbers":275,"from_modeled_numbers":35,"first_batch":44,"move_something":18}
PASS Laws: No law is derived from itself, however long the way round: 565 links to parents
PASS Laws: Every horizon in the merger catalog grew: 273 mergers, least 1.26 times
PASS Laws: The eight planets sit far enough apart (A23): 63, 26, 40, 16, 8, 14, 14 against 3.5
PASS Laws: Law O1, Mutual pull: Mercury, turn of the orbit: 545.1 arcsec per century against 531.6
PASS Laws: Law O2, Einstein's orbit turn: Mercury, extra turn: 42.994 arcsec per century against 42.98
PASS Laws: Law O2, Einstein's orbit turn: S2, extra turn: 12.175 arcmin against 12.1
PASS Laws: Law O2, Einstein's orbit turn: Hulse-Taylor binary (PSR J1915+1606), extra turn: 4.2262 degrees per year against 4.2266
PASS Laws: Law O3, Oblateness: Terra, turn of the orbit's plane: 0.98813 degrees per day against 0.9856
PASS Laws: Law O4, Orbital resonance: Jupiter, Laplace: 179.72 degrees against 180
PASS Laws: Law O4, Orbital resonance: Neptune, ratio: 1.5048 ratio of periods against 1.5
PASS Laws: Law O5, Common center (barycenter): Earth, center of mass with Moon: 4670.7 km against 4671
PASS Laws: Law O6, Flyby bending (gravity assist): Apophis, turn of its path: 27.202 degrees against 28
PASS Laws: Law O7, Three-body balance: Sun-Earth L2, distance: 0.010078 pair distances against 0.010078
PASS Laws: Law O7, Three-body balance: Halley's Comet, Tisserand: -0.60536 number against -0.605
PASS Laws: Law O10, Frame dragging and geodetic turn: Hubble, tip: 6.9734 arcsec per year against 6.96
PASS Laws: Law O11, Orbits widen as the Sun loses mass: Earth, outward: 1.3674 cm per year against 1.5
PASS Laws: Law O12, Gravitational-wave decay: Hulse-Taylor binary (PSR J1915+1606), change: -2.4021e-12 s per s against -2.4026e-12
PASS Laws: Law O12, Gravitational-wave decay: Earth, power: 196.57 watts against 196
PASS Laws: Law O13, Transfer orbits: Mars, cheapest: 258.87 days against 259
PASS Laws: Law T1, Tidal force: Moon, tidal stretch: 0.0000010998 m/s2 against 0.0000011
PASS Laws: Law T2, Tidal heating: Io, heat made: 93347000000000 watts against 100000000000000
PASS Laws: Law T3, Tidal locking: Mercury, three spins: 58.646 days against 58.646
PASS Laws: Law T4, Tidal drift of orbits: Moon, drift: 3.6411 cm per year against 3.82
PASS Laws: Law T4, Tidal drift of orbits: Phobos, drift: -3.8847 cm per year against -3.85
PASS Laws: Law T5, Roche limit: Saturn, closest: 129860 km from the center against 136780
PASS Laws: Law T6, Rotation: Mars, day from: 24.66 hours against 24.66
PASS Laws: Law T6, Rotation: Venus, day from: 2802 hours against 2802
PASS Laws: Law T7, Axial tilt and seasons: Earth, latitude: -23.306 degrees against -23.3
PASS Laws: Law T8, Axis precession: Earth, turn of the axis: 50.393 arcsec per year against 50.39
PASS Laws: Law T8, Axis precession: Mars, turn of the axis: 7.5144 arcsec per year against 7.576
PASS Laws: Law T9, Nodding and wobble: Earth, one full nod: 18.613 years against 18.6
PASS Laws: Law T10, Spin flattens a planet: Earth, flattening: 0.0033546 share against 0.0033528
PASS Laws: Law T10, Spin flattens a planet: Jupiter, radius at the poles: 66728 km against 66854
PASS Laws: Law T10, Spin flattens a planet: Saturn, radius at the poles: 54129 km against 54364
PASS Laws: Law T11, Earth's slowing clock: Earth, clock time: 70.084 seconds against 69.1
PASS Laws: Law L1, Light delay in what you see: Moon, light time: 0.020467 minutes against 0.0214
PASS Laws: Law L2, Aberration: Earth, tilt: 20.835 arcsec against 20.495
PASS Laws: Law L3, Inverse-square light: Earth, sunlight: 1407.4 watts per m2 against 1361
PASS Laws: Law L4, Heat glow (blackbody): Sun, temperature: 5772 K against 5772
PASS Laws: Law L5, Doppler shift of light: Sun, wobble: 12.164 m/s against 12.5
PASS Laws: Law L6, Light bending (lensing): Sun, bend: 1.7512 arcsec against 1.7512
PASS Laws: Law L8, Clocks run at different rates: GPS III, gain: 38.575 microseconds per day against 38.6
PASS Laws: Law L9, Shadows and blocked view: ISS, longest: 35.976 minutes against 36
PASS Laws: Law L9, Shadows and blocked view: Earth, length: 1359700 km against 1384000
PASS Laws: Law L10, Absorption: Milky Way, dimming: 1 magnitude per kpc against 1
PASS Laws: Law L11, Air bends light (refraction): Earth, lift of a star seen at 0: 34.478 arcmin against 34
PASS Laws: Law L12, Pulsar signal spread (dispersion): Milky Way, delay constant: 4.1488 ms GHz2 cm3/pc against 4.1488
PASS Laws: Law L13, Smallest detail a lens can see (diffraction): Hubble, smallest: 0.052426 arcsec against 0.05
PASS Laws: Law L14, Parallax: Sirius, yearly: 379.22 milliarcsec against 379.21
PASS Laws: Law F1, Sunlight pressure: Earth, push: 4.6947 micropascal against 4.54
PASS Laws: Law F3, Comet jets: Halley's Comet, years between returns, ending 1986: 75.809 years against 75.81
PASS Laws: Law F4, Dust spirals in (Poynting-Robertson): Earth, time: 14052 years against 14000
PASS Laws: Law F5, Air drag: ISS, height: 103.23 meters per day against 90
PASS Laws: Law F6, Solar wind and its spiral: Earth, spiral: 46.502 degrees against 45
PASS Laws: Law F7, Edge of the Sun's wind (heliopause): Heliosphere, where the wind: 88.096 AU against 89
PASS Laws: Law F8, Magnetic fields and shields: Earth, edge: 9.5816 planet radii against 10
PASS Laws: Law F9, Induction: Europa, how often: 11.227 hours against 11.23
PASS Laws: Law F9, Induction: Ganymede, how often: 10.529 hours against 10.53
PASS Laws: Law H1, Heat balance: Earth, temperature: 257.27 K against 255
PASS Laws: Law H1, Heat balance: Mars, temperature: 202 K against 209.8
PASS Laws: Law H2, Greenhouse warming: Venus, warming: 510.37 K against 510
PASS Laws: Law H3, Heat flow through ice: Europa, ice thickness if 30: 18.398 km against 20
PASS Laws: Law H4, Melting and boiling points: Venus, water boils: 568.83 K against 577
PASS Laws: Law H5, Pressure with depth, and why worlds are round: Europa, gravity: 1.3147 m/s2 against 1.314
PASS Laws: Law H5, Pressure with depth, and why worlds are round: Jupiter, gravity: 25.92 m/s2 against 25.92
PASS Laws: Law H6, Buoyancy: Earth, share: 0.10537 share against 0.105
PASS Laws: Law H7, Air thins with height: Venus, step: 15.9 km against 15.9
PASS Laws: Law H7, Air thins with height: Earth, step: 8.417 km against 8.5
PASS Laws: Law H8, Air escape: Mars, escape: 5.027 km/s against 5.03
PASS Laws: Law H9, Rising air cools (convection): Earth, cooling: 9.7714 K per km against 9.8
PASS Laws: Law H10, Radioactive decay: Voyager 1, heat left: 0.67723 share against 0.677
PASS Laws: Law H11, Livable zone and snow line: Sun, snow line: 2.6838 AU against 2.7
PASS Laws: Law H12, Impacts: Earth, Chelyabinsk: 517.69 kilotons of TNT against 500
PASS Laws: Law H12, Impacts: Apophis, energy: 1054.2 megatons of TNT against 1200
PASS Laws: Law C4, Low-thrust flight: Earth, speed to spiral out: 7.6726 km/s against 7.67
PASS Laws: Law C5, Radio link: Voyager 1, loss: 319.24 decibels against 319
PASS Laws: Law A1, Star lifetimes: Sun, time: 10.563 billion years against 10
PASS Laws: Law A2, Dead-star mass limits: Milky Way, heaviest white: 1.4337 solar masses against 1.44
PASS Laws: Law A3, Pulsar slow-down: Crab Pulsar, slowing: 4.209e-13 s per s against 4.2e-13
PASS Laws: Law A5, Black hole zones: Sagittarius A*, width: 53.254 microarcsec against 51.8
PASS Laws: Law A6, Rosette orbits in the galaxy: Solar System, in and out: 38.041 km/s per kpc against 37
PASS Laws: Law A8, Star flybys: Rigil Kentaurus, closest: 2.8709 light years against 3
PASS Laws: Law A9, Expansion of space: Observable universe, age: 13.79 billion years against 13.787
PASS Laws: Law A10, Cosmic redshift: Observable universe, its glow when: 2970.8 K against 2970
PASS Laws: Law A11, Cosmic horizon: Observable universe, radius: 46.138 billion light years against 46.5
PASS Laws: Law A12, Brightness limit (Eddington): Sun, its light: 0.000030452 share against 0.000030453
PASS Laws: Law A13, Motion weighs a system (virial): Sagittarius A*, mass from the orbit of S2: 4.3087 million solar masses against 4.297
PASS Laws: Law A13, Motion weighs a system (virial): Jupiter, mass: 1.8985e+27 kg against 1.898e+27
PASS Laws: Law A1, Star lifetimes: Sun, its light over: 1 times against 1
PASS Laws: Law A14, Cloud collapse (Jeans): Milky Way, least gas that falls together in a cold: 7.2959 solar masses against 8
PASS Laws: Law A15, Light leaks out of stars: Sun, time light: 170.53 thousand years against 170
PASS Laws: Law A16, Pulsing stars: Del Cep, true brightness: -3.3931 magnitudes against -3.47
PASS Laws: Law A17, White dwarfs cool: Procyon, time its white: 1.3996 billion years against 1.37
PASS Laws: Law A18, Core collapse: SN 1987A (Large Magellanic Cloud), energy: 2.5861e+46 joules against 3e+46
PASS Laws: Law A19, Stars that share (mass transfer): Milky Way, share: 0.37892 share against 0.38
PASS Laws: Law A20, Falling gas shines (accretion): Sagittarius A*, share: 5.7191 % against 5.72
PASS Laws: Law A21, Horizons only grow: GW150914, new horizon: 1.5595 times against 1.6
PASS Laws: Law A22, Stars spin down with age: Sun, its spin period: 9.3858 days against 9
PASS Laws: Law A23, How close orbits can sit: Jupiter, gap: 7.9006 shared Hill radii against 7.9
PASS Laws: Law A24, Star clusters mix and evaporate: Milky Way, time a globular: 0.86859 billion years against 1
PASS Laws: Law A25, Disk stability (Toomre): Milky Way, calm: 1.8427 Q against 1.8
PASS Laws: Law A26, Structure grows: Observable universe, grown: 1.6865 share against 1.686
PASS Laws: Law A27, First atoms (Big Bang nucleosynthesis): Observable universe, helium: 0.24504 share against 0.245
PASS Laws: Law L15, Spectral lines: Observable universe, hydrogen, its red: 656.47 nanometers against 656.47
PASS Laws: Law L15, Spectral lines: Observable universe, hydrogen, its strongest: 121.57 nanometers against 121.57
PASS Laws: Law L16, Magnetism splits spectral lines (Zeeman): Sun, split of a line: 13.996 gigahertz against 13.996
PASS Laws: Law L17, Scattering: Observable universe, how large: 6.6525e-29 m2 against 6.6525e-29
PASS Laws: Law L17, Scattering: Earth, blue: 4.3531 times against 4.35
PASS Laws: Law L18, Turning charges shine (synchrotron): Milky Way, time a barely: 773800000 seconds against 774000000
PASS Laws: Law L19, Cosmic rays: Milky Way, circle: 1.081 parsecs against 1.08
PASS Laws: Law H13, Gas law and the spread of speeds: Earth, room: 22.414 liters against 22.414
PASS Laws: Law H13, Gas law and the spread of speeds: Earth, surface pressure: 1.0059 bar against 1.014
PASS Laws: Law H13, Gas law and the spread of speeds: Titan, surface pressure: 1.5073 bar against 1.467
PASS Laws: Law H14, Absolute zero (third law): Voyager 1, most: 0.54988 share against 0.55
PASS Laws: Law H15, Ionization and energy levels (Saha, Boltzmann): Milky Way, heat at: 9554.7 K against 9600
PASS Laws: Law H16, Which way a reaction goes: Earth, voltage: 1.2289 volts against 1.229
PASS Laws: Law H17, Light breaks molecules (photochemistry): Earth, longest: 240.21 nanometers against 242
PASS Laws: Law H18, Diffusion: Earth, spreading: 2.4537 1e-9 m2 per s against 2.3
PASS Laws: Law M2, Sound and shock waves: Earth, speed of sound: 340.18 m/s against 340.3
PASS Laws: Law M2, Sound and shock waves: Titan, speed of sound: 197.68 m/s against 194
PASS Laws: Law M2, Sound and shock waves: Mars, speed of sound: 230.62 m/s against 240
PASS Laws: Law M3, Magnetized gas moves with its field: Earth, speed: 48.773 km/s against 50
PASS Laws: Law M4, Dynamo: Earth, stirring: 904 times against 1000
PASS Laws: Law M5, Magnetic snapping (reconnection): Sun, energy: 9.6687e+24 joules against 1e+25
PASS Laws: Law M6, Ringing of charged gas (plasma frequency): Voyager 1, electrons: 0.083854 per cm3 against 0.08
PASS Laws: Law M7, Current from motion through a field: Io, voltage: 433.72 kilovolts against 400
PASS Laws: Law M9, Waves in solids (quakes): Europa, speed: 3.8464 km/s against 3.87
PASS Laws: Law M10, Solids creep: Earth, yearly: 0.075738 share against 0.0757
PASS Laws: Law M11, Friction and grip: Mars, steepest: 33.024 degrees against 33
PASS Laws: Law R7, Matter waves (Schrodinger's equation): Observable universe, energy: 13.598 electron volts against 13.598
PASS Laws: Law R8, Light comes in packets (photons): Milky Way, one packet: 5.8743 micro electron volts against 5.874
PASS Laws: Law R9, Charge and particle counts are conserved: Sun, charge: 0 charges against 0
PASS Laws: Law R10, Antimatter: Observable universe, each: 511 keV against 511
PASS Laws: Law R11, Tunneling: Sun, best: 6.0881 keV against 6
PASS Laws: Law R12, Neutrinos change kind: Sun, low-energy: 0.54998 share against 0.57
PASS Laws: Law R13, Shell theorem: Earth, pull: 1 ratio against 1
PASS Laws: Law R1, Newton's laws of motion: Mars, weight: 3.7279 newtons against 3.728
PASS Laws: Law R3, Special relativity and E = mc^2: Sun, mass: 4.2592 million tonnes per second against 4.26
PASS Laws: Law R4, Everything falls alike (equivalence): Moon, its fall: 0.99729 ratio against 1
PASS Laws: Law R6, Nuclear forces: Sun, mass: 0.71188 % against 0.71
PASS Laws: Law N1, Strength of the electric force (fine-structure constant): Observable universe, one over: 137.04 number against 137.04
PASS Laws: Law N2, Size and energy of atoms (Bohr): Observable universe, size: 52.918 picometers against 52.918
PASS Laws: Law N3, What holds a nucleus together (liquid drop): Observable universe, Iron-56, energy: 8.7599 million electron volts against 8.79
PASS Laws: Law N3, What holds a nucleus together (liquid drop): Observable universe, Uranium-238, energy: 7.5805 million electron volts against 7.57
PASS Laws: Law N4, Beta decay: Observable universe, energy a hydrogen: 782.34 thousand electron volts against 782.3
PASS Laws: Law N5, Solids are packed atoms: Observable universe, pressure: 29421 gigapascal against 29421
PASS Laws: Law V1, Quarks and leptons: Observable universe, charge of a proton: 1 charges against 1
PASS Laws: Law V2, Three forces from three symmetries: Observable universe, kinds: 12 kinds against 12
PASS Laws: Law V5, Dirac's equation: Observable universe, split: 10969 megahertz against 10969
PASS Laws: Law V6, The electric force grows stronger up close: Observable universe, one over: 127.96 number against 127.93
PASS Laws: Law V7, Magnetism of the electron (quantum electrodynamics): Observable universe, extra: 1159.7 millionths against 1159.7
PASS Laws: Law V8, Lamb shift: Observable universe, shift: 1052.2 megahertz against 1057.8
PASS Laws: Law V9, Empty space pushes (Casimir force): Observable universe, push: 1.3001 millipascal against 1.3
PASS Laws: Law V10, Light bounces off electrons (Compton): Observable universe, stretch of: 2.4263 picometers against 2.4263
PASS Laws: Law V11, Strongest electric field that empty space can hold (Schwinger): Observable universe, field: 1323300000000000000 volts per meter against 1320000000000000000
PASS Laws: Law V13, Fast particles lose energy in matter (Bethe): Earth, least: 2.0351 million electron volts per g/cm2 against 1.992
PASS Laws: Law V36, Empty space is full of quark pairs (broken symmetry): Observable universe, strength: 282.63 MeV as mass against 272
PASS Laws: Law V37, What a symmetry of the equations loses in the quantum world (anomaly): Observable universe, life: 84.791 billionths of a billionth of a second against 84.3
PASS Laws: Law V39, The weak force also works without changing a particle (neutral currents): Observable universe, strength: 1.0103 ratio against 1
PASS Laws: Law V42, What lives briefly has no sharp mass (Breit-Wigner): Observable universe, life: 2.6376 tenths of a trillionth of a trillionth of a second against 2.64
PASS Laws: Law V44, Bouncing off a nucleus (Rutherford): Observable universe, closest: 41.366 femtometers against 41
PASS Laws: Law V45, Hard light slips past electrons (Klein-Nishina): Observable universe, size: 0.43073 share against 0.431
PASS Laws: Law V46, Light stops light (Breit-Wheeler): Observable universe, energy: 411.59 trillion electron volts against 400
PASS Laws: Law V47, Showers in matter: Observable universe, depth: 6.3105 g per cm2 against 6.37
PASS Laws: Law V48, Matter pulls on neutrinos (MSW): Sun, energy: 1.8973 million electron volts against 2
PASS Laws: Law V48, Matter pulls on neutrinos (MSW): Sun, fast: 0.29429 share against 0.31
PASS Laws: Law V14, The glow of the Big Bang stops the fastest cosmic rays: Observable universe, most energy: 1.1088 100 billion billion electron volts against 1
PASS Laws: Law V15, The electric and the weak force are one (electroweak): Observable universe, mass of W: 80.231 GeV as mass against 80.362
PASS Laws: Law V15, The electric and the weak force are one (electroweak): Observable universe, mass of Z: 91.504 GeV as mass against 91.188
PASS Laws: Law V16, The Higgs field: Observable universe, strength: 246.22 GeV as mass against 246.22
PASS Laws: Law V16, The Higgs field: Observable universe, pull of the field: 0.12914 number against 0.12604
PASS Laws: Law V17, Mass is a pull on the Higgs field: Observable universe, pull of the electron: 0.000002935 number against 0.00000294
PASS Laws: Law V17, Mass is a pull on the Higgs field: Observable universe, pull of the tau: 0.010206 number against 0.010216
PASS Laws: Law V18, The weak force hardly reaches: Observable universe, reach: 2.4555e-18 meters against 2.5e-18
PASS Laws: Law V19, The weak force treats every family alike: Observable universe, life of a muon: 2.197 microseconds against 2.197
PASS Laws: Law V19, The weak force treats every family alike: Observable universe, life of a tau: 291.44 femtoseconds against 290.3
PASS Laws: Law V20, The weak force tells left from right: Observable universe, how much: -0.11944 share against -0.11985
PASS Laws: Law V21, Quarks mix: Observable universe, up to down: 0.97435 share of the pull against 0.97435
PASS Laws: Law V21, Quarks mix: Observable universe, top to down: 0.0085828 share of the pull against 0.00858
PASS Laws: Law V21, Quarks mix: Observable universe, top to bottom: 0.99912 share of the pull against 0.99912
PASS Laws: Law V22, Matter and antimatter differ a little (CP violation): Observable universe, size of the difference among quarks: 3.117 hundred-thousandths against 3.12
PASS Laws: Law V23, Three kinds of light neutrino, and no more: Observable universe, width: 165.88 MeV as mass against 167.2
PASS Laws: Law V23, Three kinds of light neutrino, and no more: Observable universe, kinds: 3.0099 kinds against 3
PASS Laws: Law V24, The heaviest particles fall apart at once: Observable universe, width of the top: 1.3455 GeV as mass against 1.42
PASS Laws: Law V24, The heaviest particles fall apart at once: Observable universe, width of W: 2.0949 GeV as mass against 2.14
PASS Laws: Law V25, Empty space may not be quite stable: Observable universe, mass the: -3.2757 GeV as mass against -3
PASS Laws: Law V26, Quarks come only in colorless groups: Observable universe, magnetism: -0.66667 ratio against -0.68498
PASS Laws: Law V27, The strong force weakens up close (asymptotic freedom): Observable universe, strength of the strong force at the mass: 0.31333 number against 0.314
PASS Laws: Law V28, Quarks can never be pulled apart (confinement): Observable universe, spin: 0.88419 per GeV2 against 0.89
PASS Laws: Law V29, Where the mass of the proton comes from: Observable universe, share: 0.96134 % against 1
PASS Laws: Law V30, Why the neutron is heavier than the proton: Observable universe, gap: 1.2933 MeV as mass against 1.2933
PASS Laws: Law V31, Pions carry the pull between protons and neutrons (Yukawa): Observable universe, reach: 1.4138 femtometers against 1.41
PASS Laws: Law V32, Matter melts into quarks: Observable universe, heat: 1.8161 trillion K against 1.816
PASS Laws: Law V33, The strong force keeps its mirror symmetry: Observable universe, largest: 0.75 ten-billionths of a radian against 1
PASS Laws: Law V34, Neutrinos swing from kind to kind as they fly: Earth, where: 1.9672 km against 2
PASS Laws: Law V34, Neutrinos swing from kind to kind as they fly: Earth, share: 0.084916 share against 0.085
PASS Laws: Law V35, Neutrinos have mass, but hardly any: Observable universe, the three: 0.058927 eV as mass against 0.06
PASS Laws: Law V35, Neutrinos have mass, but hardly any: Observable universe, neutrinos: 112.02 per cm3 against 112
PASS Laws: Law N9, Size of a nucleus: Observable universe, Lead: 5.5074 femtometers against 5.501
PASS Laws: Law N10, Magic numbers (nuclear shells): Observable universe, largest: 126 particles against 126
PASS Laws: Law N11, Alpha decay by tunneling (Gamow): Observable universe, powers: 24.19 powers of ten against 23.7
PASS Laws: Law A45, Seeds of galaxies: Observable universe, ripples in: 24.98 millionths of a K against 30
PASS Laws: Law A46, Ordinary matter is the smaller part: Observable universe, share: 0.15619 share against 0.157
PASS Laws: Law A46, Ordinary matter is the smaller part: Observable universe, protons and neutrons for: 0.61109 number against 0.604
PASS Laws: Law R14, Least action: Earth, pull: 9.8203 m/s2 against 9.82
PASS Laws: Law R15, Every symmetry keeps something constant (Noether): Mercury, swing: 1 ratio against 1
PASS Laws: Law R16, Space and time mix with speed (Lorentz): Observable universe, life of a muon: 64.431 millionths of a second against 64.4
PASS Laws: Law R17, Energy and momentum of fast things: Observable universe, how far behind: 3.1234 m/s against 3.1
PASS Laws: Law R18, Everything has a wavelength (de Broglie): Observable universe, wavelength of an electron: 0.12264 nanometers against 0.12264
PASS Laws: Law R18, Everything has a wavelength (de Broglie): Observable universe, wavelength of a neutron: 0.17981 nanometers against 0.18
PASS Laws: Law R19, Large waves give back everyday motion (correspondence, Ehrenfest): Milky Way, radio note: 5.0089 gigahertz against 5.0089
PASS Laws: Law R20, No hidden local settings (Bell): Observable universe, most two: 2.8284 number against 2.8284
PASS Laws: Law R23, A field shifts waves that never touch it (Aharonov-Bohm): Observable universe, enclosed: 4.1357e-15 webers against 4.1357e-15
PASS Laws: Law B1, Pull and push between charges (Coulomb): Observable universe, electric pull in: 2.2687e+39 times against 2.27e+39
PASS Laws: Law B2, Field lines start and end on charge (Gauss): Earth, charge: 451620 coulombs against 500000
PASS Laws: Law B3, No lone magnetic poles (Gauss for magnetism): Earth, magnetic field lines: 0 webers against 0
PASS Laws: Law B4, Changing magnetism makes voltage (Faraday, Lenz): Earth, voltage: 222.14 volts against 222.1
PASS Laws: Law B5, Current makes magnetism (Ampere, Maxwell): Observable universe, field 1 meter: 200 nanotesla against 200
PASS Laws: Law B6, Field of a piece of wire (Biot-Savart): Observable universe, field midway: 899.18 nanotesla against 899.2
PASS Laws: Law B7, Push on a moving charge (Lorentz force): Observable universe, turns: 2.7992 megahertz against 2.7992
PASS Laws: Law B8, Shaken charges shine (Larmor): Observable universe, time an atom: 1.5562e-11 seconds against 1.6e-11
PASS Laws: Law B9, Light carries energy in its fields (Poynting): Earth, peak electric: 1012.7 volts per meter against 1013
PASS Laws: Law B10, Current follows voltage (Ohm): Earth, current that: 1087 amperes against 1000
PASS Laws: Law B11, Currents and voltages add up (Kirchhoff's circuit laws): Observable universe, resistance: 0.83333 ohms against 0.83333
PASS Laws: Law B12, Storing charge (capacitance): Earth, charge the whole: 708.87 microfarads against 710
PASS Laws: Law B13, Coils and ringing circuits (inductance): Observable universe, note: 5.0332 megahertz against 5.0329
PASS Laws: Law B14, Spins circle a field (Larmor precession): Observable universe, swings: 42.577 megahertz against 42.577
PASS Laws: Law U1, Crashes share momentum: Observable universe, most of its energy a neutron can give a carbon: 0.2861 share against 0.284
PASS Laws: Law U2, Work becomes motion: Earth, speed: 14.014 m/s against 14
PASS Laws: Law U3, Turning force changes spin (Euler): Earth, wobble: 303.63 days against 305
PASS Laws: Law U4, Springs and pendulums swing in time: Earth, length: 99.5 cm against 99.4
PASS Laws: Law U5, Stretch follows pull (Hooke): Earth, speed of a tap: 5047.5 m/s against 5050
PASS Laws: Law U6, Turning ground bends paths (Coriolis): Earth, time a pendulum: 31.788 hours against 31.8
PASS Laws: Law W1, Waves: speed is length times beat: Earth, length of the sound: 0.77313 meters against 0.78
PASS Laws: Law W2, Waves add (interference): Observable universe, gap: 5.0001 millimeters against 5
PASS Laws: Law W3, Standing waves and resonance: Earth, lowest radio: 10.591 hertz against 10.6
PASS Laws: Law W4, Short sounds have no pure note (bandwidth): Observable universe, least length: 0.44127 number against 0.4413
PASS Laws: Law W5, Waves on water: Earth, speed of a tsunami: 713.5 km per hour against 713
PASS Laws: Law W5, Waves on water: Earth, length of a deep: 156.29 meters against 156
PASS Laws: Law W6, Lone waves (solitons): Earth, speed of a lone: 1.1 times against 1.1
PASS Laws: Law W7, Moving sources change the note, and fast ones drag a cone: Earth, half angle: 30 degrees against 30
PASS Laws: Law L20, Light bends at a surface (Snell): Earth, angle: 48.607 degrees against 48.6
PASS Laws: Law L21, How much a surface reflects (Fresnel): Earth, light a calm: 2.0373 % against 2
PASS Laws: Law L21, How much a surface reflects (Fresnel): Earth, angle at which: 53.123 degrees against 53.1
PASS Laws: Law L22, Light takes the quickest way (Fermat): Earth, sine: 1.333 ratio against 1.333
PASS Laws: Law L23, Lenses and mirrors form images: Hubble, sky: 3.581 arcsec against 3.58
PASS Laws: Law L24, Polarized light and filters (Malus): Earth, light left: 0.125 share against 0.125
PASS Laws: Law L25, Every point of a wave sends new waves (Huygens-Fresnel): Observable universe, brightest: 1.3704 times against 1.37
PASS Laws: Law L26, X-rays show how crystals are stacked (Bragg): Observable universe, turn of copper: 31.702 degrees against 31.7
PASS Laws: Law L27, The colors of heat (Planck): Observable universe, strongest: 160.23 gigahertz against 160.23
PASS Laws: Law L29, Slanted light is thinner (Lambert): Earth, sunlight: 340.29 watts per m2 against 340
PASS Laws: Law L30, Light knocks out electrons (photoelectric effect): Observable universe, longest light that frees electrons from sodium: 543.79 nanometers against 544
PASS Laws: Law L31, How fast atoms shine (Einstein, golden rule): Observable universe, drops: 626490000 per second against 626490000
PASS Laws: Law L32, X-ray lines count protons (Moseley): Observable universe, X-ray line of iron: 6.3777 keV against 6.404
PASS Laws: Law L32, X-ray lines count protons (Moseley): Sun, strongest: 30.38 nanometers against 30.378
PASS Laws: Law L33, Electric fields split lines (Stark): Observable universe, shift: 1.5875 thousandths of an electron volt against 1.5875
PASS Laws: Law L34, Heat blurs lines: Sun, blur: 0.035563 nanometers against 0.0357
PASS Laws: Law L35, Light swaps energy with molecules (Raman): Perseverance, color: 564.62 nanometers against 564.6
PASS Laws: Law L36, Braking electrons shine (bremsstrahlung): Observable universe, light from: 1.4256e-30 watts against 1.426e-30
PASS Laws: Law L37, Faster than light in water (Cherenkov): Earth, least energy: 0.26181 million electron volts against 0.2618
PASS Laws: Law L37, Faster than light in water (Cherenkov): Earth, widest: 41.393 degrees against 41.2
PASS Laws: Law L38, Magnetized gas twists light (Faraday rotation): Milky Way, turning constant: 2.6312e-13 per tesla against 2.631e-13
PASS Laws: Law L39, Light tells if you turn (Sagnac): Earth, gain: 207.39 nanoseconds against 207.4
PASS Laws: Law L40, Planets dim their star (transits): Earth, dip: 83.863 parts per million against 84
PASS Laws: Law L41, No lens outshines its source: Sun, most: 46239 times against 46200
PASS Laws: Law L42, Jets that seem to outrun light: Milky Way, real speed: 0.80664 of light speed against 0.81
PASS Laws: Law L42, Jets that seem to outrun light: Milky Way, speed its near: 1.1722 of light speed against 1.17
PASS Laws: Law H19, Disorder counts arrangements (Boltzmann): Earth, disorder: 18.624 times the gas constant against 18.624
PASS Laws: Law H21, Heat is energy (first law): Earth, warming: 0.23471 K against 0.234
PASS Laws: Law H22, Heat is shared out evenly (equipartition): Earth, heat a warm: 3 times the gas constant against 2.94
PASS Laws: Law H23, Heat flows downhill (Fourier): Earth, heat through: 481.71 milliwatts per m2 against 480
PASS Laws: Law H23, Heat flows downhill (Fourier): Earth, age: 97.476 million years against 98
PASS Laws: Law H24, Small differences fade at an even rate (Newton's law of cooling): Earth, extra: 16.751 watts per m2 against 16.75
PASS Laws: Law H25, Melting and boiling take heat without warming (latent heat): Earth, warming of water that the heat to melt: 79.828 K against 80
PASS Laws: Law H26, How many forms can sit side by side (phase rule): Earth, freedoms: 0 number against 0
PASS Laws: Law H27, Each gas presses for itself (Dalton): Earth, pressure: 212.43 millibar against 212
PASS Laws: Law H28, Light gas leaks faster (Graham): Earth, lead: 1.0043 times against 1.0043
PASS Laws: Law H29, Real gas takes room and sticks (van der Waals): Venus, heat above: 304 K against 304.13
PASS Laws: Law H29, Real gas takes room and sticks (van der Waals): Titan, heat above: 126.15 K against 126.2
PASS Laws: Law H30, Heat steps make voltage (Seebeck, Peltier, Thomson): Voyager 1, natural: 0.060321 volts against 0.0603
PASS Laws: Law H32, The way round does not matter (Hess): Earth, heat of burning: 890.57 kilojoules per mole against 890.7
PASS Laws: Law H33, Reactions settle at a balance (mass action, Le Chatelier): Earth, pH: 13.995 number against 14
PASS Laws: Law H34, Top speed of a reaction (Eyring): Earth, tries: 6212400000000 per second against 6210000000000
PASS Laws: Law H35, Water moves toward salt (osmosis): Earth, pressure it takes: 27.764 bar against 27
PASS Laws: Law H36, Salt lowers the freezing point (Raoult): Earth, drop: 1.8595 K against 1.86
PASS Laws: Law H37, Gas dissolves in step with its pressure (Henry): Earth, pH: 5.5983 number against 5.6
PASS Laws: Law H38, Charge makes chemicals (Faraday's law of electrolysis): Perseverance, oxygen: 11.939 grams per hour against 12
PASS Laws: Law H39, Voltage from a difference in amount (Nernst): Earth, voltage: 59.159 millivolts against 59.16
PASS Laws: Law H40, Atoms combine in whole numbers (Proust, Dalton): Observable universe, oxygen for: 7.936 grams against 7.94
PASS Laws: Law H41, Molecules drum on a surface and may stick (Hertz, Knudsen, Langmuir): Earth, hits: 2.897e+23 per second against 2.9e+23
PASS Laws: Law H42, How far a molecule goes between hits (kinetic theory): Earth, path: 66.793 nanometers against 68
PASS Laws: Law H43, Warm things hiss and jitter (Brown, Johnson, Nyquist): Earth, noise: 4.0704 nanovolts against 4.07
PASS Laws: Law H44, Forgetting costs heat (Landauer): Earth, least heat: 2.871e-21 joules against 2.87e-21
PASS Laws: Law H45, A crowd in motion never thins out (Liouville, Vlasov, Boltzmann): Earth, room: 0.99984 ratio against 1
PASS Laws: Law M13, Thick flow in a pipe (Poiseuille): Observable universe, mean speed: 0.50017 share against 0.5
PASS Laws: Law M14, Seeping through rock and sand (Darcy): Earth, daily: 0.83418 meters against 0.831
PASS Laws: Law M15, Small things fall slowly (Stokes): Earth, fall: 1.2035 cm/s against 1.2
PASS Laws: Law M16, Fast flow turns rough (Reynolds, Kolmogorov): Earth, smallest: 1.3554 millimeters against 1
PASS Laws: Law M17, Liquids have a skin (Young, Laplace, Jurin): Earth, climb: 14.853 millimeters against 14.9
PASS Laws: Law M18, Wings push air down (lift): Earth, most: 0.59259 share against 0.59259
PASS Laws: Law M19, When heat starts to stir (Rayleigh): Observable universe, least Rayleigh: 657.51 number against 657.5
PASS Laws: Law M20, Layers curl up where they slide or stand on their head (Kelvin-Helmholtz, Rayleigh-Taylor): Earth, least wind: 6.6278 m/s against 6.6
PASS Laws: Law M21, Charged gas hides a charge (Debye): Earth, distance: 9.7593 meters against 10
PASS Laws: Law M22, Magnetic bottles: Earth, widest: 2.4633 degrees against 2.5
PASS Laws: Law M23, Squeezed matter pushes back harder (equation of state): Earth, seawater: 1068.2 kg per m3 against 1071
PASS Laws: Law M23, Squeezed matter pushes back harder (equation of state): Earth, pressure: 1121.1 bar against 1100
PASS Laws: Law M24, Small quakes are common, big ones rare (Gutenberg-Richter): Earth, energy of a quake: 31.623 times against 31.6
PASS Laws: Law M25, Rock breaks at a slant (Mohr-Coulomb, Byerlee): Earth, angle: 29.518 degrees against 30
PASS Laws: Law O14, Jupiter sweeps gaps in the asteroid belt (Kirkwood): Jupiter, gap at 3:1: 2.5011 AU against 2.5
PASS Laws: Law T12, A locked moon keeps its tilt (Cassini): Moon, lean: 1.5665 degrees against 1.543
PASS Laws: Law T13, Shape gives away the inside (Radau-Darwin): Earth, share: 0.33152 share against 0.3307
PASS Laws: Law T14, Weight grows toward the poles (Clairaut): Earth, extra: 0.52988 % against 0.53024
PASS Laws: Law A28, A star holds itself up layer by layer (hydrostatic balance, Lane-Emden): Sun, density: 54.182 times against 54.18
PASS Laws: Law A29, When a star boils (Schwarzschild): Sun, steepest: 0.4 number against 0.4
PASS Laws: Law A30, Shrinking makes heat (Kelvin-Helmholtz): Sun, time: 31.399 million years against 31
PASS Laws: Law A31, Small stars are common (initial mass function): Milky Way, stars heavy: 1.093 stars against 1.1
PASS Laws: Law A32, The galaxy turns faster inside (Oort): Solar System, shear: 14.982 km/s per kpc against 15.3
PASS Laws: Law A32, The galaxy turns faster inside (Oort): Solar System, turning: -12.951 km/s per kpc against -11.9
PASS Laws: Law A33, Heavy galaxies turn fast (Tully-Fisher): Milky Way, speed: 199.68 km/s against 230
PASS Laws: Law A34, Black holes match their galaxy's bulge (M-sigma): Observable universe, black hole: 147.77 million solar masses against 140
PASS Laws: Law A35, More gas makes more stars (Kennicutt-Schmidt): Milky Way, suns: 0.0062797 solar masses against 0.005
PASS Laws: Law A36, Hot stars light bubbles (Stromgren): Milky Way, radius: 3.1539 parsecs against 3.17
PASS Laws: Law A37, Gas falls in from afar (Bondi): Sagittarius A*, gas: 0.000010626 solar masses against 0.00001
PASS Laws: Law A38, A weak field stirs a disk (Balbus-Hawley): Observable universe, fastest: 0.75 share against 0.75
PASS Laws: Law A39, Far things look large again, and very dim (Etherington, Tolman): Observable universe, redshift: 1.588 z against 1.6
PASS Laws: Law A40, Sound frozen into the sky (baryon acoustic oscillations): Observable universe, distance: 147.15 megaparsecs against 147.1
PASS Laws: Law A41, The young universe's heat sets its clock: Observable universe, its age: 0.73818 seconds against 0.74
PASS Laws: Law A42, Merging masses chirp: GW170817 (neutron stars merge in NGC 4993), time: 100.25 seconds against 100
PASS Laws: Law A42, Merging masses chirp: GW150914 (first detection, two black holes merge), stretch: 7.3364e-22 share against 1e-21
PASS Laws: Law A43, No star fits near its own horizon (Buchdahl): Milky Way, least: 4.6514 km against 4.65
PASS Laws: Law A44, Hot gas lifts old light (Sunyaev-Zeldovich): Observable universe, frequency: 217.51 gigahertz against 217.5
PASS Laws: Law Z1, Shells fill in order (aufbau, Hund): Observable universe, protons: 86 protons against 86
PASS Laws: Law Z1, Shells fill in order (aufbau, Hund): Observable universe, electrons of iron: 4 electrons against 4
PASS Laws: Law Z2, Packed electrons fill a sea (Fermi): Observable universe, top: 7.0438 electron volts against 7
PASS Laws: Law Z3, Bands and gaps (metals, semiconductors, insulators): Observable universe, free: 9489900000 per cm3 against 9650000000
PASS Laws: Law Z4, Best a solar cell can do (Shockley-Queisser): Sun, most: 0.30497 share against 0.31
PASS Laws: Law Z5, What carries charge carries heat (Wiedemann-Franz): Observable universe, heat through: 1308.8 watts per m2 against 1203
PASS Laws: Law Z6, Cold solids take almost no heat (Debye): Observable universe, heat copper: 0.0019311 share against 0.00195
PASS Laws: Law Z7, Many cold metals lose all resistance (superconductivity): Observable universe, energy that: 3.5289 ratio against 3.528
PASS Laws: Law Z8, Field comes in packets, and a voltage in a beat (flux quantum, Josephson): Observable universe, beat: 483.6 terahertz against 483.6
PASS Laws: Law Z9, Sideways voltage (Hall, quantum Hall): Observable universe, first: 25813 ohms against 25813
PASS Laws: Law Z10, Molecules turn and shake in steps: Milky Way, radio line: 115.8 gigahertz against 115.27
PASS Laws: Law Z11, Heat fights magnets (Curie): Observable universe, lead: 0.002239 share against 0.002239
PASS Laws: Law Z12, Magnets go dead when hot (Curie point): Earth, depth: 22.6 km against 23
PASS Laws: Law Z13, Cold bosons share one wave (Bose-Einstein condensation): Observable universe, heat at: 3.1344 K against 3.13
PASS Laws: Law Z14, Superfluids turn in steps: Observable universe, one whirl: 9.9693e-8 m2 per s against 9.97e-8
PASS Laws: Law Z15, Crystals repeat (Steno, Hauy): Observable universe, kinds: 5 kinds against 5
PASS Laws: Law Z16, Even neutral atoms pull (van der Waals, London): Observable universe, strength: 7.2698e-79 joule m6 against 6.22e-79
PASS Laws: Laws with a value but no published number to compare: O8, O9, L7, F2, F10, M1, M8, M12, C3, A4, A7, N6, N7, N8
PASS Laws: Refused: a loose icy moon inside Saturn's rings (T5): Inside 129860 km from the center of Saturn, its tides pull a loose body of 0.9 g/cm3 apart. This orbit comes to 78232 km.
PASS Laws: Refused: a satellite at 120 km (F5): The air of Earth is too thick at 120 km: the orbit is gone in 0.23 hours.
PASS Laws: Refused: an orbit under the ground (H5): The lowest point is 3 km under the surface of Mars.
PASS Laws: Refused: a crew a day in the open at Europa (F10): 5.4 sieverts in 1 days at Europa, past the limit of 1.
PASS Laws: Refused: faster than light (R3): Nothing with mass moves at 300000 km/s: light itself moves at 299,792 km/s.
PASS Laws: Refused: an orbit at 2 horizon radii of Sagittarius A* (A5): The last stable orbit is 38070000 km from the center. Closer in, a circular orbit falls.
PASS Laws: Refused: 5 km/s from tanks that hold 3.4 (C3): The tanks hold 3.448 km/s, and the trip needs 5.
PASS Laws: Refused: a call to Venus with the Sun in between (L9): Sun is in the way, so no signal passes between Earth and Venus on this date.
PASS Laws: Refused: a megabit from Voyager 1 (C5): From there it can send at most 393 bits per second.
PASS Laws: Refused: a satellite past Earth's hold (G2): Earth holds satellites only within 1472000 km of its center. Farther out, the Sun takes them.
PASS Laws: Refused: a reaction that makes charge from nothing (R9): The electric charge would go from 0 to 1. It never changes.
PASS Laws: Refused: cooling to absolute zero (H14): Nothing can be cooled to 0 K. Zero can be neared, never reached.
PASS Laws: Refused: a loose asteroid with a one-hour day (M8): A loose pile of 2.2 g/cm3 flies apart if its day is under 2.23 hours.
PASS Laws: Refused: a merger that shrinks the horizon (A21): The new horizon would be 0.767 of the old two. Horizons only grow.
PASS Laws: Allowed: 4 protons to helium, 2 positrons and 2 neutrinos: nothing breaks
PASS Laws: Allowed: Ceres and its nine-hour day: nothing breaks
PASS Laws: Allowed: the first merger ever heard: nothing breaks
PASS Laws: Allowed: the space station's orbit: nothing breaks
PASS Laws: Allowed: Europa's own orbit around Jupiter: nothing breaks
PASS Laws: Allowed: an orbiter at Europa: nothing breaks
PASS Laws: Allowed: a call to Mars: nothing breaks
PASS Laws: Europa gets 33 values, and what nobody has measured is named as missing
PASS Laws: Europa holds satellites only within 13530 km of its center. Farther out, Jupiter takes them.
PASS Laws: an unknown law is refused
PASS Laws: Jupiter in the sky of the date, 38.7 light minutes away
PASS Laws: tidal heating works in the Europa system
PASS Laws: The new horizon would be 0.767 of the old two. Horizons only grow.
PASS Not real: 48 planets that a source rules out are gone from the catalog
PASS Not real: HD 114762 b stays as a companion star, not a planet
PASS Not real: our own eight planets are confirmed, and Pluto is a dwarf planet
PASS Not real: each gravitational wave is listed once, and 109 without masses are called candidates
PASS Laws: and not in the open galaxy, where black hole zones do
PASS Laws: a billion years back, positions come with the warning that they are not knowable
PASS Laws: the app hands the laws every part of the physics they use (33)
PASS Laws: the built app carries laws-core.js, byte for byte
PASS Link tenses: each of the 98 link types has one tense, and its name shows it
PASS Link tenses: a complete evaluation by an agent, and a law that holds, are taken
PASS Link tenses: a place cannot have evaluated a law
PASS Link tenses: the past is refused without its agent, each of its two times, or what it read
PASS Link tenses: a past that has not come yet, and a link type with no tense, are refused
PASS Corrections: 38 values, each with its source, and the catalog holds them
PASS Corrections: Miranda's orbit size fits its period within 0.1%
PASS Corrections: every density fits its mass and radius
PASS Corrections: the orbits and the laws use the same bulge for each body
PASS Corrections: no planet has an impossible eccentricity
PASS Corrections: 149 planets whose size and period still disagree by more than 10%, each marked with the reason
PASS Corrections: a pulsar with no measured spin or age says so, not 0
PASS Corrections: 278 mergers all leave less mass than the catalog's total before them
PASS Corrections: a planet filed under another star is back with its own
ALL PASSED
```

## test-http.js: 9 passed, 0 failed, 0 not run

```
PASS healthz: 148 SCWs, auth bearer
PASS Request without token rejected with 401
PASS Wrong token rejected with 401
PASS GET /mcp returns 405
PASS 43 tools over HTTP
PASS galaxy_field over HTTP: stellar disk leads at the Sun
PASS plan_trip over HTTP: Mars window 2026-12-04
PASS run_evals over HTTP: 451/451
PASS State persists across separate HTTP clients (universe Ψ-7 visible to a second client)
ALL PASSED
```

## test-graph.js: 15 passed, 0 failed, 1 not run

```
PASS Settings: the lines of an Aura credentials file become an HTTPS address and a login
PASS Settings: none means memory only; no database name means neo4j
PASS Settings: half set up, or a password over plain http, is refused
PASS Settings: any database that is not on this computer is reached over HTTPS
PASS No database set up: all six tools answer from memory, with nothing added
PASS No database set up: asking for Neo4j is an error, not a memory answer
PASS Database 401: refused; the tool says why and memory does not stand in, status says not connected
PASS Database html: malformed; the tool says why and memory does not stand in, status says not connected
PASS Database redirect: unreachable; the tool says why and memory does not stand in, status says not connected
PASS Database gone: unreachable; the tool says why and memory does not stand in, status says not connected
PASS Database syntax: query; the tool says why and memory does not stand in, status says not connected
PASS Database hang: timeout; the tool says why and memory does not stand in, status says not connected
PASS Every one of 54 requests was sent read only
PASS Database off: unreachable
PASS Compare: key order does not count, a changed or missing value does
NOT RUN: both sources on a real graph (set NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD)
ALL PASSED
```

## test-missions.js: 49 passed, 0 failed, 1 not run

```
PASS The app's tables survive the trip through Neo4j's shape: 9 planets, 31 small bodies, 16 moons, 14 sites, 11 laws
PASS No database set up: memory flies it and says so; asking for Neo4j is an error
PASS Connected: every one of the 9 loop steps names the source that answered it
PASS Graph paused or unreachable: the mission stops and says why, and memory flies it only when asked by name. "Neo4j could not be reached. A free database pauses after 3 days without a write: resume it in the Aura console."
PASS Graph slow: the mission stops and says why, and memory flies it only when asked by name. "Neo4j did not answer in 8 seconds."
PASS Graph wrong password: the mission stops and says why, and memory flies it only when asked by name. "Neo4j refused the user name or password."
PASS Graph odd answer: the mission stops and says why, and memory flies it only when asked by name. "Neo4j sent an answer this server does not understand."
PASS Graph empty answer: the mission stops and says why, and memory flies it only when asked by name. "Neo4j sent an answer this server does not understand."
PASS Graph a fault in the reader: the mission stops and says why, and memory flies it only when asked by name. "Neo4j's answer could not be read."
PASS Graph half loaded: the mission stops and says why, and memory flies it only when asked by name. "The Neo4j graph is only partly loaded, 2 things missing or impossible: Jupiter; Jupiter has no north pole. Load it again"
PASS 1041 of 1041 single missing things are noticed
PASS 14 of 14 impossible numbers stop the mission before it starts
PASS A graph loaded with the old link names: nothing flies, and the run and graph_status both say the two do not match
PASS Contradiction, Europa around Saturn: nothing flies. "The mission does not fly: the graph says Europa belongs to Saturn, the app says Jupiter. Fix the one that is wrong first."
PASS Contradiction, Europa around two planets: nothing flies. "The mission does not fly: the graph says Europa belongs to Jupiter and Saturn, the app says Jupiter. Fix the one that is wrong fir"
PASS Contradiction, the solar system out of the galaxy: nothing flies. "The mission does not fly: the graph says SCW6 belongs to SCW3 and SCW4 and SCW5, the app says SCW4 and SCW5. Fix the one that is w"
PASS Contradiction, a law that holds and does not: nothing flies. "The mission does not fly: the graph says law O13 both holds and does not hold at SCW6. Fix the one that is wrong first."
PASS Contradiction, Europa around Saturn, with an asteroid missing too: nothing flies. "The mission does not fly: the graph says Europa belongs to Saturn, the app says Jupiter. Fix the one that is wrong first."
PASS Contradiction, Europa without an ocean: nothing flies. "The mission does not fly: the graph says Europa has no ocean, the app says it has one. Fix the one that is wrong first."
PASS Contradiction, two laws under one code: nothing flies. "The mission does not fly: the graph has 2 laws called E1. Fix the one that is wrong first."
PASS Contradiction, orbit numbers for another date: nothing flies. "The mission does not fly: the graph dates the orbit numbers of Jupiter at 2460000, the app's math counts from 2451545. Fix the one"
PASS Contradiction, Earth at 1.2 AU: nothing flies. "The mission does not fly: the graph puts Earth 1.2 AU from the Sun, the app's fuel math starts from 1 AU. Fix the one that is wron"
PASS Contradiction, a heavier Sun: nothing flies. "The mission does not fly: the graph gives the Sun a pull of 145983684019.80002 km3/s2, the app's math uses 132712440018. Fix the o"
PASS Jupiter moved 40 degrees on the graph moves the launch window (2028-01-07, not 2028-12-28), the run says the numbers differ, and compare shows it
PASS A heavier Europa on the graph costs more fuel to land on: 5.44 km/s
PASS Ceres moved on the graph is moved on the mission's map
PASS mission_run: with law O13 off at SCW6 the craft does not go. "This move rests on law O13 (Transfer orbits), which does not hold in the solar system: the test says so."
PASS mission_loop: with law O13 off at SCW6 the craft does not go. "This move rests on law O13 (Transfer orbits), which does not hold in the solar system: the test says so."
PASS mission_loop: with law H4 off at SCW8:jupiter/europa the craft does not go. "This move rests on law H4 (Melting and boiling points), which does not hold in Europa: the test says so."
PASS mission_fly: with law O13 off at SCW6 the craft does not go. "This move rests on law O13 (Transfer orbits), which does not hold in the solar system: the test says so."
PASS An inherited law (P5) marked off at SCW6 stops the mission too
PASS An inherited law (P5) marked off at SCW4 stops the mission too
PASS Compare on a mission that never starts is an error, not agreement
PASS No inner error text reaches the caller
PASS No craft flies past the edge of the solar system the graph gives, in any of the three ways to fly
PASS A mission that waits for a slow graph and one that flies meanwhile do not disturb each other
PASS After every mission above, failed ones too, the app's own tables are exactly as they were
PASS A body or site the app can't use is named, not dropped quietly: Newrock (the app has no rock class for it, so mining missions pass it by); Badrock has no orbit; the landing site New site (the app has no ice estimate for it and the graph no position, so no mission uses it)
PASS Eight of the 14 landing sites have a published position with its source; the other six say nothing
PASS mission_loop asks the Context Server about all 7 steps during the call, and names its version
PASS mission_fly asks it too, skills included
PASS Context Server out of reach: both stop and say so. "The mission stops here: how to do its steps is a question for the Context Server. The Context Server could not be reached. To fly on the ans"
PASS Saved answers only when asked for by name, and the run says so
PASS mission_places asks both sources for the page, and is an error when either is down
PASS mission_loop finds the moon, the site and the date of an eclipse
PASS A goal of an unknown kind asks for its steps
PASS 30 goals: a place nobody knows, or one no craft can land on, stops; nothing is put in its place
PASS The tools say it too: "The goal names "Zorblax", and no moon or landing site this program can use has that name. "
PASS mission_fly films an eclipse from start to end
NOT RUN: missions on a real graph (set NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD)
ALL PASSED
```

## test-graph-link.js: 15 passed, 0 failed, 1 not run

```
PASS A whole answer is taken: one call, to the preview connector, never from a cache
PASS 18 connector errors each stop the mission and say what to do
PASS A paused graph: the server's own words reach the screen, with the fix. A server without the tool is called an older one
PASS A passing fault is tried once more, never twice, and only when it says it may be
PASS No connector access, and Stop while it waits: no mission either way
PASS Answers that are empty, odd, from memory or from another version are turned away
PASS 3796 single things taken out or spoiled, one at a time: every one the math uses is noticed
PASS An answer that comes only as text is read; other text is not taken for Neo4j's
PASS A landing site lost on the way stops the mission; one taken off the graph on purpose is gone here too
PASS A body this page doesn't draw is named, not dropped quietly
PASS The same call asks the Context Server about every step; an answer without one of them stops the mission
PASS The graph's numbers go in by name (Jupiter really moves), the page keeps its own bodies and colors, and its own numbers come back exactly
PASS No database address or login has a place in the page's code
PASS A server with no database set up: an error, not the app's own tables
PASS mission_places never answers from memory: a paused graph is an error that says how to fix it
NOT RUN: the page's read on a real graph (set NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD)
ALL PASSED
```

## test-constants.js: 90 passed, 0 failed, 0 not run

```
PASS Home: 1916 values on Julian date of the app are the ones from before the constants moved
PASS Home: 1910 values on Julian date 2451545 are the ones from before the constants moved
PASS Home: 1916 values on Julian date 2466154.5 are the ones from before the constants moved
PASS Home: 1900 values on Julian date 2100000.5 are the ones from before the constants moved
PASS Home: a changed universe with a factor of 1 is home again, all 2252 values to four digits
PASS One source: light speed, gravity, h, k, the electron and the proton are typed only in constants.js
PASS Derived constants come out at their published values
PASS c x 0.5: L1 Sun, light time: x 2.000 against 2.000
PASS c x 0.5: O2 Mercury, extra turn: x 4.000 against 4.000
PASS c x 0.5: A5 Sagittarius A*, horizon: x 4.000 against 4.000
PASS c x 0.5: A2 Milky Way, heaviest white: x 0.3536 against 0.3536
PASS c x 0.5: L15 Observable universe, hydrogen, its red: x 0.5000 against 0.5000
PASS c x 0.5: L17 Observable universe, how large: x 16.00 against 16.00
PASS c x 0.5: O12 Hulse-Taylor binary (PSR J1915+1606), change: x 32.00 against 32.00
PASS c x 0.5: L7 Mars, extra delay: x 8.000 against 8.000
PASS c x 0.5: N1 Observable universe, one over: x 0.5000 against 0.5000
PASS c x 0.5: A12 Sagittarius A*, most it: x 0.03125 against 0.03125
PASS c x 0.5: A11 Observable universe, farthest: x 0.5000 against 0.5000
PASS c x 0.5: N4 Observable universe, life: x 4.000 against 4.000
PASS G x 2: O13 Mars, cheapest: x 0.7071 against 0.7071
PASS G x 2: O2 Mercury, extra turn: x 2.828 against 2.828
PASS G x 2: A2 Milky Way, heaviest white: x 0.3536 against 0.3536
PASS G x 2: T1 Sun, tidal stretch: x 1.997 against 2.000
PASS G x 2: L1 Sun, light time: x 1.000 against 1.000
PASS G x 2: A14 Milky Way, least gas that falls together in a cold: x 0.3536 against 0.3536
PASS G x 2: O12 Hulse-Taylor binary (PSR J1915+1606), time left: x 0.1250 against 0.1250
PASS G x 2: A6 Solar System, in and out: x 1.414 against 1.414
PASS G x 2: H12 Earth, Chelyabinsk: x 2.000 against 2.000
PASS h x 1.2: N2 Observable universe, size: x 1.440 against 1.440
PASS h x 1.2: R7 Observable universe, energy: x 0.6945 against 0.6944
PASS h x 1.2: A2 Milky Way, heaviest white: x 1.315 against 1.315
PASS h x 1.2: L15 Observable universe, hydrogen, its red: x 1.728 against 1.728
PASS h x 1.2: H5 Europa, gravity: x 0.4822 against 0.4823
PASS e x 1.1: R7 Observable universe, energy: x 1.464 against 1.464
PASS e x 1.1: R10 Observable universe, each: x 1.000 against 1.000
PASS e x 1.1: N1 Observable universe, one over: x 0.8264 against 0.8264
PASS e x 1.1: R8 Milky Way, one packet: x 2.144 against 2.144
PASS e x 1.1: N3 Observable universe, Gold-197: x 1.210 against 1.210
PASS vHiggs x 1.3: V15 Observable universe, mass of W: x 1.299 against 1.300
PASS vHiggs x 1.3: V18 Observable universe, reach: x 0.7697 against 0.7692
PASS vHiggs x 1.3: N2 Observable universe, size: x 0.7692 against 0.7692
PASS vHiggs x 1.3: V19 Observable universe, life of a tau: x 0.7692 against 0.7692
PASS vHiggs x 1.3: V17 Observable universe, pull of the electron: x 1.000 against 1.000
PASS mtau x 2: V19 Observable universe, life of a tau: x 0.03125 against 0.03125
PASS mmuon x 2: V17 Observable universe, pull of the muon: x 2.000 against 2.000
PASS mHiggs x 2: V16 Observable universe, pull of the field: x 4.000 against 4.000
PASS me x 2: V11 Observable universe, field: x 4.000 against 4.000
PASS h x 2: V9 Observable universe, push: x 2.000 against 2.000
PASS dm32 x 2: V34 Earth, one full: x 0.5000 against 0.5000
PASS ckm12 x 0.5: V21 Observable universe, up to strange: x 0.5000 against 0.5000
PASS As x 4: A45 Observable universe, ripples in: x 2.000 against 2.000
PASS Ob x 2: A46 Observable universe, share: x 2.000 against 2.000
PASS mdown x 1.1: V30 Observable universe, gap: x 1.328 against 1.328
PASS me x 2: N2 Observable universe, size: x 0.5000 against 0.5000
PASS me x 2: L17 Observable universe, how large: x 0.2500 against 0.2500
PASS me x 2: R10 Observable universe, each: x 2.000 against 2.000
PASS me x 2: L16 Sun, split of a line: x 0.5000 against 0.5000
PASS mp x 1.05: A2 Milky Way, heaviest white: x 0.9071 against 0.9070
PASS kB x 2: H13 Earth, room: x 1.000 against 1.000
PASS kB x 2: L4 Sun, temperature: x 0.5000 against 0.5000
PASS H0 x 1.1: A9 Observable universe, age: x 0.9092 against 0.9091
PASS T0 x 1.1: A10 Observable universe, its glow today: x 1.100 against 1.100
PASS Doubling the Boltzmann constant halves what thermometers read and changes nothing else
PASS Counting charge in other units leaves the Sun as it is
PASS Counting time in half seconds leaves the Sun's size and heat as they are
PASS Half light speed: hydrogen is probably lost, iron and the Sun hold; elements from samarium up, white dwarfs and liquid water do not
PASS Half light speed: what nobody can work out carries a reason and no number
PASS The same changes always give the same universe id, beside SCW1 and under SCW0
PASS As a graph: 66 nodes and 3691 links, every type in the tense table, and nothing written on Human0's universe 
PASS Electrons three times as heavy: hydrogen turns into neutrons, and no number is given for the Sun that needs it
PASS Half gravity: the Sun is too cool for the star model, and the answer says so
PASS A strong coupling 5% larger: the strong scale is 1.29 times as large, and the proton follows
PASS A stronger Higgs field: the electron follows, and the weak force fades with its square
PASS A charm quark twice as heavy moves the strong scale by the 2/27 power
PASS The strong and the electric coupling run to their measured values
PASS Hydrogen is lost when the Higgs field drops to between 0.4 and 0.6 of today (0.39 in Damour and Donoghue 2008, with a smaller electric part)
PASS Constants that are zero or unknown today take a value, and mixing angles stay below 1
PASS Quarks or a strong force far from today: the answer says that nobody can work out protons and atoms
PASS A muon lighter than an electron does not decay, and what a law leaves out is said, not guessed
PASS Hydrogen on a hair is called open, and heavy hydrogen can fall apart by decay
PASS Bad input is refused in words, and light speed can be given in miles a second
PASS The same record holds a removed event
PASS Mission at home: the pilot is told nothing new
PASS Mission at half light speed: signals take 99 minutes against 49.5, and the craft measures light at 149896 km/s
PASS Mission at half light speed: Europa gets 35.5 W/m2 and lies at 67 K
PASS Mission at 1.5 times gravity: the trip takes 505 days against 618, and 20.62 km/s against 16.82
PASS A mission is refused where there is no ice, no hydrogen, or a black hole for a Sun
PASS After all that, Human0's universe is still the same
PASS constant-uses.json is what the laws do: 2761 links from laws to constants (write it again with node what-if.js uses)
PASS Every constant drives at least one law
ALL PASS
```

## test-laws-more.js: 64 passed, 0 failed, 0 not run

```
PASS c x 0.5: L39 Earth, gain of a signal sent round the equator, one way: x 4.000 against 4.000
PASS c x 0.5: B8 Observable universe, time an atom would last if its electron were a tiny planet: x 0.1250 against 0.1250
PASS c x 0.5: L31 Observable universe, drops each second from hydrogen's second step to its first: x 8.000 against 8.000
PASS c x 0.5: L38 Milky Way, turning constant of thin gas: x 8.000 against 8.000
PASS c x 0.5: A43 Milky Way, least radius of a star of 1.4 suns: x 4.000 against 4.000
PASS c x 0.5: Z9 Observable universe, first step of the sideways resistance: x 1.000 against 1.000
PASS c x 0.5: L36 Observable universe, light from 1 m3 of gas at 100 million K with 1,000 electrons in it: x 7.999 against 8.000
PASS c x 0.5: W3 Earth, lowest radio note that fits round the globe under a perfect sky: x 0.5000 against 0.5000
PASS c x 0.5: A42 GW170817 (neutron stars merge in NGC 4993), time it could be heard, from 24 beats a second: x 0.03079 against 0.03125
PASS c x 0.5: L32 Observable universe, X-ray line of iron: x 1.000 against 1.000
PASS c x 0.5: A41 Observable universe, its age when it was at 1 million electron volts: x 0.1768 against 0.1768
PASS G x 2: B1 Observable universe, electric pull in hydrogen over the pull of gravity there: x 0.5000 against 0.5000
PASS G x 2: A41 Observable universe, its age when it was at 1 million electron volts: x 0.7071 against 0.7071
PASS G x 2: O14 Jupiter, gap at 3:1: x 1.000 against 1.000
PASS G x 2: A32 Solar System, shear of the galaxy here (Oort's A): x 1.414 against 1.414
PASS G x 2: U4 Moon, length of a pendulum that ticks once a second: x 2.002 against 2.000
PASS G x 2: A37 Sagittarius A*, gas it could draw in each year: x 4.000 against 4.000
PASS G x 2: A38 Observable universe, fastest growth in a disk, over its turning rate: x 1.000 against 1.000
PASS h x 1.2: Z8 Observable universe, beat for each volt: x 0.8333 against 0.8333
PASS h x 1.2: Z9 Observable universe, first step of the sideways resistance: x 1.200 against 1.200
PASS h x 1.2: R23 Observable universe, enclosed field that shifts an electron's pattern by one full wave: x 1.200 against 1.200
PASS h x 1.2: Z10 Milky Way, radio line of carbon monoxide, which maps its cold gas: x 0.5787 against 0.5787
PASS h x 1.2: L31 Observable universe, drops each second from hydrogen's second step to its first: x 0.3349 against 0.3349
PASS e x 1.1: B7 Observable universe, turns of an electron each second for each gauss: x 1.100 against 1.100
PASS e x 1.1: L32 Observable universe, X-ray line of iron: x 1.464 against 1.464
PASS e x 1.1: L31 Observable universe, drops each second from hydrogen's second step to its first: x 2.594 against 2.594
PASS e x 1.1: H38 Perseverance, oxygen its MOXIE box could make from Mars air at 4 amperes: x 0.9091 against 0.9091
PASS e x 1.1: Z16 Observable universe, strength of the pull between two hydrogen atoms: x 0.4665 against 0.4665
PASS me x 2: Z2 Observable universe, top of the electron sea in copper: x 2.000 against 2.000
PASS me x 2: Z10 Milky Way, radio line of carbon monoxide, which maps its cold gas: x 4.000 against 4.000
PASS me x 2: L33 Observable universe, shift of hydrogen's second step in 10 million volts per meter: x 0.5000 against 0.5000
PASS me x 2: L30 Observable universe, longest light that frees electrons from sodium: x 0.5000 against 0.5000
PASS mp x 1.5: B14 Observable universe, swings of a proton each second in 1 tesla: x 0.6667 against 0.6667
PASS mp x 1.5: Z14 Observable universe, one whirl of superfluid helium: x 0.6667 against 0.6667
PASS mp x 1.5: Z13 Observable universe, heat at which liquid helium would do it if its atoms did not touch: x 0.6667 against 0.6667
PASS kB x 2: H39 Earth, voltage of a tenfold step at 25 C: x 1.000 against 1.000
PASS kB x 2: Z13 Observable universe, heat at which liquid helium would do it if its atoms did not touch: x 0.5000 against 0.5000
PASS kB x 2: H34 Earth, tries each second at 25 C: x 1.000 against 1.000
PASS H0 x 1.1: A39 Observable universe, width at that distance of 1 arcsec on the sky: x 0.9091 against 0.9091
PASS T0 x 1.1: L27 Observable universe, strongest frequency of the glow of the Big Bang: x 1.100 against 1.100
PASS T0 x 1.1: A44 Observable universe, frequency at which clusters leave no mark on the glow of the Big Bang: x 1.100 against 1.100
PASS eps0 x 2: B1 Observable universe, electric pull in hydrogen over the pull of gravity there: x 0.5000 against 0.5000
PASS Om x 1.2: A38 Observable universe, fastest growth in a disk, over its turning rate: x 1.000 against 1.000
PASS the Moon's lean is a true answer of its equation, however stiff or soft the Moon
PASS the fast muon lives by the same law as the muon at rest
PASS a muon too light to fall apart has no life to stretch
PASS a laser too weak for the shake gives no redder light
PASS no proton has less than its energy at rest
PASS air at sea level is as thick as that world makes it
PASS heavier water has fewer molecules in a kilogram, so the same salt counts for more
PASS V44: no number for a nucleus that splits at once there
PASS V47: no number for a nucleus that splits at once there
PASS H28: no number for a nucleus that splits at once there
PASS Z1: no number for a nucleus that splits at once there
PASS gravity alone does not hide the life of Z or the bubble around a hot star
PASS No constant is typed in laws-more.js
PASS {"c":0.1}: all 222 values of the 137 laws are there, 23 of them unknown, each with its reason
PASS {"c":10}: all 222 values of the 137 laws are there, 22 of them unknown, each with its reason
PASS {"G":0.1}: all 222 values of the 137 laws are there, 8 of them unknown, each with its reason
PASS {"h":2}: all 222 values of the 137 laws are there, 21 of them unknown, each with its reason
PASS {"e":2}: all 222 values of the 137 laws are there, 23 of them unknown, each with its reason
PASS {"me":10}: all 222 values of the 137 laws are there, 22 of them unknown, each with its reason
PASS {"mp":0.5}: all 222 values of the 137 laws are there, 21 of them unknown, each with its reason
PASS {"T0":10}: all 222 values of the 137 laws are there, 0 of them unknown, each with its reason
ALL PASS
```

## Not covered by this script

- Browser interaction (run separately in headless Chrome; see INTEGRATION.md)
- Rendering inside a Claude conversation
- Docker image and Cloud Run deployment
