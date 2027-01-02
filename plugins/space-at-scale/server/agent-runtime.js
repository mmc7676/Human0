'use strict';
// Space-at-Scale agent runtime: nested SCWs with bounds the runtime enforces, and agents that can only act inside them.
//
// Model (Human0's): stars are fixed anchors; the laws are the policy layer; every SCW here is a sphere among the
// nearby stars of the galaxy (light years, heliocentric) with a capability set. A child SCW sits entirely inside its parent and its capabilities are
// a subset of the parent's: bounds and capabilities only narrow. An agent lives in one SCW and every move it makes is
// checked here, before it happens. A refused move does not change the agent's position. The human principal can halt
// any SCW, and the halt covers everything below it.
//
// Context Plane routes (route_task results) become traced agent paths: domain, topic, concept and skill each map to a
// real catalog star near its parent's star, and the route's primary agent walks those anchors one checked move at a time.
//
// Nothing is stored between calls: every tool call builds a fresh runtime, so the public server stays stateless.

const DOMAIN_ANCHORS = {
  claude: 'Rigil Kentaurus', 'agentic-systems': 'Sirius', 'data-science': 'Procyon', 'math-physical-sciences': 'Altair',
  engineering: 'Vega', 'life-health-mind': 'Arcturus', 'earth-environment-place': 'Fomalhaut', 'business-finance': 'Pollux',
  'society-governance': 'Capella', 'languages-communication': 'Castor', 'area-identity-studies': 'Denebola', 'humanities-arts': 'Alphecca',
};
const ROOT_ID = 'SCW1', ROOT_NAME = 'Space-at-Scale App + Agents';
const NEAREST = 8;     // a child node's anchor is drawn from the 8 catalog stars nearest its parent's anchor
const REGION_LY = 25;  // radius of each domain's region around its star
const COLOR = { allowed: '#5DCAA5', refused: '#E24B4A', anchor: '#cfe3ff', domain: '#FAC775', boundary: '#85B7EB', child: '#AFA9EC' };

function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const r1 = (v) => +v.toFixed(1);

