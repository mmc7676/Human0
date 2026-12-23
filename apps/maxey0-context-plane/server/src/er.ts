// Entity resolution on the Context Plane's own nodes (v1.7.0): finds skills, concepts, topics and MCP servers
// that are the same thing filed twice, and proposes one canonical node for each duplicate group.
//
// Why: every topic pack and gap-loop run adds concepts and skills, and MCP servers arrive from several registries
// under different names and links. The same skill can end up under two topics; the same server can be listed twice.
//
// Four steps, all computed from the served graph, none stored:
//   1. blocking     path keys (the node's own domain / topic / concept), identifier keys (an MCP server's
//                   normalized repository URL, a node's exact normalized label) and rare shared label words, so
//                   duplicates filed under different topics still meet.
//   2. matching     Fellegi-Sunter weights over four fields: label words (Jaccard), description (the graph's own
//                   TF-IDF cosine, the one similarity method), identifier (exact) and tool names (MCP, Jaccard).
//                   Every pair carries a per-field explanation.
//   3. clustering   SAME_AS links (score >= match threshold) joined into groups with union-find under a minimum
//                   link score, a group-size cap and never-merge pairs; a group held together by one weak link is
//                   flagged.
//   4. canonical    one canonical node per group (runnable skill first, then the most links, then the lowest id),
//                   with every member's path, so a pack edit can keep one and repoint the rest.
//   +  reversible   nothing in the graph is changed. Human decisions are events in an append-only log the caller
//                   keeps and passes back (link, never, revoke). Splitting a group appends never-merge events;
//                   undoing the split appends revokes. The same graph and log always give the same groups.
//
// The server stays read-only: every call is a pure function of its arguments and the graph. Results are
// proposals for a pack edit, never edits.

import type { Graph } from "./graph";
import { cos, tokens } from "./sim";
import { ToolError } from "./graph";

type Json = Record<string, unknown>;
export type Kind = "skill" | "concept" | "topic" | "mcp";
export const KINDS: Kind[] = ["skill", "concept", "topic", "mcp"];
export type Level = "domain" | "topic" | "concept";

/** One graph node as the resolver sees it. */
export interface Node {
  id: string; kind: Kind; label: string; desc: string;
  path: string[];            // domain, topic, concept (as far as the kind has them); MCP servers: one entry per origin domain
  ident: string;             // MCP: normalized repository URL or registry uuid; skill: its docs page URLs (Claude domain); others: ""
  tools: string[];           // MCP tool names
  links: number;             // agents on a skill, skills on a concept, concepts on a topic, agent links on a server
  runnable: boolean;
  vkey: string;              // key of its TF-IDF vector in graph.similarity.vectors
}
export interface ErEvent { id?: string; op: "link" | "never" | "revoke"; a?: string; b?: string; ref?: string; by?: string; at?: string; reason?: string }

export const ER_LIMITS = { pairs: 250000, events: 5000, max_block: 300 };

