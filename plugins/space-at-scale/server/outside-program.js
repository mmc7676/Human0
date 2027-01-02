'use strict';
// One question to an outside database, step by step. Each step is answered by the one source that owns it (mission-ask.js):
//   start    how is this done?                               the Context Server
//   find     what do the columns mean, who may read them?    the Neo4j graph
//   read     what is true now, what does physics expect?     the app
//            what do the rows come to?                       the outside database, which gives back one line and keeps the rows
//   decide   the agent says what the answer means
//   save     Human0's yes, then one record on the graph
// The agent never writes a query. It names a thing, the graph says where to look and whether it may, and the query is built from that.
// The permission is read from the graph again right before every query.
// What is asked about is a kind of its own: outside-star.js asks how much a star dims, outside-flight.js how fast a probe went down.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { source, createAsker } = require('./mission-ask.js'), { nowJD } = require('./crossing-core.js'), { seal, problems } = require('./outside-save.js');
const VERSION = '1.1.1', HOW = 'Answer a question from an outside database through a knowledge graph that says what its tables mean', ENOUGH = 0.25; // the score the Context Server's own answers are held to in the mission program
const WHO = 'MATCH (a:Agent {id: $agent})-[:WORKS_IN]->(w:AgentScw)-[:LIES_WITHIN]->(edge:Space) RETURN a.id AS id, a.name AS name, w.id AS scw, w.name AS scw_name, edge.id AS edge, edge.name AS edge_name';
const SAFE = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/, PART = /^[A-Za-z_][A-Za-z0-9_-]{0,127}$/; // a customer's table is project.dataset.table, and a project may hold a hyphen
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// Names from the graph, written the way the database wants them. A name that could carry a command is refused.
function names(db, t, columns) { for (const n of columns) if (!SAFE.test(n)) throw new Error('The graph holds a name no database could have: ' + n); if (!t.split('.').every((n) => PART.test(n))) throw new Error('The graph holds a table name no database could have: ' + t); return { q: (n) => db.quote(n), table: t.split('.').map((n) => db.quote(n)).join('.'), p: (n) => db.param(n) }; }
// The SCW's answer, the same for every kind. needed: { key: meaning }. inside: does the thing lie within the SCW's edge? about: its name.
function allowed(who, t, needed, { inside, about }) {
  const by = Object.fromEntries(Object.entries(needed).map(([k, m]) => [k, t.columns.find((c) => c.means === m)])), gone = Object.keys(by).filter((k) => !by[k]); if (gone.length) return { gap: 'The table ' + t.name + ' has no column that means ' + list(gone.map((k) => needed[k])) + '.' }; const closed = Object.values(by).filter((c) => !c.may), why = [];
  if (closed.length) why.push('its SCW, ' + who.scw_name + ', has no permission to read ' + list(closed.map((c) => c.name + ' (' + c.means.toLowerCase() + ')')) + ' in ' + t.name); if (!inside) why.push(about + ' lies outside that SCW\'s edge, which is the ' + who.edge_name); const may = list([...new Set(closed.flatMap((c) => c.who_may))]);
  return { who, table: t, by, allowed: !why.length, why: why.length ? who.name + ' was refused: ' + why.join('; and ') + '. ' + (closed.length ? 'Allowed to read it: ' + (may || 'nobody') + '. ' : '') + 'Only Human0 changes that, on the graph.' : null };
}

