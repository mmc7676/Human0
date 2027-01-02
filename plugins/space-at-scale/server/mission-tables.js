'use strict';
// What a mission reads from the space graph, as tables, and the parts of flying on them that need no server and no database. The server
// (mission-graph.js) and the missions page (app/graph-link.js) both use this file, so a law refuses the same move in both.
const TABLES = ['PL', 'PLL', 'KB', 'KBSETS', 'HALLEY_T', 'MO', 'MOE', 'GMP', 'TILT', 'POLE'];
const SHAPE = 1; // goes up when the tables change shape, so a page and a server from different versions notice
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), planetId = (n) => 'SCW7:' + slug(n), moonId = (p, m) => 'SCW8:' + slug(p) + '/' + slug(m);

// The laws each move rests on, and where they must hold. A move whose law does not hold there is refused.
const MOVES = {
  launch: { at: 'sun', laws: ['E1', 'E2', 'O13', 'C3'] }, fly: { at: 'sun', laws: ['E1', 'E2', 'O13', 'C3'] }, return: { at: 'sun', laws: ['E1', 'E2', 'O13', 'C3'] },
  capture: { at: 'planet', laws: ['E1', 'E2', 'O6', 'C3', 'F10'] }, land: { at: 'moon', laws: ['E1', 'C3', 'H5'] }, melt: { at: 'moon', laws: ['H4'] }, report: { at: 'sun', laws: ['P5', 'C5'] },
  film: { at: 'planet', laws: ['L9'] }, send_film: { at: 'sun', laws: ['P5', 'C5'] },
};
const CODES = [...new Set(Object.values(MOVES).flatMap((m) => m.laws))];

// Is this move allowed by the laws? null when it is; otherwise the refusal.
function lawBook(laws) {
  const idOf = { sun: () => 'SCW6', planet: (w) => planetId(w.planet), moon: (w) => moonId(w.planet, w.moon) }, name = { sun: () => 'the solar system', planet: (w) => 'the ' + w.planet + ' system', moon: (w) => w.moon };
  const short = (n) => (n.length > 70 ? n.split(': ')[0] : n); // a general law has no short name, only its text
  const of = (move) => (MOVES[move] ? MOVES[move].laws : []);
  return { of, at: (move, where) => (MOVES[move] ? idOf[MOVES[move].at](where) : null), verdict: (code, place) => laws[code].at[place] || { applies: false, why: 'it was not looked up there' }, check(move, where = {}) { const M = MOVES[move]; if (!M) return null; for (const c of M.laws) { const at = laws[c].at[idOf[M.at](where)]; if (!at) return { rule: 'law', law: c, reason: 'Law ' + c + ' (' + short(laws[c].name) + ') was not looked up at ' + name[M.at](where) + ', so this move is not allowed.' }; if (!at.applies) return { rule: 'law', law: c, reason: 'This move rests on law ' + c + ' (' + short(laws[c].name) + '), which does not hold in ' + name[M.at](where) + ': ' + at.why + '.' }; } return null; } };
}

// The moons a craft can land on: what the graph says of each, with the app's own costs of flying there. SYS: life-mission.js SYSTEMS.
function systemsOf(SYS, T) {
  return Object.fromEntries(Object.entries(SYS).map(([m, y]) => { const t = T[m]; return [m, { ...y, planet: t.planet, gm: t.gm, r_km: t.r_km, ocean: t.ocean, sites: t.sites.map((s) => [s.name, y.sites.find((q) => q[0] === s.name)[1], s.note]), positions: Object.fromEntries(t.sites.filter((s) => Number.isFinite(s.lat_deg)).map((s) => [s.name, { lat_deg: s.lat_deg, lon_west_deg: s.lon_west_deg, position_of: s.position_of, position_source: s.position_source }])) }]; }));
}

if (typeof module !== 'undefined') module.exports = { TABLES, SHAPE, MOVES, CODES, slug, planetId, moonId, lawBook, systemsOf };