// ---------------------------------------------------------------- nodes from the graph
const str = (v: unknown): string => (v === undefined || v === null ? "" : String(v)).trim();
/** github.com/Owner/Repo.git/tree/main/x -> github.com/owner/repo/x ; registry rows fall back to their uuid. */
export function normUrl(v: unknown): string {
  const s = str(v).toLowerCase();
  const m = /^https?:\/\/(?:www\.)?([^\s?#]+)/.exec(s); if (!m) return "";
  return m[1].replace(/\.git(?=\/|$)/, "").replace(/\/(tree|blob)\/[^/]+/, "").replace(/\/+$/, "");
}
const labelKey = (s: string) => [...new Set(tokens(s))].sort().join(" ") + (/\d/.test(s) ? "#" + (s.match(/\d+(?:\.\d+)*/g) ?? []).join(",") : "");
const sortStr = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);

export function nodesOf(g: Graph, kind: Kind, scope: { domain?: string; topic?: string } = {}): Node[] {
  if (!KINDS.includes(kind)) throw new ToolError("kind must be one of " + KINDS.join(", "));
  if (scope.domain !== undefined && !g.domain.has(scope.domain)) throw new ToolError(`unknown domain '${scope.domain}'`);
  if (scope.topic !== undefined && !g.topic.has(scope.topic)) throw new ToolError(`unknown topic '${scope.topic}'`);
  const inScope = (domain: string, topic: string) => (!scope.domain || scope.domain === domain) && (!scope.topic || scope.topic === topic);
  const out: Node[] = [];
  if (kind === "skill") for (const s of g.g.skills) {
    const c = g.concept.get(s.concept)!, t = g.topic.get(c.topic)!;
    if (inScope(t.domain, t.id)) out.push({ id: s.id, kind, label: s.label, desc: s.desc, path: [t.domain, t.id, c.id], ident: (s.urls ?? []).map(normUrl).filter(Boolean).sort().join(" "), tools: [],
      links: s.agents.length, runnable: !!s.skill_md, vkey: "s:" + s.id });
  }
  else if (kind === "concept") for (const c of g.g.concepts) {
    const t = g.topic.get(c.topic)!;
    if (inScope(t.domain, t.id)) out.push({ id: c.id, kind, label: c.label, desc: c.desc, path: [t.domain, t.id], ident: "", tools: [],
      links: (g.skillsByConcept.get(c.id) ?? []).length, runnable: false, vkey: "c:" + c.id });
  }
  else if (kind === "topic") for (const t of g.g.topics) {
    if (inScope(t.domain, t.id)) out.push({ id: t.id, kind, label: t.label, desc: t.desc, path: [t.domain], ident: "", tools: [],
      links: (g.conceptsByTopic.get(t.id) ?? []).length, runnable: false, vkey: "t:" + t.id });
  }
  else {
    const linkCount = new Map<string, number>(); for (const l of g.g.agent_mcp) linkCount.set(l.mcp, (linkCount.get(l.mcp) ?? 0) + 1);
    for (const m of g.g.mcp) {
      const topics = m.origins.filter((o) => g.topic.has(o));
      const domains = [...new Set(topics.map((o) => g.topic.get(o)!.domain))].sort();
      if ((scope.domain || scope.topic) && !topics.some((o) => inScope(g.topic.get(o)!.domain, o))) continue;
      const url = normUrl(m.source);
      out.push({ id: m.id, kind, label: m.name, desc: m.desc, path: domains, ident: url || (m.uuid ? "uuid:" + m.uuid : ""), tools: [...m.tools].sort(),
        links: linkCount.get(m.id) ?? 0, runnable: false, vkey: "m:" + m.id });
    }
  }
  if (out.length < 2) throw new ToolError(`only ${out.length} ${kind} node(s) in that scope; nothing to compare`);
  return out.sort((x, y) => sortStr(x.id, y.id));
}

// ---------------------------------------------------------------- matching
export interface FieldSpec { field: "label" | "desc" | "ident" | "tools"; m: number; u: number; agree: number; partial: number }
/** Default m (P agree | same node) and u (P agree | different nodes), and the similarity cut points per field.
 *  Description cosine runs lower than label overlap for true duplicates (packs reword descriptions), hence its cuts. */
export const DEFAULT_FIELDS: FieldSpec[] = [
  { field: "label", m: 0.9, u: 0.05, agree: 0.8, partial: 0.5 },
  { field: "desc", m: 0.85, u: 0.03, agree: 0.6, partial: 0.4 },
  { field: "ident", m: 0.99, u: 0.002, agree: 1, partial: 1 },
  { field: "tools", m: 0.9, u: 0.02, agree: 0.8, partial: 0.5 },
];
const jaccard = (a: string[], b: string[]) => { const A = new Set(a), B = new Set(b); if (!A.size || !B.size) return 0; let i = 0; for (const x of A) if (B.has(x)) i++; return i / (A.size + B.size - i); };
const r2 = (x: number) => Math.round(x * 100) / 100, r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const log2 = (x: number) => Math.log(x) / Math.LN2;

/** Label words for comparison: the graph tokenizer, with role endings folded (Solver = Solving, Calculator =
 *  Calculation, Assessor = Assessment), so two names for one job compare equal. */
const ROLE_END = /(ation|ator|ment|ing|ion|er|or)$/;
export const labelWords = (s: string) => [...new Set(tokens(s).map((w) => (w.length > 6 ? w.replace(ROLE_END, "") : w)))];
const numbers = (s: string) => [...new Set(s.match(/\d+(?:\.\d+)*/g) ?? [])].sort().join(",");
/** Label similarity: word Jaccard, except that two labels naming different numbers (Claude Fable 5.1 vs 5.2) are a
 *  hard disagreement, and two labels that each name a word the other lacks (SDK reference - Python vs - TypeScript)
 *  cannot agree, even partly: they name different things that share a stem. A label that only adds words to the
 *  other (Oral History Protocol vs Oral History Interview Protocol) keeps its Jaccard. */
export function labelSim(x: string, y: string): number {
  const nx = numbers(x), ny = numbers(y);
  if (nx && ny && nx !== ny) return 0;
  const A = labelWords(x), B = labelWords(y), j = jaccard(A, B);
  const onlyA = A.some((w) => !B.includes(w)), onlyB = B.some((w) => !A.includes(w));
  return r4(onlyA && onlyB ? Math.min(j, 0.49) : j);
}

export function similarity(g: Graph, f: FieldSpec["field"], a: Node, b: Node): number | null {
  if (f === "label") return labelSim(a.label, b.label);
  if (f === "desc") { const va = g.g.similarity.vectors[a.vkey], vb = g.g.similarity.vectors[b.vkey]; return va && vb ? r4(cos(va, vb)) : null; }
  if (f === "ident") return a.ident && b.ident ? (a.ident === b.ident ? 1 : 0) : null;
  return a.tools.length && b.tools.length ? r4(jaccard(a.tools, b.tools)) : null;
}
function fieldWeight(f: FieldSpec, s: number | null) {
  if (s === null) return { sim: null, weight: 0, outcome: "missing" };
  if (s >= f.agree) return { sim: s, weight: r2(log2(f.m / f.u)), outcome: "agree" };
  if (s >= f.partial) return { sim: s, weight: r2(log2(f.m / f.u) / 2), outcome: "partial" };
  return { sim: s, weight: r2(log2((1 - f.m) / (1 - f.u))), outcome: "disagree" };
}
export function scorePair(g: Graph, a: Node, b: Node, fields = DEFAULT_FIELDS) {
  let total = 0; const by: Json = {};
  for (const f of fields) { const w = fieldWeight(f, similarity(g, f.field, a, b)); total += w.weight; by[f.field] = w; }
  return { score: r2(total), fields: by };
}

// ---------------------------------------------------------------- blocking
export interface BlockOptions { path_level?: Level; rare_tokens?: number; max_block?: number; label_key?: boolean }
const defaultLevel = (k: Kind): Level => (k === "skill" ? "topic" : "domain");
export interface BlockResult { keys: Map<string, string[]>; pairs: Map<string, Set<string>>; summary: Json }

export function block(nodes: Node[], kind: Kind, o: BlockOptions = {}): BlockResult {
  const maxBlock = Math.max(2, Math.min(Math.trunc(o.max_block ?? ER_LIMITS.max_block), 2000));
  const level = o.path_level ?? defaultLevel(kind);
  if (!["domain", "topic", "concept"].includes(level)) throw new ToolError("path_level must be domain, topic or concept");
  const depth = level === "domain" ? 1 : level === "topic" ? 2 : 3;
  const keysOf = new Map<string, string[]>();
  const add = (id: string, k: string) => { const L = keysOf.get(id) ?? []; if (!L.includes(k)) L.push(k); keysOf.set(id, L); };
  // 1. path keys: the node's own place in the graph, cut at path_level (an MCP server gets one key per origin domain)
  for (const n of nodes) {
    if (kind === "mcp") for (const d of n.path) add(n.id, "P:" + d);
    else if (n.path.length >= depth) add(n.id, "P:" + n.path.slice(0, depth).join("/"));
    else add(n.id, "P:" + n.path.join("/"));
  }
  // 2. identifier keys: same repository URL / uuid, same normalized label
  for (const n of nodes) {
    if (n.ident) add(n.id, "I:" + n.ident);
    if (o.label_key !== false) { const lk = labelKey(n.label); if (lk) add(n.id, "I:label:" + lk); }
  }
  // 3. rare shared label words: shared by 2 to max(5, 2% of nodes)
  const rareK = Math.max(0, Math.min(Math.trunc(o.rare_tokens ?? 2), 5));
  if (rareK > 0) {
    const toks = new Map(nodes.map((n) => [n.id, [...new Set(tokens(n.label))]]));
    const df = new Map<string, number>(); for (const T of toks.values()) for (const t of T) df.set(t, (df.get(t) ?? 0) + 1);
    const cap = Math.min(maxBlock, Math.max(5, Math.ceil(nodes.length * 0.02)));
    for (const n of nodes) {
      const pick = toks.get(n.id)!.filter((t) => { const d = df.get(t)!; return d >= 2 && d <= cap; })
        .sort((x, y) => df.get(x)! - df.get(y)! || sortStr(x, y)).slice(0, rareK);
      for (const t of pick) add(n.id, "T:" + t);
    }
  }
  // 4. blocks and candidate pairs
  const blocks = new Map<string, string[]>();
  for (const [id, ks] of keysOf) for (const k of ks) { const B = blocks.get(k) ?? []; B.push(id); blocks.set(k, B); }
  const pairs = new Map<string, Set<string>>();
  const oversized: Json[] = [];
  for (const [k, ids] of [...blocks].sort((x, y) => sortStr(x[0], y[0]))) {
    if (ids.length < 2) continue;
    if (ids.length > maxBlock) { oversized.push({ key: k, size: ids.length }); continue; }
    const s = [...ids].sort();
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
      const pk = s[i] + "|" + s[j]; let fam = pairs.get(pk);
      if (!fam) { if (pairs.size >= ER_LIMITS.pairs) throw new ToolError(`more than ${ER_LIMITS.pairs} candidate pairs; narrow the scope or lower max_block`); fam = new Set(); pairs.set(pk, fam); }
      fam.add(k[0]);
    }
  }
  const n = nodes.length, total = n * (n - 1) / 2;
  const sizes = [...blocks.values()].map((b) => b.length).filter((x) => x >= 2);
  const fam = (f: string) => [...pairs.values()].filter((s) => s.has(f)).length;
  const summary: Json = {
    kind, nodes: n, all_pairs: total, candidate_pairs: pairs.size, reduction_ratio: total ? Math.round((1 - pairs.size / total) * 1e6) / 1e6 : 0,
    blocks: sizes.length, largest_block: sizes.length ? Math.max(...sizes) : 0, max_block: maxBlock, path_level: kind === "mcp" ? "domain (origins)" : level,
    pairs_by_key_family: { path: fam("P"), identifier: fam("I"), rare_word: fam("T") },
    cross_path_pairs: [...pairs.values()].filter((s) => !s.has("P")).length, oversized_blocks_skipped: oversized,
  };
  return { keys: keysOf, pairs, summary };
}