// kind: { about(args), permission(first, who, run), look(run), found(run, p), app(run, now), app_asks(run), app_says(x), ready(run, p, app), query(db, run, p, app), rows_ask, rows_says(x), answer(run, raw, app), view(run, app, raw), record(run) }
function createProgram({ kind = require('./outside-star.js'), read, writer, context, db, person, dir, agent, secret, decided_by = 'Claude, in Claude Code', now = nowJD, clock = () => new Date().toISOString() }) {
  const file = (id) => { if (!/^q-[0-9a-z-]{6,40}$/.test(id || '')) throw new Error('There is no question called ' + id + '.'); return path.join(dir, id + '.json'); }, mark = (run) => crypto.createHmac('sha256', secret).update(JSON.stringify({ ...run, seal: undefined })).digest('hex');
  const keep = (run) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(run.id), JSON.stringify({ ...run, seal: mark(run) }, null, 1)); return run; };
  function load(id) { const f = file(id); if (!fs.existsSync(f)) throw new Error('There is no question called ' + id + '.'); const run = JSON.parse(fs.readFileSync(f, 'utf8')); if (run.seal !== mark(run)) throw new Error('Something other than this program changed ' + id + '. It is not used.'); if (run.agent !== agent) throw new Error(id + ' was asked by another agent.'); return run; }
  const first = async (q, p) => (await read(q, p))[0] || null;
  const SOURCES = {
    how: async () => { const r = await context.route(HOW), p = r.paths[0]; if (!r.matched || !p || p.score < ENOUGH) return { gap: 'The Context Server has no skill that fits' + (p ? '; the nearest is ' + p.label + ', ' + p.score : '') + '.' }; const s = await context.skill(p.skill); return { skill: p.skill, label: s.label, says: s.desc, path: [p.domain, p.topic, p.concept, p.skill].join(' > '), score: p.score }; },
    space: (q) => q.look(), app: async (q) => q.work(), rows: async (q) => (await db.query(q.sql, q.params))[0],
  };
  const asker = (run) => createAsker(Object.entries(SOURCES).map(([m, f]) => source(m, f)), { first: run.log.length, clock, log: (r) => run.log.push(r) });
  const must = (r) => { if (r.status !== 'answered') throw new Error(r.why); return r.answer; };
  // Who the agent is, what it asks about, and whether its SCW lets it. Read from the graph every time, never remembered.
  async function permission(run) { const who = await first(WHO, { agent }); if (!who) throw new Error('The graph has no agent ' + agent + ' with an SCW. Run setup.'); return kind.permission(first, who, run); }

  async function start({ question, ...about }) {
    const run = { id: 'q-' + clock().replace(/\D/g, '').slice(0, 14) + '-' + crypto.randomBytes(2).toString('hex'), version: VERSION, question: String(question).slice(0, 500), ...kind.about(about), agent, decided_by, started_at: clock(), log: [], database_asked: 0 };
    const h = await asker(run).ask({ mark: 'how', ask: HOW, step: 'start' }, (a) => a.label + ' (' + a.score + ')'); if (h.status === 'unreachable') throw new Error(h.why + ' Nothing was asked.'); run.how = h.status === 'answered' ? h.answer : { gap: h.why }; keep(run);
    return { id: run.id, how: run.how, next: 'find' };
  }
  async function find(id) {
    const run = load(id), a = asker(run), p = must(await a.ask({ mark: 'space', ask: kind.look(run, agent), step: 'find', look: () => permission(run) }, (x) => (x.allowed ? x.table.name + '.' + x.by.value.name + ', allowed' : x.why)));
    if (!p.allowed) { run.refused = p.why; keep(run); return { refused: true, why: p.why, database_asked: run.database_asked }; }
    let f; try { f = kind.found(run, p); } catch (e) { keep(run); throw e; } const t = p.table; run.found = { who: p.who, ...f.keep, columns: Object.values(p.by).map((c) => ({ id: c.id, name: c.name, means: c.means, unit: c.unit })), table: { id: t.id, name: t.name, database: t.database, engine: t.engine, source: t.source } }; run.refused = null; keep(run);
    return { allowed: true, agent: p.who.name, scw: p.who.scw_name + ', inside the ' + p.who.edge_name, database: t.database + ' (' + t.engine + ')', table: t.name, columns: run.found.columns.map((c) => c.name + ' means ' + c.means.toLowerCase()), ...f.view, next: 'read' };
  }
  async function readRows(id) {
    const run = load(id), a = asker(run); if (!run.found) throw new Error(run.refused || 'Ask the graph first: find.');
    const app = must(await a.ask({ mark: 'app', ask: kind.app_asks(run), step: 'read', work: () => kind.app(run, now) }, kind.app_says)); kind.ready(run);
    // Asked again, right before the rows: a permission taken away a second ago counts.
    const p = must(await a.ask({ mark: 'space', ask: 'May ' + agent + ' still read it?', step: 'read', look: () => permission(run) }, (x) => (x.allowed ? 'yes' : x.why))); if (!p.allowed) { run.refused = p.why; run.found = null; keep(run); return { refused: true, why: p.why, database_asked: run.database_asked }; }
    if (p.table.engine !== db.engine) throw new Error('The graph says the rows are in ' + p.table.engine + ', and this program is connected to ' + db.engine + '. Run setup with the database you want.');
    const { sql, params } = kind.query(db, run, p, app), t0 = Date.now(); run.database_asked++; keep(run); const raw = must(await a.ask({ mark: 'rows', ask: kind.rows_ask, step: 'read', sql, params }, kind.rows_says));
    let got; try { got = kind.answer(run, raw, app, p); } catch (e) { keep(run); throw e; } run.app = got.app; run.query = { sql, params, ms: Date.now() - t0, at: clock() }; run.lines_back = 1; run.answer = got.answer; keep(run);
    return { ...kind.view(run, app, { lines_that_came_back: 1, query: sql, values: params }), next: 'decide: say what the answer means and why, in plain words' };
  }
  function decide(id, { decision, why }) {
    const run = load(id); if (!run.answer) throw new Error(run.refused || 'There is no answer from the database to decide on. Read it first.'); if (run.decision) throw new Error('This question has its decision. Ask a new one to decide again.'); if (!String(decision || '').trim() || !String(why || '').trim()) throw new Error('A decision needs its words and its reason.');
    run.decision = { words: String(decision).slice(0, 600), why: String(why).slice(0, 600), at: clock() }; run.record = record(run); keep(run); return { decision: run.decision.words, next: 'save: Human0 is asked first' };
  }
  function record(run) {
    const f = run.found, q = 'outside-question:' + run.id, e = 'evaluation:' + run.id, k = kind.record(run), jd = run.app.jd, laws = k.laws.map((l) => 'law:' + l);
    const question = { id: q, name: run.question, question: run.question, asked_by: f.who.name, decided_by: run.decided_by, about: k.about, database: f.table.database + ' (' + f.table.engine + ')', query: run.query.sql, query_values: JSON.stringify(run.query.params), answer: k.says, ...k.question, lines_back: 1, rows_in_the_table: run.answer.rows_in_the_table, asked_at: run.query.at, skill: run.how.skill || 'none: ' + run.how.gap, source: f.table.source };
    const evaluation = { id: e, name: k.name, result: run.decision.words, why: run.decision.why, ...k.evaluation, done_at: run.decision.at, source: 'readings: ' + f.table.source + '; ' + k.app_source };
    const links = [
      { from: run.agent, type: 'ASKED', to: q, props: { agentId: run.agent, done_at: run.query.at, jd, read: [...k.read, f.table.id, ...f.columns.map((c) => c.id)] } },
      ...f.columns.map((c) => ({ from: q, type: 'ANSWERED_FROM', to: c.id, props: {} })), ...(k.events || []).map((x) => ({ from: q, type: 'ASKS_ABOUT', to: x, props: {} })),
      { from: run.agent, type: 'EVALUATED', to: e, props: { agentId: run.agent, done_at: run.decision.at, jd, read: [q + ': ' + k.says, ...laws, k.app_read] } },
      { from: e, type: 'CONCLUDED_FROM', to: q, props: {} }, ...laws.map((l) => ({ from: e, type: 'BASED_ON', to: l, props: {} })), ...k.places.map((p) => ({ from: e, type: 'APPLIED_TO', to: p, props: {} })),
    ];
    return seal({ agent: run.agent, question, evaluation, links, places: k.places, laws, events: k.events || [], known: [run.agent, ...f.columns.map((c) => c.id), ...(k.events || [])] });
  }
  async function save(id) {
    const run = load(id); if (!run.record) throw new Error('There is nothing to save: the question has no decision yet.'); const there = await writer.look(run.record.question.id); if (there) return { saved: true, already: true, saved_at: there.saved_at }; const wrong = problems(run.record); if (wrong.length) throw new Error('The record is not whole: ' + wrong.join(' '));
    const r = run.record, a = await person({ title: 'Save this question in Neo4j?', message: ['Asked: ' + r.question.question, 'By: ' + r.question.asked_by + ', decided by ' + r.question.decided_by, 'Answer: ' + r.question.answer, 'Decision: ' + r.evaluation.result, 'It adds 2 records and ' + r.links.length + ' links to your live graph. No reading is copied. A saved record is never changed.'].join('\n'), choices: [{ id: 'yes', says: 'Yes, save it' }, { id: 'no', says: 'No, don\'t save it' }], by_hand: 'node run-outside.js yes ' + id });
    run.log.push({ n: run.log.length + 1, at: clock(), step: 'save', question: 'Save this question in Neo4j?', mark: 'human', asked: 'Human0', status: a.answer ? 'answered' : 'gap', answer: a.answer || a.none }); keep(run); if (a.answer !== 'yes') return { saved: false, why: a.answer === 'no' ? 'Human0 said no. Nothing was written.' : a.none + ' Nothing was written.' };
    return { ...(await writer.save(r, { by: 'Human0', at: clock(), how: a.how, record_sha256: r.question.record_sha256 })), id: r.question.id };
  }
  const log = (id) => { const run = load(id); return { question: run.question, agent: run.agent, database_asked: run.database_asked, asked: run.log.map((r) => r.n + '. ' + r.asked + ': ' + r.question + ' ' + r.answer) }; };
  return { start, find, read: readRows, decide, save, log, load, permission };
}
module.exports = { createProgram, VERSION, HOW, WHO, names, allowed, list };
