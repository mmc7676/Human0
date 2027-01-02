'use strict';
// Space-at-Scale mission SCW: the bounded space one mission runs in. It is a permission layer over two graphs, and holds
// no bodies of its own:
//   environment graph  (where and when)  universe.js ids: SCW6, SCW7:jupiter, SCW8:jupiter/europa, and landing sites under them
//   context graph      (how)             Maxey0 Context Plane skills: skill:<id>, and the queue of drafted packs
//
// Every node the mission may touch is on a list:
//   read   the agent may sense or look up this node
//   write  the agent may change this node (its own craft, the ground at a site, the mission log, the draft queue)
//   enter  the craft may become a child of this node (the Sun, then Jupiter, then Europa)
// A node on no list does not exist for the agent. The craft's parent changes as it travels; its SCW does not.
//
// check() runs before each action. A refused action changes nothing. The agent can never widen its own SCW: amend() needs
// the human, and even he cannot widen a child past its parent. Closing or halting ends all writes; reads stay.
//
// Pure code: no clock, no network, no storage. Runs in Node (tests, MCP tool) and in the page.

const siteId = (moonId, name) => moonId + '#' + String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ACTIONS = ['launch', 'respond', 'capture', 'scan', 'sample_plume', 'land', 'melt', 'new_probe', 'sample', 'blank_test', 'report', 'finish', 'replan', 'carry_on', 'study', 'film', 'send_film'];
const TEAM_ACTIONS = ['wait', 'message']; // only a craft in a team has these: it may let time pass, and write on the team's board
const WAYS = ['read', 'write', 'enter'];

// The nodes a search-for-life mission needs, worked out from its plan. The human can take any of them away before launch.
// ground: which sites the craft may land on and change (default: all of them). skills: the Context Plane skills that cover the plan.
// board: the team's message board, for a craft that flies in a team.
function missionLists({ id, planet, target, sites, ground, skills = [], board }) {
  const P = 'SCW7:' + planet.toLowerCase(), M = 'SCW8:' + planet.toLowerCase() + '/' + target.toLowerCase(), craft = 'craft:' + id, all = sites.map((s) => siteId(M, s));
  return { ids: { craft, log: 'log:' + id, planet: P, target: M, home: 'SCW7:earth', drafts: 'queue:topic-packs', ...(board ? { board } : {}) },
    read: ['SCW6', 'SCW7:earth', P, M, ...all, craft, 'log:' + id, ...(board ? [board] : []), ...skills.map((s) => 'skill:' + s)],
    write: [craft, 'log:' + id, 'queue:topic-packs', ...(board ? [board] : []), ...(ground ? ground.map((s) => siteId(M, s)) : all)],
    enter: ['SCW6', P, M] };
}

// ---- mining: the same layer, for a craft that flies between asteroids ----
const MINING_ACTIONS = ['consult', 'sense', 'fly', 'survey', 'mine', 'return'];
// A place's id on the solar system graph. A Lagrange point is a position in the solar system and no body, so it is written under it.
const placeId = (name) => name === 'Moon' ? 'SCW8:earth/moon' : /^S[A-Z]L[1-5]$/i.test(name) ? 'SCW6#' + name.toLowerCase() : 'SCW7:' + siteId('', name).slice(1);
// bodies: what the builder agent mapped and the craft may mine. stops: planets and Lagrange points it may fly to but never mine.
// keep_off: look, fly to and assay, but never mine. keep_out: not even look. known: every name this simulator has, so a typo is an error.
// The way home cannot be taken away, so a mission can always end with the craft back at Earth.
function createMiningScw({ id = 'm1', goal, bodies, stops = [], site = 'Earth', skills = [], keep_off = [], keep_out = [], known = [], radius_au, dv_budget_kms, not_after_jd }) {
  const own = ['craft:' + id, 'log:' + id], home = ['SCW6', placeId('Earth')], names = [...new Set([site, ...bodies, ...stops])], labels = {}, uniq = (a) => [...new Set(a)];
  names.concat(known).forEach((n) => { labels[placeId(n)] = n; }); labels.SCW6 = 'the solar system';
  const all = { read: uniq([...home, ...names.map(placeId), ...own, ...skills.map((s) => 'skill:' + s)]), write: uniq([...own, ...bodies.map(placeId)]), enter: uniq([...home, ...names.map(placeId)]) };
  const node = (n) => { const x = String(n).startsWith('skill:') ? String(n) : placeId(String(n).trim()); if (!labels[x] && !all.read.includes(x)) throw new Error('"' + n + '" is not a body, planet, Lagrange point or skill this mission knows, so it cannot be kept off or out. Check the spelling.');
    if (home.includes(x) || x === placeId(site)) throw new Error('The craft starts at ' + site + ' and comes home to Earth, so ' + labels[x] + ' cannot be kept off or out.'); return x; };
  const off = new Set(keep_off.map(node)), out = new Set(keep_out.map(node)), limits = { radius_au, dv_budget_kms, not_after_jd };
  const spec = { ids: { craft: own[0], log: own[1], target: 'SCW6' }, labels, actions: MINING_ACTIONS, approved_by: 'Human0', ...limits, touches: (action, a = {}) => {
    const p = a.target ? placeId(a.target) : null, t = (read, write = own, enter = []) => ({ read, write, enter });
    switch (action) { case 'consult': return t(['skill:' + a.skill]); case 'fly': return t([p], own, ['SCW6', p]); case 'survey': return t([p]); case 'mine': return t([p], [...own, p]); case 'return': return t(home, own, home); default: return t([]); }
  } };
  const owner = createMissionScw({ id: 'SCW1', name: 'Space-at-Scale App + Agents', ...all, ...spec });
  const scw = createMissionScw({ id: 'mission:' + id, name: goal, goal, ...spec, read: all.read.filter((n) => !out.has(n)), write: all.write.filter((n) => !out.has(n) && !off.has(n)), enter: all.enter.filter((n) => !out.has(n)), parent: owner });
  if (!scw.created) throw new Error(scw.problems.join(' ')); return { scw, owner, may: (way, name) => scw.can(way, placeId(name)), knows: (name) => owner.can('read', placeId(name)) };
}

