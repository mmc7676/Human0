# Changelog

## v1.7.3 - Prefederation — 2026-12-30

- **Fix: the dense (bge-m3) index can be finished again.** Since the map passed about 6,400 nodes, `POST /dense` failed at its last step ("error code: 1101") and routing stayed TF-IDF only. The index was saved as one value: 7,639 nodes make 31.3 MB, and a Workers KV value holds 25 MiB at most. It is now saved in parts of 2,000 nodes (8.2 MB), with the mean written last as the sign that every part is there.
  - Embeddings already stored for this map are kept, because the map and its digest are the same as v1.7.2's.
  - Building the index holds one part in memory at a time, not the whole index.
- **Errors are shown.** `POST /dense` answers a failure with its reason as JSON, and background steps write theirs to the Worker's log. Before, the first was a bare error page and the second was dropped.
- **Tests.** The stand-in KV store in `server/test/dense.test.mjs` now refuses values over 25 MiB, as the real one does; the old code fails on it. Two new tests: the stored index equals the centred, normalised embeddings across parts, and a chunk that cannot be read yet only delays the index.

## v1.7.2 - Prefederation — 2026-12-29

- **Two new topics**, both in Mathematical and Physical Sciences, next to Astronomy and Astrophysics. 308 → 310 topics, 1,541 → 1,550 concepts, 4,006 → 4,017 skills (4 runnable), 1,545 → 1,558 agents, 185 → 187 MCP servers; 782 links, as before (2 lost, 2 gained); related links 46 → 45. No domain, topic, concept, skill or agent that was there changed.
  - **Eclipse Observation** (6 concepts, 8 skills, 7 agents): predict an eclipse at a site on another world's moon, choose the site, land, film it, send the pictures home and check the record.
  - **Planetary Tidal Cracks** (3 concepts, 3 skills, 6 agents): tidal stress on cracks in the ice shells of moons, and proposed ways to time the cracks and locate icequakes from orbit.
  - Both were drafted by a model on 2026-12-28 for Space at Scale missions and approved by Human0 on 2026-12-29. They are generated hypotheses, not curated knowledge, and each pack's provenance says so.
  - MCP rows checked on 2026-12-29. Consensus: unchanged in Anthropic's connector directory. Space-at-Scale: the draft listed `region_build` and `mission_run`, which the linked repository version (0.16.0) does not have, so the row names the four tools that are there.
- **Domain views, on the website page (`/app`).** The Domains button becomes three: **All** shows every domain; **None** turns the domain level off; **Task domain** shows only the domains the task's topics came from, with everything under them down to the MCP servers. With no task it uses the selected node, then the Domain filter, else it shows every domain.
- **Estimate Costs button, on the website page.** Shows or hides the cost labels on routed skills, agents and MCP servers, in step with the Cost checkbox. Both choices are saved in the app state; a state saved without them opens as it did before.
  - Both were written on November 22 for v1.2 (branch `feat/domain-views-estimate-costs`) and moved to the current page. The set of nodes to show is now worked out once per picture, not once per node.
- **The in-chat page is byte-identical to v1.7.1's.** `app/build_inchat.mjs` takes the new buttons and their code out again; tests check that.
- **Checks (run 2026-12-29, TF-IDF only).** 65 server tests, 103 page checks in jsdom, tsc clean, two builds byte-identical, `wrangler deploy --dry-run`. The 20 eval tasks and 10 negatives route to the same first skill as v1.7.1, flat and lens, and so does the label of every one of the 4,006 earlier skills. In a wider look at 8 nearby everyday tasks, 2 moved to the new topics and should not have: "camera exposure for landscape photos" (flat, 0.31 against 0.30) and "tide tables for a beach trip" (lens). The Chromium tests were not run: no browser where it was built. One of them expected 11 domains and now reads the number from the map.
- The dense (bge-m3) index is per graph digest, so it is rebuilt after deploy; routing is TF-IDF only until it is complete.

## v1.7.1 - Prefederation — 2026-12-28

