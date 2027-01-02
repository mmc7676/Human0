'use strict';
// The writes of the outside-data add-on. Each is one fixed statement; a caller hands over a record, never a query.
//   describe   puts the description of the outside table on the graph. Setup only, started by Human0 in his own window
//   save       adds one answered question, only on Human0's yes for that exact record. It only creates
//   takeOut    removes what describe added, and nothing else
// Everything here carries the label SavedRecord, so load.js leaves it alone when the map is loaded again.
const crypto = require('crypto'), { assertLink, LINKS } = require('./link-tenses.js'), { GraphError } = require('./graph-http.js');
const LINK = 'UNWIND $links AS l MATCH (f:SavedRecord {id: l.from}) OPTIONAL MATCH (p:Place {id: l.to}) OPTIONAL MATCH (w:Law {id: l.to}) OPTIONAL MATCH (s:SavedRecord {id: l.to}) WITH l, f, coalesce(p, w, s) AS t WHERE t IS NOT NULL ';
const DESCRIBE = 'UNWIND $nodes AS n MERGE (x:SavedRecord {id: n.props.id}) SET x = n.props SET x:$(n.labels) RETURN count(x) AS nodes', JOIN = LINK + 'MERGE (f)-[x:$(l.type)]->(t) SET x = l.props RETURN count(x) AS links';
const BOTH = 'CALL () { ' + DESCRIBE + ' } CALL () { ' + JOIN + ' } RETURN [nodes, links] AS n'; // one write, so a setup that is stopped half way never leaves an SCW without its permissions
const THERE = `RETURN COLLECT { MATCH (c:OutsideColumn) RETURN c.id } AS columns, COLLECT { MATCH (w:AgentScw)-[:PERMITS_READING]->(c:OutsideColumn) RETURN w.id + '>' + c.id } AS may, COLLECT { MATCH (w:AgentScw) OPTIONAL MATCH (w)-[:LIES_WITHIN]->(e:Space) RETURN [w.id, e.id, w.edge] } AS scws`;
const AGAIN = LINK + 'AND NOT EXISTS { (f)-[x]->(t) WHERE type(x) = l.type } CREATE (f)-[x:$(l.type)]->(t) SET x = l.props RETURN count(x) AS n';
const SAVE = `WITH $r AS r WHERE COUNT { (p:Place) WHERE p.id IN r.places } = size(r.places) AND COUNT { (l:Law) WHERE l.id IN r.laws } = size(r.laws) AND COUNT { (s:SavedRecord) WHERE s.id IN r.known } = size(r.known) AND NOT EXISTS { (:SavedRecord {id: r.question.id}) }
CREATE (q:SavedRecord:OutsideQuestion) SET q = r.question
CREATE (e:SavedRecord:Evaluation) SET e = r.evaluation
WITH r CALL (r) { UNWIND r.links AS l MATCH (f:SavedRecord {id: l.from}) OPTIONAL MATCH (p:Place {id: l.to}) OPTIONAL MATCH (w:Law {id: l.to}) OPTIONAL MATCH (s:SavedRecord {id: l.to}) WITH l, f, coalesce(p, w, s) AS t CREATE (f)-[x:$(l.type)]->(t) SET x = l.props RETURN count(x) AS links }
RETURN links`;
// A flight whose rows are no longer in the database, or not in the one now in use, loses its pointers. The saved flight itself is not touched.
const TRIM = "MATCH (o:SavedRecord {outside: true})-[l:HOLDS_ROWS_FOR|IDENTIFIES]->(s:SavedRecord) WHERE NOT coalesce(l.flight, l.key) IN $flights DELETE l RETURN count(*) AS n";
const TAKE_OUT = 'MATCH (n:SavedRecord {outside: true}) DETACH DELETE n RETURN count(*) AS n';
const TYPES = ['ASKED', 'ANSWERED_FROM', 'CONCLUDED_FROM', 'EVALUATED', 'BASED_ON', 'APPLIED_TO'], SOME = [...TYPES, 'ASKS_ABOUT']; // SOME: allowed, and only a question about a flight has it
const bare = (r) => ({ question: { ...r.question, record_sha256: undefined, links_json: undefined, saved_at: undefined, approved_at: undefined, approved_how: undefined }, evaluation: r.evaluation, links: r.links }), sha = (r) => crypto.createHash('sha256').update(JSON.stringify(bare(r))).digest('hex');
const seal = (r) => { const s = { ...r, question: { ...r.question, links_json: JSON.stringify(r.links) } }; s.question.record_sha256 = sha(s); return s; };
// Everything wrong with a record, in words. Empty means it may be saved.
function problems(r, now = Date.now()) {
  const out = [], q = r.question || {}, e = r.evaluation || {}, kinds = { [q.id]: ['OutsideQuestion'], [e.id]: ['Evaluation'], [r.agent]: ['Agent'] }, to = (id) => kinds[id] || (r.places.includes(id) ? ['Place'] : r.laws.includes(id) ? ['Law'] : (r.events || []).includes(id) ? ['SavedRecord', 'Event'] : r.known.includes(id) ? ['OutsideColumn'] : []);
  for (const [k, o] of [['question', q], ['query', q], ['answer', q], ['asked_by', q], ['result', e], ['why', e], ['source', e]]) if (!o[k]) out.push('The record has no ' + k + '.'); for (const o of [q, e]) for (const k in o) if (!['string', 'number', 'boolean'].includes(typeof o[k]) && !(Array.isArray(o[k]) && o[k].every((x) => typeof x === 'string'))) out.push(k + ' is not a plain value.');
  for (const l of r.links) { if (!SOME.includes(l.type)) { out.push('This save does not write links called ' + l.type + '.'); continue; } try { assertLink(l.type, { id: l.from, labels: kinds[l.from] || [] }, { id: l.to, labels: to(l.to) }, l.props, now); } catch (x) { out.push(x.message + '.'); } }
  TYPES.filter((t) => !r.links.some((l) => l.type === t)).forEach((t) => out.push('Nothing says ' + LINKS[t].reads + '.')); return out;
}
function createWriter(cfg, read, { timeoutMs = 20000, fetch: f = (...a) => fetch(...a), clock = () => new Date().toISOString() } = {}) {
  async function write(statement, parameters) {
    let o; try { const res = await f(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: cfg.auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ statement, parameters, accessMode: 'WRITE' }) }); o = JSON.parse(await res.text()); } catch (e) { throw new GraphError('unreachable', 'The line to Neo4j broke, so I can\'t say whether it was written. Run the same command again: nothing is ever written twice.'); }
    if (o.errors && o.errors[0]) throw new GraphError('query', 'Neo4j refused the write (' + o.errors[0].code + '). Nothing was written.'); return (o.data.values[0] || [null])[0];
  }
  const look = async (id) => (await read('MATCH (q:OutsideQuestion {id: $id}) RETURN q.record_sha256 AS sha, q.saved_at AS saved_at', { id }))[0] || null;
  // What Human0 decided on the graph stays: a permission he took away is not given back, and an SCW's edge he moved is not moved back, unless he asks (reset).
  async function decided(d, reset) {
    const t = reset ? { columns: [], may: [], scws: [] } : (await read(THERE, {}))[0], had = new Map(t.scws.map(([id, edge, kept]) => [id, edge || kept])), col = new Set(t.columns), may = new Set(t.may); let away = 0; const moved = [];
    const links = d.links.flatMap((l) => { if (!had.has(l.from)) return [l]; if (l.type === 'LIES_WITHIN') { const to = had.get(l.from) || l.to; if (to !== l.to) moved.push(l.from); return [{ ...l, to }]; } if (l.type === 'PERMITS_READING' && col.has(l.to) && !may.has(l.from + '>' + l.to)) { away++; return []; } return [l]; });
    const edge = new Map(links.filter((l) => l.type === 'LIES_WITHIN').map((l) => [l.from, l.to])); return { links, away, moved: moved.length, nodes: d.nodes.map((n) => (edge.has(n.props.id) ? { ...n, props: { ...n.props, edge: edge.get(n.props.id) } } : n)) }; // edge: remembered on the SCW, because a fresh load of the map cuts that link
  }
  async function describe(d0, { reset = false } = {}) {
    const d = { ...d0, ...(await decided(d0, reset)) };
    const got = (await read('RETURN COUNT { (p:Place) WHERE p.id IN $ids } AS n', { ids: d.needs }))[0].n; if (got !== d.needs.length) throw new Error('This database does not hold the Space at Scale map, or holds an old one: ' + (d.needs.length - got) + ' of the ' + d.needs.length + ' places the table is about are missing.');
    await write(TRIM, { flights: d.flights || [] }); if (reset) await write('MATCH (:AgentScw {outside: true})-[l:LIES_WITHIN|PERMITS_READING]->() DELETE l RETURN count(*) AS n', {}); const [nodes, links] = await write(BOTH, { nodes: d.nodes, links: d.links }); if (nodes !== d.nodes.length || links !== d.links.length) throw new Error('Neo4j took ' + nodes + ' of ' + d.nodes.length + ' nodes and ' + links + ' of ' + d.links.length + ' links. Run setup again.');
    let back = 0, saved = 0; for (const q of await read('MATCH (q:OutsideQuestion) RETURN q.links_json AS links')) { saved++; back += await write(AGAIN, { links: JSON.parse(q.links) }) || 0; } return { nodes, links, saved, back, away: d.away, moved: d.moved }; // a fresh load of the map cuts the links from saved questions to it. They are put back from the record's own list
  }
  // yes: { by: 'Human0', at, how, record_sha256 }, made by the program that asked him, for this record alone.
  async function save(record, yes) {
    const want = sha(record), no = (why) => ({ saved: false, why }); if (record.question.record_sha256 !== want) return no(['The record was changed after it was closed.']); if (!yes || yes.by !== 'Human0' || yes.record_sha256 !== want || !yes.at) return no(['Human0 has not said yes to this record.']);
    const wrong = problems(record); if (wrong.length) return no(wrong); const same = (n) => (n.sha === want ? { saved: true, already: true, saved_at: n.saved_at } : no(['Another record already has this id. A saved record is never changed.'])), there = await look(record.question.id); if (there) return same(there);
    let links; try { links = await write(SAVE, { r: { ...record, question: { ...record.question, saved_at: clock(), approved_at: yes.at, approved_how: yes.how } } }); } catch (e) { const now = await look(record.question.id); if (now) return same(now); throw e; }
    if (links === null) return no(['Something this record names is not on the graph. Nothing was written.']); if (links !== record.links.length) throw new GraphError('query', 'Neo4j took only part of the record. Tell Claude: this must not happen.'); return { saved: true, nodes: 2, links };
  }
  async function takeOut() { const n = (await read('RETURN COUNT { (:OutsideQuestion) } AS n'))[0].n; if (n) throw new Error(n + ' saved question' + (n > 1 ? 's rest' : ' rests') + ' on this description, and a saved record is never removed by a program. Nothing was changed.'); return write(TAKE_OUT, {}); }
  return { describe, save, look, takeOut };
}
module.exports = { createWriter, problems, seal, sha, SAVE, TYPES };
