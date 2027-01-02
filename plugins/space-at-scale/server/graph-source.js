'use strict';
// Two places can answer the six nested-space tools: the tables in memory, and the Neo4j graph. This picks one and always says which.
//   memory   the tables this server loads (the only choice until Neo4j is set up)
//   neo4j    the graph, and an error if it can't answer
//   compare  both, and whether they agree
//   (none)   the graph when it is set up, memory when no database is set up. A graph that is set up and can't answer is an error:
//            memory never stands in for it. One exception, and the answer says so: this session changed the simulation (a comet, a clock
//            rate), which only memory knows about.
const { settings, connect, GraphError } = require('./graph-http.js'), { createGraphStore } = require('./graph-store.js');
const OLD_GRAPH = 'This Neo4j graph and this server do not match: the graph was loaded by an older version, before every link had its tense. Load it again with the package this server came in: node load.js --replace.';
const HALF_LOADED = 'This Neo4j graph is only partly loaded: a load was started and did not finish. Load it again: node load.js --replace.';
const SOURCES = ['memory', 'neo4j', 'compare'];
const clean = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
function firstDifference(a, b, at = '') { // key order does not count; list order does
  if (a === b) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDifference(a[k], b[k], at ? at + '.' + k : k); if (d) return d; } return null; }
  return { at: at || 'answer', memory: a === undefined ? 'nothing' : a, neo4j: b === undefined ? 'nothing' : b };
}
// env() returns the settings when a call arrives (a Worker gets them per request). changed() says why memory differs from the exported graph, or null.
function createSource({ env = () => ({}), changed = () => null, memory, run } = {}) {
  let made = null, key;
  function store() { const e = env() || {}, k = [e.NEO4J_URI, e.NEO4J_USERNAME, e.NEO4J_PASSWORD, e.NEO4J_DATABASE].join('\n'); if (made && key === k) return made; const cfg = run ? {} : settings(e); key = k; if (!cfg) return (made = { off: true }); const r = run || connect(cfg); return (made = { run: r, graph: createGraphStore(r) }); }
  // A graph loaded by an older version has the old link names, so every question about links would come back empty. Asked once per connection.
  // A load can be under way or have stopped halfway, and then an answer has holes nobody sees. load.js sets the mark last and takes it off first, so it is asked with every question.
  const VERSION = "RETURN COUNT { (t:LinkType) WHERE t.name IN ['HOLDS_IN', 'FILMED'] } AS tenses, EXISTS { (:LinkType {name: 'FILMED', load_finished: true}) } AS finished, COUNT { (n) } AS nodes, EXISTS { ()-[:HAS_EVENT|HAD_EVENT]->() } AS linked";
  async function sameVersion(s) { const r = (await s.run(VERSION))[0]; if (!r || r.tenses === undefined || r.finished === true) return; if (r.tenses < 2 && r.linked !== false) throw new GraphError('version', OLD_GRAPH); if (r.finished === false) throw new GraphError('half', HALF_LOADED); }
  const text = (o) => ({ type: 'text', text: JSON.stringify(o, null, 2) }), say = (s) => ({ type: 'text', text: s }), fail = (m) => ({ isError: true, content: [say(m)] });
  const NOT_SET = 'Neo4j is not connected to this server. Use source memory, or set NEO4J_URI, NEO4J_USERNAME and NEO4J_PASSWORD.';
  async function answer(tool, { source, ...args }) {
    const fromMemory = async () => clean(await memory[tool](args)); let s, broken = null; try { s = store(); } catch (e) { broken = e; s = {}; }
    const mem = async (why) => { try { const o = await fromMemory(); return { content: [text(o), ...(why ? [say('Source: memory. ' + why)] : [])], ...(why ? { _meta: { 'space-at-scale/source': 'memory' } } : {}) }; } catch (e) { return fail(String(e.message || e)); } };
    if (source === 'memory') return mem(s.off ? '' : 'You asked for it.');
    if (s.off) return source ? fail(NOT_SET) : mem('');
    if (!source) { const why = changed(); if (why) return mem(why); }
    let g, gErr = broken; if (!broken) try { const [, x] = await Promise.all([sameVersion(s), s.graph[tool](args)]); g = clean(x); } catch (e) { gErr = e; }
    const own = gErr && !(gErr instanceof GraphError); // the store's own refusal, such as an unknown id, is an answer
    if (source === 'compare') {
      if (gErr && !own) return fail('Nothing to compare: ' + gErr.message);
      let m, mErr; try { m = await fromMemory(); } catch (e) { mErr = String(e.message || e); } const d = firstDifference(mErr ? { refused: mErr } : m, own ? { refused: String(gErr.message) } : g);
      return { content: [text({ same: !d, ...(d ? { first_difference: d } : {}), tool, args, neo4j: own ? { refused: String(gErr.message) } : g, ...(d ? { memory: mErr ? { refused: mErr } : m } : {}) }), say(d ? 'Memory and Neo4j disagree at ' + d.at + '.' : 'Memory and Neo4j give the same answer.')] };
    }
    if (own) return fail(String(gErr.message));
    if (gErr) return fail(gErr.message);
    return { content: [text(g), say('Source: Neo4j.')], _meta: { 'space-at-scale/source': 'neo4j' } };
  }
  async function status() {
    const here = memory.counts(); let s; try { s = store(); } catch (e) { return { neo4j: { connected: false, why: e.message }, memory: here, answers_come_from: 'memory' }; }
    if (s.off) return { neo4j: { connected: false, why: NOT_SET }, memory: here, answers_come_from: 'memory' };
    try {
      const t0 = Date.now(), r = (await s.run('RETURN COUNT { (n) WHERE NOT n:SavedRecord } AS nodes, COUNT { (a)-[]->(b) WHERE NOT a:SavedRecord AND NOT b:SavedRecord } AS links, COUNT { (n:SavedRecord:Mission) } AS saved_missions, COUNT { (t:LinkType) WHERE t.name IN ["HOLDS_IN", "FILMED"] } AS tenses, EXISTS { (:LinkType {name: "FILMED", load_finished: true}) } AS finished, COUNT { (s:Space) } AS spaces, COUNT { (l:Law) } AS laws, COUNT { (:SolarSystemBody {name: $n}) } AS europas', { n: 'Europa' }))[0], ms = Date.now() - t0;
      const current = r.tenses !== undefined && r.tenses < 2 && r.links ? OLD_GRAPH : r.finished === false ? HALF_LOADED : null, same = !current && r.spaces === here.spaces && r.laws === here.laws, why = changed(); delete r.tenses; delete r.finished; return { neo4j: { connected: true, ...r, answered_in_ms: ms }, memory: here, same_spaces_and_laws: same, ...(same ? {} : { why_not: current || why || 'The graph was loaded from another version of the code. Load it again.' }), answers_come_from: why ? 'memory' : 'neo4j' };
    } catch (e) { return { neo4j: { connected: false, why: e instanceof GraphError ? e.message : 'The status query failed.' }, memory: here, answers_come_from: 'memory' }; }
  }
  return { answer, status, runner: store };
}
module.exports = { createSource, OLD_GRAPH, HALF_LOADED, SOURCES, firstDifference };
