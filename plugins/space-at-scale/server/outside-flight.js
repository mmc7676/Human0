'use strict';
// The second kind of question: how fast did a probe go down through the ice in one decision of a saved flight, and does the law of melting explain it?
// The flight and its rows are simulated, and the record says so.
const { names, allowed, list, WHO } = require('./outside-program.js'), { day } = require('./crossing-core.js'), { GAME, meltRateMPerDay } = require('./flight-engine.js'), round = (v, n) => (v === null || v === undefined ? null : +(+v).toFixed(n));
const NEEDED = { value: 'Depth of the probe', flight: 'Which flight', time: 'Simulated date', life: 'Life left in the electronics' };
// Which saved decision is meant. Without a flight: the newest saved flight that melted. Without a step: its longest melt.
const DECISION = `MATCH (m:SavedRecord:Mission)<-[:IS_IN_MISSION_SCW]-(e:SavedRecord:Event {type: 'melt'}) WHERE m.kind <> 'team' AND ($flight IS NULL OR m.id = $flight OR m.id = 'mission:' + $flight) AND ($step IS NULL OR e.id ENDS WITH ':step-' + $step) AND e.refused IS NULL
MATCH (e)-[:HAPPENS_AT]->(p:Place) RETURN m.id AS mission, m.goal AS goal, e.id AS event, e.args AS args, e.jd AS from_jd, e.ended_jd AS to_jd, e.outcome AS outcome, p.id AS place, p.name AS site, EXISTS { (p)-[:ORBITS|IS_INSIDE|NESTED_IN]->{0,14}(:Space {id: $edge}) } AS inside,
[(v:Evaluation)-[:BASED_ON]->(l:Law) WHERE v.id STARTS WITH replace(split(e.id, ':step-')[0], 'event:', 'evaluation:') + ':' + split(e.id, ':step-')[1] + '-' | l.code] AS laws, [(p)-[:IS_INSIDE]->(b:Place) | b.id][0] AS moon ORDER BY EXISTS { (e)<-[:HOLDS_ROWS_FOR]-(:OutsideTable) } DESC, m.finished_at DESC, e.ended_jd - e.jd DESC LIMIT 1`;
const TABLE = `MATCH (e:SavedRecord:Event {id: $event})<-[h:HOLDS_ROWS_FOR]-(t:OutsideTable)-[:IS_STORED_IN]->(d:OutsideDatabase) MATCH (c:OutsideColumn)-[:IS_COLUMN_OF]->(t) MATCH (c)-[:MEANS]->(m:Meaning)
RETURN t.id AS id, t.name AS name, t.source AS source, d.name AS database, d.engine AS engine, h.flight AS flight, h.from_jd AS from_jd, h.to_jd AS to_jd, h.probe_kw AS probe_kw, collect({id: c.id, name: c.name, means: m.name, unit: c.unit, may: EXISTS { (:AgentScw {id: $scw})-[:PERMITS_READING]->(c) }, who_may: [(w:AgentScw)-[:PERMITS_READING]->(c) | w.name]}) AS columns`;

