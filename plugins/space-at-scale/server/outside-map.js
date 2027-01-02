'use strict';
// What the graph says about the outside tables: what each one is, what each column means, whose rows it holds, where it lives, and which agent's
// SCW may read which column. Not one reading is in here, and none goes to Neo4j.
const { LINKS, assertLink, asNodes } = require('./link-tenses.js'), T = require('./outside-tables.js');
const DB = 'outside-db:space-readings', TABLE = 'outside-table:tess_light_curve', col = (n, table = TABLE) => table + '#' + n, meaning = (n) => 'meaning:' + n, tableId = (n) => 'outside-table:' + n, NEW = ['IS_STORED_IN', 'IS_COLUMN_OF', 'MEANS', 'IDENTIFIES', 'HOLDS_ROWS_FOR', 'WORKS_IN', 'LIES_WITHIN', 'PERMITS_READING', 'ANSWERED_FROM', 'CONCLUDED_FROM', 'ASKS_ABOUT', 'ASKED'];
const FILE = 'hlsp_tess-data-alerts_tess_phot_00055652896-s01_tess_v1_lc.fits', SHA = '5405a7f644ed9b57bf8c21477e5af148a1e3b08b3fc4cc4f288326f5ed9d274a', STAR = 'star:toi-216', COLUMNS = T.TESS;
const AGENTS = [
  { id: 'agent:star-watcher', name: 'Star watcher', scw: 'agent-scw:star-watch', scw_name: 'Star watch', within: 'SCW4', reads: { tess_light_curve: ['TICID', 'TIME', 'PDCSAP_FLUX', 'QUALITY'] } },
  { id: 'agent:asteroid-scout', name: 'Asteroid scout', scw: 'agent-scw:asteroid-scouting', scw_name: 'Asteroid scouting', within: 'SCW6', reads: {} },
  { id: 'agent:flight-analyst', name: 'Flight analyst', scw: 'agent-scw:flight-review', scw_name: 'Flight review', within: 'SCW6', reads: { flight_telemetry: ['FLIGHT', 'T_JD', 'PHASE', 'LIFE_DAYS', 'DEPTH_KM'], flight: ['FLIGHT', 'TEAM', 'CRAFT', 'MOON', 'SEED', 'START_JD', 'END_JD', 'DECISIONS', 'REFUSED', 'OCEAN_REACHED', 'DEEPEST_KM', 'FUEL_USED_KMS', 'LIFE_LEFT_DAYS'] } },
];
// The two databases this program knows. name(t) is a table's name there, as it stands on the graph.
const DATABASES = {
  duckdb: { engine: 'DuckDB', where: 'a file next to the program on Human0\'s computer', name: (t) => t },
  snowflake: { engine: 'Snowflake', where: 'Human0\'s Snowflake account, database SPACE_AT_SCALE, schema READINGS', name: (t) => 'SPACE_AT_SCALE.READINGS.' + t.toUpperCase() },
};
// rows: how many lines each table holds. flights: [{ id, probe_kw, steps: [[event, from_jd, to_jd]] }], the saved missions whose rows are in the database.
function describe({ readings, first_jd, last_jd, apart_arcsec, database = DATABASES.duckdb, rows = {}, flights = [] }) {
  const nodes = [], links = [], add = (labels, p) => (nodes.push({ labels: ['SavedRecord', ...labels], props: { ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)), outside: true } }), p.id), link = (from, type, to, props = {}) => links.push({ from, type, to, props });
  add(['OutsideDatabase'], { id: DB, name: 'Space readings', engine: database.engine, where: database.where, holds: 'the rows. The graph holds none of them' });
  for (const k in T.MEANINGS) add(['Meaning'], { id: meaning(k), name: T.MEANINGS[k] });
  for (const t of T.TABLES) {
    const id = tableId(t.name), star = id === TABLE;
    add(['OutsideTable'], star ? { id, name: database.name(t.name), says: 'Brightness of one star every two minutes for 28 days, measured by NASA\'s TESS telescope in July and August 2018', holds: 'before a mission', rows_are: 'measured', readings, first_jd, last_jd, source: 'TESS Data Alerts, sector 1, NASA/MIT, at the Mikulski Archive for Space Telescopes', doi: '10.17909/t9-wx1n-aw08', url: 'https://archive.stsci.edu/prepds/tess-data-alerts/', license: 'CC BY 4.0, the archive\'s license for its science products', file: FILE, file_sha256: SHA }
      : { id, name: database.name(t.name), says: t.says, holds: t.holds, rows_are: t.name === 'flight_call' ? 'recorded' : 'simulated', readings: rows[t.name] || 0, source: t.name === 'flight_call' ? 'the flight files on Human0\'s computer: what the agents really asked' : 'simulated by Space at Scale: the flight files on Human0\'s computer, flown again by the app\'s own code' }); link(id, 'IS_STORED_IN', DB);
    for (const c of t.columns) { add(['OutsideColumn'], { id: col(c.name, id), name: c.name, type: database.engine === 'Snowflake' ? T.TYPES.snowflake[c.type] : c.type, unit: c.unit, says: c.says, add_to_get_jd: c.add_to_get_jd, good_value: c.good_value }); link(col(c.name, id), 'IS_COLUMN_OF', id); link(col(c.name, id), 'MEANS', meaning(c.means)); }
  }
  link(col('TICID'), 'IDENTIFIES', STAR, { key: '55652896', matched_by: 'the archive lists TIC 55652896 as TOI-216, and the two places in the sky are ' + apart_arcsec.toFixed(1) + ' arcseconds apart' });
  const mine = new Map(nodes.map((n) => [n.props.id, n.labels])), there = { [STAR]: ['Place', 'Star'], SCW0: ['Place', 'Space'], SCW4: ['Place', 'Space'], SCW6: ['Place', 'Space'] }, needs = Object.keys(there);
  // Each saved flight, and each decision in it, points at its own rows: by the flight's id and the dates the decision ran.
  for (const f of flights) { there[f.id] = ['SavedRecord', 'Mission', 'MissionScw']; T.FLIGHTS.forEach((t) => link(col('FLIGHT', tableId(t)), 'IDENTIFIES', f.id, { key: f.id, matched_by: 'the mission\'s own id' })); f.steps.forEach(([event, from_jd, to_jd]) => { there[event] = ['SavedRecord', 'Event']; link(tableId('flight_telemetry'), 'HOLDS_ROWS_FOR', event, { flight: f.id, from_jd, to_jd, ...(f.probe_kw ? { probe_kw: f.probe_kw } : {}) }); }); }
  for (const a of AGENTS) { add(['Agent'], { id: a.id, name: a.name, kind: 'agent' }); add(['AgentScw'], { id: a.scw, name: a.scw_name, rule: 'An agent in here reads only what PERMITS_READING names, and only about things inside its outer edge. Human0 decides both' }); link(a.id, 'WORKS_IN', a.scw); link(a.scw, 'LIES_WITHIN', a.within); for (const t in a.reads) a.reads[t].forEach((c) => link(a.scw, 'PERMITS_READING', col(c, tableId(t)))); }
  for (const t of asNodes().filter((x) => NEW.includes(x.name))) { add(['LinkType'], t); link(t.id, 'SCOPED_TO', 'SCW0'); }
  nodes.forEach((n) => mine.set(n.props.id, n.labels)); for (const l of links) assertLink(l.type, { id: l.from, labels: mine.get(l.from) }, { id: l.to, labels: mine.get(l.to) || there[l.to] || [] }, l.props);
  return { nodes, links, needs, flights: flights.map((f) => f.id) };
}
// Angle between two places in the sky, in arcseconds.
const apart = (a, b) => { const r = Math.PI / 180, s = Math.sin((b.dec - a.dec) * r / 2) ** 2 + Math.cos(a.dec * r) * Math.cos(b.dec * r) * Math.sin((b.ra - a.ra) * r / 2) ** 2; return 2 * Math.asin(Math.sqrt(s)) / r * 3600; };
module.exports = { describe, apart, COLUMNS, AGENTS, DATABASES, tableId, DB, TABLE, STAR, FILE, SHA, NEW, LINKS, col, meaning };
