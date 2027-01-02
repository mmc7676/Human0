'use strict';
// Turns saved flights into rows for the outside database: where each craft was, what it had left, what its instruments showed, whom it asked.
//
// A flight's file holds the simulated world's number, the settings, and every decision with its dates. A flight from Claude Code also holds the
// craft's place, fuel and life after each decision, what the sensors showed before each one, and every question asked. It holds nothing in
// between. So the flight is flown again here by the app's own code, one decision further each time, and each time it must end where the file
// says it did. Only then are the half days in between filled in, from the paths and rates of that same code. What the app never works out stays empty.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const E = require('./flight-engine.js'), T = require('./outside-tables.js');
let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const STEP = 0.5, { AU_KM, LIGHT_S_PER_AU: LIGHT } = CONST.HOME_UNITS, same = (a, b, d) => Math.abs(a - b) <= d, copy = (x) => JSON.parse(JSON.stringify(x)), sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
const SAVED = `MATCH (m:SavedRecord:Mission) WHERE m.kind <> 'team' RETURN m.id AS id, m.goal AS goal, m.numbers_sha256 AS numbers, COLLECT { MATCH (e:SavedRecord:Event)-[:IS_IN_MISSION_SCW]->(m) WHERE e.id STARTS WITH 'event:' + substring(m.id, 8) + ':step-' RETURN [e.id, e.jd, e.ended_jd] ORDER BY e.jd, e.seq } AS steps ORDER BY m.finished_at`;
class Skip extends Error {}
const skip = (why) => { throw new Skip(why); };

// What the craft was doing, from the app's own list of stretches.
const PHASE = { wait: () => 'before launch', cruise: () => 'cruise', tour: () => 'capture', orbit: (s) => (s.doing === 'land' ? 'landing' : 'orbit'), hop: () => 'hop', landed: () => 'surface', melt: () => 'melt', ocean: () => 'ocean', done: () => 'ocean' };
const rate = (s, moon) => ({ wait: 0, cruise: E.GAME.cruise_wear, tour: E.HARSH[moon].tour_wear, orbit: E.GAME.orbit_wear })[s.id] ?? E.GAME.surface_wear; // life-days a day

// Where the craft is at a date, and where that comes from. pos: the app's planet positions.
function track(sim, pos) {
  const legs = sim.legs, curves = sim.curves.map((c) => (c.pts ? { from: 'computed arc', at: (f) => { const q = f * (c.pts.length - 1), i = Math.min(c.pts.length - 2, Math.floor(q)), k = q - i; return c.pts[i].map((x, j) => x + (c.pts[i + 1][j] - x) * k); } } : { from: 'straight line', at: (f) => c.a.map((x, j) => x + (c.b[j] - x) * f) }));
  const planet = (n, jd) => ({ p: pos(n, jd), from: 'planet', v: speed((t) => pos(n, t), jd, jd - 0.25, jd + 0.25) }), speed = (at, jd, a, b) => { const x = at(a), y = at(b); return Math.hypot(...x.map((v, i) => y[i] - v)) * AU_KM / ((b - a) * 86400); };
  return (jd, seg) => {
    if (seg.id === 'wait') return planet('Earth', jd); if (seg.id !== 'cruise') return planet(sim.planet, jd); const l = legs[seg.leg], c = curves[seg.leg], f = (t) => (t - l.depart_jd) / (l.arrive_jd - l.depart_jd); if (jd >= l.arrive_jd - 1e-9) return planet(sim.planet, jd);
    const on = (t) => c.at(Math.max(0, Math.min(1, f(t)))); return { p: on(jd), from: c.from, v: c.from === 'computed arc' ? speed(on, jd, Math.max(l.depart_jd, jd - 0.25), Math.min(l.arrive_jd, jd + 0.25)) : null };
  };
}

