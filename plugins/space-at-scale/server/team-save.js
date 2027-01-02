'use strict';
// Writes one finished team mission into Neo4j, in one statement: every flight, the lead, the messages and their links, or nothing.
// The rules are those of mission-save.js. It only creates. It needs Human0's yes for this exact record. Every place and law it names
// must be on the graph already. It is not part of the public server.
//
// The other write here is for setup, started by Human0 in his own window: it says on the graph what a team's four link types mean. Those
// nodes carry the label SavedRecord, so loading the map again leaves them alone; setup puts their links back.
const { problems, sha, count } = require('./team-record.js'), { GraphError } = require('./graph-http.js'), { asNodes } = require('./link-tenses.js');
const LINK_NAMES = ['BELONGS_TO_TEAM', 'ASSIGNED', 'SENT', 'RECEIVED'];
const TEACH = `MATCH (top:Place {id: 'SCW0'}) UNWIND $types AS t CALL (top, t) { WITH top, t WHERE NOT EXISTS { MATCH (x:LinkType {name: t.name}) WHERE NOT x:SavedRecord } MERGE (n:SavedRecord {id: t.id}) SET n:LinkType, n = t MERGE (n)-[:SCOPED_TO]->(top) } RETURN count(*) AS n`;
const STATEMENT = `WITH $r AS r WHERE COUNT { (p:Place) WHERE p.id IN r.places AND NOT p:SavedRecord } = size(r.places) AND COUNT { (l:Law) WHERE l.id IN r.laws } = size(r.laws) AND COUNT { (m:Mission) WHERE m.id IN r.ids } = 0
CREATE (a:SavedRecord:Agent) SET a = r.lead
WITH r CALL (r) { UNWIND r.missions AS m CREATE (x:SavedRecord:Mission:MissionScw) SET x = m RETURN count(x) AS missions }
CALL (r) { UNWIND r.agents AS a CREATE (x:SavedRecord:Place:Craft:Agent) SET x = a RETURN count(x) AS agents }
CALL (r) { UNWIND r.events AS e CREATE (x:SavedRecord:Event) SET x = e RETURN count(x) AS events }
CALL (r) { UNWIND r.evaluations AS e CREATE (x:SavedRecord:Evaluation) SET x = e RETURN count(x) AS evaluations }
CALL (r) { UNWIND r.links AS l MATCH (f:SavedRecord {id: l.from}) OPTIONAL MATCH (p:Place {id: l.to}) OPTIONAL MATCH (w:Law {id: l.to}) OPTIONAL MATCH (s:SavedRecord {id: l.to}) WITH l, f, coalesce(p, w, s) AS t CREATE (f)-[x:$(l.type)]->(t) SET x = l.props RETURN count(x) AS links }
RETURN 1 + missions + agents + events + evaluations AS nodes, links`;
const READ_BACK = 'MATCH (m:SavedRecord:Mission {id: $id}) RETURN m.record_sha256 AS sha, m.saved_at AS saved_at, COUNT { (:Mission)-[:BELONGS_TO_TEAM]->(m) } AS flights';
const uniq = (a) => [...new Set(a)];

function createTeamSaver(cfg, read, { timeoutMs = 30000, fetch: f = (...a) => fetch(...a), clock = () => new Date().toISOString() } = {}) {
  const look = async (id) => (await read(READ_BACK, { id }))[0] || null, no = (...why) => ({ saved: false, wrote: 0, why });
  async function save(R, yes) {
    const want = sha(R); if (R.team.record_sha256 !== want) return no('The record was changed after it was closed.'); if (!yes || yes.by !== 'Human0' || yes.record_sha256 !== want || !yes.at) return no('Human0 has not said yes to this record.'); const wrong = problems(R); if (wrong.length) return no(...wrong);
    const id = R.team.id, taken = () => no('Another record already has the id ' + id + '. A saved record is never changed.'), there = await look(id); if (there) return there.sha === want ? { saved: true, wrote: 0, already: true, saved_at: there.saved_at } : taken();
    const stamp = { saved_at: clock(), approved_at: yes.at, approved_how: yes.how }, missions = [R.team, ...R.crafts.map((c) => c.mission)].map((m) => ({ ...m, ...stamp })), n = count(R);
    const r = { missions, ids: missions.map((m) => m.id), lead: R.lead, agents: R.crafts.map((c) => c.agent), events: R.crafts.flatMap((c) => c.events).concat(R.messages), evaluations: R.crafts.flatMap((c) => c.evaluations), links: R.crafts.flatMap((c) => c.links).concat(R.links), places: uniq(R.crafts.flatMap((c) => c.places).concat(R.places)), laws: uniq(R.crafts.flatMap((c) => c.laws)) };
    let body, broke = null; try { const res = await f(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: cfg.auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ statement: STATEMENT, parameters: { r }, accessMode: 'WRITE' }) }); body = JSON.parse(await res.text()); } catch (e) { broke = e; }
    const err = !broke && body && Array.isArray(body.errors) && body.errors[0], rows = (!broke && !err && body && body.data && body.data.values) || []; if (err && !/ConstraintValidationFailed/.test(err.code || '')) throw new GraphError('query', 'Neo4j did not take the record (' + err.code + '). Nothing was written.');
    const now = await look(id); // the database's own word decides, above all when the line broke before it answered
    if (now && now.sha !== want) return taken(); if (!now && !broke && !err) return no('A place or a law this record names is not on the graph, or one of its flights is saved already. Nothing was written.'); if (!now) throw new GraphError('unreachable', broke ? 'The line to Neo4j broke, and the record was not there when I looked. Save again: the same record can never be saved twice.' : 'Neo4j did not take the record. Nothing was written.');
    if (!broke && !err && !rows.length) return { saved: true, wrote: 0, already: true, saved_at: now.saved_at }; if (rows.length && (rows[0][0] !== n.nodes || rows[0][1] !== n.links)) throw new GraphError('query', 'Neo4j took only part of the record. Tell Claude: this must not happen.');
    return { saved: true, wrote: n.nodes, links: n.links, flights: now.flights, saved_at: now.saved_at };
  }
  async function teach() {
    const types = asNodes().filter((t) => LINK_NAMES.includes(t.name)).map((t) => Object.fromEntries(Object.entries({ ...t, for_teams: true }).filter(([, v]) => v !== undefined))); let body;
    try { const res = await f(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: cfg.auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ statement: TEACH, parameters: { types }, accessMode: 'WRITE' }) }); body = JSON.parse(await res.text()); } catch (e) { throw new GraphError('unreachable', 'The line to Neo4j broke. Run setup again: nothing is ever written twice.'); }
    if (body.errors && body.errors[0]) throw new GraphError('query', 'Neo4j refused the team links (' + body.errors[0].code + ').'); const n = (await read('MATCH (t:LinkType)-[:SCOPED_TO]->(:Place {id: "SCW0"}) WHERE t.name IN $names RETURN count(DISTINCT t.name) AS n', { names: LINK_NAMES }))[0].n; if (n !== LINK_NAMES.length) throw new Error('This database does not hold the Space at Scale map, so the team links could not be added.'); return n;
  }
  return { save, look, teach };
}
module.exports = { createTeamSaver, STATEMENT, TEACH, LINK_NAMES };
