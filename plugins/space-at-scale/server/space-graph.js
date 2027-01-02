'use strict';
// The one graph every mission flies on. Human0's model (December 28, 2026):
//   The multiverse is a graph; the universe is a node on it. The universe is a graph; the Milky Way is a node on it.
//   Three graphs nest, each held by orbits: a planet system (Jupiter and its moons), the solar system, the galaxy.
//   The Local Bubble is a region of the galaxy, not a level of the nest. The solar system lies inside it and orbits the
//   galaxy, and it is the same single node in both.
//   To leave the solar system for Sgr A* or another galaxy you pass through the Local Bubble. From the Bubble you do not
//   pass through the solar system.
//   An agent in the solar system is also in the Local Bubble, the Milky Way, the universe and the multiverse.
//   Orbits decide nesting: whatever orbits a body is a graph under that body, and still sits on the solar system graph.
//
// Two kinds of link, because the Local Bubble is a cavity and not a bound system:
//   orbits  bound by gravity to the parent (Europa orbits Jupiter; the solar system orbits the galaxy)
//   inside  lies within the parent (the solar system lies inside the Local Bubble; the ice lies inside Europa)
//
// Bodies come from the app's own tables (physics-core.js PL, KB, MO), one node per body, and a second node with the same
// name is an error. Node ids are the ones universe.js gives the same places. No drawing, no clock, no network.

let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const G = CONST.HOME.G, GM_SUN = CONST.HOME_UNITS.GM_SUN_KM; // SI; km^3/s^2
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// GM in km^3/s^2 for bodies the core table leaves out (JPL values, recalled). A body with none has no boundary of its own here.
const GM_MORE = { Mercury: 22031.87, Venus: 324858.59, Moon: 4902.8, Io: 5959.9, Europa: 3202.7, Ganymede: 9887.8, Callisto: 7179.3, Enceladus: 7.21, Rhea: 153.94, Titan: 8978.1, Iapetus: 120.5, Titania: 226.9, Oberon: 205.3, Triton: 1427.6 };