// ends[n]: the craft after n decisions, as the app gives it when the flight is flown again that far. rec[n]: what the file says about that moment, or null.
function telemetry(id, { sim, pos, ends, rec, decisions }) {
  const where = track(sim, pos), moon = sim.target, out = [], n6 = (x) => (x === null ? null : +x.toFixed(9));
  const put = (step, jd, seg, s) => { const w = where(jd, seg), earth = pos('Earth', jd); out.push({ FLIGHT: id, STEP: step, T_JD: jd, PHASE: PHASE[seg.id](seg), SITE: s.site, X_AU: n6(w.p[0]), Y_AU: n6(w.p[1]), Z_AU: n6(w.p[2]), POSITION_FROM: w.from, SPEED_KMS: w.v === null ? null : +w.v.toFixed(4), FUEL_KMS: +s.fuel.toFixed(6), LIFE_DAYS: +Math.max(0, s.life).toFixed(6), DEPTH_KM: s.depth === null ? null : +s.depth.toFixed(9), SIGNAL_MINUTES: +(Math.hypot(...w.p.map((v, i) => v - earth[i])) * LIGHT / 60).toFixed(6), BASIS: s.recorded ? 'recorded' : 'recomputed', SIMULATED: true }); };
  put(0, ends[0].jd, { id: 'wait' }, { ...ends[0], recorded: false });
  decisions.forEach((d, i) => {
    const n = i + 1, a = ends[i], b = ends[n], segs = sim.segs.filter((s) => s.t0 >= a.jd - 1e-9 && s.t1 <= b.jd + 1e-9 && s.t1 > s.t0); if (b.jd - a.jd < 1e-9) return; // a decision that took no time: the line before it stands for it
    if (!segs.length || !same(segs[0].t0, a.jd, 1e-9) || !same(segs[segs.length - 1].t1, b.jd, 1e-9) || segs.some((s, k) => k && !same(s.t0, segs[k - 1].t1, 1e-9))) throw new Error('Step ' + n + ' has a stretch of time the app does not explain.');
    const worn = (jd) => segs.reduce((q, s) => q + Math.max(0, Math.min(jd, s.t1) - s.t0) * rate(s, moon), 0), at_once = b.life > 0 ? a.life - worn(b.jd) - b.life : 0; // what a move cost in one blow, before its time began to run
    if (at_once < -1e-6 || (at_once > 1e-6 && d.action !== 'respond')) throw new Error('Step ' + n + ' wears the electronics in a way this program does not know.');
    const paid = d.action === 'launch' ? segs.find((s) => s.id === 'cruise').t0 : a.jd, dates = new Set(); for (let k = 1; a.jd + k * STEP < b.jd - 1e-6; k++) dates.add(a.jd + k * STEP);
    [...dates, b.jd].forEach((jd) => { const last = jd === b.jd, s = segs.find((x) => jd <= x.t1 + 1e-9) || segs[segs.length - 1]; put(n, jd, s, last ? { ...b, recorded: !!rec[n] } : { fuel: jd >= paid ? b.fuel : a.fuel, life: a.life - at_once - worn(jd), site: ['orbit', 'hop', 'wait', 'cruise', 'tour'].includes(s.id) ? null : b.site, depth: s.id === 'melt' ? E.depthAt(s.prof, jd) : ['landed', 'ocean', 'done'].includes(s.id) ? b.depth : null }); });
  });
  return out;
}

// New readings after a decision: what the sensors show now and did not show before it.
function readings(id, n, jd, was, now, d, film, recorded) {
  const out = [], put = (SENSOR, SITE, READING_NO, VALUE, UNIT, SAYS, T_JD = jd, r = recorded) => out.push({ FLIGHT: id, STEP: n, T_JD, SENSOR, SITE: SITE || null, READING_NO, VALUE, UNIT, SAYS, BASIS: r ? 'recorded' : 'recomputed', SIMULATED: true }), old = (s) => (was.sites || []).find((x) => x.site === s.site) || {};
  (now.sites || []).forEach((s) => { const o = old(s); (s.radar_readings_km || []).forEach((v, i) => { if (i >= (o.radar_readings_km || []).length) put('ice radar', s.site, i + 1, v, 'km of ice', null); }); if (s.terrain !== o.terrain && s.terrain !== 'not scanned') put('terrain camera', s.site, 1, null, null, s.terrain); });
  if (d.action === 'melt' && !d.refused && now.hole && now.hole.probe === 'melting' && now.stage !== 'mission over') put('probe sonar', now.hole.site, 0, now.hole.sonar_ocean_below_km, now.hole.sonar_ocean_below_km === null ? null : 'km to the ocean', now.hole.sonar_ocean_below_km === null ? 'no ocean within its range' : null);
  (now.ocean_tests || []).slice((was.ocean_tests || []).length - ((was.ocean_tests || []).some((t) => t.blank_test) ? 1 : 0)).forEach((t) => { if (t.blank_test) { if (!(was.ocean_tests || []).some((x) => x.blank_test)) put('blank test', now.hole && now.hole.site, 1, null, null, t.blank_test); } else put(t.instrument, now.hole && now.hole.site, t.run, t.signal ? 1 : 0, '1 is a signal, 0 is none', t.signal ? 'signal' : 'nothing detected'); });
  if (now.plume && d.action === 'sample_plume' && !d.refused) put('plume pass', null, 0, null, null, now.plume); const f = now.unexpected_find, g = was.unexpected_find || {}; if (f && f.what !== g.what) put('unexpected find', d.args && d.args.site, 1, null, null, f.what); if (f && f.result && f.result !== g.result) put('unexpected find', d.args && d.args.site, 2, null, null, f.result);
  if (film) film.frames.forEach((x, i) => put('eclipse camera', film.site, i + 1, +(x.covered * 100).toFixed(6), '% of the Sun covered', null, x.jd, film.recorded)); return out;
}