- **The page Claude shows in the chat is now a build of its own.** Claude's directory asked for changes on December 16: its automatic review could not read the in-chat page, or took something in it for payment code or card fields. It does not say which. The page was 300 KB of tightly packed code with two API key boxes, two pictures stored as text, and the website's cost estimate. `app/build_inchat.mjs` now makes the in-chat page from the website page:
  - Removed from the text, not hidden: the website's Claude connection (API key box, calls to api.anthropic.com, "You pay Anthropic"), the orchestrator's decision nodes (second key box, calls to a second provider; the task panel stops before it on both pages), the cost estimate and its price list, the local pack server, and leftovers of the old four-app shell.
  - Readable: formatted with Prettier, whole words for the names its functions share and for most local names (`app/readable_code.mjs`), styles in the style sheet, longest line 194 characters (was 7,058). 370 KB; the directory allows 2 MB.
  - No encoded pictures: the logo loads from this server's `/logo.png` (declared in `resourceDomains`).
  - One server: the page reads only from the server that serves it; the `?api=` address setting is on the website page only.
- **The website page (`/app`) is byte-identical to v1.7.0** and keeps every feature.
- **Privacy policy corrected.** It said the app's only request is for the map. The app has also asked this server for routes (sending the task's text) and node values for several versions, and the website can call Anthropic with your own key. Both are now stated, per page.
- `list_domains` no longer says "11 root domains"; the README's counts match the map.
- **Tests.** `server/test/inchat.test.mjs` (8 tests, in `npm test`) checks the page as the server hands it out; `app/test_inchat.mjs` runs it next to the website page in a simulated page and compares routes, exports, packs, saved state, styles and every drawing command (82 checks; 64/64 server tests). The Chromium tests (`test_ui.cjs`, `test_host.cjs`) were not run for this version: no browser where it was built.
- The map is the same as v1.7.0's (same digest).

## v1.7.0 - Prefederation — 2026-12-23

