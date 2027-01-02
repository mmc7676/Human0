'use strict';
// Missions on the space graph. Before a mission runs, this reads what it needs in one query: the places and what they orbit, the
// orbits, the landing sites, and the laws its moves rest on. Then the app does its math on those numbers.
//   neo4j    the graph, and an error if it can't answer
//   memory   the app's own tables
//   compare  the same mission on both, and whether every decision is the same
//   (none)   the graph when it is set up, and the app's own tables when no database is set up at all. A graph that is set up and
//            paused, unreachable or half loaded stops the mission and says why: memory never answers for it unless asked by name.
// A graph that answers and contradicts the app (Europa around Saturn) is an answer: the mission does not fly, on any default.
// Nothing here writes to the database.
const { GraphError } = require('./graph-http.js'), { SOURCES, OLD_GRAPH, HALF_LOADED, firstDifference } = require('./graph-source.js'), { LINKS } = require('./link-tenses.js'), { createEclipseWorld } = require('./eclipse-mission.js');
const { TABLES, SHAPE, MOVES, CODES, planetId, moonId, lawBook, systemsOf } = require('./mission-tables.js');

// ---- every link this file reads, by its name in the one list (link-tenses.js); a name that is not on the list stops the server at load ----
const link = (n) => { if (!LINKS[n]) throw new Error('mission-graph.js reads the link ' + n + ', which is not in link-tenses.js'); return n; };
const LINK = { orbits: link('ORBITS'), inside: link('IS_INSIDE'), nested: link('NESTED_IN'), orbit: link('HAS_ORBIT'), event: link('HAS_EVENT'), scope: link('SCOPED_TO'), holds: link('HOLDS_IN'), fails: link('DOES_NOT_HOLD_IN') };
const LAW_AT = `[(l)-[h:${LINK.holds}|${LINK.fails}]->(p:Space) WHERE p.id IN $places | {id: p.id, applies: type(h) = '${LINK.holds}', why: h.why}]`; // where a law holds, and where the graph says it does not
const SNAPSHOT = `RETURN
 COLLECT { MATCH (b:SolarSystemBody) RETURN {b: b{.id, .name, .kind, .idx, .color, .radius_km, .gm_km3_s2, .beltTag, .ocean, .moon_plane_tilt_deg, .north_pole_ra_deg, .north_pole_dec_deg},
   around: [(b)-[:${LINK.orbits}]->(p) | p.id], held: [(b)-[r:${LINK.inside}]->(p) WHERE r.region IS NULL | p.id], orbits: [(b)-[:${LINK.orbit}]->(o:Orbit) WHERE o.model <> 'catalog elements' | o{.*}]} } AS bodies,
 COLLECT { MATCH (s:Space) WHERE s.id IN $spaces RETURN {id: s.id, reach_km: s.reach_km, nested: [(s)-[:${LINK.nested}]->(p) | p.id], around: [(s)-[:${LINK.orbits}]->(p) | p.id], regions: [(s)-[r:${LINK.inside}]->(p) WHERE r.region | p.id]} } AS spaces,
 COLLECT { MATCH (s:Site)-[:${LINK.inside}]->(m:Moon) RETURN {moon: m.id, s: s{.id, .name, .idx, .note, .lat_deg, .lon_west_deg, .position_of, .position_source}} } AS sites,
 COLLECT { MATCH (l:Law) WHERE l.code IN $codes RETURN {code: l.code, name: coalesce(l.name, l.law), rule: l.rule, scope: [(l)-[:${LINK.scope}]->(s) | s.id], at: ${LAW_AT}} } AS laws,
 COUNT { (t:LinkType) WHERE t.name IN ['HOLDS_IN', 'FILMED'] } AS tenses,
 COLLECT { MATCH (:Comet {name: "Halley's Comet"})-[:${LINK.event}]->(e:Event {type: 'closest to the Sun'}) RETURN e.jd ORDER BY e.jd } AS halley,
 EXISTS { ()-[:${LINKS.IS_INSIDE.was}]->() } AS old_names,
 EXISTS { (:LinkType {name: 'FILMED', load_finished: true}) } AS finished`;