// ---------------------------------------------------------------- events (append-only log)
/** FNV-1a 32-bit, hex: stable ids and digests without async crypto. */
export function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
const pairKey = (a: string, b: string) => (a < b ? a + "|" + b : b + "|" + a);
export function eventId(e: ErEvent) { return "ev-" + fnv([e.op, e.a ?? "", e.b ?? "", e.ref ?? "", e.by ?? "", e.at ?? "", e.reason ?? ""].join("\u0001")); }

export function validateLog(log: unknown, ids: Set<string>): ErEvent[] {
  if (log === undefined) return [];
  if (!Array.isArray(log)) throw new ToolError("'log' must be an array of events {op: link | never | revoke, a, b | ref, by, at, reason}");
  if (log.length > ER_LIMITS.events) throw new ToolError(`at most ${ER_LIMITS.events} log events`);
  const seen = new Set<string>();
  return log.map((x, i) => {
    if (!x || typeof x !== "object") throw new ToolError(`log[${i}] must be an object`);
    const e = { ...(x as ErEvent) };
    if (!["link", "never", "revoke"].includes(e.op)) throw new ToolError(`log[${i}].op must be link, never or revoke`);
    if (e.op === "revoke") { if (typeof e.ref !== "string") throw new ToolError(`log[${i}]: revoke needs 'ref' (the id of the event it cancels)`); }
    else {
      if (typeof e.a !== "string" || typeof e.b !== "string" || e.a === e.b) throw new ToolError(`log[${i}]: ${e.op} needs two different node ids 'a' and 'b'`);
      if (!ids.has(e.a) || !ids.has(e.b)) throw new ToolError(`log[${i}] names a node that is not in this kind and scope (${!ids.has(e.a) ? e.a : e.b})`);
    }
    e.id = typeof e.id === "string" && e.id ? e.id : eventId(e);
    if (seen.has(e.id)) throw new ToolError(`duplicate event id '${e.id}' in log`);
    seen.add(e.id);
    return e;
  });
}
/** Events still in force: every event not cancelled by a later revoke (a revoke can itself be revoked). */
function activeEvents(log: ErEvent[]): ErEvent[] {
  const byId = new Map(log.map((e) => [e.id!, e]));
  const cancelled = new Set<string>();
  for (let i = log.length - 1; i >= 0; i--) { const e = log[i]; if (e.op === "revoke" && !cancelled.has(e.id!) && byId.has(e.ref!)) cancelled.add(e.ref!); }
  return log.filter((e) => e.op !== "revoke" && !cancelled.has(e.id!));
}

