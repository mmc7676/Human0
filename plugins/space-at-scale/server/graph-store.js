'use strict';
// The six nested-space tools answered straight from Neo4j, one Cypher query per call, in the shape the server gives today.
// run(query, params) returns plain rows. Nothing here writes.
const UNKNOWN = (id) => new Error('Unknown SCW ' + id);
const CHAIN = 'MATCH p = (n:Space {id: $id})-[:NESTED_IN]->*(top:Multiverse) RETURN [x IN nodes(p) | {id: x.id, name: x.spaceName, names: coalesce(x.namesRegions, false), regions: [(x)-[:IS_INSIDE {region: true}]->(g) | {id: g.id, name: g.spaceName}]}] AS chain';
const props = (n) => Object.fromEntries((n.propKeys || []).map((k) => { const [v, j] = [n['prop_' + k] ?? n[k], n['prop_' + k + '_json'] ?? n[k + '_json']]; return [k, j !== undefined ? JSON.parse(j) : v === undefined ? null : v]; }));
const PC_LY = 3.261563777;
const nul = (v) => (v === undefined ? null : v);
function member(m, o, r) { // a row of a space's member list, rebuilt from the body and its orbit
  const name = r.shown_as || m.hyg_row_name || m.name, k = r.shown_kind || m.kind;
  switch (k) {
    case 'moon': return { name, kind: k, a_km: o.a_km, period_d: o.period_d };
    case 'spacecraft': return o && o.orbit_class ? { name, kind: k, orbit_class: o.orbit_class, peri_alt_km: o.peri_alt_km, apo_alt_km: o.apo_alt_km, inc_deg: o.i_deg, mass_kg: m.mass_kg } : { name, kind: k };
    case 'lander/rover': return { name, kind: k, surface: true, mass_kg: m.mass_kg };
    case 'exoplanet': { const s = m.stars_json_row; return { name: s[0], kind: k, status: s[8], mass_mj: s[1], period_d: s[3], a_au: s[4] }; }
    case 'globular cluster': case 'satellite galaxy': return { kind: k, name, r_kpc: m.r_kpc, speed_kms: m.speed_kms, bound: m.bound, bound_without_dark_matter: m.bound_without_dark_matter };
    case 'pulsar': return { name, kind: k, d_sun_kpc: m.distance_from_sun_kpc, characteristic_age_yr: m.characteristic_age_yr || null };
    case 'black hole': case 'black hole candidate': return { name, kind: k, mass_msun: m.mass_msun_text, d_sun_kpc: m.distance_from_sun_kpc, note: m.note };
    case 'S-star (bound to Sgr A*)': return { name, kind: k, period_yr: o.period_yr, eccentricity: o.e, pericenter_au: o.pericenter_au, source: m.source };
    case 'supernova light shell': return { name, kind: k, exploded_year: m.exploded_year, reached_sun_year: m.reached_sun_year, distance_kly: m.distance_kly };
    case 'detected gravitational-wave event (catalog)': case 'gravitational-wave candidate (catalog, no masses given)': return { name, kind: k, catalog: m.catalog, reached_earth_jd: m.reached_earth_jd, mass_1_msun: nul(m.mass_1_msun), mass_2_msun: nul(m.mass_2_msun), distance_mpc: nul(m.distance_mpc), radiated_msun_c2: nul(m.radiated_msun_c2) };
    case 'gravitational-wave front': return { name, kind: k, reached_sun_jd: m.reached_sun_jd, distance_mpc: m.front_distance_mpc, energy_radiated_msun_c2: m.energy_radiated_msun_c2 };
    case 'continuous gravitational-wave source': return { name, kind: k, power_W: m.power_w, merges_in_myr: m.merges_in_myr };
    default: return { name, kind: k };
  }
}
function createGraphStore(run) {
  async function chain(id) { const r = await run(CHAIN, { id }); if (!r.length) throw UNKNOWN(id); return r[0].chain; } // from the space up to the multiverse
  // The regions a space lies in: its own, or those of the nearest space above it that names any, stopping at the galaxy.
  const regions = (c) => { for (const x of c) { if (x.names) return x.regions; if (x.id === 'SCW4') break; } return []; };
  // Every boundary crossed on the way from one space to another, from the two chains the database returns. Same rules as crossings() in universe.js.
  async function path(from, chainFrom, to) {
    const A = chainFrom.slice().reverse(), B = (await chain(to)).slice().reverse(), ids = (c) => c.map((x) => x.id), [a, b] = [ids(A), ids(B)]; let k = 0; while (k < A.length && k < B.length && a[k] === b[k]) k++;
    const out = [], shared = a[k - 1], [inA, inB] = [regions(chainFrom), regions(B.slice().reverse())], has = (list, x) => list.some((y) => y.id === x.id);
    for (let i = A.length - 1; i >= k; i--) out.push({ cross: 'leave-orbit', leaves: a[i], name: A[i].name, new_parent: a[i - 1] });
    if (shared === 'SCW4' || !a.includes('SCW4') || !b.includes('SCW4')) {
      const edge = a.includes('SCW6') && to === 'SCW4:sgr-a-star' ? await bubbleEdge() : undefined;
      inA.filter((x) => !has(inB, x)).forEach((x) => out.push({ cross: 'leave-region', leaves: x.id, name: x.name, parent_unchanged: 'SCW4', edge_ly_from_sun: edge })); inB.filter((x) => !has(inA, x)).forEach((x) => out.push({ cross: 'enter-region', enters: x.id, name: x.name, parent_unchanged: 'SCW4' }));
    }
    for (let i = k; i < B.length; i++) out.push({ cross: 'enter-orbit', enters: b[i], name: B[i].name, new_parent: b[i] });
    return { from, to, shared_parent: shared, crossings: out };
  }
  // Light years from the Sun to the Local Bubble's edge toward the galactic center, from the model stored on the region.
  async function bubbleEdge() { const m = JSON.parse((await run("MATCH (r:Region {id: 'SCW5'}) RETURN r.bubble_model_json AS m"))[0].m), [x, y, z] = m.center_pc.map((v) => v * PC_LY), r = m.radius_pc * PC_LY; return +(x + Math.sqrt(x * x - (x * x + y * y + z * z - r * r))).toFixed(0); }
  const members = async (id) => (await run("MATCH (m)-[r:IS_MEMBER_OF]->(:Space {id: $id}) OPTIONAL MATCH (m)-[:HAS_ORBIT]->(o:Orbit) WHERE o.model <> 'catalog elements' AND o.extra IS NULL WITH m, r, o ORDER BY r.ord RETURN properties(m) AS m, properties(r) AS r, properties(o) AS o", { id })).map((x) => member(x.m, x.o, x.r));
  const kids = (id) => run('MATCH (c:Space)-[r:NESTED_IN]->(:Space {id: $id}) WITH c, r ORDER BY r.ord RETURN c.id AS id, c.spaceName AS name, c.spaceType AS type, r.relation AS rel, COUNT { ()-[:IS_MEMBER_OF]->(c) } AS members', { id });
  return {
    async scw_get({ id }) {
      const r = await run('MATCH (n:Space {id: $id}) OPTIONAL MATCH (n)-[p:NESTED_IN]->(q) RETURN properties(n) AS n, q.id AS parent, p.relation AS rel', { id }); if (!r.length) throw UNKNOWN(id); const { n, parent, rel } = r[0], [c, k, m] = [await chain(id), await kids(id), await members(id)];
      return { id, level: n.level, name: n.spaceName, type: n.spaceType, parent, relation_to_parent: rel, lies_inside: regions(c).map((x) => x.id), dims: n.dimsUnbounded ? 'unbounded (harness)' : n.dims, units: n.units, frame: n.frame, props: props(n), observability: n.observability_json ? JSON.parse(n.observability_json) : { full: true }, children: k.map((x) => x.id), member_count: m.length, note: n.spaceNote, members: m };
    },
    async scw_children({ id }) { await chain(id); return (await kids(id)).map(({ id, name, type }) => ({ id, name, type })); },
    async scw_search({ query }) {
      const r = await run("MATCH (n:Space) OPTIONAL MATCH (m)-[r:IS_MEMBER_OF]->(n) WHERE toLower(coalesce(r.shown_as, m.stars_json_row[0], m.name)) CONTAINS $q WITH n, m, r ORDER BY n.spaceOrder, r.ord WITH n, collect({member: coalesce(r.shown_as, m.stars_json_row[0], m.name), kind: coalesce(r.shown_kind, m.kind)}) AS found, toLower(n.spaceName) CONTAINS $q AS self WHERE self OR size(found) > 0 WITH n, self, [f IN found WHERE f.member IS NOT NULL] AS found WHERE self OR size(found) > 0 RETURN n.id AS id, n.spaceName AS name, n.spaceType AS type, self, found ORDER BY n.spaceOrder", { q: query.toLowerCase() });
      return r.flatMap((x) => [...(x.self ? [{ id: x.id, name: x.name, type: x.type }] : []), ...x.found.map((f) => ({ member: f.member, kind: f.kind, in: x.id }))]).slice(0, 50);
    },
    async scw_laws({ id }) {
      const c = (await chain(id)).map((x) => x.id).reverse(), r = await run('MATCH (l:Law)-[:SCOPED_TO]->(s:Space) WHERE s.id IN $chain OPTIONAL MATCH (l)-[e:HOLDS_IN|DOES_NOT_HOLD_IN]->(:Space {id: $id}) WITH l, s, e ORDER BY l.idx RETURN properties(l) AS l, s.id AS scope, type(e) = "HOLDS_IN" AS applies, e.why AS why', { id, chain: c });
      return { chain: c, laws: r.map((x) => ({ id: x.l.code, kind: x.l.kind, scope: x.scope, rule: x.l.rule, law: x.l.law, ...(x.l.formula ? { formula: x.l.formula } : {}), ...(x.l.derived_from ? { derived_from: x.l.derived_from } : {}), status: x.l.status, ...(x.l.group ? { group: x.l.group } : {}), ...(x.l.check ? { check: x.l.check } : {}), applies: x.l.rule === 'local' ? x.applies : true, why: x.l.rule === 'local' ? x.why : 'inherited from ' + x.scope })) };
    },
    async scw_inheritance_rules() { return run('MATCH (r:InheritanceRule) WITH r ORDER BY r.idx RETURN r.property AS property, r.rule AS rule, r.why AS why'); },
    async scw_relations({ id = 'SCW4', to }) {
      const c = await chain(id), n = (await run('MATCH (n:Space {id: $id}) RETURN n.spaceName AS name, n.spaceType AS type', { id }))[0], by = {}; (await kids(id)).forEach((k) => (by[k.rel] = by[k.rel] || []).push({ id: k.id, name: k.name, type: k.type, members: k.members }));
      const types = (await run('MATCH (t:RelationType) WITH t ORDER BY t.idx RETURN t.type AS type, t.meaning AS meaning, t.energy AS energy, t.boundary AS boundary'));
      const holds = n.type === 'region' ? (await run('MATCH (x:Space)-[:IS_INSIDE {region: true}]->(:Space {id: $id}) WITH x ORDER BY x.spaceOrder RETURN x.id AS id', { id })).map((x) => x.id) : undefined;
      return { scw: id, name: n.name, orbit_chain: c.map((x) => x.id).reverse(), lies_inside: regions(c), holds_by_position: holds, path: to ? await path(id, c, to) : undefined, relation_types: types, children_by_relation: by, note: id === 'SCW4' ? 'The galaxy has no central body. A star is contained by the galaxy, pulled by five superposed components, passes through the spiral pattern, and hears of remote events when their signals arrive.' : undefined };
    },
  };
}
module.exports = { createGraphStore };