const SPACES = ['SCW0', 'SCW1', 'SCW2', 'SCW3', 'SCW4', 'SCW5', 'SCW6'];

const r9 = (v) => +v.toPrecision(9);
// What a number can be at all. A pull below zero would make every fuel check pass, so such a graph is not flown on.
const ABOVE_ZERO = new Set(['radius_km', 'gm_km3_s2', 'a_au', 'a_km', 'mean_motion_deg_per_day']), fits = (k, v) => (ABOVE_ZERO.has(k) ? v > 0 && v < 1e15 : k === 'e' ? v >= 0 && v < 1 : k === 'period_d' ? v !== 0 : Math.abs(v) < 1e12);
const EPOCH = 2451545; // the date the planets' and moons' orbit numbers are for; the app's math counts from it
const clone = (x) => JSON.parse(JSON.stringify(x)), num = (v) => typeof v === 'number' && Number.isFinite(v);
const list = (a, n = 3) => a.slice(0, n).join('; ') + (a.length > n ? '; and ' + (a.length - n) + ' more' : '');

// Said in every run, so nobody takes these for Neo4j's. The first two are checked against the graph, and a difference stops the mission.
const APP_ONLY = ['the pull of the Sun and of Earth', 'Earth at 1 AU as the start of the fuel math', 'the planets\' masses in the slow turning of orbits and in Lagrange points', 'our own Moon\'s position', 'rock class, density and grade of asteroids', 'ice guesses, capture costs, launch savings, faults, instruments, and whether life is there'];
// ---- the tables a mission runs on ----
function fill(into, from) { if (Array.isArray(into)) { into.length = 0; for (const x of from) into.push(x); } else { for (const k in into) delete into[k]; Object.assign(into, from); } }
let borrowed = false;
// Runs one piece of work with the app's tables swapped for others, and puts its own back whatever happens. The work must finish in one go:
// an await inside would let another request see these numbers, so a promise is refused.
function onTables(core, tables, work) {
  if (borrowed) throw new Error('The tables are already on loan to another mission.');
  const own = Object.fromEntries(TABLES.map((k) => [k, Array.isArray(core[k]) ? core[k].slice() : { ...core[k] }])); borrowed = true;
  try { TABLES.forEach((k) => fill(core[k], clone(tables[k]))); core.forgetWorkedOut(); const r = work(); if (r && typeof r.then === 'function') throw new Error('A mission must not wait for anything while it holds the tables.'); return r; }
  finally { TABLES.forEach((k) => fill(core[k], own[k])); core.forgetWorkedOut(); borrowed = false; }
}

// What the app itself holds, in the same shape.
function fromMemory({ core, systems, positions, universe, spaceGraph }) {
  const g = spaceGraph.createSpaceGraph(core), links = {}; for (const id of [...SPACES, 'SUN']) links[id] = g.linkOf(id).map((l) => l.to).sort(); core.PL.concat(core.KB).forEach((r) => (links[planetId(r[0])] = ['SUN'])); for (const p in core.MO) core.MO[p].forEach((m) => (links[moonId(p, m[0])] = [planetId(p)]));
  const sys = {}, laws = {}; for (const m in systems) { const y = systems[m]; sys[m] = { planet: y.planet, gm: y.gm, r_km: y.r_km, ocean: y.ocean, sites: y.sites.map(([name, , note]) => ({ name, note, ...(positions[name] || {}) })) }; }
  lawPlaces(systems).forEach((id) => universe.lawsFor(id).laws.forEach((l) => { if (CODES.includes(l.id)) { const x = (laws[l.id] = laws[l.id] || { name: universe.LAWSET.has(l.id) ? universe.LAWSET.view(l.id).name : l.law, at: {} }); x.at[id] = { applies: l.applies, ...(l.applies ? {} : { why: l.why }) }; } }));
  return { ...Object.fromEntries(TABLES.map((k) => [k, clone(core[k])])), systems: sys, laws, links, reach_au: r9(universe.nodes.get('SCW6').props.tidal_boundary_au) };
}
const lawPlaces = (systems) => [...new Set(['SCW6', ...Object.keys(systems).flatMap((m) => [planetId(systems[m].planet), moonId(systems[m].planet, m)])])];