// ---------------------------------------------------------------- clustering
export interface Link { a: string; b: string; score: number | null; by: string; event?: string }
class UF {
  p = new Map<string, string>(); members = new Map<string, Set<string>>();
  constructor(ids: string[]) { for (const id of ids) { this.p.set(id, id); this.members.set(id, new Set([id])); } }
  find(x: string): string { let r = x; while (this.p.get(r) !== r) r = this.p.get(r)!; let y = x; while (y !== r) { const n = this.p.get(y)!; this.p.set(y, r); y = n; } return r; }
  union(a: string, b: string) { let ra = this.find(a), rb = this.find(b); if (ra === rb) return; const A = this.members.get(ra)!, B = this.members.get(rb)!;
    if (A.size < B.size) [ra, rb] = [rb, ra]; this.p.set(rb, ra); for (const x of this.members.get(rb)!) this.members.get(ra)!.add(x); this.members.delete(rb); }
}
/** Bridges (links whose removal splits the group), Tarjan on the accepted links of one group. */
function bridges(nodes: string[], links: Link[]): Set<number> {
  const adj = new Map<string, [string, number][]>(); for (const n of nodes) adj.set(n, []);
  links.forEach((l, i) => { adj.get(l.a)!.push([l.b, i]); adj.get(l.b)!.push([l.a, i]); });
  const disc = new Map<string, number>(), low = new Map<string, number>(), out = new Set<number>(); let t = 0;
  const dfs = (u: string, viaEdge: number) => {
    disc.set(u, t); low.set(u, t); t++;
    for (const [v, ei] of adj.get(u)!) {
      if (ei === viaEdge) continue;
      if (!disc.has(v)) { dfs(v, ei); low.set(u, Math.min(low.get(u)!, low.get(v)!)); if (low.get(v)! > disc.get(u)!) out.add(ei); }
      else low.set(u, Math.min(low.get(u)!, disc.get(v)!));
    }
  };
  for (const n of nodes) if (!disc.has(n)) dfs(n, -1);
  return out;
}