// One line for one decision. Each line of the table is set against the one before it, so a slow layer shows. The first line is where the decision
// began: it has none before it and counts for nothing itself, or a probe that began deep would seem to have fallen the whole way. LAG runs the same on DuckDB, Snowflake, BigQuery and Databricks.
function descentQuery(db, t) {
  const { q, table, p } = names(db, t.name, [t.value, t.flight, t.time, t.life]), before = (c) => 'LAG(' + q(c) + ') OVER (ORDER BY ' + q(t.time) + ')', as = (n) => ' AS ' + q(n);
  return `WITH pieces AS (
  SELECT ${q(t.time)}${as('at')}, ${q(t.value)}${as('deep')}, ${q(t.life)}${as('life')}, ${q(t.time)} - ${before(t.time)}${as('days')}, CASE WHEN ${before(t.time)} IS NULL THEN NULL ELSE (COALESCE(${q(t.value)}, 0) - COALESCE(${before(t.value)}, 0)) * 1000 END${as('meters')}
  FROM ${table}
  WHERE ${q(t.flight)} = ${p('flight')} AND ${q(t.time)} >= ${p('from_jd')} AND ${q(t.time)} <= ${p('to_jd')}
)
SELECT COUNT(*)${as('lines_read')}, SUM(${q('days')})${as('days')}, SUM(${q('meters')})${as('meters')}, MAX(${q('deep')})${as('depth_km')}, MAX(${q('life')}) - MIN(${q('life')})${as('life_days')},
       MAX(${q('meters')} / NULLIF(${q('days')}, 0))${as('fastest')}, MIN(${q('meters')} / NULLIF(${q('days')}, 0))${as('slowest')},
       SUM(CASE WHEN ${q('meters')} < ${p('slow')} * ${q('days')} THEN ${q('days')} ELSE 0 END)${as('slow_days')}, (SELECT COUNT(*) FROM ${table})${as('rows_in_the_table')}
FROM pieces`;
}
// All flights side by side: the end of each from its own line, the middle worked out from the telemetry.
function compareQuery(db, f, t) {
  const a = names(db, f.name, f.columns), b = names(db, t.name, t.columns), q = a.q, as = (n) => ' AS ' + q(n);
  return `WITH pieces AS (
  SELECT ${q('FLIGHT')}${as('flight')}, ${q('PHASE')}${as('phase')}, ${q('T_JD')} - LAG(${q('T_JD')}) OVER (PARTITION BY ${q('FLIGHT')} ORDER BY ${q('T_JD')})${as('days')} FROM ${b.table}
)
SELECT f.${q('FLIGHT')}${as('flight')}, f.${q('CRAFT')}${as('craft')}, f.${q('MOON')}${as('moon')}, f.${q('SEED')}${as('world')}, f.${q('DECISIONS')}${as('decisions')}, f.${q('REFUSED')}${as('refused')}, f.${q('OCEAN_REACHED')}${as('ocean')}, f.${q('DEEPEST_KM')}${as('deepest_km')}, f.${q('FUEL_USED_KMS')}${as('fuel_kms')}, f.${q('LIFE_LEFT_DAYS')}${as('life_left')}, f.${q('END_JD')} - f.${q('START_JD')}${as('days')},
       SUM(CASE WHEN t.${q('phase')} = 'cruise' THEN t.${q('days')} ELSE 0 END)${as('cruise_days')}, SUM(CASE WHEN t.${q('phase')} = 'melt' THEN t.${q('days')} ELSE 0 END)${as('melt_days')}, COUNT(*)${as('lines_read')}
FROM ${a.table} AS f JOIN pieces AS t ON t.${q('flight')} = f.${q('FLIGHT')}
GROUP BY f.${q('FLIGHT')}, f.${q('CRAFT')}, f.${q('MOON')}, f.${q('SEED')}, f.${q('DECISIONS')}, f.${q('REFUSED')}, f.${q('OCEAN_REACHED')}, f.${q('DEEPEST_KM')}, f.${q('FUEL_USED_KMS')}, f.${q('LIFE_LEFT_DAYS')}, f.${q('END_JD')} - f.${q('START_JD')}
ORDER BY f.${q('FLIGHT')}`;
}
// The compare question: the same permission, asked of the graph for both tables, then one query. Nothing is saved.
const TWO = `MATCH (t:OutsideTable)-[:IS_STORED_IN]->(d:OutsideDatabase) WHERE t.id IN ['outside-table:flight', 'outside-table:flight_telemetry'] MATCH (c:OutsideColumn)-[:IS_COLUMN_OF]->(t) MATCH (c)-[:MEANS]->(m:Meaning) RETURN t.id AS id, t.name AS name, d.name AS database, d.engine AS engine, collect({id: c.id, name: c.name, means: m.name, may: EXISTS { (:AgentScw {id: $scw})-[:PERMITS_READING]->(c) }, who_may: [(w:AgentScw)-[:PERMITS_READING]->(c) | w.name]}) AS columns`;
const EDGE = `MATCH (:OutsideColumn {id: 'outside-table:flight#FLIGHT'})-[:IDENTIFIES]->(:Mission)-[:AIMED_AT]->(p:Place) WHERE NOT EXISTS { (p)-[:ORBITS|IS_INSIDE|NESTED_IN]->{0,14}(:Space {id: $edge}) } RETURN DISTINCT p.name AS name ORDER BY name`; // where a flight in the table went, outside the SCW's edge
const LINE = ['Which flight', 'Which craft', 'Moon', 'Which simulated world', 'First simulated date', 'Last simulated date', 'Number of decisions', 'Number of refused moves', 'Was the ocean reached', 'Deepest hole', 'Fuel used', 'Life left at the end'], MIDDLE = ['Which flight', 'Simulated date', 'What the craft was doing'];
async function compare({ read, db, agent }) {
  const who = (await read(WHO, { agent }))[0]; if (!who) throw new Error('The graph has no agent ' + agent + ' with an SCW. Run setup.'); const two = await read(TWO, { scw: who.scw }), f = two.find((t) => t.id === 'outside-table:flight'), t = two.find((x) => x.id === 'outside-table:flight_telemetry'); if (!f || !t) throw new Error('The graph does not describe the flight tables yet. Run setup.');
  const out = (await read(EDGE, { edge: who.edge })).map((x) => x.name); for (const [x, need] of [[f, LINE], [t, MIDDLE]]) { const a = allowed(who, x, Object.fromEntries(need.map((m) => [m, m])), { inside: !out.length, about: 'A flight in it went to ' + list(out) + ', which' }); if (a.gap) throw new Error(a.gap); if (!a.allowed) return { refused: true, why: a.why }; }
  if (f.engine !== db.engine) throw new Error('The graph says the rows are in ' + f.engine + ', and this program is connected to ' + db.engine + '. Run setup with the database you want.'); return db.query(compareQuery(db, { name: f.name, columns: f.columns.map((c) => c.name) }, { name: t.name, columns: t.columns.map((c) => c.name) }), {});
}
const SALT = 0.45; // in salty ice the app's probe goes at 45% of the clean-ice speed (live-mission.js, melting)
const PROBE = { efficiency: 0.6, diameter_m: 0.2 }; // every craft's probe; its heat differs and stands on the graph
module.exports = {
  descentQuery, compareQuery, compare, about({ flight, step }) { const none = step === undefined || step === null || step === ''; if (!none && !/^[1-9]\d{0,3}$/.test(String(step))) throw new Error('A step is a whole number, such as 6.'); return { flight: flight || null, step: none ? null : String(step) }; },
  look: (run, agent) => 'Which table and columns hold the depth of the probe in ' + (run.flight || 'the newest flight that melted') + (run.step ? ', step ' + run.step : '') + ', and may ' + agent + ' read them?',
  async permission(first, who, run) {
    const e = await first(DECISION, { flight: run.flight, step: run.step, edge: who.edge }); if (!e) return { gap: 'The graph has no saved flight ' + (run.flight ? 'called ' + run.flight + ' ' : '') + 'with a melt' + (run.step ? ' at step ' + run.step : '') + '.' };
    const t = await first(TABLE, { event: e.event, scw: who.scw }); if (!t) return { gap: 'The graph knows that decision, and no outside table holds its rows. Run setup, so the flight is loaded.' }; if (!e.laws.length) return { gap: 'That decision rests on no law on the graph, so there is nothing to hold it against.' };
    const a = allowed(who, t, NEEDED, { inside: e.inside, about: e.site }); return a.gap ? a : { ...a, event: e };
  },
  found(run, p) {
    const e = p.event; let power; try { power = /high/i.test(String(JSON.parse(e.args).power)) ? 'high' : 'normal'; } catch (x) { power = /"power":"high/i.test(e.args) ? 'high' : 'normal'; }
    return { keep: { flight: e.mission, step: e.event.split(':step-')[1], event: e.event, site: e.site, place: e.place, moon: e.moon, laws: e.laws, power, probe_kw: p.table.probe_kw }, view: { flight: e.mission, decision: 'step ' + e.event.split(':step-')[1] + ': melt at ' + e.site + ', ' + power + ' power', rows_are: 'flight ' + p.table.flight + ', from ' + day(p.table.from_jd) + ' to ' + day(p.table.to_jd) + ' in the simulation', simulated: true, laws: e.laws } };
  },
  app_asks: (run) => 'How fast should this probe go down through clean ice at ' + run.found.power + ' power?', app_says: (x) => round(x.expected, 1) + ' meters a day',
  app: (run, now) => ({ jd: now(), expected: meltRateMPerDay(run.found.probe_kw, PROBE.efficiency, PROBE.diameter_m) * (run.found.power === 'high' ? GAME.boost : 1) }),
  ready() {},
  query(db, run, p, app) { const t = p.table, b = p.by, a = 1e-6; return { sql: descentQuery(db, { name: t.name, value: b.value.name, flight: b.flight.name, time: b.time.name, life: b.life.name }), params: { flight: t.flight, from_jd: t.from_jd - a, to_jd: t.to_jd + a, slow: app.expected * 0.9 } }; }, // a tenth of a second on each side, so a date that was rounded on the way still counts
  rows_ask: 'How did the probe go down during that decision?', rows_says: (x) => x.lines_read + ' lines, ' + round(x.meters, 0) + ' meters in ' + round(x.days, 1) + ' days',
  answer(run, raw, app) {
    if (!(raw.lines_read >= 2) || !(raw.days > 0)) throw new Error('The database holds too few lines for that decision: ' + raw.lines_read + '. Run setup again.');
    return { app: { jd: app.jd, expected_m_a_day: round(app.expected, 1), salty_m_a_day: round(app.expected * SALT, 1) }, answer: { meters: round(raw.meters, 1), days: round(raw.days, 2), m_a_day: round(raw.meters / raw.days, 1), fastest_m_a_day: round(raw.fastest, 1), slowest_m_a_day: round(raw.slowest, 1), slow_days: round(raw.slow_days, 1), depth_km: round(raw.depth_km, 3), life_days: round(raw.life_days, 1), lines_read: raw.lines_read, rows_in_the_table: raw.rows_in_the_table } };
  },
  view: (run, app, back) => ({ app: { law_of_melting_in_clean_ice_m_a_day: run.app.expected_m_a_day, in_salty_ice_m_a_day: run.app.salty_m_a_day, power: run.found.power }, outside_database: { ...run.answer, slow_days_means: 'days on which it went slower than 90% of the clean-ice speed', simulated: true, ...back } }),
  record(run) {
    const f = run.found, a = run.answer; return { about: f.flight + ', step ' + f.step, name: 'law ' + list(f.laws) + ' for the melt at ' + f.site, laws: f.laws, places: [f.place, f.moon].filter(Boolean), events: [f.event], read: [f.event, f.place], says: a.meters + ' meters down in ' + a.days + ' days, ' + a.m_a_day + ' a day; ' + a.slow_days + ' of those days were slow, from ' + a.lines_read + ' lines',
      question: { meters: a.meters, days: a.days, slow_days: a.slow_days, rows_are: 'simulated' }, evaluation: { measured_m_a_day: a.m_a_day, measured_fastest_m_a_day: a.fastest_m_a_day, expected_m_a_day: run.app.expected_m_a_day, expected_in_salty_ice_m_a_day: run.app.salty_m_a_day, rows_are: 'simulated' }, app_source: 'expected speed: the app, from the probe\'s heat and the ice', app_read: 'the app: ' + run.app.expected_m_a_day + ' meters a day expected in clean ice, ' + run.app.salty_m_a_day + ' in salty ice' };
  },
};
