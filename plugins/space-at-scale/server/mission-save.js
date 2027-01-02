'use strict';
// Writes one finished mission into Neo4j, and nothing else. This file holds the only write in Space at Scale, and it is a single
// fixed statement: the caller hands over a record, never a query. It is not part of the public server (a test there looks for it).
//
//   A record is added, never changed: the statement only creates, and an id that is already there is left alone.
//   Every act has its agent, its two times, what the agent read, and its source, or nothing is written.
//   Every place and law it names must already be on the graph. One missing means nothing is written.
//   It needs Human0's yes for this exact record: the yes carries the record's own fingerprint.
const crypto = require('crypto'), { assertLink, LINKS } = require('./link-tenses.js'), { GraphError } = require('./graph-http.js');
const TYPES = ['FLEW', 'DECIDED', 'FILMED', 'EVALUATED', 'AIMED_AT', 'HAPPENS_AT', 'LEAVES', 'ENTERS', 'HAS_EVENT', 'BASED_ON', 'APPLIED_TO', 'IS_IN_MISSION_SCW', 'ORBITS'];
const KINDS = { mission: ['SavedRecord', 'Mission', 'MissionScw'], agent: ['SavedRecord', 'Place', 'Craft', 'Agent'], event: ['SavedRecord', 'Event'], evaluation: ['SavedRecord', 'Evaluation'] };
// The whole write. If a place or a law is missing, or the mission is there already, the first line gives no row and nothing is created.
const STATEMENT = `WITH $r AS r WHERE COUNT { (p:Place) WHERE p.id IN r.places AND NOT p:SavedRecord } = size(r.places) AND COUNT { (l:Law) WHERE l.id IN r.laws } = size(r.laws) AND NOT EXISTS { (:Mission {id: r.mission.id}) }
CREATE (m:SavedRecord:Mission:MissionScw) SET m = r.mission
CREATE (a:SavedRecord:Place:Craft:Agent) SET a = r.agent
WITH r CALL (r) { UNWIND r.events AS e CREATE (x:SavedRecord:Event) SET x = e RETURN count(x) AS events }
CALL (r) { UNWIND r.evaluations AS e CREATE (x:SavedRecord:Evaluation) SET x = e RETURN count(x) AS evaluations }
CALL (r) { UNWIND r.links AS l MATCH (f:SavedRecord {id: l.from}) OPTIONAL MATCH (p:Place {id: l.to}) OPTIONAL MATCH (w:Law {id: l.to}) OPTIONAL MATCH (s:SavedRecord {id: l.to}) WITH l, f, coalesce(p, w, s) AS t CREATE (f)-[x:$(l.type)]->(t) SET x = l.props RETURN count(x) AS links }
RETURN events, evaluations, links`;
const READ_BACK = 'MATCH (m:SavedRecord:Mission {id: $id}) RETURN m.record_sha256 AS sha, m.saved_at AS saved_at, COUNT { (:SavedRecord)-[:IS_IN_MISSION_SCW]->(m) } AS held, COUNT { (:Agent)-[:FLEW]->(m) } AS flew';

const plain = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (Array.isArray(v) && v.every((x) => ['string', 'number', 'boolean'].includes(typeof x)));
const sha = (r) => crypto.createHash('sha256').update(JSON.stringify({ mission: { ...r.mission, record_sha256: undefined, saved_at: undefined, approved_at: undefined, approved_how: undefined }, agent: r.agent, events: r.events, evaluations: r.evaluations, links: r.links })).digest('hex');