export interface ClusterOptions { min_link?: number; max_size?: number; strong?: number }
export function cluster(ids: string[], machine: Link[], events: ErEvent[], o: ClusterOptions) {
  const never = new Set(events.filter((e) => e.op === "never").map((e) => pairKey(e.a!, e.b!)));
  const human: Link[] = events.filter((e) => e.op === "link").map((e) => ({ a: e.a!, b: e.b!, score: null, by: e.by ?? "human", event: e.id }));
  const minLink = o.min_link ?? -Infinity, maxSize = Math.max(1, Math.trunc(o.max_size ?? 10));
  const ordered = [...human, ...machine.filter((l) => !never.has(pairKey(l.a, l.b)))]
    .sort((x, y) => (y.score ?? Infinity) - (x.score ?? Infinity) || sortStr(pairKey(x.a, x.b), pairKey(y.a, y.b)));
  const uf = new UF(ids), accepted: Link[] = [], skipped: Json[] = [];
  for (const l of machine) if (never.has(pairKey(l.a, l.b))) skipped.push({ a: l.a, b: l.b, score: l.score, reason: "never_merge_pair" });
  for (const l of ordered) {
    if (l.score !== null && l.score < minLink) { skipped.push({ a: l.a, b: l.b, score: l.score, reason: "below_min_link" }); continue; }
    const ra = uf.find(l.a), rb = uf.find(l.b);
    if (ra === rb) { accepted.push(l); continue; }
    const A = uf.members.get(ra)!, B = uf.members.get(rb)!;
    let blocked: string | null = null;
    outer: for (const x of A) for (const y of B) if (never.has(pairKey(x, y))) { blocked = pairKey(x, y); break outer; }
    if (blocked) { skipped.push({ a: l.a, b: l.b, score: l.score, reason: "would_join_never_merge_pair", pair: blocked }); continue; }
    if (A.size + B.size > maxSize) { skipped.push({ a: l.a, b: l.b, score: l.score, reason: "max_group_size", size: A.size + B.size }); continue; }
    uf.union(l.a, l.b); accepted.push(l);
  }
  const strong = o.strong ?? Infinity;
  const groups = [...uf.members.values()].map((s) => [...s].sort()).sort((x, y) => sortStr(x[0], y[0]));
  return { groups, accepted, skipped, flag: (members: string[]) => {
    const S = new Set(members), L = accepted.filter((l) => S.has(l.a) && S.has(l.b));
    const br = bridges(members, L);
    return { links: L, weak_bridges: [...br].map((i) => L[i]).filter((l) => l.score !== null && l.score < strong) };
  } };
}