- **Duplicate finding on the graph itself.** Three new read-only tools (15 → 18) in `server/src/er.ts` find skills, concepts, topics and MCP servers the graph holds twice and propose one canonical node per group. They read the served graph and change nothing. Guide: `docs/ENTITY_RESOLUTION.md`.
  - `er_block`: path keys (the node's domain, topic or concept), identifier keys (an MCP server's repository URL, a Claude docs page's URL, the normalized label) and rare shared label words.
  - `er_resolve`: Fellegi-Sunter scores over label, description (TF-IDF cosine), identifier and MCP tool names, with a per-field explanation; SAME_AS links at 8 and a review queue from 4; union-find groups under a size cap of 10 and never-merge pairs, weak links flagged; a canonical node per group (runnable skill, then most links, then lowest id). Decisions arrive as an append-only log (`link`, `never`, `revoke`); same graph and log, same `state_digest`.
  - `er_unmerge`: splits a group with never-merge events and returns the revokes that undo the split.
  - `validateArgs` now rejects a non-array where a tool declares an array.
- **Graph.** Claude domain skills now carry their docs page URLs (`urls`, from each pack's provenance), so two pages with one title stay apart. One runnable skill, `mx-find-duplicate-nodes-in-the-context-plane`, under Tiered Memory and OKF Knowledge Graph. 4,005 → 4,006 skills (3 → 4 runnable). No topic, concept or existing skill changed; TF-IDF weights are shared, so derived scores shift slightly.
- **Run on the whole graph.** 21 duplicate skill groups (25 removable skills, 20 groups across topics), 1 concept group, 1 MCP server group (GitHub), 0 topic groups; 93 review pairs. A blind reviewer judged all 23 groups true duplicates.
- **Checks (run 2026-12-23, local, TF-IDF only).** 56/56 server tests (47 earlier plus 9 for duplicate finding), tsc clean, two builds byte-identical. The 20 eval tasks in `tools/dense_eval` route to the same first skill as v1.6.0, flat and lens.
- The dense (bge-m3) index is per graph digest, so it is rebuilt after deploy; routing is TF-IDF only until it is complete.

## v1.6.0 - Prefederation — 2026-12-22

- **Three new domains, 22 new topics.** 286 → 308 topics, 1,421 → 1,541 concepts, 3,778 → 4,005 skills (3 runnable), 1,445 → 1,545 agents, 169 → 185 MCP servers, 699 → 782 links.
  - **Knowledge Graphs and Graph Data** (9 topics): RDF and linked data; SPARQL, Cypher, Gremlin and graph query languages; graph databases and database types; graph types and graph theory; graph algorithms; graph machine learning and embeddings; graph visualization; graph platforms at scale; entity resolution and identity graphs.
  - **Semantics and Ontology** (7 topics): OWL ontology engineering; SHACL validation; knowledge representation and reasoning; taxonomies, thesauri and lexicons; semantic layers and business metrics; industry ontologies and interoperability; information extraction and text to graph.
  - **Context Engineering** (6 topics): context graphs and context engines; GraphRAG and hybrid graph retrieval; vector databases and embedding stores; context assembly and progressive disclosure; agent memory and temporal knowledge graphs; context governance, lineage and provenance.
  - Written to cover Teradata job 220772 (Principal Engineer, Semantic Platforms and Graph Intelligence) and Human0's resume; the requirement map is `docs/KG_SEMANTICS_CONTEXT_MAP.md` and the generator is `tools/kg_semantics_context_packs.py`.
  - 16 new MCP servers, all real: dbt, Dremio Cloud and WisdomAI from the connector directory; Neo4j (Cypher, data modeling, memory), Teradata, Amazon Neptune, Stardog Cloud, FalkorDB, Memgraph, Graphiti, Qdrant, Chroma, Pinecone and Milvus from their repositories (existence checked with git ls-remote and the README read on 2026-12-22). Rows already in the graph (Snowflake, BigQuery, JupiterOne, Memory reference server) are copied exactly, so the existing rows do not change.
  - Every pack is filed with `regroup.pack_domains`; every existing topic, concept and skill is unchanged. TF-IDF weights are shared, so derived scores shift: 12 agent-server links are lost and 95 gained; Canva and JupiterOne no longer reach the link threshold with any agent; related links 48 → 46.
- **Checks (run 2026-12-22, local, TF-IDF only).** 47/47 server tests, tsc clean, two builds byte-identical. The 20 author-written routing tasks in `tools/dense_eval/tasks.json`: top-1 unchanged (flat 12, lens 15), and the 10 negatives route as before. 22 interview-style queries (billion-node graphs, entity resolution, semantic layer, GraphRAG, SPARQL, SHACL, OWL 2 RL, FIBO, context packets and more) each route to a new topic in the top two.
- The lens fixture was regenerated on the new map: 3 of its 8 tasks route differently ("speed up a data pipeline" gains Graph Ingestion Pipelines at the concept level; "make the login flow faster" ends on Authentication Options instead of Security in Claude Code administration; "detect anomalies in server logs" swaps its first two concepts). The tests that list the domains now list all 17.
- The dense (bge-m3) index is per graph digest, so it is rebuilt after deploy; routing is TF-IDF only until it is complete.

## v1.5.0 - Prefederation — 2026-12-01

- **137 new topics, 14 domains.** 149 → 286 topics, 844 → 1,421 concepts, 2,845 → 3,778 skills (3 runnable), 1,064 → 1,445 agents, 116 → 169 MCP servers, 562 → 699 links.
  - 135 topic packs from the gap loop (batches 001–009): real everyday requests were routed, the ones with no good route became packs, and each batch was checked on gap tasks, held-out tasks and a regression of every earlier task. Human0 approved every row, including the four overlapping pairs kept on both sides, and tarot as entertainment.
  - Two new domains for them: **Home, Food and Everyday Living** (28 topics) and **Sports, Games and Recreation** (24 topics). The other new topics join existing domains (for example Astronomy and Astrophysics in Mathematical and Physical Sciences, Tenant Rights and Housing in Society, Governance and Ethics).
  - **Human0 Skills Library** (Claude domain): Human0's own skills, from the approval digest and ship-and-verify to the SCW modeler and zero-to-one.
  - **Storytelling and Narrative** (Languages, Literatures and Communication): story arcs, narrator voice, project histories, evidence-labeled narrative and illustrated books.
  - Every pack is filed with `regroup.pack_domains`; every existing topic, concept and skill is unchanged. TF-IDF weights are shared, so derived scores shift.
- **Checks (run 2026-12-01, local Worker, TF-IDF only).** 1,003 tasks from the gap-loop evidence plus 8 new ones, routed on v1.4.1, on batches 1–9 alone and on this release:
  - first route on the 566 tasks with an expected topic: v1.4.1 9, batches 1–9 alone 485, v1.5.0 491;
  - against batches 1–9 alone, the two extra packs change 6 first routes, all to the right topic, and lose none; against v1.4.1, no first route that was right is lost;
  - the 8 tasks for the two extra packs were written after the packs, so they are not held out: 6 of 8 first, 7 of 8 in the top three.
  - One wording change came out of the checks: the approval digest in the Human0 Skills Library says "scheduled runs" where it said "routines", so "set up a routine in Claude Duet" still routes to Claude Duet.
- The lens fixture (`server/test/lens.fixture.json`) was regenerated on the new map: 3 of its 8 tasks route differently. "Plan a three day hike" now goes to Camping, Hiking and Outdoor Recreation; "detect anomalies in server logs" now starts at Linux, Shell and Server Administration, with Metal Detecting and Treasure Hunting as a weak second topic (the word "detect"); its skills are unchanged.
- The tests that list the domains now list all 14.
- The dense (bge-m3) index is per graph digest, so it is rebuilt after deploy; routing is TF-IDF only until it is complete.

## v1.4.1 - Prefederation — 2026-11-27

- **The Context Plane is SCW3.** The Maxey0 workspace numbers the SCWs under SCW0 as SCW1 Space-at-Scale App + Agents, SCW2 Space-at-Scale MCP Server, SCW3 Maxey0 Context Plane Graph + Server and SCW4 WFM-Specialty App. This app used the name SCW1, which belongs to Space at Scale, so every name now says SCW3:
  - the folder `SCW1/` is now `SCW3/`, with `scw3.graph.json` and `scw3.manifest.json`;
  - the builder is `tools/build_scw3.py`, and the bundle is `server/src/scw3.bundle.json`;
  - the graph, harness and manifest records say `"scw": "SCW3"`, and the schemas are `maxey0.scw3-graph/3` and `maxey0.scw3-ontology/3`. The graph app accepts both `scw1-graph` and `scw3-graph`;
  - the server's instructions, the snapshot resource, the docs, the plugin skills and the tests use the new name.
- **Line endings.** The repository's `.gitattributes` keeps `SCW3/skills/**/SKILL.md` LF on every checkout. On Windows, Git had checked these files out with CRLF, so their hash no longer matched the bundle and the runnable-skills test failed.
- No change to the map itself: 12 domains, 149 topics, 844 concepts, 2,845 skills (3 runnable), 1,064 agents, 116 MCP servers, 562 links. The snapshot digest changes because the SCW name is part of the hashed records.
- `ontology/maxey0-context-plane.owl.ttl` is an older export and keeps the schema name it was built from. `tools/owl/build_owl.py` now reads `SCW3/scw3.graph.json`.

## v1.4.0 - Prefederation — 2026-11-27
- **Runnable skills.** A skill can now be a real Agent Skill: `SCW1/skills/<id>/SKILL.md`, with frontmatter (`name`, `description`, and `metadata` naming its concept and its MaxeyN agents) and a body of steps, checks and sources. The build checks each file strictly and adds it as a skill of the concept it names; `get_skill` returns the whole file as `skill_md` with `runnable: true`, routes to it are marked `runnable`, and the totals count `runnable_skills`.
- **First three**, each built from the current docs and reviewed by an independent checker before release:
  - `ccuse-review-a-pull-request-for-security-bugs`: `/security-review` for a quick pass, the Claude Security plugin for a verified scan, including the `origin/HEAD` fixes.
  - `cpadm-set-up-single-sign-on`: domain verification, the Console merge, the IdP connection, requiring SSO and provisioning, with the lockout warnings.
  - `ob-trace-kubernetes-workloads-with-opentelemetry`: cert-manager v1.21.3, OpenTelemetry Operator v0.164.0 and the Kubernetes Collector distribution 0.164.0, with RBAC, Instrumentation resources and inject annotations.
- Routing: "review this pull request for security bugs", "set up single sign-on for my company" and "kubernetes observability traces" each now route first to their runnable skill, flat and with the lens.
- 2,842 → 2,845 skills. TF-IDF weights are shared, so derived scores shift slightly; one agent → MCP link is new (Container Platform Agent → Cloudflare, 561 → 562 links).

## v1.3.0 - Prefederation — 2026-11-27
- **Claude domain.** A 12th domain, `claude`, with 21 topics, 133 concepts, 844 skills and 43 new MaxeyN agents (Maxey1764 to Maxey1806), from Human0's Claude docs map (Claude apps, Claude Code, Claude Platform; 1,383 pages) plus a Claude Duet topic. Served at `/mcp/claude` like every domain.
  - Built by `tools/claude_domain/build_claude_packs.py` from `claude_domain.csv` into 21 topic packs (`SCW1/sources/packs/`), filed under the domain with `regroup.pack_domains`. Each pack passes the server's `validate_topic_pack`.
  - 159 CSV concepts became 133 after 34 declared merges (`merges.json`): cross-topic duplicates, and merges to keep every topic at 8 concepts or fewer.
  - A single-page skill is described by that page's own one-line description where the site publishes one (802 of 1,383 pages; `page_descriptions.json`, from the sites' llms.txt and llms-full.txt, fetched 2026-11-27). The others are described by their titles.
  - MCP: the Claude Platform Docs server is listed only for the 7 topics whose pages are all on platform.claude.com, because that server covers those docs only. The other 14 topics list no server.
  - Every existing domain, topic, concept, skill and agent is unchanged. TF-IDF weights are shared, so derived scores shift: 33 agent → MCP links of existing agents changed to 30 others, and Chatbase and JupiterOne, each held only by links just above the 0.1 threshold, have no link now and leave the map (117 → 116 servers).
  - The lens fixture (`server/test/lens.fixture.json`) was regenerated on the new map: 5 of its 8 tasks route differently, 3 of them through Claude skills.
- The dense (bge-m3) index is per graph digest, so it is rebuilt after deploy; routing is TF-IDF only until it is complete.

## v1.2.0 - Prefederation — 2026-11-11
- **Coverage after every route.** Under the route: which words of the task the chosen path covers, which the map knows but this route skipped (with the concept that fits them), and which are not covered.
- **Where the hierarchy breaks.** For the uncovered part (with its neighboring word, e.g. "android app") the app walks down the levels with the observer lens: no topic fits (best TF-IDF score below 0.2) → propose a new topic in the best domain; a topic fits but no concept → propose a new concept under it. No model and no network: it runs in the dashboard for everyone.
- **Fill the gap.** Builds a generation request for only the missing levels (with the task, the uncovered phrase and the target domain or topic). With your API key it generates, adds the pack and routes again in one step; inside Claude it sends the request to Claude; otherwise it copies the request. **Add pack and route again** adds the pasted pack and re-routes.
- **Generated packs now route.** Topics, concepts and skills from packs added in the app join the in-page routing index (flat and observer lens); words the map has never seen get the largest idf. Removing a pack takes them out. The public server's map is unchanged.
- **Copy buttons** on the route, details, cost line, embedding values, messages and every text field.
- Backup of v1.1.0: branch `release/v1.1.0-prefederation`.

## v1.1.0 - Prefederation — 2026-11-11
- **Cost estimate before running.** Every routed skill, agent and MCP server shows its estimated cost on a small orbit beside the node; the line under the task gives the whole harness (input and output tokens, dollars).
  - Skills are fixed: the tokens of their spec in the harness. Agents depend on role and loops: primary 4 work turns, checker 1 review turn, support only on request; each turn re-sends CLAUDE.md, the agent's prompt, the skill specs and the tool definitions of the servers it holds, and history grows. MCP servers depend on the task: tool definitions (120 tokens per tool, an assumption) plus expected calls (the server's tools whose names share a word with the task, at least one) at 1,000 tokens per result.
  - Model picker (Sonnet 5.5 default, Opus 5.5, Haiku 5.5, Fable 5.1) at Anthropic list prices checked 2026-11-10, no prompt caching (an upper estimate); a Loops box for maker → checker rounds; a Cost checkbox to hide the labels.
  - Send to Claude Code adds `cost.json` (every part, with the assumptions) and an "Estimated cost" section in CLAUDE.md.

