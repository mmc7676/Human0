'use strict';
// Space-at-Scale: joins the mission loop, the mission's SCW, the Context Plane skills and planning-in-flight to one live flight.
//
//   loop.run()  ->  prepareMission()  ->  sim (checked by the SCW, guided by the graph)  <->  replanner  <->  topic generator
//
// Everything that waits for the human sits in one list, waiting(). approve() takes any or all of it in one yes.
// The craft never waits for that yes: it flies its first plan until a new action opens.

// Where in a flight each craft action is open, so a step nobody has a recipe for still puts its skill in front of the pilot in time.
const STAGE = { launch: ['earth'], capture: ['arrival'], scan: ['orbit'], sample_plume: ['orbit'], land: ['orbit', 'surface'], melt: ['surface'], sample: ['surface'], film: ['surface'], send_film: ['surface', 'orbit'], report: ['orbit', 'surface'] };

// team: { id, name, crafts: [{ id, planet, target, sites, ground }] }. The craft's space is then a child of the team's, which is a child of SCW1.
function prepareMission({ loop, run, packs, engine, world, id = 'm1', opts = {}, forbid = {}, ground, team }) {
  // engine: { live: live-mission.js, scw: mission-scw.js, replan: mission-replan.js }; world: { core, life, pos }
  if (!run.gate.open) throw new Error('The mission gate is closed: ' + run.gate.reason); if (!['search-for-life', 'film-eclipse', 'custom'].includes(run.plan.type)) throw new Error('Live flights cover icy moons only.');
  if (run.plan.type === 'film-eclipse' && world.life.eclipse_systems) world = { ...world, life: { ...world.life, SYSTEMS: world.life.eclipse_systems } };
  const target = opts.target || run.plan.target || (run.environment.summary.best || {}).moon, sys = world.life.SYSTEMS[target]; if (!sys) throw new Error('The app has no craft that can fly to ' + (target || 'a place nobody named') + '.'); const eclipse = run.plan.type !== 'search-for-life' && world.life.sky ? { sky: world.life.sky(sys.planet), core: engine.eclipse } : null, sites = sys.sites.map((s) => s[0]), approved = run.added.map((a) => packs.find((p) => p.id === a.pack)), skills = run.skills.map((k) => { const s = run.plan.steps.find((x) => x.id === k.step); return s && s.action && STAGE[s.action] ? { ...k, stages: STAGE[s.action] } : k; }), radius_au = opts.radius_au || 6, dv_budget_kms = opts.dv_budget_kms || 40;
  if (opts.universe && (run.plan.type === 'film-eclipse' || eclipse) && opts.universe.factors.G) throw new Error('Eclipses are not worked out yet for a universe with other gravity: its moons keep other times.');
  const board = team ? 'board:' + team.id : undefined, all = engine.scw.missionLists({ id, planet: sys.planet, target, sites, skills: skills.map((s) => s.id), board }), actions = team ? engine.scw.ACTIONS.concat(engine.scw.TEAM_ACTIONS) : undefined, limits = { radius_au, dv_budget_kms, not_after_jd: opts.not_after_jd };
  // The owner SCW holds the most any mission here may do. The mission SCW is its child, minus what the human takes away.
  const whole = { ...all }; if (team) team.crafts.forEach((c) => { const l = engine.scw.missionLists({ ...c, board }); ['read', 'write', 'enter'].forEach((w) => { whole[w] = [...new Set([...whole[w], ...l[w]])]; }); });
  const owner = engine.scw.createMissionScw({ id: 'SCW1', name: 'Space-at-Scale App + Agents', ...whole, actions, ...limits, approved_by: 'Human0' }), mine = { ...all }; if (ground) mine.write = engine.scw.missionLists({ id, planet: sys.planet, target, sites, ground, board }).write;
  const heard = new Set([...all.read, ...all.write, ...all.enter]); Object.values(forbid).flat().forEach((n) => { if (!heard.has(n) && !heard.has(engine.scw.siteId(all.ids.target, n))) throw new Error('"' + n + '" is not a landing site on ' + target + ' or a node this mission knows, so it cannot be kept off or out. Check the spelling.'); });
  ['read', 'write', 'enter'].forEach((w) => { const f = new Set((forbid[w] || []).flatMap((n) => [n, engine.scw.siteId(all.ids.target, n)])); mine[w] = mine[w].filter((n) => !f.has(n)); });
  // The team's space holds what all its craft may do together, and nothing one of them was told to keep off.
  const shared = team ? engine.scw.createMissionScw({ id: 'mission:' + team.id, name: team.name, goal: team.name, ids: whole.ids, ...Object.fromEntries(['read', 'write', 'enter'].map((w) => { const off = new Set((forbid[w] || []).flatMap((n) => [n, engine.scw.siteId(all.ids.target, n)])); return [w, whole[w].filter((n) => !off.has(n))]; })), actions, ...limits, parent: owner, approved_by: 'Human0' }) : null; if (shared && !shared.created) throw new Error(shared.problems.join(' '));
  const made = engine.scw.createMissionScw({ id: 'mission:' + id, name: run.instructions, goal: run.instructions, ...mine, actions, ...limits, parent: shared || owner, approved_by: 'Human0' }); if (!made.created) throw new Error(made.problems.join(' '));
  const replanner = engine.replan.createReplanner({ loop, approved }), sim = engine.live.createLiveMission(world, { ...opts, laws: world.laws, reach_au: world.reach_au, kind: run.plan.type, eclipse, goal: run.instructions, target, scw: made, replanner, skills }), drafts = new Map(), key = (r) => 'pack:' + r.requests[0].proposed_topic;
  const missing = (r) => r.skills.filter((k) => !made.can('read', 'skill:' + k.id));

  function waiting() { // one row per thing that needs the human
    return replanner.records.flatMap((r) => {
      if (r.status === 'covered') { const m = missing(r); return m.length ? [{ id: 'skills:' + r.n, kind: 'allow-skills', objective: r.objective, skills: m.map((k) => ({ id: k.id, label: k.label, path: k.path })), asks: 'Let this mission read ' + m.map((k) => k.label).join(', ') + ' so the craft can go ahead: ' + r.objective + '.' }] : []; }
      const d = drafts.get(key(r)), ready = packs.filter((p) => !replanner.overlay.includes(p) && covers(r, p)), pack = ready[0] || (d && d.status === 'waiting for Human0' ? d.pack : null);
      return [{ id: 'pack:' + r.n, kind: pack ? 'approve-pack' : 'needs-draft', objective: r.objective, request: r.requests[0], pack, draft: d ? { status: d.status, calls: d.calls, problems: d.problems || [], notes: d.notes || [] } : null, asks: pack ? 'Approve the topic pack "' + pack.topic.label + '" (' + pack.skills.length + ' skills) so the craft can go ahead: ' + r.objective + '.' : 'No pack covers this yet. The topic generator can draft one.' }];
    });
  }
  const covers = (r, p) => engine.replan.findOf(r).scope.includes(p.topic.id) && r.steps.every((s) => loop.scoreStep(s.task, p, replanner.overlay).score >= loop.thresholds().local);
  function approve(ids, by) {
    if (by !== 'Human0') return { ok: false, reason: 'Only Human0 approves.' }; const want = ids === 'all' ? null : new Set([].concat(ids)), done = [];
    waiting().filter((w) => !want || want.has(w.id)).forEach((w) => { if (w.kind === 'needs-draft') return; if (w.pack) replanner.approve(w.pack, by);
      const r = replanner.records.find((x) => x.objective === w.objective); if (r.status !== 'covered') return; const add = { add: { read: r.skills.map((k) => 'skill:' + k.id) } }; const up = [owner, shared].filter(Boolean).reduce((r, s) => (r.ok ? s.amend(add, by) : r), { ok: true }), down = up.ok ? made.amend(add, by) : up; if (down.ok) done.push(w.id); else done.push(w.id + ' refused: ' + down.reason); });
    return { ok: true, approved: done, still_waiting: waiting().map((w) => w.id) };
  }
  // Drafts a pack for the first request that has none. ask(prompt, {signal, kind}) is the caller's model call.
  async function draft(ask, { signal, at } = {}) { const w = waiting().find((x) => x.kind === 'needs-draft' && !(x.draft && x.draft.status === 'waiting for Human0')); if (!w) return null; const g = await engine.replan.generateTopic({ req: w.request, packs, loop, ask, signal, at }); drafts.set('pack:' + w.request.proposed_topic, g); return g; }
  return { sim, scw: made, team: shared, owner, replanner, skills, waiting, approve, draft, drafts };
}

if (typeof module !== 'undefined') module.exports = { prepareMission };
