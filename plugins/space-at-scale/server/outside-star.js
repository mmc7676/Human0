'use strict';
// The first kind of question: how much does a real star dim when a planet crosses in front of it?
const { crossing, day } = require('./crossing-core.js'), LAW = 'L9', NEEDED = { value: 'Brightness', star: 'Which star', time: 'When it was read', good: 'Is the reading good' };
const STAR = `MATCH (s:Star) WHERE toLower($star) IN [x IN [s.name] + coalesce(s.oec_names, []) + coalesce(s.aliases, []) + split(coalesce(s.catalog_ids, ''), ' · ') | toLower(x)]
RETURN s.id AS id, s.name AS name, s.oec_radius AS radius, EXISTS { (s)-[:ORBITS|IS_INSIDE|NESTED_IN]->{1,14}(:Space {id: $edge}) } AS inside,
[(p:Exoplanet)-[:ORBITS]->(s) | {id: p.id, name: p.name, radius: p.radius_rjup, orbits: [(p)-[:HAS_ORBIT]->(o:Orbit) | {id: o.id, period_d: o.period_d, a_au: o.a_au, i_deg: o.i_deg, transit_jd: o.time_of_transit_jd}]}] AS planets`;
const TABLE = `MATCH (:Star {id: $star})<-[k:IDENTIFIES]-(key:OutsideColumn)-[:IS_COLUMN_OF]->(t:OutsideTable)-[:IS_STORED_IN]->(d:OutsideDatabase) MATCH (c:OutsideColumn)-[:IS_COLUMN_OF]->(t) MATCH (c)-[:MEANS]->(m:Meaning)
RETURN t.id AS id, t.name AS name, t.first_jd AS first_jd, t.last_jd AS last_jd, t.source AS source, d.name AS database, d.engine AS engine, key.name AS key_column, k.key AS key, collect({id: c.id, name: c.name, means: m.name, unit: c.unit, add_to_get_jd: c.add_to_get_jd, good_value: c.good_value, may: EXISTS { (:AgentScw {id: $scw})-[:PERMITS_READING]->(c) }, who_may: [(w:AgentScw)-[:PERMITS_READING]->(c) | w.name]}) AS columns`;
const { names, allowed, list } = require('./outside-program.js'), round = (v, n) => (v === null || v === undefined ? null : +(+v).toFixed(n));