// What Neo4j holds, checked. Anything the app knows and the graph lacks means the graph is half loaded. Anything the two state
// differently about who orbits whom stops the mission: the app's costs are for the place as the app knows it.
function fromRows(rows, own, { GM_SUN, core }) {
  const r = rows[0] || {}, gone = [], clash = [], extra = []; if (!['bodies', 'spaces', 'sites', 'laws', 'halley'].every((k) => Array.isArray(r[k]))) throw new GraphError('malformed', 'Neo4j sent an answer this server does not understand.');
  if (r.old_names || (r.tenses !== undefined && r.tenses < 2 && (r.bodies || []).length)) throw new GraphError('old', OLD_GRAPH);
  const by = new Map(), T = { PL: [], PLL: {}, KB: [], KBSETS: {}, HALLEY_T: r.halley, MO: {}, MOE: {}, GMP: {}, TILT: {}, POLE: {}, systems: {}, laws: {}, links: {} }; r.bodies.forEach((x) => by.set(x.b.id, x));
  const need = (what, o, keys) => { const none = keys.filter((k) => !num(o[k])), odd = keys.filter((k) => num(o[k]) && !fits(k, o[k])); if (none.length) gone.push(what + ' has no ' + none.join(', ')); odd.forEach((k) => gone.push(what + ' has an impossible ' + k + ' (' + o[k] + ')')); return !none.length && !odd.length; };
  const one = (id, name, want, got) => { T.links[id] = [...new Set(got)].sort(); const lost = want.filter((x) => !got.includes(x)); if (lost.length && got.every((x) => want.includes(x))) gone.push(name + ' has lost its link to ' + lost.map(label).join(' and ')); else if (JSON.stringify(T.links[id]) !== JSON.stringify(want)) clash.push('the graph says ' + name + ' belongs to ' + got.map(label).join(' and ') + ', the app says ' + want.map(label).join(' and ')); };
  const label = (id) => (by.get(id) && by.get(id).b.name) || id;
  const E6 = ['a_au', 'e', 'i_deg', 'mean_longitude_deg', 'lon_peri_deg', 'node_deg'], RATE = E6.map((k) => k + '_per_century'), pick = (o, ks) => ks.map((k) => o[k]);
  const main = (x) => { const m = x.orbits.filter((o) => o.extra === undefined || o.extra === null); return m.length === 1 ? m[0] : null; };
  const round = (w, around) => { if (around.length === 1 && around[0] === 'SUN') return true; extra.push(w.name + ' (it does not orbit the Sun, so the app cannot place it)'); return false; };
  // sun and spaces
  const sun = by.get('SUN'); if (!sun) gone.push('the Sun'); else { if (need('the Sun', sun.b, ['gm_km3_s2']) && Math.abs(sun.b.gm_km3_s2 / GM_SUN - 1) > 1e-9) clash.push('the graph gives the Sun a pull of ' + sun.b.gm_km3_s2 + ' km3/s2, the app\'s math uses ' + GM_SUN); one('SUN', 'the Sun', own.links.SUN, sun.held); }
  SPACES.forEach((id) => { const s = r.spaces.find((x) => x.id === id); if (!s) { gone.push('the space ' + id); return; } if (id === 'SCW0') { T.links[id] = []; return; } if (!s.nested.length || (id === 'SCW6' && !s.around.length)) { gone.push(id + ' has lost a link to what holds it'); return; } one(id, id, own.links[id], [...new Set([...s.nested, ...s.around]), ...s.regions.filter((p) => SPACES.includes(p))]); });
  { const s = r.spaces.find((x) => x.id === 'SCW6'); if (s && num(s.reach_km) && s.reach_km > 0) T.reach_au = r9(s.reach_km / 149597870.7); else gone.push('how far the solar system reaches'); } // no craft may fly past it
  // bodies: the app's order first, so ties fall the same way, then any the graph has on top
  const known = (kind, names, idOf) => { const ids = names.map(idOf), more = r.bodies.filter((x) => kind.includes(x.b.kind) && !ids.includes(x.b.id)).sort((a, b) => a.b.idx - b.b.idx).map((x) => x.b.id); return [...ids.map((id, i) => ({ id, name: names[i], must: true })), ...more.map((id) => ({ id, name: by.get(id).b.name, must: false }))]; };
  const take = (w, build) => { const x = by.get(w.id), n = gone.length; if (!x) { gone.push(w.name); return; } if (w.must && !x.b.name) { gone.push(w.id + ' has no name'); return; } if (w.must && x.b.name !== w.name) clash.push('the graph calls ' + w.id + ' "' + x.b.name + '", the app calls it ' + w.name); const o = main(x); if (!o) gone.push(w.name + ' has no orbit'); else build(x, o); if (!w.must && gone.length > n) extra.push(gone.splice(n).join(', ')); };
  const at2000 = (n, o) => { if (o.epochJd !== EPOCH) { clash.push('the graph dates the orbit numbers of ' + n + ' at ' + o.epochJd + ', the app\'s math counts from ' + EPOCH); } };
  known(['planet', 'dwarf planet'], own.PL.map((p) => p[0]), planetId).forEach((w) => take(w, (x, o) => {
    const { b } = x, l = x.orbits.find((q) => q.extra === 'long'), n = w.name; if (!l) { gone.push(n + ' has no long-span orbit'); return; }
    if (!need(n, b, ['radius_km']) || !need(n, o, [...E6, ...RATE, 'period_d']) || !need(n + ' (long span)', l, [...E6, ...RATE])) return; if (w.must && own.PLL[n][2] && !(Array.isArray(l.longitude_terms) && l.longitude_terms.every(num))) { gone.push(n + ' has no long-span longitude terms'); return; }
    if (w.must && own.GMP[n] !== undefined && !need(n, b, ['gm_km3_s2'])) return; if (n === 'Earth' && Math.abs(b.gm_km3_s2 / own.GMP.Earth - 1) > 1e-9) clash.push('the graph gives Earth a pull of ' + b.gm_km3_s2 + ' km3/s2, the app\'s math uses ' + own.GMP.Earth); if (n === 'Earth' && Math.abs(o.a_au - 1) > 0.01) clash.push('the graph puts Earth ' + o.a_au + ' AU from the Sun, the app\'s fuel math starts from 1 AU'); if (w.must) { at2000(n, o); at2000(n, l); } else if (!round(w, x.around)) return;
    T.PL.push([n, pick(o, E6), pick(o, RATE), b.color, b.radius_km]); T.PLL[n] = [pick(l, E6), pick(l, RATE), ...(l.longitude_terms ? [l.longitude_terms] : [])]; if (num(b.gm_km3_s2)) T.GMP[n] = b.gm_km3_s2; if (num(b.moon_plane_tilt_deg)) T.TILT[n] = b.moon_plane_tilt_deg; if (w.must) one(w.id, n, own.links[w.id], x.around);
  }));
  const SET = ['a_au', 'e', 'i_deg', 'node_deg', 'arg_peri_deg', 'mean_anomaly_deg', 'epochJd', 'mean_motion_deg_per_day'];
  known(['trans-Neptunian object', 'comet', 'main-belt asteroid', 'near-Earth asteroid'], own.KB.map((k) => k[0]), planetId).forEach((w) => take(w, (x, o) => {
    const { b } = x, n = w.name; if (!need(n, b, ['radius_km']) || !need(n, o, ['a_au', 'e', 'i_deg', 'node_deg', 'arg_peri_deg', 'epochJd'])) return; if (!num(o.mean_anomaly_deg) && !o.epoch_is_perihelion) { gone.push(n + ' has no mean anomaly'); return; }
    const sets = x.orbits.filter((q) => num(q.set)).sort((p, q) => p.set - q.set); if (w.must && sets.length !== (own.KBSETS[n] || []).length) { gone.push(n + ' has ' + sets.length + ' of ' + (own.KBSETS[n] || []).length + ' later orbits'); return; } if (!sets.every((q, i) => need(n + ' (later orbit)', q, i < sets.length - 1 ? [...SET, 'valid_to_jd'] : SET))) return;
    if (!w.must) { if (!round(w, x.around)) return; if (/asteroid/.test(b.kind) && !core.analogFor(n)) extra.push(n + ' (the app has no rock class for it, so mining missions pass it by)'); }
    T.KB.push([n, o.a_au, o.e, o.i_deg, o.node_deg, o.arg_peri_deg, num(o.mean_anomaly_deg) ? o.mean_anomaly_deg : null, o.epochJd, b.color, b.radius_km, ...(b.beltTag ? [b.beltTag] : [])]);
    if (sets.length) T.KBSETS[n] = sets.map((q) => ({ ...(num(q.valid_to_jd) ? { until: q.valid_to_jd } : {}), a: q.a_au, e: q.e, i: q.i_deg, O: q.node_deg, w: q.arg_peri_deg, M: q.mean_anomaly_deg, epoch: q.epochJd, n: q.mean_motion_deg_per_day })); if (w.must) one(w.id, n, own.links[w.id], x.around);
  }));
  Object.keys(own.MO).forEach((p) => (T.MO[p] = [])); const moons = Object.keys(own.MO).flatMap((p) => own.MO[p].map((m) => [p, m[0]])), host = new Map(moons.map(([p, m]) => [m, p]));
  known(['moon'], moons.map((m) => m[1]), (m) => moonId(host.get(m), m)).forEach((w) => take(w, (x, o) => {
    const { b } = x, n = w.name, p = w.must ? host.get(n) : (by.get(x.around[0]) || { b: {} }).b.name; if (!need(n, b, ['radius_km']) || !need(n, o, ['a_km', 'period_d'])) return; if (w.must) one(w.id, n, own.links[w.id], x.around); else if (x.around.length !== 1 || !T.MO[p]) { gone.push(n + ' orbits nothing the app can fly to'); return; }
    if (w.must && n !== 'Moon') at2000(n, o); if (n !== 'Moon') { if (!need(n, o, ['e', 'arg_peri_deg', 'mean_anomaly_deg', 'i_deg', 'node_deg', 'plane_pole_ra_deg', 'plane_pole_dec_deg', 'start_turn_deg'])) return; for (const [k, i, word] of [['apsidal_precession_yr', 7, 'apsidal precession'], ['nodal_precession_yr', 8, 'nodal precession']]) if (w.must && own.MOE[n][i] && !num(o[k])) { gone.push(n + ' has no ' + word); return; }
      T.MOE[n] = [o.e, o.arg_peri_deg, o.mean_anomaly_deg, o.i_deg, o.node_deg, o.plane_pole_ra_deg, o.plane_pole_dec_deg, o.apsidal_precession_yr || 0, o.nodal_precession_yr || 0, o.start_turn_deg]; }
    T.MO[p].push([n, o.period_d, o.a_km, b.radius_km]);
  }));
  r.bodies.forEach(({ b }) => { if (num(b.north_pole_ra_deg) && num(b.north_pole_dec_deg)) T.POLE[b.name] = [b.north_pole_ra_deg, b.north_pole_dec_deg]; }); Object.keys(own.POLE).forEach((n) => { if (!T.POLE[n]) gone.push(n + ' has no north pole'); });
  if (r.halley.length !== own.HALLEY_T.length || !r.halley.every(num)) gone.push(r.halley.length + ' of ' + own.HALLEY_T.length + ' returns of Halley\'s Comet');
  // the moons a life mission can fly to: pull, size, ocean, landing sites
  for (const m in own.systems) { const y = own.systems[m], id = moonId(y.planet, m), x = by.get(id); if (!x || !need(m, x.b, ['gm_km3_s2', 'radius_km'])) continue; if (typeof x.b.ocean !== 'boolean') { gone.push(m + ' does not say whether it has an ocean'); continue; } if (x.b.ocean !== y.ocean) clash.push('the graph says ' + m + ' has ' + (x.b.ocean ? 'an' : 'no') + ' ocean, the app says it has ' + (y.ocean ? 'one' : 'none'));
    const here = r.sites.filter((s) => s.moon === id).map((s) => s.s), sites = [], more = []; y.sites.forEach((w) => { const s = here.find((q) => q.name === w.name); if (!s) { if (r.finished) extra.push('nothing at ' + w.name + ' on ' + m + ': the graph no longer has that landing site'); else gone.push('the landing site ' + w.name); return; } const some = s.lat_deg != null || s.lon_west_deg != null, placed = num(s.lat_deg) && num(s.lon_west_deg) && Math.abs(s.lat_deg) <= 90 && s.lon_west_deg >= 0 && s.lon_west_deg <= 360; if (some && !placed) gone.push(s.name + ' has an impossible position (' + s.lat_deg + ', ' + s.lon_west_deg + ')'); sites.push({ name: s.name, note: s.note || '', ...(placed ? { lat_deg: s.lat_deg, lon_west_deg: s.lon_west_deg, position_of: s.position_of, position_source: s.position_source } : {}) }); });
    here.filter((s) => !y.sites.some((w) => w.name === s.name)).forEach((s) => { const at = num(s.lat_deg) && num(s.lon_west_deg) && Math.abs(s.lat_deg) <= 90 && s.lon_west_deg >= 0 && s.lon_west_deg <= 360; extra.push('the landing site ' + s.name + ' (the app has no ice estimate for it' + (at ? ', so only eclipse missions use it)' : ' and the graph no position, so no mission uses it)')); if (at) more.push({ name: s.name, note: s.note || '', lat_deg: s.lat_deg, lon_west_deg: s.lon_west_deg, position_of: s.position_of, position_source: s.position_source }); }); T.systems[m] = { planet: label(x.around[0]), gm: x.b.gm_km3_s2, r_km: x.b.radius_km, ocean: x.b.ocean, sites, ...(more.length ? { more } : {}) }; }
  // laws: an inherited law holds wherever its own space is above; a local one holds where the graph says it does
  const above = new Set(['SCW6']); for (let id = 'SCW6', i = 0; id && i < 8; i++) { const s = r.spaces.find((x) => x.id === id); id = s && s.nested[0]; if (id) above.add(id); }
  // A "does not hold" on the graph always wins: at the place itself, or for an inherited law anywhere above it.
  const places = lawPlaces(own.systems); CODES.forEach((c) => {
    const same = r.laws.filter((x) => x.code === c), l = same[0]; if (!l) { gone.push('the law ' + c); return; } if (same.length > 1) { clash.push('the graph has ' + same.length + ' laws called ' + c); return; } if (!['local', 'inherit'].includes(l.rule)) { gone.push('whether law ' + c + ' is local or inherited'); return; } if (!l.scope.length) { gone.push('the space law ' + c + ' belongs to'); return; }
    const at = {}; for (const p of places) {
      const line = l.rule === 'local' ? [p] : [p, ...(own.links[p] || []).filter((x) => x.startsWith('SCW7')), ...above], here = l.at.filter((x) => line.includes(x.id)), off = here.find((x) => !x.applies), on = here.some((x) => x.applies && off && x.id === off.id);
      if (on) { clash.push('the graph says law ' + c + ' both holds and does not hold at ' + label(off.id)); return; } if (off) { at[p] = { applies: false, why: off.why || 'the graph gives no reason' }; continue; } if (l.rule === 'local') { if (!here.length) { gone.push('whether the law ' + c + ' holds at ' + label(p)); return; } at[p] = { applies: true }; continue; }
      at[p] = l.scope.some((x) => above.has(x)) ? { applies: true } : { applies: false, why: 'its own space, ' + l.scope.join(' and ') + ', is not above this one' };
    } T.laws[c] = { name: l.name, at }; });
  if (clash.length) { const e = new Error('The mission does not fly: ' + list(clash) + '. Fix the one that is wrong first.'); e.name = 'GraphConflict'; throw e; }
  if (gone.length) throw new GraphError('incomplete', 'The Neo4j graph is only partly loaded, ' + gone.length + ' thing' + (gone.length > 1 ? 's' : '') + ' missing or impossible: ' + list(gone) + '. Load it again with node load.js --replace.');
  if (r.finished === false) throw new GraphError('half', HALF_LOADED); // everything a mission reads is there, and still nobody knows what is not
  return { tables: T, extra };
}