// gm: the pulls of moons as the mission's source gives them (km^3/s^2), in place of the values above.
function createSpaceGraph(core, { gm: given = {} } = {}) {
  const PULL = { ...GM_MORE, ...given };
  const nodes = new Map(), byName = new Map(), AU = core.AUKM;
  function add(n) {
    if (nodes.has(n.id)) throw new Error('The graph already has a node ' + n.id + '.'); if (byName.has(n.name)) throw new Error('There is only one ' + n.name + ' on this graph. Attach a subgraph to it instead of adding another.');
    for (const l of n.links) if (!nodes.has(l.to)) throw new Error(n.name + ' links to ' + l.to + ', which is not on the graph.');
    nodes.set(n.id, n); byName.set(n.name, n); return n;
  }
  const orbits = (to) => ({ type: 'orbits', to }), inside = (to) => ({ type: 'inside', to });
  const place = (id, name, kind, links, more) => add({ id, name, kind, links, ...more });
  place('SCW0', 'Multiverse', 'graph', []);
  place('SCW1', 'Universe', 'graph', [inside('SCW0')]);
  place('SCW2', 'Laniakea Supercluster', 'graph', [inside('SCW1')]);
  place('SCW3', 'Local Group', 'graph', [inside('SCW2')]);
  place('SCW4', 'Milky Way', 'graph', [inside('SCW3')]);
  place('M31', 'Andromeda galaxy', 'graph', [inside('SCW3')]);
  place('SCW4:sgr-a-star', 'Sagittarius A*', 'body', [inside('SCW4')]);
  place('SCW5', 'Local Bubble', 'region', [inside('SCW4')]);
  place('SCW6', 'Solar System', 'graph', [inside('SCW5'), orbits('SCW4')]); // one node, two parents
  place('SUN', 'Sun', 'body', [inside('SCW6')], { gm: GM_SUN });
  const soi = (a_km, gm, gmParent) => (gm ? a_km * Math.pow(gm / gmParent, 0.4) : null); // Laplace's sphere of influence
  core.PL.forEach((p) => { const gm = core.GMP[p[0]] || PULL[p[0]]; place('SCW7:' + slug(p[0]), p[0], 'body', [orbits('SUN')], { gm, r_km: p[4], soi_km: soi(p[1][0] * AU, gm, GM_SUN) }); });
  core.KB.forEach((k) => place('SCW7:' + slug(k[0]), k[0], 'body', [orbits('SUN')], { r_km: k[9], gm: null, soi_km: null }));
  Object.keys(core.MO).forEach((par) => core.MO[par].forEach((m, k) => { const gm = PULL[m[0]] || null; place('SCW8:' + slug(par) + '/' + slug(m[0]), m[0], 'body', [orbits('SCW7:' + slug(par))], { gm, r_km: m[3], a_km: m[2], period_d: m[1], idx: k, soi_km: soi(m[2], gm, core.GMP[par]) }); }));

  const get = (x) => { const n = typeof x === 'object' && x ? x : nodes.get(x) || byName.get(x); if (!n) throw new Error('"' + x + '" is not on the graph.'); return n; };
  const has = (x) => nodes.has(x) || byName.has(x);
  // A node's parent is what it orbits, or the graph that holds it. A region is never a parent (universe.js has the same rule).
  const isRegion = (l) => nodes.get(l.to).kind === 'region', upLink = (n) => n.links.find((l) => !isRegion(l)) || null, within = (n) => n.links.filter(isRegion).map((l) => nodes.get(l.to));
  const parentOf = (x) => { const l = upLink(get(x)); return l ? nodes.get(l.to) : null; };
  function chain(x) { const out = [get(x)]; let p; while ((p = parentOf(out[out.length - 1]))) out.push(p); return out; }
  function memberOf(x) { const seen = new Map(), go = (n) => n.links.forEach((l) => { if (!seen.has(l.to)) { seen.set(l.to, nodes.get(l.to)); go(nodes.get(l.to)); } }); go(get(x)); return [...seen.values()]; } // everything it is in, by either kind of link
  // The three nested graphs around a node, smallest first, and the regions it lies in. A region is never a level.
  const NEST = ['planet system', 'solar system', 'galaxy'];
  function nest(x) {
    const n = get(x), all = [n, ...memberOf(n)], out = [], sol = nodes.get('SCW6'), planet = all.find((m) => m.kind === 'body' && m.links[0].to === 'SUN' && m !== nodes.get('SUN'));
    if (planet) out.push({ level: NEST[0], name: planet.name + ' system', node: planet }); if (all.includes(sol)) out.push({ level: NEST[1], name: sol.name, node: sol }); const gal = all.find((m) => m.id === 'SCW4' || m.id === 'M31'); if (gal) out.push({ level: NEST[2], name: gal.name, node: gal }); return out;
  }
  const regions = (x) => memberOf(x).filter((n) => n.kind === 'region');
  const isIn = (x, g) => { const n = get(g); return get(x) === n || memberOf(x).includes(n); };
  const children = (x) => { const n = get(x); return [...nodes.values()].filter((c) => c.links.some((l) => l.to === n.id)); };
  const under = (x) => { const n = get(x); return [...nodes.values()].filter((c) => c !== n && isIn(c, n)); }; // the whole subgraph below a node
// Node by node, no skipping. A region is on the way when one end lies inside it and the other does not: you cross its edge.
  function route(a, b) {
    const x = get(a), y = get(b), A = chain(x), B = chain(y), out = (list, region) => list.slice(0, list.findIndex((n) => within(n).includes(region)) + 1);
    if (y.kind === 'region' && isIn(x, y) && x !== y) return [...out(A, y), y]; if (x.kind === 'region' && isIn(y, x) && x !== y) return [x, ...out(B, x).reverse()];
    const at = A.findIndex((n) => B.includes(n)), edge = (n, far) => within(n).filter((r) => r !== far && !isIn(far, r)), up = A.slice(0, at + 1).flatMap((n, i) => (i < at ? [n, ...edge(n, y)] : [n])), down = B.slice(0, B.indexOf(A[at])).reverse().flatMap((n) => [...edge(n, x), n]); return up.concat(down);
  }
  // A subgraph hangs off its node. It adds detail under the node and never copies it.
  const attach = (host, name, more) => { const h = get(host), id = h.id + ':' + slug(name); return nodes.get(id) || place(id, name, 'subgraph', [inside(h.id)], more); };

  // ---- agents ----
  function deploy(name, at, more) { const h = get(at); return place('AGENT:' + slug(name), name, 'agent', [orbits(h.id)], { crossings: [], start: h.name, ...more }); }
  // One link at a time: to the parent of where it is, or to a child of it. Anything else would skip a node.
  function cross(agent, to, jd) {
    const g = get(agent), from = nodes.get(g.links[0].to), t = get(to); if (g.kind !== 'agent') throw new Error(g.name + ' is not an agent.'); if (from === t) return null; if (t.kind === 'region') return { refused: true, rule: 'region', reason: t.name + ' is a region. You pass through it; it is nobody\'s parent.' };
    if (parentOf(from) !== t && parentOf(t) !== from) return { refused: true, rule: 'no-link', reason: from.name + ' and ' + t.name + ' are not linked. The way there is ' + route(from, t).map((n) => n.name).join(', ') + '.' };
    g.links = [{ type: t.id === 'SUN' || t.kind === 'body' ? 'orbits' : 'inside', to: t.id }]; const c = { jd, from: from.name, to: t.name }; g.crossings.push(c); return c;
  }
  // The graph has a clock: an agent's crossings are dated, so its parent can be read for any date.
  const homeOf = (g) => get(g.start || 'Earth');
  function where(agent, jd) { const g = get(agent); let n = homeOf(g); for (const c of g.crossings) if (c.jd <= jd + 1e-9) n = get(c.to); return n; }
  // Set an agent's crossings to a dated list, one link at a time. Any step that is not a link is refused by name.
  function track(agent, list) {
    const g = get(agent), was = { links: g.links, crossings: g.crossings }; g.crossings = []; g.links = [orbits(homeOf(g).id)];
    for (const c of list) { const r = cross(g, c.to, c.jd); if (r && r.refused) { Object.assign(g, was); throw new Error(r.reason); } } return g;
  }
  const remove = (x) => { const n = get(x); if (under(n).length) throw new Error(n.name + ' still holds other nodes.'); nodes.delete(n.id); byName.delete(n.name); };

  // Whose gravity rules at a point: down from the Sun into the planet, then the moon, whose sphere of influence holds it.
  // at(name) gives a body's position in AU at the same moment.
  function ruler(p, at, counts) { // counts(node): leave a body out, for a stretch of path that is only an illustration
    const d = (n) => { const q = at(n.name); return q ? Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * AU : Infinity; }; let here = get('Sun');
    for (;;) { let best = null, bd = 1; for (const c of children(here)) { if (c.kind !== 'body' || !c.soi_km || (counts && !counts(c))) continue; const x = d(c) / c.soi_km; if (x < bd) { bd = x; best = c; } } if (!best) return here; here = best; }
  }
  // Pull of a craft on a body, and of the body on the craft, in m/s^2, by Newton's law.
  function pull(massKg, body, km) { const n = get(body), r = km * 1000; return { craft_on_body: G * massKg / (r * r), body_on_craft: n.gm ? n.gm * 1e9 / (r * r) : null }; }
  function problems() { // what would break the model; empty when the graph is sound
    const bad = [], names = new Set(); for (const n of nodes.values()) { if (names.has(n.name)) bad.push('two nodes named ' + n.name); names.add(n.name); if (n.id !== 'SCW0' && !n.links.length) bad.push(n.name + ' has no parent'); if (n.id !== 'SCW0' && !isIn(n, 'SCW0')) bad.push(n.name + ' does not reach the multiverse'); if (n.kind === 'agent' && n.links.length !== 1) bad.push(n.name + ' has ' + n.links.length + ' parents'); if (n.kind === 'subgraph' && !isIn(n, 'SCW6')) bad.push(n.name + ' is off the solar system graph'); }
    return bad;
  }
  return { nodes, get, has, parentOf, within: (x) => within(get(x)), chain, nest, regions, memberOf, isIn, children, under, route, attach, deploy, cross, where, track, remove, ruler, pull, problems, linkOf: (x) => get(x).links };
}

if (typeof module !== 'undefined') module.exports = { createSpaceGraph, slug };