## v1.0.0 - Prefederation — 2026-11-10 (first public release)
- One version for everything: the Maxey0 Context Plane server, the Maxey0 Context Plane Graph (the MCP App), the plugin and the paper are all v1.0.0 - Prefederation. Earlier entries keep their internal build numbers (server 6.x, app 1.x, plugin 0.x); v1.0.0 is internal build 6.7.1 / app 1.13 / plugin 0.5.0 plus the Context Plane paper in the research library.
- "Prefederation": no sign-in. Next release adds identity federation and a small hosted allowance for people without a Claude account.
- Phones: the Connect to Claude button moves to the bottom-right corner with a × to hide it to a small "Claude" tab on the right edge; tapping the tab brings it back (remembered in this browser). The button can be dragged anywhere on a phone screen; it snaps to the nearer side edge and keeps its place. The button always reads "Connect to Claude" (it shows the model only while your own API key is in use).
- The Context Plane paper is now in the repository (`research/papers/`) and served at `/research/context-plane`.

## 6.7.1 — 2026-11-10
- `/docs`: every doc (overview, user guide, MCP server and API reference, architecture, performance, development, changelog, privacy) as a web page, a PDF and a Markdown download. Built by `tools/site/build_site.py`, served as Workers static assets (no storage charge).
- `/research`: research library with a summary and a question-and-answer frame per paper, the PDF embedded in the page and downloadable. Starts with the Context Plane paper and the four Maxey0 papers (SCW, System One, Logical SCWs, execution-space control). The Context Plane PDF stays out of git and is copied in locally before deploy.
- Routes `maxey0.com/docs*`, `maxey0.com/research*` (take effect only if maxey0.com has a proxied DNS record).
- Home page: orange "Use Maxey0 inside Claude" button opens the app's Connect dialog (`/app#connect`); Docs and Research buttons.
- README redesigned.

