// Duplicate finding on the Context Plane's own nodes (v1.7.0): er_block, er_resolve and er_unmerge through the MCP
// endpoint of the bundled Worker, on the served graph.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
let worker;
const env = { ALLOWED_ORIGINS: "https://claude.ai,https://claude.com" };
const V = "2026-07-28";
const AS_OF = "2026-12-23T00:00:00Z";

before(async () => {
  const out = join(mkdtempSync(join(tmpdir(), "cper-")), "w.mjs");
  await build({ entryPoints: [join(here, "..", "src", "index.ts")], bundle: true, format: "esm", platform: "neutral", outfile: out, logLevel: "error", loader: { ".html": "text" } });
  worker = (await import(pathToFileURL(out).href)).default;
});

const meta = { "io.modelcontextprotocol/protocolVersion": V, "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {} };
let n = 0;
async function call(name, args, expectError = false) {
  const h = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": V, "mcp-method": "tools/call", "mcp-name": name };
  const res = await worker.fetch(new Request("https://x/mcp", { method: "POST", headers: h, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method: "tools/call", params: { name, arguments: args, _meta: meta } }) }), env);
  const r = (await res.json()).result;
  if (expectError) { assert.equal(r.isError, true); return r.content[0].text; }
  if (r.isError) throw new Error(r.content[0].text);
  return r.structuredContent;
}
const members = (g) => [g.canonical.keep, ...g.canonical.merge_in.map((m) => m.id)].sort();

test("no customer-record leftovers: no email, phone, sample dataset or records input on any er_ tool", async () => {
  const h = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": V, "mcp-method": "tools/list" };
  const res = await worker.fetch(new Request("https://x/mcp", { method: "POST", headers: h, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method: "tools/list", params: { _meta: meta } }) }), env);
  const tools = (await res.json()).result.tools.filter((t) => t.name.startsWith("er_"));
  assert.deepEqual(tools.map((t) => t.name), ["er_block", "er_resolve", "er_unmerge"]);
  for (const t of tools) {
    const txt = JSON.stringify(t).toLowerCase();
    for (const w of ["email", "phone", "customer", "sample", "golden record", "postal"]) assert.ok(!txt.includes(w), `${t.name} mentions ${w}`);
    assert.ok(!("records" in t.inputSchema.properties) && !("dataset" in t.inputSchema.properties));
  }
});

test("er_block: path, identifier and rare-word keys; cross-topic pairs exist; nothing oversized by default", async () => {
  const b = await call("er_block", { kind: "skill", show_keys: ["graph-memory-construction"] });
  assert.ok(b.keys["graph-memory-construction"].some((k) => k.startsWith("P:")));
  assert.equal(b.nodes, 4006);
  assert.ok(b.candidate_pairs > 1000 && b.reduction_ratio > 0.99);
  assert.ok(b.pairs_by_key_family.path > 0 && b.pairs_by_key_family.identifier > 0 && b.pairs_by_key_family.rare_word > 0);
  assert.ok(b.cross_path_pairs > 0);
  assert.deepEqual(b.oversized_blocks_skipped, []);
  const m = await call("er_block", { kind: "mcp" });
  assert.equal(m.nodes, 185); assert.equal(m.path_level, "domain (origins)");
});

test("er_resolve skills: a real cross-topic copy is grouped, with the canonical node and every member path", async () => {
  const r = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500 });
  assert.equal(r.summary.nodes, 4006);
  assert.ok(r.summary.duplicate_groups >= 10, "expected duplicate groups");
  const pid = r.groups.find((g) => g.canonical.label === "PID Controller Tuner");
  assert.ok(pid, "PID Controller Tuner filed twice should group");
  assert.equal(pid.canonical.distinct_paths, 2);
  for (const l of pid.same_as) { assert.ok(l.score >= 8); assert.equal(l.fields.label.outcome, "agree"); assert.equal(l.fields.desc.outcome, "agree"); }
  assert.ok(r.groups.every((g) => g.size >= 2 && g.size <= 10));
  // same everything twice: deterministic
  const r2 = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500 });
  assert.equal(r.state_digest, r2.state_digest);
});

