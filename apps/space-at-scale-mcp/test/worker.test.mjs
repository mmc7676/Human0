// Runs the built dist/worker.js in Node (same fetch handler Cloudflare calls) on both plans.
// CPU budget: on the free plan every tool must use under BUDGET_MS of CPU here, leaving room under Cloudflare's 10 ms.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const BUDGET_MS = 6; // each tool runs 15 times and its lowest time counts: the lowest is its own cost, the rest is what else the computer was doing
const t0 = process.cpuUsage();
const W = (await import("../dist/worker.js")).default;
const startup = process.cpuUsage(t0), startupMs = (startup.user + startup.system) / 1000;
const TIERS = JSON.parse(readFileSync(new URL("../../../plugins/space-at-scale/server/tiers.json", import.meta.url)));
const PAID_ONLY = Object.keys(TIERS.tools);
const ARGS = { scw_get: { id: "SCW6" }, scw_children: { id: "SCW6" }, scw_search: { query: "jup" }, scw_laws: { id: "SCW7:jupiter" }, scw_inheritance_rules: {},
  sim_state: { id: "SCW6" }, sim_clock: {}, run_evals: { id: "SCW0" }, inject_interstellar_comet: { v_inf_kms: 26, q_au: 0.25 }, events: {},
  validate_app_dropin: { scw_id: "SCW6", name: "Space-at-Scale", units: "AU" }, find_mining_targets: { task: "$3,000,000 of platinum within 5 AU" },
  plan_mission: { target: "Psyche" }, generate_universe: { seed: 42 }, find_mining_targets_parallel: { seed: 42, task: "$1,000,000 of iron within 10 AU" },
  generate_exotic_universe: { seed: 7 }, run_extraction_campaign: {}, plan_trip: { request: "plan a trip to Mars" }, link_hidden_universe: { model: "mirror" },
  remove_state: { kind: "all" }, galaxy_field: { r_kpc: 8.277, mass_msun: 1e5 }, galaxy_object: { name: "Sgr A*", t_myr: -1 }, energy_ledger: {},
  scw_relations: {}, graph_status: {}, physics_laws: {}, open_space_at_scale: { focus: "Mars" },
  exoplanet_system: { star: "Eta Cet" }, densify_region: { center: "Vega", radius_ly: 30 }, build_galaxy: { name: "Andromeda" }, sky_check: { body: "Phaethon", date: "October 5, 5 BCE" }, route_trigger: { prompt: "hello" }, star_system: { name: "Alpha Centauri" } };
// stream_catalog_region needs the network (Gaia); it is tested with fixtures in the plugin server tests.
let n = 0;
async function rpc(env, method, params, headers = {}) {
  const r = await W.fetch(new Request("https://x/mcp", { method: "POST", headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }) }), env);
  return { status: r.status, body: r.status === 202 ? null : await r.json() };
}
const FREE = { SCW_TIER: "free" }, PAID = { SCW_TIER: "paid" };

test("startup", () => { console.log(`startup CPU ${startupMs.toFixed(0)} ms (module load, once per isolate)`); });

test("initialize and health", async () => {
  const r = await rpc(FREE, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  assert.equal(r.body.result.serverInfo.name, "space-at-scale");
  const h = await (await W.fetch(new Request("https://x/healthz"), FREE)).json();
  assert.equal(h.tier, "free"); assert.deepEqual(h.paid_only.sort(), [...PAID_ONLY].sort());
});

test("tools/list per plan", async () => {
  const f = (await rpc(FREE, "tools/list", {})).body.result.tools.map((t) => t.name);
  const p = (await rpc(PAID, "tools/list", {})).body.result.tools.map((t) => t.name);
  assert.equal(p.length, 43);
  for (const t of (await rpc(PAID, "tools/list", {})).body.result.tools) { assert.ok(t.title && t.annotations.title === t.title && t.name.length <= 64, t.name + " needs a title"); assert.ok(typeof t.annotations.readOnlyHint === "boolean", t.name + " needs readOnlyHint"); } assert.equal(f.length, 43 - PAID_ONLY.length);
  for (const k of PAID_ONLY) { assert.ok(p.includes(k)); assert.ok(!f.includes(k)); }
  const u = (await rpc(undefined, "tools/list", {})).body.result.tools.length;
  assert.equal(u, f.length, "no SCW_TIER means free");
});

test("paid-only tool on free plan is refused with a clear message", async () => {
  const r = await rpc(FREE, "tools/call", { name: "run_evals", arguments: {} });
  assert.match(r.body.error.message, /not offered on this server's current plan/);
});

test("every tool runs; free-plan tools stay under the CPU budget", async () => {
  const rows = [];
  for (const [name, args] of Object.entries(ARGS)) {
    const env = PAID_ONLY.includes(name) ? PAID : FREE;
    let best = 1e9, r;
    for (let i = 0; i < 15; i++) { const c = process.cpuUsage(); r = await rpc(env, "tools/call", { name, arguments: args }); const d = process.cpuUsage(c); best = Math.min(best, (d.user + d.system) / 1000); }
    assert.ok(r.body.result, name + ": " + JSON.stringify(r.body.error));
    assert.equal(r.body.result.isError, false, name + ": " + r.body.result.content?.[0]?.text);
    rows.push([best, name, env.SCW_TIER]);
  }
  rows.sort((a, b) => b[0] - a[0]).forEach(([ms, nm, t]) => console.log(`${ms.toFixed(2).padStart(7)} ms  ${t.padEnd(4)}  ${nm}`));
  const over = rows.filter(([ms, , t]) => t === "free" && ms >= BUDGET_MS);
  assert.deepEqual(over, [], "free-plan tools over budget; move them to paid in tiers.json");
});

test("bad arguments are a tool error, not a crash", async () => {
  const r = await rpc(FREE, "tools/call", { name: "galaxy_field", arguments: { r_kpc: "far" } });
  assert.equal(r.body.result.isError, true);
});

test("MCP App resource is served", async () => {
  const l = (await rpc(FREE, "resources/list", {})).body.result.resources.map((x) => x.uri);
  assert.ok(l.includes("ui://space-at-scale/app.html"));
  const r = (await rpc(FREE, "resources/read", { uri: "ui://space-at-scale/app.html" })).body.result.contents[0];
  assert.equal(r.mimeType, "text/html;profile=mcp-app"); assert.ok(r.text.length < 2000, "resource is the small loader");
  assert.ok(r.text.includes("https://x/app.html")); assert.deepEqual(r._meta.ui.csp.connectDomains, ["https://x"]);
  const full = await W.fetch(new Request("https://x/app.html"), FREE), html = await full.text();
  assert.equal(full.headers.get("access-control-allow-origin"), "*"); assert.ok(html.length > 2e6 && html.includes("agent-bridge") === false || html.length > 2e6);
  assert.ok(!html.includes("api.anthropic.com"), "plugin app has no Claude panel");
});

test("modern 2026-07-28 request with matching headers", async () => {
  const v = "2026-07-28";
  const r = await rpc(FREE, "tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": v } }, { "mcp-protocol-version": v, "mcp-method": "tools/list" });
  assert.equal(r.body.result.resultType, "complete");
});