## 6.7.0 (app 1.13, plugin 0.5.0) — 2026-11-10
- Landing page at `/` for browsers (unaltered Human0 logo at `/logo.png`); JSON server info via `?format=json` or non-HTML Accept.
- Custom domain `app.maxey0.com` (wrangler route; Cloudflare creates the DNS record and certificate on deploy).
- App: Maxey0 · by Human0 branding; "Connect to Claude" dialog (default: Maxey0 inside your Claude as a custom connector; or your own API key held in page memory only, never stored or sent to our server, with a model picker); Send to Claude Code (zip harness: CLAUDE.md, .mcp.json, .claude/agents, route.json).
- /app CSP allows connect-src https://api.anthropic.com only for BYOK calls.

## Server 6.6.0 · App 1.12
- Embedding values of a selected node in Details, each labelled with what it is: the TF-IDF vector routing uses (non-zero terms and weights, length 1); the bge-m3 vector routing uses (1024 values, centred, unit; first 8 shown, Copy all) with its nearest nodes per level by dense cosine; the 3D field place (SVD axes 1–3: x, y, z); the 3D drawn place on its level donut seen from above; with an observer, the observer's value for the node (a and √a), its observed 3D field place, observed drawn place and the 3D displacement; with a lens route that chose it, flat score and rank → ψ and rank, drift, weight. Previously only x, y of the field and √a were shown, labelled "seen from above" in both views.
- Server: `GET /embedding?key=<node>` returns a node's bge-m3 vector and its dense nearest nodes per level (CORS, cached an hour).