// ---------------------------------------------------------------- canonical node
/** Keep the runnable skill if there is one, then the node with the most links, then the lowest id. */
export function canonical(members: Node[]) {
  const pick = [...members].sort((x, y) => Number(y.runnable) - Number(x.runnable) || y.links - x.links || sortStr(x.id, y.id))[0];
  const rule = members.some((m) => m.runnable) ? "runnable skill" : members.filter((m) => m.links === pick.links).length > 1 ? "most links, then lowest id" : "most links";
  return {
    keep: pick.id, rule, label: pick.label, desc: pick.desc, path: pick.path.join("/"),
    merge_in: members.filter((m) => m.id !== pick.id).map((m) => ({ id: m.id, label: m.label, path: m.path.join("/"), links: m.links })),
    ...(pick.kind === "mcp" ? { tools: [...new Set(members.flatMap((m) => m.tools))].sort(), identifiers: [...new Set(members.map((m) => m.ident).filter(Boolean))].sort() } : {}),
    distinct_paths: new Set(members.map((m) => m.path.join("/"))).size,
  };
}

// ---------------------------------------------------------------- tools
export interface ScanArgs {
  kind?: Kind; domain?: string; topic?: string; blocking?: BlockOptions; thresholds?: { match?: number; review?: number };
  cluster?: ClusterOptions; log?: unknown; as_of?: string; limit?: number;
}
const scopeOf = (a: ScanArgs) => ({ ...(a.domain !== undefined ? { domain: a.domain } : {}), ...(a.topic !== undefined ? { topic: a.topic } : {}) });

export function blockTool(g: Graph, a: ScanArgs & { show_keys?: string[] }) {
  const kind = a.kind ?? "skill", nodes = nodesOf(g, kind, scopeOf(a));
  const bl = block(nodes, kind, a.blocking ?? {});
  const want = (a.show_keys ?? []).map(String);
  return {
    note: "Blocking only: which nodes get compared. Computed from the served graph; nothing is stored.",
    ...bl.summary,
    ...(want.length ? { keys: Object.fromEntries(want.map((id) => { if (!bl.keys.has(id)) throw new ToolError(`'${id}' is not a ${kind} in this scope`); return [id, bl.keys.get(id)]; })) } : {}),
  };
}

