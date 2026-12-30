// maxey0-context-plane: a read-only MCP server over the SCW3 topic-harness set,
// for Cloudflare Workers (Streamable HTTP, single POST endpoint at /mcp).
//
// Protocol: dual-era.
//   modern  2026-07-28  stateless; version + client info in params._meta on every
//                       request; server/discover; resultType; ttlMs/cacheScope on
//                       cacheable results; MCP-Protocol-Version / Mcp-Method /
//                       Mcp-Name header validation (HeaderMismatch -32020).
//   legacy  2025-11-25, 2025-06-18, 2025-03-26   answered via `initialize`;
//                       no Mcp-Session-Id is ever minted (sessions are optional
//                       in those revisions), so every request stands alone.
import bundleJson from "./scw3.bundle.json";
import ontology from "../../SCW3/ontology.spec.json";
import { Graph, GraphData, ToolError, scopeTo, DENSE_DEFAULT } from "./graph";
import { landingHtml } from "./landing";
import { LOGO_PNG_B64 } from "./logo";
import { DENSE_MODEL, DenseEnv, ddot, embedTask, loadIndex, rowOf, warmStep } from "./dense";
import type { DenseSignal } from "./lens";
import { GENERATOR_PROMPT, generatorText, validatePack } from "./generator";
import { APP_RESOURCE, APP_URI, appHtml, appResourceContents } from "./app";
import { KINDS, blockTool, resolve as erResolve, unmerge as erUnmerge } from "./er";

const SERVER_INFO = { name: "maxey0-context-plane", version: "1.7.3", release: "Maxey0 Context Plane v1.7.3 - Prefederation" };
const MODERN = "2026-07-28";
const LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SUPPORTED = [MODERN, ...LEGACY];
const LIST_TTL_MS = 3_600_000;

const FULL = bundleJson as unknown as GraphData;
// one Worker, six endpoints: /mcp serves every domain; /mcp/<domain> serves one domain
const SCOPES = FULL.domains.map((d) => d.id);
const GRAPHS: Record<string, Graph> = { all: new Graph(FULL) };
for (const d of SCOPES) GRAPHS[d] = new Graph(scopeTo(FULL, d));
// the graph minus the search index (the index is only needed server-side for search/route_task)
const GRAPH_JSON = JSON.stringify({ ...FULL, similarity: { method: FULL.similarity.method, thresholds: FULL.similarity.thresholds } });
const GRAPH_JSON_INDEX = JSON.stringify(FULL);   // ?index=1: with idf + vectors, so a browser can score tasks the same way

const instructions = (scope: string) =>
  "Maxey0 Context Plane (SCW3), served by Maxey0 and feeding the Human0 app. " +
  (scope === "all" ? "This endpoint serves all " + SCOPES.length + " domains (" + GRAPHS.all.g.topics.length + " topics). "
    : "This endpoint serves only the '" + scope + "' domain (" + GRAPHS[scope].g.topics.length + " topics); /mcp serves all domains. ") +
  "Every thread is domain -> topic -> concept -> skill; each skill has MaxeyN agents (primary/checker/support) and agents hold MCP servers. " +
  "Search, routing, agent->MCP links and related concepts all use one method (TF-IDF cosine). " +
  "Data is fetched on demand: start with list_domains, search or route_task, then pull only the " +
  "concept/skill/agent detail you need. Read-only; routing returns candidate paths, never an authorization. " +
  "Agents here are context records (who should handle a skill, with which tools), not executable agents; " +
  "execution belongs to the orchestrator's agent harness. Concepts, skills and agents are generated hypotheses, not curated knowledge. " +
  "er_block, er_resolve and er_unmerge find nodes of this graph filed twice (skills, concepts, topics, MCP servers) and propose one canonical node per group; they change nothing.";