## Server 6.5.2 · App 1.11
- Performance (11): budget and checks in docs/PERFORMANCE.md. Page load ~25% faster (agent ring layout counts skills once per layout instead of once per concept; agent angles in one pass over the edges; gate lists sort only candidate servers) and the page's lens 4× faster (cached key counts, per-node constants computed once), with identical layouts, gates and routes. Budget tests in app (page size, load, frame, lens, heap) and server (CPU per route).

## Server 6.5.1
- Dense defaults calibrated on the live server (bge-m3 index built): β = 0.7, match threshold 0.25. 300 skill labels: skill@1 0.933 (TF-IDF) → 0.987, topic@1 0.950 → 0.993. 20 realistic tasks: correct top skill 13/19 → 15/19, correct within top 3 14/19 → 17/19; 10 off-map requests all below the threshold (max 0.239). Observer lens with dense, same β (live, after the CPU fix): skill@1 0.923 → 0.983, topic@1 0.943 → 0.990, tasks top 3 16/19 → 17/19; it also puts the server-log anomaly spotter first. Details in docs/ARCHITECTURE.md.
- Lens speed: per-candidate constants computed once per selected node, node vectors normalised once per isolate, key counts cached. TF-IDF lens ~80 ms → ~17 ms CPU (node timing); results unchanged (fixture). The dense lens hit Cloudflare's resource limit (error 1102) on 6.5.0; now ~22 ms.
- Index warming keeps a progress bitmap, so a step never re-embeds chunks a lagging KV list does not show yet.
- Local test config moved to `wrangler.local.jsonc`; `npx wrangler deploy` no longer warns about multiple environments.

## Server 6.5.0 · App 1.10
- Dense second signal (15): BAAI bge-m3 embeddings from Cloudflare Workers AI (binding `AI`), next to TF-IDF in one inner-product space: <x, y> = (1 − β)·TF-IDF cosine + β·dense cosine. Node embeddings (all 3,986 nodes) are built once per graph digest in steps of 8 chunks of 50 and kept in KV (binding `DENSE`); embeddings are centred on the mean node embedding and normalised. The task is embedded per route. With no binding, or before the index exists, routing is TF-IDF only and the response says why.
- route_task and search take `dense` (default true), `dense_weight` (β, default 0.5 until calibrated) and `min_score`; responses carry `signal` (weights, model) and `dense_status`. Flat paths now include their `score`.
- The lens runs in the hybrid space; with dense, ψ is evaluated for the 300 best candidates of a level by flat hybrid score (all children of structural levels). Without dense the lens is bit-for-bit the TF-IDF lens (fixture test).
- New endpoints: `GET /dense` (status), `POST /dense` (one warm step, idempotent), `POST /route` (read-only routing for the app, CORS).
- App: routes in the page at once (TF-IDF), then asks the server; a route with the dense signal replaces the local one. **Dense signal** checkbox and a readout of which signal produced the route; saved with the state.
- Local tests run without Cloudflare credentials: `npx wrangler dev -c wrangler.local.jsonc --port 8794`.