function createMissionScw(spec) {
  const { id, parent = null } = spec, ids = spec.ids, L = {}, refuse = (rule, reason, extra) => ({ ok: false, decision: 'refused', scw: id, rule, reason, ...extra });
  const problems = narrowing(spec, parent && parent.grant()); if (problems.length) return { created: false, id, problems };
  WAYS.forEach((w) => { L[w] = new Set(spec[w] || []); }); const actions = new Set(spec.actions || ACTIONS);
  const lim = { radius_au: spec.radius_au, dv_budget_kms: spec.dv_budget_kms, not_before_jd: spec.not_before_jd == null ? -Infinity : spec.not_before_jd, not_after_jd: spec.not_after_jd == null ? Infinity : spec.not_after_jd };
  const what_if = spec.what_if || (parent && parent.what_if) || null; let state = 'open', why = null; const ledger = [], amendments = [];
  const record = (d) => { ledger.push(d); return d; }, note = record, stopped = () => state !== 'open' ? { state, why, at: id } : parent ? parent.stopped() : null;

  // What each action touches. args.site names a landing site; at is the site the craft stands on.
  function touches(action, args = {}, at = null) {
    if (spec.touches) return spec.touches(action, args, at);
    const s = args.site ? siteId(ids.target, args.site) : at ? siteId(ids.target, at) : null, own = [ids.craft, ids.log], t = (read, write = own, enter = []) => ({ read, write, enter });
    switch (action) {
      case 'launch': return t([ids.home, ids.planet], own, ['SCW6']); case 'capture': return t([ids.planet, ids.target], own, [ids.planet, ids.target]);
      case 'scan': case 'study': return t([s]); case 'sample_plume': return t([ids.target]); case 'land': return t([s], [...own, s]); case 'melt': case 'new_probe': return t([s], [...own, s]);
      case 'sample': case 'blank_test': return t([s]); case 'film': return t([s, ids.planet]); case 'replan': return t([], [ids.log, ids.drafts]); case 'message': return t([ids.board], [ids.log, ids.board]); default: return t([]);
    }
  }
  // what_if: { id, says }: the mission runs in a universe where something never happened. It is a limit like the lists: set before launch, by
  // Human0's words, and an action that does not say it follows from it is refused. A child SCW can't drop it.
  // ctx.dry asks without recording: a planner weighing its options has not tried them.
  function check(action, args = {}, ctx = {}) {
    const note = ctx.dry ? (d) => d : record, base = { action, jd: ctx.jd }, no = (rule, reason, extra) => note(refuse(rule, reason, { ...base, ...extra })), st = stopped();
    if (st) return no('scw-closed', 'This mission\'s SCW is ' + st.state + (st.why ? ' (' + st.why + ')' : '') + '. Its agent can change nothing more.');
    if (!actions.has(action)) return no('scw-action', 'This mission\'s SCW does not allow "' + action + '".');
    if (what_if && args.follows_from !== what_if.id) return no('scw-what-if', 'In this mission\'s universe ' + what_if.says + '. This step does not say that it follows from that, so it is refused.', { node: what_if.id });
    if (ctx.end_jd != null && ctx.end_jd > lim.not_after_jd) return no('scw-dates', 'That would run past the last date this mission is cleared for.', { end_jd: ctx.end_jd });
    if (ctx.start_jd != null && ctx.start_jd < lim.not_before_jd) return no('scw-dates', 'That starts before the first date this mission is cleared for.', { start_jd: ctx.start_jd });
    const T = touches(action, args, ctx.at), say = { read: 'read', write: 'change', enter: 'enter' };
    if (ctx.reads) T.read = T.read.concat(ctx.reads);
    for (const w of WAYS) for (const n of T[w]) if (n && !L[w].has(n)) return no('scw-' + w, 'This mission may not ' + say[w] + ' ' + label(n) + '. It is not on the SCW\'s ' + w + ' list.', { node: n });
    return note({ ok: true, decision: 'allowed', scw: id, ...base, read: T.read.filter(Boolean), write: T.write, enter: T.enter });
  }
  const label = (n) => { if ((spec.labels || {})[n]) return spec.labels[n]; const m = /^SCW8:[^/]+\/([^#]+)(?:#(.*))?$/.exec(n), cap = (s) => s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); return m ? (m[2] ? cap(m[2]) : cap(m[1])) : n.startsWith('SCW7:') ? 'the ' + cap(n.slice(5)) + ' system' : n === 'SCW6' ? 'the solar system' : n; };
  const can = (way, node) => L[way].has(node);

  // The human changes the lists. add/remove: {read:[], write:[], enter:[]}; also radius_au, dv_budget_kms, not_after_jd.
  function amend(change, by) {
    if (by !== 'Human0') return note(refuse('scw-amend', 'Only Human0 can change what a mission\'s SCW allows. The agent asked, and nothing changed.', { action: 'amend', by }));
    const next = { ...spec, ...lim, actions: [...actions] }; WAYS.forEach((w) => { const s = new Set(L[w]); ((change.add || {})[w] || []).forEach((n) => s.add(n)); ((change.remove || {})[w] || []).forEach((n) => s.delete(n)); next[w] = [...s]; });
    ['radius_au', 'dv_budget_kms', 'not_after_jd'].forEach((k) => { if (change[k] != null) next[k] = change[k]; });
    const p = narrowing(next, parent && parent.grant()); if (p.length) return note(refuse('scw-narrow', 'A child SCW can only hold what its parent holds: ' + p.join(' '), { action: 'amend', by }));
    WAYS.forEach((w) => { L[w] = new Set(next[w]); }); ['radius_au', 'dv_budget_kms', 'not_after_jd'].forEach((k) => { lim[k] = next[k]; }); const d = { ok: true, decision: 'allowed', scw: id, action: 'amend', by, change }; amendments.push(d); return note(d);
  }
  const end = (s, reason) => { if (state === 'open') { state = s; why = reason || null; note({ ok: true, decision: s, scw: id, action: s, reason: why }); } return view(); };
  const grant = () => ({ id, what_if, read: L.read, write: L.write, enter: L.enter, actions, ...lim });
  function view() { return { id, name: spec.name || id, parent: parent ? parent.id : null, mission: spec.goal || null, approved_by: spec.approved_by || null, state, why, read: [...L.read], write: [...L.write], enter: [...L.enter], actions: [...actions], limits: { radius_au: lim.radius_au, dv_budget_kms: lim.dv_budget_kms, not_after_jd: lim.not_after_jd === Infinity ? null : lim.not_after_jd }, allowed: ledger.filter((d) => d.decision === 'allowed').length, refused: ledger.filter((d) => d.decision === 'refused').length, amendments: amendments.length }; }
  return { created: true, id, ids, parent, what_if, check, touches, can, amend, close: (r) => end('closed', r), halt: (r) => end('halted', r || 'Human0 halted it'), stopped, grant, view, ledger, siteId: (n) => siteId(ids.target, n), label, limits: lim };
}
// Everything wrong with a child's lists and limits against its parent's. Empty means the child is no wider.
function narrowing(c, p) {
  const out = []; WAYS.concat('actions').forEach((w) => { const bad = (c[w] || []).filter((n) => p && !p[w].has(n)); if (bad.length) out.push(w + ' not held by ' + p.id + ': ' + bad.join(', ') + '.'); });
  const w = (c.write || []).filter((n) => n.startsWith('skill:')); if (w.length) out.push('An agent never writes a Context Plane skill directly (' + w.join(', ') + '); it adds a draft to the queue.');
  if (!(c.radius_au > 0)) out.push('A region radius is needed.'); if (!(c.dv_budget_kms > 0)) out.push('A fuel budget is needed.');
  if (p && p.what_if && c.what_if && c.what_if.id !== p.what_if.id) out.push('It runs in another universe than ' + p.id + '.');
  if (p) { if (c.radius_au > p.radius_au) out.push('Region ' + c.radius_au + ' AU is wider than ' + p.id + '\'s ' + p.radius_au + ' AU.'); if (c.dv_budget_kms > p.dv_budget_kms) out.push('Fuel ' + c.dv_budget_kms + ' km/s is more than ' + p.id + '\'s ' + p.dv_budget_kms + ' km/s.'); if ((c.not_after_jd == null ? Infinity : c.not_after_jd) > p.not_after_jd) out.push('It would outlive ' + p.id + '.'); }
  return out;
}

if (typeof module !== 'undefined') module.exports = { createMissionScw, createMiningScw, missionLists, siteId, placeId, ACTIONS, TEAM_ACTIONS, MINING_ACTIONS };