// ---------------------------------------------------------------- tools
type Json = Record<string, unknown>;
const STR = { type: "string" };
const INT = { type: "integer", minimum: 1, maximum: 50 };
const obj = (properties: Json, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

interface ToolDef { name: string; title: string; description: string; inputSchema: Json; run: (g: Graph, a: Json) => unknown; _meta?: Json }
let REQ_ORIGIN = "https://maxey0-context-plane-mcp.maxey0.workers.dev";   // origin of the request being served (set per request)
const DOM = { type: "string", description: "optional domain filter, one of: " + SCOPES.join(" | ") };
const PRIO = { type: "boolean", description: "break exact score ties by the declared topic priority (default true)" };
const DENSE_ARGS = {
  dense: { type: "boolean", description: "use the dense second signal (bge-m3 embeddings) next to TF-IDF when it is available (default true)" },
  dense_weight: { type: "number", minimum: 0, maximum: 1, description: "weight of the dense signal; 0 = TF-IDF only (default " + DENSE_DEFAULT.beta + ")" },
  min_score: { type: "number", minimum: 0, maximum: 1, description: "match threshold on the score (default 0.08)" } };
const ARR = (desc: string, items: Json = { type: "object" }) => ({ type: "array", items, description: desc });
const ER_SCOPE = {
  kind: { type: "string", enum: KINDS, description: "which nodes to check for duplicates: skill (default), concept, topic or mcp (MCP servers)" },
  domain: { type: "string", description: "only nodes in this domain (default all 17)" },
  topic: { type: "string", description: "only nodes in this topic" },
  blocking: { type: "object", description: "path_level (domain, topic or concept; default topic for skills, domain otherwise), rare_tokens (rare shared label words per node, default 2), label_key (default true: same normalized label is a key), max_block (default 300; larger blocks are skipped and listed)" } };
const ER_RESOLVE_ARGS = { ...ER_SCOPE,
  thresholds: { type: "object", description: "Fellegi-Sunter score thresholds: match (default 8) makes a SAME_AS link, review (default 4) puts the pair in the review queue" },
  cluster: { type: "object", description: "min_link (default the match threshold), max_size (default 10; a link that would make a bigger group is skipped), strong (default match + 3; a bridge link below it is flagged)" },
  log: ARR("append-only decision log from earlier calls: {op: 'link', a, b} groups two nodes, {op: 'never', a, b} keeps them apart, {op: 'revoke', ref} cancels an earlier event; each with by, at, reason"),
  as_of: { type: "string", description: "timestamp written on this run's machine decisions (default now)" },
  limit: { type: "integer", minimum: 1, maximum: 500, description: "groups and review pairs to list (default 50); the summary always counts all" } };
const TOOLS: ToolDef[] = [
  { name: "open_context_plane_graph", title: "Open the Maxey0 Context Plane Graph",
    description: "Show the interactive 3D Maxey0 Context Plane Graph (domains -> topics -> concepts -> skills -> MaxeyN agents -> MCP servers). Optional 'task' routes a task and highlights its best path; optional 'topic_id' opens on one topic; 'domain' starts the observer at a domain; 'mode' picks the router (flat or lens); 'field' opens the embedding-field view. Hosts without MCP Apps get a link to the same app.",
    inputSchema: obj({ task: STR, topic_id: STR, domain: DOM, mode: { type: "string", enum: ["flat", "lens"] }, field: { type: "boolean" } }), _meta: { ui: { resourceUri: APP_URI } },
    run: (g, a) => {
      if (a.topic_id !== undefined && !g.g.topics.some((t) => t.id === a.topic_id)) throw new ToolError(`unknown topic_id '${String(a.topic_id)}'`);
      if (a.domain !== undefined && !g.g.domains.some((d) => d.id === a.domain)) throw new ToolError(`unknown domain '${String(a.domain)}'`);
      if (a.mode !== undefined && a.mode !== "flat" && a.mode !== "lens") throw new ToolError("mode must be 'flat' or 'lens'.");
      const route = typeof a.task === "string" && a.task ? g.route_task({ task: a.task, limit: 1, mode: a.mode as string | undefined, domain: a.domain as string | undefined }) as Json : null;
      return { app_url: REQ_ORIGIN + "/app", task: a.task ?? null, topic_id: a.topic_id ?? null, domain: a.domain ?? null, mode: a.mode ?? "flat", best_route: route ? ((route.paths as Json[])[0] ?? null) : null,
        note: "The graph opens in the conversation where the host supports MCP Apps; otherwise open app_url in a browser." };
    } },
  { name: "validate_topic_pack", title: "Validate a topic pack", description: "Check a generated human0.topic-pack/1 (from the topic-graph-generator prompt) against the schema and the live graph: unique ids, 3-8 concepts, one primary and one checker per skill, MCP rows with a verification source. Also lists the nearest existing topics. Validation only; nothing is written.",
    inputSchema: obj({ pack: { type: "object", description: "the pack JSON object" } }, ["pack"]), run: (g, a) => validatePack(g, a.pack) },
  { name: "list_domains", title: "List domains", description: "The root domains with their topic counts.",
    inputSchema: obj({}), run: (g) => g.list_domains() },
  { name: "list_topics", title: "List topics", description: "Topic ids, labels and domain. Optional 'query' filters by id/label, 'domain' by domain.",
    inputSchema: obj({ query: STR, domain: DOM }), run: (g, a) => g.list_topics(a as never) },
  { name: "get_topic", title: "Get topic", description: "One topic: domain, priority, concepts (with skill counts) and MCP servers the topic lists. 'related' links a concept to similar concepts in OTHER topics (cosine >= 0.40); concepts within one topic are not cross-linked, so an empty list is normal.",
    inputSchema: obj({ topic_id: STR }, ["topic_id"]), run: (g, a) => g.get_topic(a as never) },
  { name: "get_harness", title: "Get full topic harness", description: "One topic in full (SCW3 topic harness, maxey0.topic-harness/3): every concept, skill, agent and MCP server in the topic, about 49 KB.",
    inputSchema: obj({ topic_id: STR }, ["topic_id"]), run: (g, a) => g.get_harness(a as never) },
  { name: "get_concept", title: "Get concept", description: "One concept with its path (domain/topic), related concepts, and its skills with agents and their MCP servers.",
    inputSchema: obj({ concept_id: STR }, ["concept_id"]), run: (g, a) => g.get_concept(a as never) },
  { name: "get_skill", title: "Get skill", description: "One skill with its path and its agents (role primary/checker/support) and each agent's MCP servers. A runnable skill (runnable: true) also returns skill_md: its SKILL.md (name, description, Markdown body with the steps, inputs, checks and sources, sha256), the instructions to run it. Each MCP link has a basis: 'derived' (TF-IDF cosine, needs >= 0.10), 'inherited' (the agent is the checker on the skill named in 'via' and holds that skill's primary's servers so it can re-run the work; carries the primary's score. Links belong to the agent, so an agent shown in another role here may hold servers inherited as checker elsewhere) or 'declared' (set in the ontology spec, no score).",
    inputSchema: obj({ skill_id: STR }, ["skill_id"]), run: (g, a) => g.get_skill(a as never) },
  { name: "get_agent", title: "Get agent", description: "One agent: the topics and skills it serves (with role) and its MCP links. Each MCP link has a basis: 'derived' (TF-IDF cosine, needs >= 0.10), 'inherited' (the agent is the checker on the skill named in 'via' and holds that skill's primary's servers so it can re-run the work; carries the primary's score. Links belong to the agent, so an agent shown in another role here may hold servers inherited as checker elsewhere) or 'declared' (set in the ontology spec, no score).",
    inputSchema: obj({ agent_key: STR }, ["agent_key"]), run: (g, a) => g.get_agent(a as never) },
  { name: "get_mcp_server", title: "Get MCP server", description: "One MCP server row (directory listing, not an installed connector), the agents linked to it, and the topics that list it.",
    inputSchema: obj({ mcp_id: STR }, ["mcp_id"]), run: (g, a) => g.get_mcp_server(a as never) },
  { name: "search", title: "Search", description: "Keyword search over concepts and skills; each hit carries its domain/topic/concept path. Optional domain filter.",
    inputSchema: obj({ query: STR, limit: INT, domain: DOM, use_priority: PRIO, ...DENSE_ARGS }, ["query"]), run: (g, a) => g.search(a as never) },
  { name: "route_task", title: "Route task", description: "Map a task to candidate paths domain -> topic -> concept -> skill -> agents -> MCP, by flat ranking (default) or by observer lens (mode: lens: topic -> concept -> skill -> the chosen skills' agents -> their gated MCP servers, with a drift record per node, per level and around the path). A path whose skill has SKILL.md instructions carries runnable: true; get_skill returns them. Candidates, not an authorization.",
    inputSchema: obj({ task: STR, limit: INT, domain: DOM, use_priority: PRIO,
      mode: { type: "string", enum: ["flat", "lens"], description: "flat (default): rank every skill against the task. lens: choose topics, then read concepts and skills from the chosen nodes, with signed support and the full observer chain" },
      domains: { type: "array", items: { type: "string" }, description: "lens mode: start the observer at these domains (superposed when more than one)" }, ...DENSE_ARGS }, ["task"]), run: (g, a) => g.route_task(a as never) },
  { name: "children", title: "Children", description: "Children one level down: domain (no parent), topic (parent=domain), concept (parent=topic), skill (parent=concept), agent (parent=skill), mcp (parent=agent).",
    inputSchema: obj({ level: { type: "string", enum: ["domain", "topic", "concept", "skill", "agent", "mcp"] }, parent_id: STR }, ["level"]), run: (g, a) => g.children(a as never) },
  { name: "nearest", title: "Nearest in the field", description: "Nearest nodes to any node, or to a piece of text, in the shared embedding field that all six levels (domain, topic, concept, skill, agent, MCP server) live in, optionally limited to one level. Returns scores and each node's field location.",
    inputSchema: obj({ node_id: STR, text: STR, level: { type: "string", enum: ["domain", "topic", "concept", "skill", "agent", "mcp"] }, limit: { type: "integer", minimum: 1, maximum: 50 } }, []), run: (g, a) => g.nearest(a as never) },
  { name: "trace", title: "Trace", description: "Full parent chain and links for any domain, topic, concept, skill, agent or MCP id.",
    inputSchema: obj({ node_id: STR }, ["node_id"]), run: (g, a) => g.trace(a as never) },
  { name: "er_block", title: "Duplicates: blocking",
    description: "First step of finding nodes this graph holds twice: puts the chosen kind of node (skill, concept, topic or MCP server) into blocks so only nodes in one block are compared. Keys: the node's own path (domain / topic / concept), identifiers (an MCP server's repository URL, a Claude docs page's URL, the normalized label) and rare shared label words, so duplicates filed under different topics still meet. Returns counts, candidate pairs, reduction ratio and blocks skipped as too large; show_keys lists the keys of named nodes. Read-only.",
    inputSchema: obj({ ...ER_SCOPE, show_keys: ARR("node ids whose keys to list", { type: "string" }) }), run: (g, a) => blockTool(g, a as never) },
  { name: "er_resolve", title: "Duplicates: find and group",
    description: "Finds nodes this graph holds twice and proposes one canonical node per group: blocking, Fellegi-Sunter pair scores with a per-field explanation (label words, description TF-IDF cosine, identifier, MCP tool names), SAME_AS links above the match threshold and a review queue below it, groups from chains of links under a size cap and never-merge pairs (a group held by one weak link is flagged), and a canonical node per group (runnable skill first, then most links, then lowest id) with every member's path. Human decisions come in as an append-only 'log' (link, never, revoke); the same graph and log give the same groups (state_digest). Proposals only: nothing in the graph changes.",
    inputSchema: obj(ER_RESOLVE_ARGS), run: (g, a) => erResolve(g, a as never) },
  { name: "er_unmerge", title: "Duplicates: split a wrong group",
    description: "Splits a duplicate group that er_resolve got wrong: appends never-merge events between the parts you name ('split' lists of node ids, or 'detach' node ids), revokes any human link that crosses the split, runs again and returns the group before and after, the appended events, the revokes that would undo them, and the new log. Read-only: the split lives in the log you keep.",
    inputSchema: obj({ ...ER_RESOLVE_ARGS, group: { type: "string", description: "group_id (D-...) of the group to split, or one of its node ids" },
      split: ARR("two or more lists of node ids; members not named join the last list", { type: "array", items: { type: "string" } }),
      detach: ARR("node ids to take out of their group", { type: "string" }), by: { type: "string", description: "who decided (written on the events)" }, reason: { type: "string" } }),
    run: (g, a) => erUnmerge(g, a as never) },
];
const TOOL_BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

function validateArgs(schema: Json, args: Json): string | null {
  const props = schema.properties as Record<string, Json>;
  for (const r of (schema.required as string[]) ?? []) if (args[r] === undefined || args[r] === null) return `missing required argument '${r}'`;
  for (const [k, v] of Object.entries(args)) {
    const p = props[k];
    if (!p) return `unknown argument '${k}'`;
    if (p.type === "string" && typeof v !== "string") return `'${k}' must be a string`;
    if (p.type === "integer" && !(Number.isInteger(v))) return `'${k}' must be an integer`;
    if (p.type === "boolean" && typeof v !== "boolean") return `'${k}' must be a boolean`;
    if (p.type === "number" && (typeof v !== "number" || !isFinite(v) || (p.minimum !== undefined && v < (p.minimum as number)) || (p.maximum !== undefined && v > (p.maximum as number)))) return `'${k}' must be a number${p.minimum !== undefined ? " in [" + p.minimum + ", " + p.maximum + "]" : ""}`;
    if (p.type === "object" && (typeof v !== "object" || v === null || Array.isArray(v))) return `'${k}' must be an object`;
    if (p.type === "array" && !Array.isArray(v)) return `'${k}' must be an array`;
    if (p.enum && !(p.enum as unknown[]).includes(v)) return `'${k}' must be one of ${(p.enum as string[]).join(", ")}`;
  }
  return null;
}

// ---------------------------------------------------------------- resources
const RESOURCES = [
  { uri: "ctxplane://snapshot", name: "snapshot", title: "SCW3 snapshot", mimeType: "application/json",
    description: "Counts, snapshot digest and topic ids of the served SCW3 harness set." },
  { uri: "ctxplane://ontology", name: "ontology", title: "Maxey0 Context Plane ontology spec", mimeType: "application/json",
    description: "Every structural decision the graph was built from (domains, merges, trims, id rules, MCP linking rule)." },
  ...["domain", "topic", "concept", "skill", "agent", "mcp"].map((lv) => ({
    uri: `ctxplane://level/${lv}`, name: `level-${lv}`, title: `All ${lv} nodes`, mimeType: "application/json",
    description: `Every ${lv} node (ids and labels only).` })),
];
const TEMPLATES = [
  { uriTemplate: "ctxplane://topic/{topic_id}", name: "topic-harness", title: "Full topic harness", mimeType: "application/json",
    description: "The complete human0.topic-harness/1 document for one topic." },
];
function readResource(graph: Graph, uri: string): unknown | undefined {
  if (uri === "ctxplane://snapshot") return graph.snapshot();
  if (uri === "ctxplane://ontology") return ontology;
  let m = /^ctxplane:\/\/level\/([a-z]+)$/.exec(uri);
  if (m) { try { return graph.level(m[1]); } catch { return undefined; } }
  m = /^ctxplane:\/\/topic\/([a-z0-9-]+)$/.exec(uri);
  if (m) { try { return graph.get_harness({ topic_id: m[1] }); } catch { return undefined; } }
  return undefined;
}

// ---------------------------------------------------------------- JSON-RPC
type Id = string | number | null;
interface Rpc { jsonrpc?: string; id?: Id; method?: string; params?: Json }
class RpcError { constructor(public code: number, public message: string, public http = 200, public data?: unknown) {} }

const META = (k: string) => `io.modelcontextprotocol/${k}`;

function capabilities() {
  return { tools: { listChanged: false }, resources: { listChanged: false, subscribe: false }, prompts: { listChanged: false } };
}

function dispatch(scope: string, method: string, p: Json, modern: boolean, legacyVersion: string, extra: Json = {}): Json {
  const graph = GRAPHS[scope];
  const cache = modern ? { ttlMs: LIST_TTL_MS, cacheScope: "public" } : {};
  switch (method) {
    case "server/discover":
      if (!modern) throw new RpcError(-32601, "server/discover is a 2026-07-28 method; legacy clients use initialize");
      return { supportedVersions: SUPPORTED, capabilities: capabilities(), instructions: instructions(scope), ...cache };
    case "initialize": {
      if (modern) throw new RpcError(-32601, "initialize is not part of 2026-07-28; send requests directly with _meta");
      const asked = String(p.protocolVersion ?? "");
      return { protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0], capabilities: capabilities(),
        serverInfo: SERVER_INFO, instructions: instructions(scope) };
    }
    case "ping":
      if (modern) throw new RpcError(-32601, "ping was removed in 2026-07-28");
      return {};
    case "tools/list":
      return { tools: TOOLS.map(({ name, title, description, inputSchema, _meta }) => ({ name, title, description, inputSchema, annotations: { ...RO, title }, ...(_meta ? { _meta } : {}) })), ...cache };
    case "tools/call": {
      const name = p.name;
      const t = typeof name === "string" ? TOOL_BY_NAME.get(name) : undefined;
      if (!t) throw new RpcError(-32602, `unknown tool '${String(name)}'`);
      const args = (p.arguments ?? {}) as Json;
      if (typeof args !== "object" || Array.isArray(args)) throw new RpcError(-32602, "arguments must be an object");
      const bad = validateArgs(t.inputSchema, args);
      if (bad) return { content: [{ type: "text", text: `invalid arguments: ${bad}` }], isError: true };
      try {
        const res = t.run(graph, { ...args, ...extra });
        return { content: [{ type: "text", text: JSON.stringify(res) }], structuredContent: res, isError: false };
      } catch (e) {
        if (e instanceof ToolError) return { content: [{ type: "text", text: e.message }], isError: true };
        throw e;
      }
    }
    case "prompts/list":
      return { prompts: [GENERATOR_PROMPT], ...cache };
    case "prompts/get": {
      if (p.name !== GENERATOR_PROMPT.name) throw new RpcError(-32602, `unknown prompt '${String(p.name)}'`);
      const a = (p.arguments ?? {}) as Record<string, string>;
      if (!a.topic) throw new RpcError(-32602, "missing required argument 'topic'");
      return { description: GENERATOR_PROMPT.description, messages: [{ role: "user", content: { type: "text", text: generatorText(graph, a) } }] };
    }
    case "resources/list":
      return { resources: [...RESOURCES, APP_RESOURCE], ...cache };
    case "resources/templates/list":
      return { resourceTemplates: TEMPLATES, ...cache };
    case "resources/read": {
      const uri = String(p.uri ?? "");
      if (uri === APP_URI) return { contents: appResourceContents(REQ_ORIGIN), ...cache };
      const v = readResource(graph, uri);
      // 2026-07-28 uses -32602 for not-found; legacy revisions used -32002
      if (v === undefined) throw new RpcError(modern ? -32602 : -32002, `resource not found: ${uri}`, 200, { uri });
      return { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(v) }], ...cache };
    }
    default:
      void legacyVersion;
      throw new RpcError(-32601, `method not found: ${method}`, modern ? 404 : 200);
  }
}