## Server 6.4.0 · App 1.9
- Fix (server + app): a word that is also an Object.prototype key ('constructor' is in the map's vocabulary) turned similarity scores into NaN for any task or node containing it (skill `symsys-automata-builder`). Vectors are now read by own keys only (`Object.hasOwn`). Test added on both sides.
- Drift in one shared 3D frame: the observer's view is now in the same field coordinates as the view from above. Each node keeps its 3D direction from the observer and its distance becomes (1 − √a) × the level's farthest distance, so displacement = observed − home is the node's own drift, in all three axes. Depth is framed per level (deepest node reaches the donut's top or bottom) instead of saturating at the rim.
- Color scale (10): with an observer and Embedding field on, nodes are colored by observer value √a on a perceptually even scale, with a legend in the graph's corner; drift arrows are green for + drift and red for − drift. **Observer color** toggles it; saved with the state.
- Accessibility (12): the graph takes keyboard focus. Left/Right move along a level, Down/Up to the node below/above, Page Up/Down change level, Home/End, Escape clears; a live region reads each node out. Active buttons darkened to meet WCAG AA text contrast (4.18 → ≥ 4.5); a contrast check over every visible text element is part of the tests.
- OWL 2 + SHACL rebuilt for 6.x (13): `ontology/` (11 domains, 128 topics, 3D field places on every node, drift vocabulary with SHACL rules) built by `tools/owl/build_owl.py`; parity, SHACL, negative controls and OWL 2 RL reasoning pass. See ontology/README.md.

## Server 6.3.0 · App 1.8
- Observer lens continues below the skill: agents (children of the chosen skills) and MCP servers (gated to the chosen agents), chosen by the same ψ. λ agent = 0.9 (calibrated, held-out 0.463 primary-agent@1 vs 0.403 at 0.5); λ MCP = 0.9 (no ground truth).
- Drift: every chosen node records flat score, flat rank, lens rank, drift = ψ − flat and alignment with the observer; every level records task in/out and the share explained. route_task (lens) returns `agents`, `mcp_servers` and `drift`: SCW-drift per node, SCW-level per level, SCW-path around all levels.
- App: the lens readout shows drift and explained task per level; **Drift arrows** (field view) draw a ghost where each chosen node sits seen from above and an arrow to where the observer moved it, turning with the graph; **Export drift SCW** downloads the path record with home/observed 3D places and displacements.
- App = server checked value for value (ids, weights, ψ, drift, ranks, task norms) on 15 tasks through all five levels.
- Domain labels are now drawn (cpDrawDomains existed but was never called).

## App 1.7
- Node size follows density: each level's node radius is 0.3 x the mean spacing on its donut (donut area / visible node count, times zoom), between 1.4 and 13 px. Fewer visible nodes (an isolated path, a filter) give bigger nodes.
- Embedding field: each level is framed on its own. Field coordinates have no meaning by themselves, so a level is centred on its own centroid and scaled by one factor (x, y and depth together) until its farthest node reaches the outer rim. Directions between a level's nodes and the order of their distances are kept; the hole adds a radial stretch near the centre.

## Server 6.2.0 · App 1.6
- Embedding field is now 3D: the builder keeps the third principal axis (`field.z`, with `field.variance_share`). Axes 1–3 carry 8.1%, 7.3% and 6.2% of the variance of the 24-dim SVD space, so 3D shows 21.5% against 15.4% for 2D. `nearest` returns `z` with `xy`.
- Every level is a 3D donut: inner hole at 30% of the radius and a thickness of ±45. Axes 1–2 place a node around and across the ring, axis 3 places it in the thickness. Every node, dragged or not, is kept inside its donut.
- Drag moves a node in 3D parallel to the screen, so it follows the pointer from any angle (it used to stop or jump when a level was seen edge-on) and stays exactly where it is dropped. Saved layouts keep the depth.

## App 1.5
- Level-edge toggles: Domain→Topic, Topic→Concept, Concept→Skill, and Related concepts (dashed, off by default), alongside the Skill→Agent and Agent→MCP gate toggles.
- Domains tab in the side list (11 domains).
- Topics generated in the app get a suggested domain (nearest topic by TF-IDF), shown as suggested.
- Saved state now keeps router mode, field, domain filter, edge toggles and browse filters.
- Related-concept pairs from the graph are drawn when enabled.