function createMissionGraph({ core, life, agent, scw, spaceGraph, universe, positions, GM_SUN = 1.32712440018e11, runner }) {
  const parts = { core, systems: life.SYSTEMS, positions, universe, spaceGraph };
  // Everything one mission needs, built on the tables in force right now.
  function kit(T, from) {
    const systems = systemsOf(life.SYSTEMS, T.systems), laws = lawBook(T.laws),
      // Sites only the graph has: an eclipse mission needs coordinates and ground, not an ice estimate. The number stands in for the ice nobody will melt.
      wide = Object.fromEntries(Object.entries(systems).map(([m, y]) => { const more = T.systems[m].more || []; return [m, more.length ? { ...y, sites: y.sites.concat(more.map((s) => [s.name, 20, s.note])), positions: { ...y.positions, ...Object.fromEntries(more.map((s) => [s.name, s])) } } : y]; }));
    return { from, core, laws, systems, reach_au: T.reach_au, life: { ...life.createLifeWorld(core, { systems, laws, reach_au: T.reach_au }), ...createEclipseWorld({ core, systems: wide, laws }), eclipse_systems: wide }, mining: agent.createMissionWorld(core, { scw, laws, reach_au: T.reach_au }), graph: () => spaceGraph.createSpaceGraph(core, { gm: Object.fromEntries(Object.entries(systems).map(([m, y]) => [m, y.gm])) }) };
  }
  function record(from, asked, T, own, why, extra) {
    const placed = Object.values(T.systems).flatMap((y) => y.sites).filter((s) => num(s.lat_deg)).length, bare = (t) => ({ ...t, systems: Object.fromEntries(Object.entries(t.systems).map(([m, y]) => [m, { ...y, sites: y.sites.map((s) => (placed ? s : [s.name, s.note])) }])) }), d = from === 'neo4j' ? firstDifference(bare(own), bare(T)) : null;
    return { answered_by: from, asked_for: asked || 'not said', ...(why ? { why } : {}),
      steps: [{ step: 'is the place on the space graph', answered_by: from }, { step: 'orbits and positions', answered_by: from, math_by: 'app' }, { step: 'landing sites', answered_by: from, with_a_mapped_position: placed }, { step: 'laws and limits of a move', answered_by: from, laws: CODES }, { step: 'numbers that are not on the graph, or that the math takes from the app', answered_by: 'app', which: APP_ONLY }],
      ...(from === 'neo4j' && !placed ? { landing_site_positions: 'not on this graph yet; load the new export to add them' } : {}),
      ...(d ? { differs_from_the_app_at: d } : {}), ...(extra && extra.length ? { on_the_graph_but_not_used: extra } : {}) };
  }
  // Reads one source. Returns { from, tables, why, extra }, or throws what stopped it.
  async function open(source) {
    const own = fromMemory(parts), mem = (why) => ({ from: 'memory', tables: own, own, why }); if (source === 'memory') return mem();
    const s = runner();
    if (s.off) { if (source) throw new GraphError('settings', 'Neo4j is not connected to this server. Use source memory, or set NEO4J_URI, NEO4J_USERNAME and NEO4J_PASSWORD.'); return mem(); }
    try { const t0 = Date.now(), rows = await s.run(SNAPSHOT, { spaces: SPACES, codes: CODES, places: [...SPACES, ...lawPlaces(life.SYSTEMS)] }), got = fromRows(rows, own, { GM_SUN, core }); return { from: 'neo4j', tables: got.tables, own, extra: got.extra, ms: Date.now() - t0 }; }
    catch (e) { if (e.name === 'GraphConflict') throw e; throw e instanceof GraphError ? e : new GraphError('malformed', 'Neo4j\'s answer could not be read.'); }
  }
  // Runs work(kit) on an opened source. It must not wait for anything: do every await before this.
  const use = (o, work) => (o.from === 'neo4j' ? onTables(core, o.tables, () => work(kit(o.tables, 'neo4j'))) : work(kit(o.tables, 'memory')));
  const clean = (x) => { const y = clone(x); (function walk(v) { if (!v || typeof v !== 'object') return; if (!Array.isArray(v)) { delete v.answered_by; delete v.read_from; } Object.values(v).forEach(walk); })(y); return y; };
  const text = (o) => ({ type: 'text', text: JSON.stringify(o, null, 2) }), say = (s) => ({ type: 'text', text: s }), fail = (m) => ({ isError: true, content: [say(m)] });
  // The MCP answer for a mission tool. work(kit) returns a plain object.
  async function answer({ source } = {}, work) {
    try {
      if (source === 'compare') { const n = await open('neo4j'), m = await open('memory'), run = (o) => { try { return clone(use(o, work)); } catch (e) { return { refused: String(e.message) }; } }, a = run(m), b = run(n), d = firstDifference(clean(a), clean(b)); if (!d && b.refused) return fail(b.refused); return { content: [text({ same: !d, ...(d ? { first_difference: d } : {}), neo4j: { ...b, read_from: record('neo4j', source, n.tables, n.own, null, n.extra) }, ...(d ? { memory: a } : {}) }), say(d ? 'Memory and Neo4j disagree at ' + d.at + '.' : 'The mission makes the same decisions on memory and on Neo4j.')] }; }
      const o = await open(source), r = use(o, work), rf = record(o.from, source, o.tables, o.own, o.why, o.extra), tail = o.from === 'neo4j' ? 'Source: Neo4j.' : o.why ? 'Source: memory. ' + o.why : source ? 'Source: memory. You asked for it.' : '';
      return { content: [text({ ...r, read_from: rf }), ...(tail ? [say(tail)] : [])], _meta: { 'space-at-scale/source': o.from, ...(o.ms !== undefined ? { 'space-at-scale/neo4j_ms': o.ms } : {}) } };
    } catch (e) { return fail(String(e.message || e)); }
  }
  // Everything a mission reads, for a page that flies missions itself: always Neo4j, checked here, or an error. Never the app's own tables.
  async function places() {
    try { const o = await open('neo4j'), { links, ...tables } = o.tables; return { content: [{ type: 'text', text: JSON.stringify({ shape: SHAPE, answered_by: 'neo4j', read_at: new Date().toISOString(), tables, read_from: record('neo4j', 'neo4j', o.tables, o.own, null, o.extra) }) }], _meta: { 'space-at-scale/source': 'neo4j', 'space-at-scale/neo4j_ms': o.ms } }; }
    catch (e) { return fail(/^Neo4j is not connected to this server/.test(e.message) ? 'Neo4j is not connected to this server. Connect it with node connect-server.js, from the Neo4j package folder, then try again.' : String(e.message || e)); }
  }
  // For graph_status: could a mission fly on the graph right now?
  const status = async () => { try { const o = await open(); return { read_from: o.from, ...(o.why ? { why: o.why } : {}) }; } catch (e) { return { read_from: 'nothing', why: String(e.message) }; } };
  return { open, use, answer, places, record, status };
}
module.exports = { createMissionGraph, fromRows, fromMemory, onTables, lawBook, MOVES, LINK, SNAPSHOT, SOURCES };
