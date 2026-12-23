# Entity resolution: finding nodes the graph holds twice

Version 1.7.0 adds three read-only tools to the Maxey0 Context Plane MCP server: `er_block`, `er_resolve` and `er_unmerge`. They find skills, concepts, topics and MCP servers that the graph holds more than once, and propose one canonical node for each duplicate group. They read the served graph and change nothing. A duplicate is removed only by a pack edit and a rebuild.

## Why the graph has duplicates

- **Topic packs reuse skills.** A pack for German literature and a pack for classics can each add Argument Reconstruction. Each skill has one parent concept, so the same job ends up filed twice under two topics.
- **Gap-loop runs add nodes.** Each run can add a concept or skill that already exists under another name.
- **Servers come from several registries.** The same MCP server can arrive from the connector directory and from a GitHub listing, under two names.

## How it works

1. **Blocking (`er_block`).** Only nodes that share a key are compared. Each node gets three kinds of key:
   - **Path:** its own place in the graph (domain, topic or concept). Skills are keyed by topic, everything else by domain. An MCP server gets one key per domain it was found for.
   - **Identifier:** an MCP server's repository URL (or registry id), a Claude docs page's URL, and the node's normalized label.
   - **Rare words:** the two rarest label words it shares with at least one other node, so duplicates filed under different topics still meet.
2. **Scoring (`er_resolve`).** Each candidate pair gets a Fellegi-Sunter score over four fields. Every pair carries its per-field explanation.
   | Field | Similarity | Agree at |
   |---|---|---|
   | label | word overlap, with role endings folded (Solver = Solving) | 0.8 (partial from 0.5) |
   | description | the graph's own TF-IDF cosine | 0.6 (partial from 0.4) |
   | identifier | exact | equal |
   | tools (MCP) | tool-name overlap | 0.8 (partial from 0.5) |

   Two guards keep look-alikes apart. Labels naming different numbers (Claude Fable 5.1 and 5.2) never agree. Labels that each name a word the other lacks (Agent SDK reference - Python and - TypeScript) can't agree either. Two Claude docs pages with one title but different URLs (Billing for tenant admins and Billing for org admins) score far apart on the identifier.
3. **Grouping.** A pair scoring 8 or more is a SAME_AS link. Links join into groups (union-find) under a size cap of 10 and any never-merge pairs. A group held together by one weak link is flagged. Pairs scoring 4 to 8 go to the review queue.
4. **Canonical node.** Each group keeps one node: a runnable skill first, then the node with the most links, then the lowest id. The rest are listed with their paths as `merge_in`.
5. **Decisions and undo (`er_unmerge`).** Your decisions go in an append-only log that you keep and send back: `link` groups two nodes, `never` keeps them apart, `revoke` cancels an earlier event. `er_unmerge` splits a wrong group by appending `never` events and returns the `revoke` events that undo the split. The same graph and log always give the same groups (`state_digest`).

## Run on the whole graph (v1.7.0, December 23, 2026)

| Kind | Nodes | Candidate pairs | Duplicate groups | Nodes a merge would remove | Review pairs |
|---|---|---|---|---|---|
| skill | 4,006 | 64,929 | 21 | 25 | 78 |
| concept | 1,541 | 83,283 | 1 | 1 | 15 |
| topic | 308 | 3,322 | 0 | 0 | 0 |
| MCP server | 185 | 1,307 | 1 | 1 | 0 |

20 of the 21 skill groups cross topics: the same job filed under two subjects. An independent reviewer that saw only labels and descriptions (not scores, and not which pairs had been grouped) judged all 23 groups to be true duplicates, and 23 of 25 review pairs too. So the match threshold leans careful: most of the review queue is also duplicates and waits for a decision.

### The 23 groups