function decodeHeader(v: string | null): string | null {
  if (v === null) return null;
  const m = /^=\?base64\?(.*)\?=$/.exec(v);
  if (!m) return v;
  try { return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0))); } catch { return "\u0000invalid"; }
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...extra } });
const rpcErr = (id: Id, e: RpcError) =>
  json({ jsonrpc: "2.0", id, error: { code: e.code, message: e.message, ...(e.data !== undefined ? { data: e.data } : {}) } }, e.http);

interface Env extends DenseEnv { ALLOWED_ORIGINS?: string; ASSETS?: { fetch(req: Request): Promise<Response> } }

/** Prepare the dense signal for a route_task / search call: the index (built per graph digest, kept in KV) and the task's
 *  embedding. When the index is not built yet, one warm step runs in the background and the call is answered with TF-IDF. */
async function densePrep(env: Env, ctx: ExecutionContext | undefined, p: Json): Promise<Json> {
  const name = p.name, args = (p.arguments ?? {}) as Json;
  if ((name !== "route_task" && name !== "search") || typeof args !== "object" || args === null || Array.isArray(args)) return {};
  const text = String((name === "route_task" ? args.task : args.query) ?? "");
  if (args.dense === false || !text.trim()) return {};
  const beta = typeof args.dense_weight === "number" && isFinite(args.dense_weight) ? Math.max(0, Math.min(1, args.dense_weight)) : DENSE_DEFAULT.beta;
  if (beta === 0) return {};
  if (!env.AI || !env.DENSE) return { _dense_status: { available: false, reason: "no Workers AI / KV binding on this deployment" } };
  try {
    const idx = await loadIndex(env, FULL);
    if (!idx) {
      const w = warmStep(env, FULL).catch((e) => { console.error("dense warm step failed: " + String((e as Error).message ?? e)); return null; });
      if (ctx) ctx.waitUntil(w);
      return { _dense_status: { available: false, reason: "dense index for this graph is being built (one step per call); TF-IDF only until it is ready", status: "/dense" } };
    }
    const q = await embedTask(env, idx, text);
    const sig: DenseSignal = { beta, q, get: (k) => rowOf(idx, k), model: DENSE_MODEL };
    return { _dense: sig as unknown as Json, _dense_status: { available: true, model: DENSE_MODEL, beta } };
  } catch (e) {
    return { _dense_status: { available: false, reason: "dense signal failed: " + String((e as Error).message ?? e).slice(0, 160) } };
  }
}