export function resolve(g: Graph, a: ScanArgs) {
  const kind = a.kind ?? "skill", scope = scopeOf(a);
  const nodes = nodesOf(g, kind, scope), byId = new Map(nodes.map((n) => [n.id, n]));
  const T = { match: a.thresholds?.match ?? 8, review: a.thresholds?.review ?? 4 };
  if (!(T.review <= T.match)) throw new ToolError("thresholds.review must be <= thresholds.match");
  const log = validateLog(a.log, new Set(byId.keys()));
  const events = activeEvents(log);
  const at = a.as_of ?? new Date().toISOString();
  const bl = block(nodes, kind, a.blocking ?? {});
  const scored = new Map<string, ReturnType<typeof scorePair>>();
  for (const pk of [...bl.pairs.keys(), ...events.map((e) => pairKey(e.a!, e.b!))]) if (!scored.has(pk)) { const [x, y] = pk.split("|"); scored.set(pk, scorePair(g, byId.get(x)!, byId.get(y)!)); }
  const machine: Link[] = [], review: Json[] = [];
  for (const pk of bl.pairs.keys()) {
    const s = scored.get(pk)!, [x, y] = pk.split("|");
    if (s.score >= T.match) machine.push({ a: x, b: y, score: s.score, by: "matcher" });
    else if (s.score >= T.review) review.push({ a: x, b: y, a_label: byId.get(x)!.label, b_label: byId.get(y)!.label, a_path: byId.get(x)!.path.join("/"), b_path: byId.get(y)!.path.join("/"),
      score: s.score, fields: s.fields, decide_with: "log event {op: 'link'} to group them or {op: 'never'} to keep them apart" });
  }
  const decided = new Set(events.map((e) => pairKey(e.a!, e.b!)));
  const reviewOpen = review.filter((r) => !decided.has(pairKey(r.a as string, r.b as string))).sort((x, y) => (y.score as number) - (x.score as number) || sortStr(pairKey(x.a as string, x.b as string), pairKey(y.a as string, y.b as string)));
  const cl = cluster(nodes.map((n) => n.id), machine, events, { min_link: a.cluster?.min_link ?? T.match, max_size: a.cluster?.max_size, strong: a.cluster?.strong ?? T.match + 3 });
  const groups = cl.groups.filter((m) => m.length > 1).map((members) => {
    const f = cl.flag(members);
    return { group_id: "D-" + members[0], size: members.length, canonical: canonical(members.map((id) => byId.get(id)!)),
      same_as: f.links.map((l) => ({ a: l.a, b: l.b, score: l.score, decided_by: l.by, ...(l.event ? { event: l.event } : { at }), ...(l.score !== null ? { fields: scored.get(pairKey(l.a, l.b))!.fields } : {}) })),
      flags: f.weak_bridges.length ? [{ flag: "held_by_weak_link", links: f.weak_bridges.map((l) => ({ a: l.a, b: l.b, score: l.score })) }] : [] };
  });
  const limit = Math.max(1, Math.min(Math.trunc(a.limit ?? 50), 500));
  const digest = "fnv1a:" + fnv(JSON.stringify(groups.map((x) => x.canonical.keep + ":" + [x.canonical.keep, ...x.canonical.merge_in.map((m) => m.id)].sort().join(","))) + "|" + g.g.snapshot_digest + "|" + kind + "|" + JSON.stringify(scope));
  return {
    note: "Proposals only: nothing in the graph is changed. Each group keeps one canonical node; the others would be merged into it by a pack edit. Keep 'log' (append-only) and send it back to replay human decisions; the same graph and log always give the same groups.",
    as_of: at, kind, scope, snapshot_digest: g.g.snapshot_digest, thresholds: T, fields: DEFAULT_FIELDS,
    summary: { nodes: nodes.length, duplicate_groups: groups.length, nodes_in_groups: groups.reduce((s, x) => s + x.size, 0),
      nodes_removable: groups.reduce((s, x) => s + x.size - 1, 0), cross_path_groups: groups.filter((x) => x.canonical.distinct_paths > 1).length,
      candidate_pairs: bl.pairs.size, machine_links: machine.length, review_pairs: reviewOpen.length, skipped_links: cl.skipped.length,
      flagged_groups: groups.filter((x) => x.flags.length).length, log_events: log.length, active_events: events.length },
    blocking: bl.summary, groups: groups.slice(0, limit), groups_shown: Math.min(limit, groups.length),
    review_queue: reviewOpen.slice(0, limit), skipped_links: cl.skipped.slice(0, 100), log, state_digest: digest,
  };
}