function rowsOf(id, { flight, sim, pos, ends, rec, decisions, films, calls }) {
  const s = sim.score(), S = sim.S, tel = telemetry(id, { sim, pos, ends, rec, decisions }), read = decisions.flatMap((d, i) => readings(id, i + 1, ends[i + 1].jd, ends[i].seen, ends[i + 1].seen, d, films[i + 1], !!(rec[i + 1] && rec[i + 1].seen))), count = {}; read.filter((r) => !r.READING_NO).forEach((r) => { const w = r.SENSOR + '|' + r.SITE; r.READING_NO = count[w] = (count[w] || 0) + 1; });
  const call = (calls || []).map((q, i) => ({ FLIGHT: id, CALL_NO: i + 1, ASKED_AT: q.at, STAGE: q.step || null, SOURCE: q.asked, QUESTION: q.question, STATUS: q.status, ANSWER: q.answer === undefined || q.answer === null ? null : typeof q.answer === 'string' ? q.answer : JSON.stringify(q.answer) }));
  const line = { FLIGHT: id, TEAM: flight.team ? 'mission:' + flight.team.id : null, CRAFT: flight.team ? flight.team.label : null, GOAL: flight.goal, MOON: sim.target, SITE: S.site || null, SEED: String(flight.seed), FLOWN_BY: flight.agent, PROGRAM: flight.program, STARTED_AT: flight.started_at, START_JD: ends[0].jd, END_JD: ends[ends.length - 1].jd, DECISIONS: decisions.length, REFUSED: decisions.filter((d) => d.refused).length, OCEAN_REACHED: !!s.ocean_reached, DEEPEST_KM: S.digs.length && sim.kind !== 'film-eclipse' ? +S.digs.reduce((m, d) => Math.max(m, d.depth), 0).toFixed(9) : null, PICTURES: sim.films.reduce((n, f) => n + f.frames.length, 0), PROBE_KW: sim.kind === 'film-eclipse' ? null : flight.probe_kw, FUEL_BUDGET_KMS: s.dv_budget_kms, FUEL_USED_KMS: +(S.used + S.lost).toFixed(6), LIFE_LEFT_DAYS: +S.lifeLeft.toFixed(6), TELEMETRY_ROWS: tel.length, READING_ROWS: read.length, CALL_ROWS: call.length, SIMULATED: true };
  line.LOADED_FROM = sha(JSON.stringify([line, tel, read, call])); return { id, name: flight.team ? flight.team.label + ' (' + sim.target + ')' : sim.target, flight: line, flight_telemetry: tel, flight_reading: read, flight_call: call };
}
const stateOf = (sim, budget) => ({ jd: sim.jd, fuel: budget - sim.S.used - sim.S.lost, life: sim.S.lifeLeft, site: sim.S.stage === 'earth' ? null : sim.S.site || null, depth: sim.S.dig && sim.S.dig.probe !== 'none' ? sim.S.dig.depth : null, seen: copy(sim.observe()), place: copy(sim.place()) });