async function handleMcp(req: Request, env: Env, scope: string, ctx?: ExecutionContext): Promise<Response> {
  REQ_ORIGIN = new URL(req.url).origin;
  // DNS-rebinding guard: an Origin header, when present, must be allow-listed.
  const origin = req.headers.get("origin");
  if (origin) {
    const allowed = (env.ALLOWED_ORIGINS ?? "https://claude.ai,https://claude.com").split(",").map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return json({ jsonrpc: "2.0", error: { code: -32600, message: `origin not allowed: ${origin}` } }, 403);
  }
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });

  let msg: Rpc;
  try { msg = (await req.json()) as Rpc; } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }, 400);
  }
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return json({ jsonrpc: "2.0", id: (msg as Rpc)?.id ?? null, error: { code: -32600, message: "invalid request" } }, 400);
  }
  const isNotification = !("id" in msg);
  if (isNotification) return new Response(null, { status: 202 });

  const id = msg.id as Id;
  const method = msg.method;
  const params = (msg.params ?? {}) as Json;
  const meta = (params._meta ?? {}) as Json;
  const bodyVersion = meta[META("protocolVersion")];
  const hdrVersion = req.headers.get("mcp-protocol-version");
  const modern = typeof bodyVersion === "string";

  try {
    if (modern) {
      if (!SUPPORTED.includes(bodyVersion) || LEGACY.includes(bodyVersion)) {
        // a legacy version string inside modern _meta is not a mode we serve
        throw new RpcError(-32022, "Unsupported protocol version", 400, { supported: SUPPORTED, requested: bodyVersion });
      }
      const mismatch = (h: string, got: string | null, want: string) =>
        new RpcError(-32020, got === null ? `Header mismatch: required header ${h} is missing`
          : `Header mismatch: ${h} header value '${got}' does not match body value '${want}'`, 400);
      if (hdrVersion !== bodyVersion) throw mismatch("MCP-Protocol-Version", hdrVersion, bodyVersion);
      const hm = req.headers.get("mcp-method");
      if (hm !== method) throw mismatch("Mcp-Method", hm, method);
      const nameField = method === "resources/read" ? params.uri : params.name;
      if (["tools/call", "resources/read", "prompts/get"].includes(method)) {
        const hn = decodeHeader(req.headers.get("mcp-name"));
        if (hn !== String(nameField ?? "")) throw mismatch("Mcp-Name", hn, String(nameField ?? ""));
      }
    } else if (hdrVersion === MODERN) {
      throw new RpcError(-32020, `Header mismatch: MCP-Protocol-Version is ${MODERN} but params._meta lacks ${META("protocolVersion")}`, 400);
    } else if (hdrVersion !== null && !LEGACY.includes(hdrVersion) && method !== "initialize") {
      throw new RpcError(-32022, "Unsupported protocol version", 400, { supported: SUPPORTED, requested: hdrVersion });
    }
    const extra = method === "tools/call" ? await densePrep(env, ctx, params) : {};
    const result = dispatch(scope, method, params, modern, hdrVersion ?? LEGACY[LEGACY.length - 1], extra);
    if (modern) {
      result.resultType = "complete";
      result._meta = { ...((result._meta as Json) ?? {}), [META("serverInfo")]: SERVER_INFO };
    }
    return json({ jsonrpc: "2.0", id, result });
  } catch (e) {
    if (e instanceof RpcError) return rpcErr(id, e);
    return rpcErr(id, new RpcError(-32603, "internal error", 500));
  }
}