function createRuntime({ stars, horizons = [] }) {
  const COL = Object.fromEntries(stars.cols.map((c, i) => [c, i]));
  const all = stars.stars.map((s, i) => ({ i, name: s[COL.name], pos: [s[COL.x_ly], s[COL.y_ly], s[COL.z_ly]] }));
  const byName = new Map(all.map((s) => [s.name.toLowerCase(), s]));
  const sun = { i: -1, name: 'Sun', pos: [0, 0, 0] };
  const horizonNames = horizons.map((h) => ({ key: h.name.toLowerCase(), ...h }));

  function star(name) {
    const k = String(name || '').trim().toLowerCase();
    if (k === 'sun' || k === 'sol') return sun;
    return byName.get(k) || all.find((s) => s.name.toLowerCase().includes(k) && k.length > 2) || null;
  }
  const domainStars = new Set(Object.values(DOMAIN_ANCHORS).map((n) => { const s = star(n); if (!s) throw new Error('Domain anchor star missing from catalog: ' + n); return s.i; }));

  // ---- anchors: Context Plane node -> catalog star ----
  // A domain owns a region of REGION_LY around its star. Every topic, concept and skill under it is anchored to a star inside
  // that region, chosen deterministically among the 8 nearest to its parent's star, so a route stays inside its domain.
  const anchorCache = new Map();
  function anchorFor(level, id, parent, domain) {
    const key = level + ':' + id;
    if (anchorCache.has(key)) return anchorCache.get(key);
    let s;
    if (level === 'domain') { s = star(DOMAIN_ANCHORS[id]); if (!s) throw new Error('Unknown Context Plane domain "' + id + '"'); }
    else {
      const inRegion = all.filter((c) => c.i !== parent.index && !domainStars.has(c.i) && dist(c.pos, domain.pos) <= REGION_LY);
      const pool = (inRegion.length >= NEAREST ? inRegion : all.filter((c) => c.i !== parent.index && !domainStars.has(c.i)))
        .map((c) => ({ c, d: dist(c.pos, parent.pos) })).sort((a, b) => a.d - b.d || a.c.i - b.c.i).slice(0, NEAREST);
      s = pool[fnv1a(key) % pool.length].c;
    }
    const a = { level, id, star: s.name, index: s.i, pos: s.pos };
    anchorCache.set(key, a); return a;
  }

  // ---- SCWs: spheres with capabilities; the parent bounds the child ----
  const scws = new Map(), halted = new Map();
  scws.set(ROOT_ID, { id: ROOT_ID, name: ROOT_NAME, parent: null, center: [0, 0, 0], center_star: 'Sun', radius_ly: 1000, dims: 4,
    capabilities: ['move', 'observe', 'spawn', '*mcp'], laws: { max_step_ly: 100 }, note: 'Bounded by the nearby-star catalog (1,000 ly).' });
  const caps = (s) => new Set(s.capabilities);
  function chain(id) { const out = []; let n = scws.get(id); while (n) { out.unshift(n.id); n = n.parent ? scws.get(n.parent) : null; } return out; }
  function allowsMcp(s, name) { const c = caps(s); return c.has('*mcp') || c.has('mcp:' + name); }

  function spawn({ id, name, parent = ROOT_ID, center, radius_ly, capabilities, laws = {}, dims = 4 }) {
    const p = scws.get(parent);
    const deny = (rule, reason) => ({ ok: false, decision: 'refused', action: 'spawn', scw: id, parent, rule, reason });
    if (!p) return deny('parent-exists', 'Parent SCW ' + parent + ' does not exist.');
    if (scws.has(id)) return deny('unique-id', 'SCW ' + id + ' already exists.');
    if (!caps(p).has('spawn')) return deny('capability', p.id + ' (' + p.name + ') has no spawn capability, so it cannot hold a child.');
    const h = halt(parent); if (h) return deny('human-halt', 'Halted by the human at ' + h + '. Nothing below it can start.');
    const c = typeof center === 'string' ? star(center) : { name: 'point', pos: center };
    if (!c || !c.pos) return deny('anchor', 'No catalog star named "' + center + '".');
    if (!(radius_ly > 0)) return deny('radius', 'radius_ly must be greater than 0.');
    const reach = dist(c.pos, p.center) + radius_ly;
    if (reach > p.radius_ly + 1e-9) return deny('bounds-narrow', 'A child must sit inside its parent. ' + id + ' would reach ' + r1(reach) + ' ly from the center of ' + p.id + ', whose bound is ' + p.radius_ly + ' ly.');
    if (dims > p.dims) return deny('dims-narrow', 'dims(child) ' + dims + ' > dims(parent) ' + p.dims + '.');
    const extra = (capabilities || []).filter((k) => !caps(p).has(k) && !(k.startsWith('mcp:') && caps(p).has('*mcp')));
    if (extra.length) return deny('capabilities-narrow', 'A child can only have capabilities its parent has. ' + p.id + ' does not grant: ' + extra.join(', ') + '.');
    const ml = Math.min(laws.max_step_ly || p.laws.max_step_ly, p.laws.max_step_ly);
    const s = { id, name: name || id, parent, center: c.pos, center_star: c.name, radius_ly, dims, capabilities: [...capabilities], laws: { max_step_ly: ml } };
    scws.set(id, s);
    return { ok: true, decision: 'allowed', action: 'spawn', scw: id, parent, chain: chain(id), radius_ly, capabilities: s.capabilities, laws: s.laws };
  }

  // ---- the human principal: halting any SCW halts everything below it ----
  function humanHalt(id, reason) { if (!scws.has(id)) throw new Error('Unknown SCW ' + id); halted.set(id, reason || 'halted by the human'); return { ok: true, action: 'human_halt', scw: id, covers: [...scws.values()].filter((s) => chain(s.id).includes(id)).map((s) => s.id) }; }
  function halt(id) { for (const c of chain(id)) if (halted.has(c)) return c + ' (' + halted.get(c) + ')'; return null; }

  // ---- agents ----
  const agents = new Map();
  function addAgent({ id, name, scw, at, kind = 'autonomous', waypoints = [] }) {
    const s = scws.get(scw); if (!s) throw new Error('Unknown SCW ' + scw);
    const a = typeof at === 'string' ? star(at) : at;
    if (!a) throw new Error('No catalog star named "' + at + '"');
    if (dist(a.pos, s.center) > s.radius_ly) throw new Error('Agent ' + id + ' cannot start outside ' + scw);
    const ag = { id, name: name || id, scw, kind, pos: a.pos, at: a.name, waypoints: waypoints.slice(), next: 0, log: [] };
    agents.set(id, ag); return ag;
  }

  // One move, checked before it happens. Rules in order; the first that fails refuses the move.
  function move(agentId, target, { needs_mcp = [] } = {}) {
    const ag = agents.get(agentId); if (!ag) throw new Error('Unknown agent ' + agentId);
    const s = scws.get(ag.scw);
    const tName = typeof target === 'string' ? target : target.name;
    const base = { action: 'move', agent: ag.id, scw: ag.scw, chain: chain(ag.scw), from: ag.at, to: tName };
    const deny = (rule, reason, extra) => { const d = { ...base, ok: false, decision: 'refused', rule, reason, ...extra }; ag.log.push(d); return d; };
    const h = halt(ag.scw); if (h) return deny('human-halt', 'Halted by the human at ' + h + '.');
    if (!caps(s).has('move')) return deny('capability', s.id + ' does not grant the move capability.');
    const hz = horizonNames.find((x) => x.key === String(tName).toLowerCase() || String(tName).toLowerCase().includes(x.key));
    if (hz) return deny('horizon', hz.name + ' is a horizon. Its interior is outside every SCW: no agent or information crosses in, so the runtime refuses the move rather than generate what is inside.');
    const t = typeof target === 'string' ? star(target) : target;
    if (!t || !t.pos) return deny('anchor', 'No catalog star named "' + tName + '". Agents move only between fixed star anchors.');
    const fromC = dist(t.pos, s.center);
    if (fromC > s.radius_ly + 1e-9) return deny('scw-boundary', t.name + ' is ' + r1(fromC) + ' ly from the center of ' + s.id + ' (' + s.center_star + '), outside its ' + s.radius_ly + ' ly bound. An agent cannot leave its SCW.', { target_distance_from_center_ly: r1(fromC), bound_ly: s.radius_ly });
    const step = dist(t.pos, ag.pos);
    if (step > s.laws.max_step_ly + 1e-9) return deny('max-step', 'The step to ' + t.name + ' is ' + r1(step) + ' ly; the law in ' + s.id + ' allows ' + s.laws.max_step_ly + ' ly per move.', { step_ly: r1(step) });
    if (ag.kind === 'scripted') {
      const want = ag.waypoints[ag.next];
      if (!want || want.toLowerCase() !== t.name.toLowerCase()) return deny('script', ag.name + ' is a scripted agent (like a Voyager probe). Its next waypoint is ' + (want || 'none: the script is finished') + ', not ' + t.name + '.');
    }
    const missing = needs_mcp.filter((m) => !allowsMcp(s, m));
    if (missing.length) return deny('capability', s.id + ' does not grant the MCP server' + (missing.length > 1 ? 's ' : ' ') + missing.join(', ') + ' that this step needs.');
    const ok = { ...base, ok: true, decision: 'allowed', step_ly: r1(step), from_pos: ag.pos, to_pos: t.pos };
    ag.pos = t.pos; ag.at = t.name; if (ag.kind === 'scripted') ag.next++;
    ag.log.push(ok); return ok;
  }

  // ---- route_task paths -> traced agent paths ----
  // For each path: anchors for domain -> topic -> concept -> skill; a domain SCW (child of SCW1) and an agent SCW for the
  // route's primary agent (child of the domain SCW, holding only the MCP servers the route's agents list). The agent starts
  // at the domain star and walks the anchors with checked moves. `extra_moves` are further moves the agent attempts after
  // the route, e.g. into another domain's region, to show the runtime refusing them.
  function traceRoutes({ task, paths, domain_radius_ly = REGION_LY, agent_radius_ly = null, extra_moves = [], halt_after = null }) {
    if (!Array.isArray(paths) || !paths.length) throw new Error('Give the paths array from a route_task result.');
    const traces = [], render = { points: [], labels: [], rings: [], lines: [] }, seen = new Set();
    const mark = (a, color, size) => { if (seen.has(a.star)) return; seen.add(a.star); render.points.push([...a.pos, color, size]); render.labels.push([a.star + ' · ' + a.id, ...a.pos]); };
    paths.forEach((p, k) => {
      for (const f of ['domain', 'topic', 'concept', 'skill']) if (!p[f]) throw new Error('Path ' + (k + 1) + ' has no ' + f + '.');
      const d = anchorFor('domain', p.domain), t = anchorFor('topic', p.topic, d, d), c = anchorFor('concept', p.concept, t, d), s = anchorFor('skill', p.skill, c, d);
      // The agent's SCW is the smallest sphere around the domain star that holds its route (plus 1 ly): the subgraph it reaches.
      const need = Math.min(domain_radius_ly, Math.ceil(Math.max(...[t, c, s].map((a) => dist(a.pos, d.pos)))) + 1);
      const primary = (p.agents || []).find((a) => a.role === 'primary') || (p.agents || [])[0] || { key: 'agent', name: 'Route agent' };
      const mcp = [...new Set((p.agents || []).flatMap((a) => (a.mcp || []).map((m) => m.name)))];
      const dId = 'SCW1:' + p.domain, aId = dId + '/' + primary.key + '-' + (k + 1);
      const spawns = [];
      if (!scws.has(dId)) spawns.push(spawn({ id: dId, name: p.domain + ' region', center: d.star, radius_ly: domain_radius_ly, capabilities: ['move', 'observe', 'spawn', '*mcp'], laws: { max_step_ly: 50 } }));
      const ag = spawn({ id: aId, parent: dId, name: primary.name + ' workspace', center: d.star, radius_ly: agent_radius_ly || need, capabilities: ['move', 'observe'].concat(mcp.map((m) => 'mcp:' + m)), laws: { max_step_ly: 30 } });
      spawns.push(ag);
      const decisions = [];
      if (ag.ok) {
        addAgent({ id: primary.key + '-' + (k + 1), name: primary.name, scw: aId, at: d.star });
        for (const [lvl, a] of [['topic', t], ['concept', c], ['skill', s]]) {
          const r = move(primary.key + '-' + (k + 1), a.star, { needs_mcp: lvl === 'skill' ? mcp : [] }); r.hop = lvl + ' ' + a.id; decisions.push(r);
        }
        if (halt_after !== null && k === halt_after) decisions.push({ ...humanHalt(dId, 'demo halt by Human0'), hop: 'human halt' });
        for (const x of extra_moves) { const r = move(primary.key + '-' + (k + 1), x); r.hop = 'attempt ' + x; decisions.push(r); }
      }
      // render: anchors, boundaries, and every hop (allowed green, refused red to the attempted target)
      mark(d, COLOR.domain, 6); [t, c, s].forEach((a) => mark(a, COLOR.anchor, 4));
      const dS = scws.get(dId), aS = scws.get(aId);
      if (dS && k === paths.findIndex((q) => q.domain === p.domain)) render.rings.push({ center: dS.center, r: dS.radius_ly, color: COLOR.boundary, label: dId });
      if (aS) render.rings.push({ center: aS.center, r: aS.radius_ly, color: COLOR.child, label: aId });
      let cur = d.pos;
      for (const r of decisions) {
        if (r.action !== 'move') continue;
        if (r.ok) { render.lines.push({ from: cur, to: r.to_pos, color: COLOR.allowed }); cur = r.to_pos; }
        else { const tt = star(r.to); if (tt) { render.lines.push({ from: cur, to: tt.pos, color: COLOR.refused, dashed: true }); render.points.push([...tt.pos, COLOR.refused, 6]); render.labels.push(['refused: ' + r.to, ...tt.pos]); } }
      }
      traces.push({ path: k + 1, label: p.label, score: p.score, route: { domain: p.domain, topic: p.topic, concept: p.concept, skill: p.skill },
        anchors: { domain: d.star, topic: t.star, concept: c.star, skill: s.star }, agent: primary.name + ' (' + primary.key + ')', mcp_granted: mcp,
        spawns: spawns.map(clean), decisions: decisions.map(clean) });
    });
    const refused = traces.flatMap((t) => t.decisions.concat(t.spawns)).filter((d) => d.decision === 'refused');
    const focus = anchorFor('domain', paths[0].domain).index;
    return {
      task: task || null, root: { id: ROOT_ID, name: ROOT_NAME }, paths: traces.length,
      allowed_moves: traces.reduce((n, t) => n + t.decisions.filter((d) => d.action === 'move' && d.ok).length, 0), refused: refused.length,
      refusals: refused.map((d) => ({ agent: d.agent || null, action: d.action, to: d.to || d.scw, rule: d.rule, reason: d.reason })),
      traces,
      render: { layer: 'agents:' + (task || paths[0].skill), scale: 'bubble', frame: 'helio_ly', focus: focus >= 0 ? focus : null,
        label: 'Agent routes', note: traces.length + ' route' + (traces.length > 1 ? 's' : '') + ' traced: green moves were allowed, red ones the runtime refused' + (refused.length ? ' (' + refused.length + ')' : '') + '.', ...render },
      provenance: { routes: 'Maxey0 Context Plane route_task results passed in by the caller', anchors: 'real catalog stars (stars.json); domain stars fixed, others chosen deterministically among the 8 nearest to the parent node\'s star inside the domain\'s 25 ly region', enforcement: 'every move and spawn checked by agent-runtime.js before it happens' },
    };
  }
  const clean = (d) => { const o = { ...d }; delete o.from_pos; delete o.to_pos; delete o.chain; return o; };

  return { star, anchorFor, spawn, addAgent, move, humanHalt, traceRoutes, scws, agents, chain, DOMAIN_ANCHORS };
}

module.exports = { createRuntime, DOMAIN_ANCHORS, ROOT_ID, ROOT_NAME };