export interface UnmergeArgs extends ScanArgs { group?: string; split?: string[][]; detach?: string[]; by?: string; reason?: string }
export function unmerge(g: Graph, a: UnmergeArgs) {
  const before = resolve(g, { ...a, limit: 500 });
  const groups = before.groups;
  let grp = typeof a.group === "string" ? groups.find((x) => x.group_id === a.group || x.canonical.keep === a.group || x.canonical.merge_in.some((m) => m.id === a.group)) : undefined;
  if (!grp && a.detach?.length) grp = groups.find((x) => x.canonical.keep === a.detach![0] || x.canonical.merge_in.some((m) => m.id === a.detach![0]));
  if (!grp) throw new ToolError("name the duplicate group to split: 'group' (a group_id or one of its node ids), or 'detach' with a node id inside it");
  const members = [grp.canonical.keep, ...grp.canonical.merge_in.map((m) => m.id)].sort();
  let parts: string[][];
  if (a.split) {
    if (!Array.isArray(a.split) || a.split.length < 2 || a.split.some((x) => !Array.isArray(x) || !x.length)) throw new ToolError("'split' must be two or more non-empty lists of node ids");
    parts = a.split.map((x) => x.map(String));
    const flat = parts.flat(), M = new Set(members);
    if (new Set(flat).size !== flat.length) throw new ToolError("a node appears in two split lists");
    const extra = flat.filter((x) => !M.has(x)); if (extra.length) throw new ToolError(`not in ${grp.group_id}: ${extra.join(", ")}`);
    const left = members.filter((x) => !flat.includes(x)); if (left.length) parts[parts.length - 1] = [...parts[parts.length - 1], ...left];
  } else if (a.detach?.length) {
    const D = new Set(a.detach.map(String)); const bad = [...D].filter((x) => !members.includes(x));
    if (bad.length) throw new ToolError(`not in ${grp.group_id}: ${bad.join(", ")}`);
    const rest = members.filter((x) => !D.has(x)); if (!rest.length) throw new ToolError("detach would leave the group empty; split it instead");
    parts = [[...D], rest];
  } else throw new ToolError("pass 'split' (lists of node ids) or 'detach' (node ids to take out)");
  const at = a.as_of ?? new Date().toISOString(), by = a.by ?? "human", reason = a.reason ?? "not the same node";
  const added: ErEvent[] = [];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) for (const x of parts[i]) for (const y of parts[j]) {
    const [p, q] = x < y ? [x, y] : [y, x]; const e: ErEvent = { op: "never", a: p, b: q, by, at, reason }; e.id = eventId(e); added.push(e);
  }
  // a human link that crosses the split would undo it: revoke it
  const prior = before.log as ErEvent[], active = activeEvents(prior), side = new Map<string, number>();
  parts.forEach((P, i) => P.forEach((x) => side.set(x, i)));
  for (const e of active) if (e.op === "link" && side.has(e.a!) && side.has(e.b!) && side.get(e.a!) !== side.get(e.b!)) {
    const r: ErEvent = { op: "revoke", ref: e.id, by, at, reason }; r.id = eventId(r); added.push(r);
  }
  const newLog = [...prior, ...added];
  const after = resolve(g, { ...a, log: newLog, limit: 500 });
  const touched = new Set(members);
  return {
    note: "Nothing in the graph is changed. The split lives in the returned log as never-merge events; to undo it, append {op: 'revoke', ref: <event id>} for each appended event.",
    group: grp.group_id, before: grp,
    after: after.groups.filter((x) => [x.canonical.keep, ...x.canonical.merge_in.map((m) => m.id)].some((id) => touched.has(id))),
    now_alone: members.filter((id) => !after.groups.some((x) => x.canonical.keep === id || x.canonical.merge_in.some((m) => m.id === id))),
    appended_events: added, undo: added.map((e) => ({ op: "revoke", ref: e.id })), log: newLog, state_digest: after.state_digest,
  };
}