export default {
  async fetch(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/mcp") return handleMcp(req, env, "all", ctx);
    // read-only routing for browser UIs (the graph app): POST {task, mode, domains, dense, dense_weight} -> route_task result
    if (url.pathname === "/route") {
      const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" };
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST, OPTIONS", ...cors } });
      let args: Json; try { args = (await req.json()) as Json; } catch { return json({ error: "body must be JSON" }, 400, cors); }
      const res = dispatch("all", "tools/call", { name: "route_task", arguments: args }, false, LEGACY[LEGACY.length - 1], await densePrep(env, ctx, { name: "route_task", arguments: args }));
      return json(res.isError ? { error: (res.content as { text: string }[])[0].text } : res.structuredContent, res.isError ? 400 : 200, cors);
    }
    // one node's embedding values for browser UIs: GET /embedding?key=s:dv-option-pricer (keys as in graph.json vectors)
    // -> the bge-m3 vector (1024 values, centred and normalised as used in routing) and its nearest nodes per level by
    // dense cosine. 404 for an unknown key; dense: null when the dense index is not available.
    if (url.pathname === "/embedding" && req.method === "GET") {
      const cors = { "access-control-allow-origin": "*" }, key = url.searchParams.get("key") ?? "";
      if (!FULL.similarity.vectors[key]) return json({ error: "unknown node key" }, 404, cors);
      const idx = env.AI && env.DENSE ? await loadIndex(env, FULL).catch(() => null) : null;
      if (!idx) return json({ key, model: DENSE_MODEL, dense: null, reason: env.DENSE ? "dense index not built yet" : "no Workers AI / KV binding" }, 200, cors);
      const v = rowOf(idx, key); if (!v) return json({ key, model: DENSE_MODEL, dense: null, reason: "node not in the dense index" }, 200, cors);
      const near: Record<string, [string, number][]> = {};
      for (const k of idx.keys) { if (k === key) continue; const lv = k[0], sc = ddot(v, rowOf(idx, k)!); const L = (near[lv] ??= []);
        if (L.length < 3 || sc > L[L.length - 1][1]) { L.push([k, Math.round(sc * 1e4) / 1e4]); L.sort((x, y) => y[1] - x[1]); if (L.length > 3) L.pop(); } }
      return json({ key, model: DENSE_MODEL, dims: v.length, centred: true, values: Array.from(v, (x) => Math.round(x * 1e5) / 1e5), nearest: near }, 200, { ...cors, "cache-control": "public, max-age=3600" });
    }
    // dense index status; POST /dense runs one warm step (idempotent: embeds only chunks that are missing)
    if (url.pathname === "/dense") {
      const cors = { "access-control-allow-origin": "*" };
      if (!env.AI || !env.DENSE) return json({ model: DENSE_MODEL, available: false, reason: "no Workers AI / KV binding" }, 200, cors);
      if (req.method === "POST") {
        try { return json({ model: DENSE_MODEL, digest: FULL.snapshot_digest, ...(await warmStep(env, FULL)) }, 200, cors); }
        catch (e) { const error = String((e as Error).message ?? e).slice(0, 300); console.error("dense warm step failed: " + error);
          return json({ model: DENSE_MODEL, digest: FULL.snapshot_digest, ready: false, error }, 500, cors); }
      }
      const ready = !!(await loadIndex(env, FULL));
      return json({ model: DENSE_MODEL, digest: FULL.snapshot_digest, ready, default_weight: DENSE_DEFAULT.beta, warm: "POST /dense runs one step" }, 200, cors);
    }
    const m = /^\/mcp\/([a-z0-9-]+)$/.exec(url.pathname);
    if (m) return GRAPHS[m[1]] && m[1] !== "all" ? handleMcp(req, env, m[1], ctx) : new Response("unknown MCP endpoint; use /mcp or /mcp/<domain>", { status: 404 });
    // read-only graph for browser UIs (the Human0 app): no MCP headers, any origin may read
    if (url.pathname === "/graph.json") {
      const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (req.method !== "GET") return new Response(null, { status: 405, headers: { allow: "GET, OPTIONS", ...cors } });
      return new Response(url.searchParams.get("index") === "1" ? GRAPH_JSON_INDEX : GRAPH_JSON, { headers: { "content-type": "application/json", "cache-control": "public, max-age=300", ...cors } });
    }
    if (url.pathname === "/app" || url.pathname === "/app/") {
      if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
      return new Response(appHtml(url.origin), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300",
        "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.anthropic.com; frame-ancestors *" } });
    }
    if (url.pathname === "/logo.png") return new Response(Uint8Array.from(atob(LOGO_PNG_B64), (c) => c.charCodeAt(0)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400", "cross-origin-resource-policy": "cross-origin" } });
    // the front page for browsers; the JSON server info for everything else (and ?format=json)
    if (url.pathname === "/" && req.method === "GET" && url.searchParams.get("format") !== "json" && (req.headers.get("accept") ?? "").includes("text/html")) {
      return new Response(landingHtml(url.origin, { domains: FULL.domains.length, topics: FULL.topics.length, concepts: FULL.concepts.length, skills: FULL.skills.length, agents: FULL.agents.length, mcp: FULL.mcp.length }, SERVER_INFO.version), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'" } });
    }
    if (url.pathname === "/" && req.method === "GET") {
      return json({ server: SERVER_INFO, supported_versions: SUPPORTED, graph_json: "/graph.json", app: "/app", mcp_app: APP_URI,
        endpoints: { "/mcp": "all domains", ...Object.fromEntries(SCOPES.map((d) => ["/mcp/" + d, d + " only"])) },
        ...GRAPHS.all.snapshot() });
    }
    // Human0 apps: single-file browser apps in server/public/apps/<slug>/ (Workers static assets; free, no Worker CPU for the app itself).
    // Space-at-Scale runs entirely in the visitor's browser; its optional Claude panel calls api.anthropic.com with the visitor's own key.
    if (/^\/(?:human0-apps\/|apps\/)?space-at-scale\/?$/i.test(url.pathname) && url.pathname !== "/apps/space-at-scale/")
      return Response.redirect(url.origin + "/apps/space-at-scale/" + url.search, 301);
    if (env.ASSETS && /^\/apps\/space-at-scale\/(?:privacy(?:\.html)?)?$/.test(url.pathname) && (req.method === "GET" || req.method === "HEAD")) {
      const r = await env.ASSETS.fetch(req);
      const h = new Headers(r.headers);
      h.set("content-security-policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.anthropic.com; frame-ancestors 'self'");
      h.set("referrer-policy", "no-referrer");
      return new Response(r.body, { status: r.status, headers: h });
    }
    // /docs and /research: static pages and files built by tools/site/build_site.py (server/public, Workers static assets)
    if (env.ASSETS && /^\/(docs|research)(\/|$)/.test(url.pathname) && (req.method === "GET" || req.method === "HEAD")) return env.ASSETS.fetch(req);
    return new Response("not found", { status: 404 });
  },
};