## Server 6.1.0 · App 1.4

- **Domains are the sixth level of the graph:** one node per domain on a plane above the topics, linked to its topics, with a Domains count in Metrics and a **D** label button. The floating domain captions are gone.
- **Embedding values are visible:** Details shows each node's field location, its value from the current observer, and its nearest nodes on every level; nodes the observer barely explains fade in the embedding field.
- **Domain vectors** are now the centroid of their topics; a domain ranks in `nearest` as its nearest topic.
- `open_context_plane_graph` takes `domain`, `mode` and `field`, and the app applies them.

## App 1.3

- **Domains in the graph:** each topic carries its domain's colour, domains are labelled where their topics are, and a Domains toggle.
- **Observer lens in the app:** a Flat / Observer lens router in Task, computing the same chain as the server's `route_task` mode `lens` (shared test fixture), with a readout of weights, signed support and ruled-out candidates.
- **Embedding field follows the observer:** above the graph it shows the shared field; after a lens route, or a domain, topic or concept choice, each plane below the observer is laid out from where it stands. The current observer is shown beside the toolbar.

## Server 6.0.0 · App 1.2 · Plugin 0.4.0

- **Domains and topics rebuilt from the concepts up.** 11 new domains replace the 5 old ones; 128 topics were formed from what their concepts, skills, agents and MCP servers have in common (all 711 concepts, 1,998 skills, 1,021 agents and 117 servers unchanged). Domain endpoints are now `/mcp/<domain id>` for the 11 domains. Each concept records the topic it came from (`source_topic`).
- **Observer-lens routing.** `route_task` takes `mode: "lens"`: topics are chosen first, then concepts and skills are valued from the chosen nodes with signed support (several chosen nodes add as one superposed observer), and the answer carries the full observer chain. `domains` starts the observer at one or more domains. Flat ranking stays the default.
- App: a **Domain** filter in Browse & select.
- New topic packs get their domain from `regroup.pack_domains` in the spec.

## Server 5.2.0 · App 1.1

- **Shared embedding field.** Every node on all six levels (domain, topic, concept, skill, agent, MCP server) now has a vector in one TF-IDF space and a location in one 2-D field (truncated SVD, same scale for every level). `graph.json` carries the locations; `?index=1` carries all vectors.
- New tool `nearest`: the nearest nodes of any level to a node or a piece of text in that field.
- App: **Embedding field** places every node at its field location on its level.

## Server 5.1.2

- `get_harness` description states what it returns, without directing the model to other tools.

## Server 5.1.1

- Every tool declares `annotations.title` for directory listings.
- App: the task panel shows the route only (agent, server and model choice happen in the Maxey0 orchestrator); legend explains rotate, roll, pan and node drag.

## Server 5.1.0 · App 1.0 · Plugin 0.3.1

- **MCP App.** `open_context_plane_graph` shows the graph inside the conversation in hosts that support MCP Apps; the app takes the task Claude passes in, can go full screen, and sends topic-generation requests to the conversation.
- **Web app** served by the server at `/app`.
- **Plugin** renamed `maxey0-context-plane-graph`.

## Server 5.0.0

- **Maxey0 is one topic** with eight concepts (was three topics). Former topic ids `maxey0-runtime`, `maxey0-memory-context` and `maxey0-assurance` are replaced by `maxey0`.

## Server 4.0.0

- **Two new domains:** Foundations (Location and Place, Environments and Deployment, Time, State, Systems, Infrastructure) and Finance (16 topics, from Accounting to Crypto).
- **Five new work topics:** UI and Front-End Development, Security and Identity, Real Estate and Property, Simulation and Digital Twins, Travel and Outdoors.
- **30 new MCP servers.**
- **Topic generation:** the `topic-graph-generator` prompt and the `validate_topic_pack` tool.

## App 1.0

- One app: task routing with the server's method, best route highlighted, result panel that hides to one line.
- Level rings, spread paths, node dragging that carries the path below it.
- Rotation in any direction, roll, pan, 720° tumble, Fit view.
- Generated topics: add, validate, keep or remove each, view new topics alone.
- State records the map version and the view.

## Server 3.x

- One endpoint per domain plus one for all; `/graph.json` for browser apps; checker agents inherit their primary's servers; permanent MaxeyN keys.