// Everything wrong with a record, in words. An empty list means it may be saved.
function problems(r, now = Date.now()) {
  const out = [], bad = (w) => { if (out.length < 40) out.push(w); }; if (!r || !r.mission || !r.agent || !Array.isArray(r.events) || !Array.isArray(r.evaluations) || !Array.isArray(r.links)) return ['The record is not whole.'];
  const labels = new Map(), add = (n, kind) => { if (!n || typeof n.id !== 'string' || !n.id) return bad('A part of the record has no id.'); if (labels.has(n.id)) return bad(n.id + ' is in the record twice.'); labels.set(n.id, KINDS[kind]); for (const k in n) { if (!/^[a-z][a-z0-9_]*$/i.test(k)) bad(n.id + ' has a field called ' + k + '.'); if (!plain(n[k])) bad(n.id + ' holds something in ' + k + ' that is not a plain value.'); } };
  add(r.mission, 'mission'); add(r.agent, 'agent'); r.events.forEach((e) => add(e, 'event')); r.evaluations.forEach((e) => add(e, 'evaluation'));
  if (!r.mission.goal) bad('The mission has no goal.'); if (r.mission.simulated !== true || r.agent.simulated !== true) bad('The record does not say that the flight was simulated.'); if (!r.mission.source) bad('The mission does not say where its numbers came from.'); if (!r.agent.name || !r.agent.decided_by) bad('The record does not say who flew it.');
  if (!Array.isArray(r.places) || !r.places.length) bad('The record names no place.'); if (!Array.isArray(r.laws) || !r.laws.length) bad('The record names no law.');
  const place = new Set(r.places || []), law = new Set(r.laws || []), of = (id) => labels.get(id) || (place.has(id) ? ['Place'] : law.has(id) ? ['Law'] : null), acts = new Map();
  for (const l of r.links) { if (!TYPES.includes(l.type) || !LINKS[l.type]) { bad('The save does not write links called ' + l.type + '.'); continue; } const f = labels.get(l.from), t = of(l.to); if (!f) { bad('A link starts at ' + l.from + ', which is not in the record.'); continue; } if (!t) { bad('A link goes to ' + l.to + ', which the record does not name.'); continue; } if (Object.values(l.props || {}).some((v) => !plain(v))) bad('A link from ' + l.from + ' holds something that is not a plain value.');
    try { assertLink(l.type, { id: l.from, labels: f }, { id: l.to, labels: t }, l.props || {}, now); } catch (e) { bad(e.message + '.'); } if (['DECIDED', 'FILMED', 'EVALUATED', 'FLEW'].includes(l.type)) acts.set(l.to, (acts.get(l.to) || 0) + 1); }
  const has = (from, type, to) => r.links.some((l) => l.type === type && (from === null || l.from === from) && (to === null || l.to === to));
  if (acts.get(r.mission.id) !== 1) bad('Nothing says which agent flew the mission.'); if (!has(r.mission.id, 'AIMED_AT', null)) bad('Nothing says where the mission went.'); if (!has(r.agent.id, 'ORBITS', null)) bad('Nothing says where the craft is.');
  for (const e of r.events) { if (e.type !== 'crossing' && acts.get(e.id) !== 1) bad('Nothing says which agent did ' + e.id + '.'); if (e.type === 'crossing' ? !(has(e.id, 'LEAVES', null) && has(e.id, 'ENTERS', null)) : !has(e.id, 'HAPPENS_AT', null)) bad('Nothing says where ' + e.id + ' happened.'); if (typeof e.jd !== 'number') bad(e.id + ' has no date in the simulation.'); if (!e.source) bad(e.id + ' does not say where it came from.'); if (!has(e.id, 'IS_IN_MISSION_SCW', r.mission.id)) bad(e.id + ' is not held in the mission\'s space.'); }
  for (const e of r.evaluations) { if (acts.get(e.id) !== 1 || !has(e.id, 'BASED_ON', null) || !has(e.id, 'APPLIED_TO', null) || !e.result) bad(e.id + ' is not joined to one agent, a law, a place and a result.'); if (!e.source) bad(e.id + ' does not say where it came from.'); }
  if (!has(r.agent.id, 'IS_IN_MISSION_SCW', r.mission.id)) bad('The craft is not held in the mission\'s space.'); return out;
}
// Fills in what the graph needs to put the record's links back after the map is loaded again, and the record's fingerprint.
function seal(r) { const s = { ...r, mission: { ...r.mission, links_json: JSON.stringify(r.links) } }; s.mission.record_sha256 = sha(s); return s; }

// cfg: from graph-http.js settings(). read: the reader, which cannot write.
function createSaver(cfg, read, { timeoutMs = 20000, fetch: f = (...a) => fetch(...a), clock = () => new Date().toISOString() } = {}) {
  async function look(id) { return (await read(READ_BACK, { id }))[0] || null; }
  // yes: { by: 'Human0', at, how, record_sha256 }, made by the program that asked him, for this record alone.
  async function save(record, yes) {
    const want = sha(record); if (record.mission.record_sha256 !== want) return { saved: false, wrote: 0, why: ['The record was changed after it was closed.'] };
    if (!yes || yes.by !== 'Human0' || yes.record_sha256 !== want || !yes.at) return { saved: false, wrote: 0, why: ['Human0 has not said yes to this record.'] };
    const wrong = problems(record); if (wrong.length) return { saved: false, wrote: 0, why: wrong };
    const there = await look(record.mission.id); if (there) return there.sha === want ? { saved: true, wrote: 0, already: true, saved_at: there.saved_at } : { saved: false, wrote: 0, why: ['Another record already has the id ' + record.mission.id + '. A saved record is never changed.'] };
    const r = { ...record, mission: { ...record.mission, saved_at: clock(), approved_at: yes.at, approved_how: yes.how } }; let res, body, broke = null;
    try { res = await f(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: cfg.auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ statement: STATEMENT, parameters: { r }, accessMode: 'WRITE' }) }); body = JSON.parse(await res.text()); } catch (e) { broke = e; }
    const err = !broke && body && Array.isArray(body.errors) && body.errors[0], rows = (!broke && !err && body && body.data && body.data.values) || [];
    if (err && !/ConstraintValidationFailed/.test(err.code || '')) throw new GraphError('query', 'Neo4j did not take the record (' + err.code + '). Nothing was written.');
    if (!broke && !err && !rows.length) { const now = await look(record.mission.id); if (now) return now.sha === want ? { saved: true, wrote: 0, already: true, saved_at: now.saved_at } : { saved: false, wrote: 0, why: ['Another record already has the id ' + record.mission.id + '. A saved record is never changed.'] }; } // another save of the same record got there first
    if (!broke && !err && !rows.length) return { saved: false, wrote: 0, why: ['A place or a law this record names is not on the graph. Nothing was written.'] };
    // The database's own word decides, above all when the line broke before it answered.
    const now = await look(record.mission.id); if (!now || now.sha !== want) throw new GraphError('unreachable', broke ? 'The line to Neo4j broke, and the record was not there when I looked. Save again: the same record can never be saved twice.' : 'Neo4j did not take the record. Nothing was written.');
    if (!broke && !err && (rows[0][0] !== record.events.length || rows[0][1] !== record.evaluations.length || rows[0][2] !== record.links.length)) throw new GraphError('query', 'Neo4j took only part of the record. Tell Claude: this must not happen.');
    return { saved: true, wrote: 2 + record.events.length + record.evaluations.length, links: record.links.length, saved_at: now.saved_at };
  }
  return { save, look };
}
module.exports = { createSaver, problems, seal, sha, STATEMENT, TYPES, KINDS };