- **skill:** keep Plasma Parameter Calculation (apph-plasma-params, math-physical-sciences/optics-photonics-and-plasma/apph-fluids-plasmas); merge in Plasma Parameter Calculator (engp-plasma-parameter-calculator, math-physical-sciences/optics-photonics-and-plasma/engp-nuclear-plasma-computation)
- **skill:** keep Literary Close Reading (asam-close-reading, area-identity-studies/asian-american-studies/asam-literature-culture); merge in Literary Close Reading (chla-close-reading, area-identity-studies/chicana-o-and-latina-o-studies/chla-literature-arts)
- **skill:** keep Wind Resource Assessment (atmo-wind-resource, engineering/energy-systems-and-power-grids/ese-renewable-energy); merge in Wind Resource Assessor (ese-wind-resource-assessor, engineering/energy-systems-and-power-grids/ese-renewable-energy)
- **skill:** keep Oral History Protocol (csre-oral-history, area-identity-studies/race-and-ethnicity-studies/csre-methods); merge in Oral History Protocol (chla-oral-history-protocol, area-identity-studies/chicana-o-and-latina-o-studies/chla-language-community); Oral History Protocol (hist-oral-history, humanities-arts/history/hist-modern-contemporary)
- **skill:** keep Argument Reconstruction (clas-argument-reconstruction, humanities-arts/classics/clas-ancient-philosophy); merge in Argument Reconstruction (germ-argument-reconstruction, area-identity-studies/french-and-german-studies/germ-german-thought)
- **skill:** keep Regression Modeler (ds-regression-modeler, data-science/statistics-and-causal-inference/ds-statistical-inference); merge in Regression Modeler (mcs-regression-modeler, data-science/statistics-and-causal-inference/mcs-probability-statistics)
- **skill:** keep Option Pricer (dv-option-pricer, business-finance/derivatives/dv-pricing); merge in Option Pricer (mse-option-pricer, data-science/operations-research-and-optimization/mse-financial-engineering)
- **skill:** keep Earthquake Locator (earth-seismic-locator, earth-environment-place/climate-atmosphere-and-earth-systems/earth-solid-earth); merge in Earthquake Location (geop-event-location, earth-environment-place/geophysics/geop-seismology)
- **skill:** keep PID Controller Tuner (ee-pid-tuner, engineering/electrical-engineering/ee-power-control); merge in PID Controller Tuner (me-pid-tuner, engineering/control-systems/me-controls-mechatronics)
- **skill:** keep Band Gap Estimator (engp-band-gap-estimator, math-physical-sciences/instrumentation-and-condensed-matter/engp-condensed-matter-materials); merge in Band Gap Estimator (matsci-band-gap-estimator, math-physical-sciences/materials-science/matsci-electronic-functional)
- **skill:** keep Authentic Media Comprehension (fren-media-comprehension, area-identity-studies/french-and-german-studies/fren-culture-society); merge in Authentic Media Comprehension (germ-media-comprehension, area-identity-studies/french-and-german-studies/germ-culture-media)
- **skill:** keep Literary Movement Profile (fren-period-movement, area-identity-studies/french-and-german-studies/fren-french-literature); merge in Literary Movement Profile (germ-movement-profile, area-identity-studies/french-and-german-studies/germ-german-literature)
- **skill:** keep Text Translation (fren-text-translation, languages-communication/translation-studies-and-pragmatics/fren-translation); merge in Text Translation (germ-text-translation, area-identity-studies/french-and-german-studies/germ-translation)
- **skill:** keep Risk Register Builder (gv-risk-register-builder, agentic-systems/agent-governance-and-control/gv-risk); merge in Risk Register Builder (ptmg-risk-register-builder, business-finance/project-and-team-management/ptmg-scope-risk)
- **skill:** keep Close Reading (ilac-close-reading, languages-communication/world-literatures/ilac-iberian-literature); merge in Close Reading (ital-close-reading, languages-communication/world-literatures/ital-literature); Close Reading (kor-close-reading, languages-communication/world-literatures/kor-literature)
- **skill:** keep Author and Period Context (ital-author-context, languages-communication/world-literatures/ital-literature); merge in Author and Period Context (jpn-author-context, languages-communication/world-literatures/jpn-literature); Author and Period Context (kor-author-context, languages-communication/world-literatures/kor-literature)
- **skill:** keep Grammar Correction (ital-grammar-correction, languages-communication/grammar-of-modern-languages/ital-grammar); merge in Grammar Correction (jpn-grammar-correction, languages-communication/grammar-of-modern-languages/jpn-grammar); Grammar Correction (kor-grammar-correction, languages-communication/grammar-of-modern-languages/kor-grammar)
- **skill:** keep Dialect Notes (jpn-dialect-notes, languages-communication/phonetics-pronunciation-and-writing-systems/jpn-phonology); merge in Dialect Notes (kor-dialect-notes, languages-communication/phonetics-pronunciation-and-writing-systems/kor-phonology)
- **skill:** keep Particle Explainer (jpn-particle-explainer, languages-communication/grammar-of-modern-languages/jpn-grammar); merge in Particle Explainer (kor-particle-explainer, languages-communication/grammar-of-modern-languages/kor-grammar)
- **skill:** keep Differential Equation Solver (ma-ode-solver, math-physical-sciences/algebra-calculus-and-discrete-mathematics/ma-calculus); merge in Differential Equation Solver (mcs-ode-solver, math-physical-sciences/algebra-calculus-and-discrete-mathematics/mcs-real-analysis-calculus)
- **skill:** keep Schrodinger Equation Solver (schrodinger-solver, math-physical-sciences/quantum-physics/qm-foundations); merge in Schrodinger Equation Solver (qm-schrodinger-solver, math-physical-sciences/quantum-physics/qm-solvers)
- **concept:** keep Optics and Photonics (apph-optics-photonics, math-physical-sciences/optics-photonics-and-plasma); merge in Photonics and Optics (engp-photonics-optics, math-physical-sciences/optics-photonics-and-plasma)
- **mcp:** keep GitHub (local:github, agentic-systems/engineering/life-health-mind); merge in GitHub MCP Server (local:github-mcp-server, claude)

## Use it from Claude

After deploying, add the connector (`https://app.maxey0.com/mcp`) in a new chat and ask:

- "Using the Maxey0 Context Plane, run er_resolve for skills across the whole graph." You should see 21 duplicate groups and 78 review pairs.
- "Run er_resolve for MCP servers." You should see one group: GitHub and GitHub MCP Server.
- "Run er_unmerge on group D-asam-close-reading and detach chla-close-reading." You should see the group split, with `undo` listing the revoke that puts it back.

The runnable skill `mx-find-duplicate-nodes-in-the-context-plane` (served by `get_skill`) walks through the steps and turns the result into a merge list for a pack edit.

## Limits

- At most 250,000 candidate pairs and 5,000 log events per call. Blocks over 300 nodes are skipped and listed.
- m and u weights are set defaults, not fitted to labeled pairs.
- The tools propose; they never edit a pack. Merging means editing the source pack and rebuilding.