// The one query, from the names the graph gave. Counting, averaging and comparing only, so it runs the same on DuckDB, Snowflake, BigQuery and Databricks.
function crossingQuery(db, t, w) {
  const { q, table, p } = names(db, t.name, [t.value, t.star, t.time, t.good]), away = 'ABS(' + q(t.time) + ' - ' + p('middle') + ')';
  return { sql: `SELECT COUNT(CASE WHEN ${away} <= ${p('half')} THEN 1 END) AS "readings_during",
       AVG(CASE WHEN ${away} <= ${p('half')} THEN ${q(t.value)} END) AS "brightness_during",
       COUNT(CASE WHEN ${away} >= ${p('clear')} THEN 1 END) AS "readings_around",
       AVG(CASE WHEN ${away} >= ${p('clear')} THEN ${q(t.value)} END) AS "brightness_around",
       (SELECT COUNT(*) FROM ${table}) AS "rows_in_the_table"
FROM ${table}
WHERE ${q(t.star)} = ${p('star')} AND ${q(t.good)} = ${p('good')} AND ${q(t.value)} IS NOT NULL AND ${away} <= ${p('far')}`.replace(/AS "(\w+)"/g, (m, n) => 'AS ' + q(n)), params: { middle: w.middle, half: w.half, clear: w.clear, far: w.far, star: t.key, good: t.good_value } };
}
module.exports = {
  crossingQuery, LAW, about: ({ star, planet }) => ({ star, planet }),
  look: (run, agent) => 'Which table and column hold the brightness of ' + run.star + ', and may ' + agent + ' read them?',
  async permission(first, who, run) {
    const star = await first(STAR, { star: run.star, edge: who.edge }); if (!star) return { gap: 'The graph has no star called ' + run.star + '.' }; const t = await first(TABLE, { star: star.id, scw: who.scw }); if (!t) return { gap: 'The graph knows ' + star.name + ', and no outside table is linked to it.' };
    const a = allowed(who, t, NEEDED, { inside: star.inside, about: star.name }); return a.gap ? a : { ...a, star };
  },
  found(run, p) {
    const planet = p.star.planets.find((x) => x.name.toLowerCase() === String(run.planet).toLowerCase()); if (!planet) throw new Error('The graph has no planet called ' + run.planet + ' at ' + p.star.name + '. It has ' + (list(p.star.planets.map((x) => x.name)) || 'none') + '.'); const o = planet.orbits[0] || {};
    return { keep: { star: { id: p.star.id, name: p.star.name, radius: p.star.radius }, planet: { id: planet.id, name: planet.name, radius: planet.radius, orbit: o } }, view: { star_in_table: p.table.key_column + ' = ' + p.table.key, planet: planet.name, crosses_on: o.transit_jd ? day(o.transit_jd) : 'the graph has no crossing time' } };
  },
  app_asks: (run) => 'What is the date now, and how big a dip should ' + run.found.planet.name + ' make?', app_says: (x) => day(x.jd) + ', a dip of ' + round(x.dip_percent, 2) + '%',
  app(run, now) { const f = run.found, o = f.planet.orbit, c = crossing({ planet_radius_rjup: f.planet.radius, star_radius_rsun: f.star.radius, a_au: o.a_au, i_deg: o.i_deg, period_d: o.period_d }); return c.gap ? c : { jd: now(), ...c }; },
  ready(run) { if (!run.found.planet.orbit.transit_jd) throw new Error('The graph has no crossing time for ' + run.found.planet.name + ', so there is no moment to look at.'); },
  query(db, run, p, app) {
    const t = p.table, b = p.by, o = run.found.planet.orbit; if (!(o.transit_jd >= t.first_jd && o.transit_jd <= t.last_jd)) throw new Error('That crossing was on ' + day(o.transit_jd) + ', and the readings run from ' + day(t.first_jd) + ' to ' + day(t.last_jd) + '.');
    const h = 1 / 24, half = Math.max(app.hours_fully_in_front, app.hours_first_to_last_touch / 4) / 4 * h, clear = app.hours_first_to_last_touch * 0.75 * h, w = { middle: o.transit_jd - b.time.add_to_get_jd, half, clear, far: clear + 8 * h }; // the middle half of the crossing, against 8 hours on each side of it
    return crossingQuery(db, { name: t.name, value: b.value.name, star: b.star.name, time: b.time.name, good: b.good.name, key: Number(t.key), good_value: b.good.good_value }, w);
  },
  rows_ask: 'How bright was the star during the crossing, and in the hours around it?', rows_says: (x) => x.readings_during + ' readings during, ' + x.readings_around + ' around',
  answer(run, raw, app, p) {
    if (raw.readings_during < 20 || raw.readings_around < 20) throw new Error('Too few clean readings to say anything: ' + raw.readings_during + ' during the crossing and ' + raw.readings_around + ' around it.');
    return { app: { jd: app.jd, expected_dip_percent: round(app.dip_percent, 2), whole_planet_in_front: app.whole_planet_in_front, hours: round(app.hours_first_to_last_touch, 1) }, answer: { brightness_during: round(raw.brightness_during, 1), brightness_around: round(raw.brightness_around, 1), unit: p.by.value.unit, dip_percent: round((1 - raw.brightness_during / raw.brightness_around) * 100, 2), readings_during: raw.readings_during, readings_around: raw.readings_around, rows_in_the_table: raw.rows_in_the_table } };
  },
  view: (run, app, back) => ({ app: { now: day(app.jd), expected_dip_percent: run.app.expected_dip_percent, crossing_lasts_hours: run.app.hours, readings_are_years_old: round((app.jd - run.found.planet.orbit.transit_jd) / 365.25, 1) }, outside_database: { ...run.answer, crossing_on: day(run.found.planet.orbit.transit_jd), ...back } }),
  record(run) {
    const f = run.found, a = run.answer, e = run.app.expected_dip_percent; return { about: f.star.name, name: 'law ' + LAW + ' for ' + f.planet.name + ' in front of ' + f.star.name, laws: [LAW], places: [f.star.id, f.planet.id], read: [f.star.id, f.planet.id], says: a.dip_percent + '% dimmer during the crossing: ' + a.brightness_during + ' against ' + a.brightness_around + ' ' + a.unit + ', from ' + a.readings_during + ' and ' + a.readings_around + ' readings',
      question: { dip_percent: a.dip_percent }, evaluation: { measured_dip_percent: a.dip_percent, expected_dip_percent: e }, app_source: 'expected dip: the app, from sizes on the graph', app_read: 'the app: a dip of ' + e + '% expected' };
  },
};