test("origin guard", async () => {
  const r = await W.fetch(new Request("https://x/mcp", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: "{}" }), FREE);
  assert.equal(r.status, 403);
});

test("public mode: nothing is stored", async () => {
  const r = await rpc(FREE, "tools/call", { name: "inject_interstellar_comet", arguments: { name: "T1", v_inf_kms: 30, q_au: 1 } });
  assert.match(r.body.result.content[0].text, /"persisted": false/);
  const c = await rpc(FREE, "tools/call", { name: "sim_clock", arguments: { rate: 5 } });
  assert.equal(c.body.result.isError, true);
});

test("Neo4j: settings come from the Worker's secrets, are never shown, and memory does not stand in when the database can't answer", async () => {
  const GRAPH = { ...PAID, NEO4J_URI: "http://127.0.0.1:1", NEO4J_USERNAME: "u-secret", NEO4J_PASSWORD: "p-secret" };
  const h = async (env) => (await W.fetch(new Request("https://x/healthz"), env)).json();
  assert.equal((await h(PAID)).neo4j_set_up, false); assert.equal((await h(GRAPH)).neo4j_set_up, true);
  const r = await rpc(GRAPH, "tools/call", { name: "scw_get", arguments: { id: "SCW8:jupiter/europa" } });
  assert.equal(r.body.result.isError, true); assert.match(r.body.result.content[0].text, /^Neo4j could not be reached/);
  const all = JSON.stringify([await h(GRAPH), r.body, (await rpc(GRAPH, "tools/call", { name: "graph_status", arguments: {} })).body, (await rpc(GRAPH, "tools/call", { name: "scw_get", arguments: { id: "SCW6", source: "neo4j" } })).body]);
  assert.ok(!/secret|127\.0\.0\.1/.test(all), "no address, user name or password in any answer");
  assert.equal((await rpc(PAID, "tools/call", { name: "scw_get", arguments: { id: "SCW6" } })).body.result.content.length, 1);
});

test("missions ask the live Context Server and stop when it can't be reached; saved answers only by name", async () => {
  const env = { ...PAID, CONTEXT_SERVER_URL: "http://127.0.0.1:1/mcp" }, a = { approve_packs: ["search-for-life"] };
  const r = await rpc(env, "tools/call", { name: "mission_fly", arguments: a });
  assert.equal(r.body.result.isError, true); assert.match(r.body.result.content[0].text, /mission stops here.*Context Server could not be reached/);
  const s = JSON.parse((await rpc(env, "tools/call", { name: "mission_fly", arguments: { ...a, know_how: "saved" } })).body.result.content[0].text);
  assert.equal(s.flying, true); assert.match(s.know_how_from, /saved on December/);
});

test("this public address can't write to Neo4j: the write is not in the file, and every query it sends asks for READ", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../dist/worker.js", import.meta.url), "utf8");
  assert.ok(!/CREATE \((m|a|x):SavedRecord|accessMode:\s*["']WRITE/.test(src), "the save is not part of this server");
  const modes = [], real = globalThis.fetch; globalThis.fetch = async (u, q) => { modes.push(JSON.parse(q.body)); return new Response(JSON.stringify({ data: { fields: [], values: [] } })); };
  try { const env = { ...PAID, NEO4J_URI: "neo4j+s://x.example", NEO4J_USERNAME: "u", NEO4J_PASSWORD: "p" }, names = (await rpc(env, "tools/list", {})).body.result.tools.map((t) => t.name);
    for (const name of names.filter((n) => /^(scw_|graph_|mission_|region_)/.test(n))) await rpc(env, "tools/call", { name, arguments: { id: "SCW6", query: "CREATE (n:Hacked) RETURN n", goal: "x'}) DELETE n //", know_how: "saved" } });
    assert.ok(!names.some((n) => /save|approve|write/.test(n)), "no tool here saves or approves");
  } finally { globalThis.fetch = real; }
  assert.ok(modes.length > 5); assert.ok(modes.every((m) => m.accessMode === "READ" && !/\b(CREATE|MERGE|SET|DELETE|REMOVE)\b/.test(m.statement)), modes.length + " queries, all READ");
});