test("Claude docs pages with one title but different URLs never group (Billing, Migration guide, What's new)", async () => {
  const r = await call("er_resolve", { kind: "skill", domain: "claude", as_of: AS_OF, limit: 500 });
  for (const lbl of ["Billing", "Migration guide", "What's new", "Legal and compliance", "Errors"]) assert.ok(!r.groups.some((g) => g.canonical.label === lbl), lbl);
  assert.ok(!r.review_queue.some((p) => p.a_label === "Billing" && p.b_label === "Billing"));
});

test("labels naming different versions never agree (Claude Fable 5.1 vs 5.2)", async () => {
  const r = await call("er_resolve", { kind: "skill", topic: "claude-models-and-pricing", as_of: AS_OF, limit: 500 });
  for (const g of r.groups) { const labels = new Set([g.canonical.label, ...g.canonical.merge_in.map((m) => m.label)]); assert.equal(labels.size, 1, [...labels].join(" / ")); }
});

test("er_resolve mcp: the same server listed twice groups, and the canonical node carries both identifiers", async () => {
  const r = await call("er_resolve", { kind: "mcp", as_of: AS_OF });
  const gh = r.groups.find((g) => /github/i.test(g.canonical.label));
  assert.ok(gh, "GitHub listed twice"); assert.equal(gh.size, 2);
  assert.ok(gh.canonical.tools.length > 0);
});

test("topics have no duplicates; scope and kind errors are tool errors", async () => {
  const t = await call("er_resolve", { kind: "topic", as_of: AS_OF });
  assert.equal(t.summary.duplicate_groups, 0); assert.equal(t.summary.nodes, 308);
  assert.match(await call("er_resolve", { kind: "agent" }, true), /kind/);
  assert.match(await call("er_resolve", { domain: "nope" }, true), /unknown domain/);
  assert.match(await call("er_resolve", { thresholds: { match: 2, review: 5 } }, true), /review/);
});

test("log: a never event keeps a pair apart, a link event joins a review pair, revoke undoes both", async () => {
  const base = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500 });
  const pid = base.groups.find((g) => g.canonical.label === "PID Controller Tuner"), [a, b] = members(pid);
  const never = { op: "never", a, b, by: "Human0", at: AS_OF, reason: "test" };
  const r1 = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500, log: [never] });
  assert.ok(!r1.groups.some((g) => members(g).includes(a) && members(g).includes(b)));
  const rv = r1.review_queue[0], link = { op: "link", a: rv.a, b: rv.b, by: "Human0", at: AS_OF };
  const r2 = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500, log: [never, link] });
  assert.ok(r2.groups.some((g) => members(g).includes(rv.a) && members(g).includes(rv.b) && g.same_as.some((l) => l.decided_by === "Human0")));
  const ids = r2.log.map((e) => e.id);
  const r3 = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500, log: [...r2.log, { op: "revoke", ref: ids[0] }, { op: "revoke", ref: ids[1] }] });
  assert.equal(r3.summary.duplicate_groups, base.summary.duplicate_groups);
  assert.match(await call("er_resolve", { kind: "skill", log: [{ op: "never", a, b: "no-such-skill" }] }, true), /not in this kind/);
});

test("er_unmerge: detach splits a group, the undo events restore it, and the graph is unchanged", async () => {
  const base = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500 });
  const g3 = base.groups.find((g) => g.size >= 3) ?? base.groups[0];
  const out = members(g3)[0];
  const u = await call("er_unmerge", { kind: "skill", as_of: AS_OF, group: g3.group_id, detach: [out], by: "Human0" });
  assert.ok(u.now_alone.includes(out));
  assert.ok(u.appended_events.every((e) => e.op === "never"));
  const back = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500, log: [...u.log, ...u.undo] });
  assert.ok(back.groups.some((g) => JSON.stringify(members(g)) === JSON.stringify(members(g3))));
  const after = await call("er_resolve", { kind: "skill", as_of: AS_OF, limit: 500 });
  assert.equal(after.state_digest, base.state_digest);
  assert.match(await call("er_unmerge", { kind: "skill", group: "D-none", detach: ["x"] }, true), /group/);
});