// What the sensors show carries one line that no sensor gave: how far the planning of an unexpected find is, and that changes when Human0's yes comes in.
// A yes can come between two steps. Flown again, the approved topic is there from the start, so that line differs while the craft is the same.
// It is set aside here, and it is in no row. Every reading must still agree.
const sensors = (seen) => (seen && seen.unexpected_find ? { ...seen, unexpected_find: { ...seen.unexpected_find, planning: undefined } } : seen);
// A flight from Claude Code: missions/runs/<name>/run.json, sealed by the mission program.
function fromRun(engine, k, run) {
  const N = run.decisions.length, upTo = (n) => { const r = copy(run); r.decisions = r.decisions.slice(0, n); r.track = r.track.slice(0, n); return engine.again(k, r).sim; }; // again() itself stops when the craft is not where the file says it was after decision n
  const ends = [], rec = [], films = []; let sim; for (let n = 0; n <= N; n++) {
    sim = upTo(n); ends.push(stateOf(sim, run.opts.dv_budget_kms)); const d = run.decisions[n - 1]; if (d && !same(d.until, sim.jd, 1e-9)) skip('Step ' + n + ' ends on another date when it is flown again.');
    const next = run.decisions[n]; if (next && JSON.stringify(sensors(next.sensed)) !== JSON.stringify(sensors(ends[n].seen))) skip('Before step ' + (n + 1) + ' the sensors show something else when the flight is flown again.'); rec.push(n ? { seen: !!next } : null);
    if (d && d.action === 'film' && !d.refused) { const f = sim.films[sim.films.length - 1], file = run.recordings[sim.films.length - 1]; films[n] = { ...f, recorded: !!file && sha(JSON.stringify({ mission: run.id, simulated: true, ...copy(f) })) === file.sha256 }; }
  }
  return rowsOf('mission:' + run.id, { flight: { team: run.team, goal: run.goal, seed: run.opts.seed, probe_kw: run.opts.probe_kw || 10, agent: run.agent, program: run.version, started_at: run.created_at }, sim, pos: k.life.pos, ends, rec, decisions: run.decisions, films, calls: run.questions });
}
// A flight from the missions page: the file it was saved from. It holds no fuel, no life and no list of calls, so nothing in it counts as recorded.
function fromPage(k, f) {
  const N = f.decisions.length, ends = [], films = []; let sim; for (let n = 0; n <= N; n++) { sim = E.replayPage(k, { ...copy(f), decisions: copy(f.decisions.slice(0, n)), yeses: copy(f.yeses.filter((y) => y.after < n || (y.after === n && !y.deciding))) }).sim; ends.push(stateOf(sim, f.options.dv_budget_kms)); const d = f.decisions[n - 1]; if (d && !same(d.until, sim.jd, 1e-4)) skip('Step ' + n + ' ends on another date when it is flown again.'); }
  return rowsOf('mission:page-' + f.id, { flight: { goal: f.goal, seed: f.seed, probe_kw: f.options.probe_kw || 10, agent: 'Claude, one decision at a time, on the missions page', program: 'missions page', started_at: f.created_at }, sim, pos: k.life.pos, ends, rec: ends.map(() => null), decisions: f.decisions, films, calls: null });
}

// Every flight that is saved in Neo4j and has its file on this computer. Returns { flights, left_out: [{ id, why }], saved: every saved flight and its steps }.
async function collect({ read, secret, runs, pages }) {
  const saved = await read(SAVED, {}), out = { flights: [], left_out: [], saved }; if (!saved.length) return out; const engine = E.createEngine({ read, secret, runs }), files = new Map();
  for (const f of E.pageFiles(pages)) { try { const u = E.unpack(fs.readFileSync(f.file, 'utf8')); if (!u.problem) files.set('mission:page-' + u.flight.id, u); } catch (e) { /* not readable: not the one */ } }
  const o = await engine.open(), page_print = E.numbersOf(o.tables);
  for (const m of saved) { try {
    const name = m.id.replace(/^mission:/, ''), page = files.get(m.id), from_page = /^page-/.test(name), here = from_page ? page : fs.existsSync(path.join(runs, name, 'run.json')); if (!here) skip(from_page ? 'its file from the missions page is not in ' + pages : 'its folder is not in ' + runs);
    if (from_page && m.numbers !== page_print) skip('it was flown on other numbers than the graph holds now, so it can\'t be flown again');
    // A flight from Claude Code keeps a fingerprint that also changes with the order Neo4j answers in, so it says nothing here. fromRun() is the stricter test: every date, place, fuel, life and sensor in the file must come out again.
    const got = from_page ? (E.shape(page.flight, Date.now(), E.CAP), page.flight) : engine.load(name), steps = got.decisions; if (steps.length !== m.steps.length || steps.some((d, i) => !m.steps.some((e) => e[0] === 'event:' + name + ':step-' + d.n && same(e[1], d.jd, 1e-4) && same(e[2], d.until, 1e-4)))) skip('its file and its record in Neo4j do not have the same steps');
    const r = engine.use(o, (k) => (from_page ? fromPage(k, got) : fromRun(engine, k, got))); out.flights.push(r);
  } catch (e) { out.left_out.push({ id: m.id, why: e.message }); } }
  return out;
}
const values = (table, rows) => rows.map((r) => T.table(table).columns.map((c) => (r[c.name] === undefined ? null : r[c.name])));
module.exports = { collect, values, STEP };
