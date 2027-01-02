// The missions page's half of a save in Neo4j. The page never writes to the graph and holds no login: the only server it can reach has no
// sign-in, so a write there would be open to anyone. When a live flight ends, the page packs it into one file (flight-file.js) and hands it
// to Human0. The mission program on his own computer flies it again on Neo4j's numbers, asks for his yes, and saves it.
window.SAS_FLIGHT_SAVE = (function () {
  'use strict';
  const plain = (x) => JSON.parse(JSON.stringify(x));
  // Notes every yes given on the page during the flight, with the number of steps flown by then, so the flight can be flown again in the same order.
  function watch(M, pilot, now = () => new Date().toISOString()) {
    const yeses = [], real = M.approve;
    M.approve = (ids, by) => { const could = M.waiting().filter((w) => w.kind !== 'needs-draft'), after = pilot.history.length, r = real(ids, by); if (r.ok) could.filter((w) => r.approved.includes(w.id)).forEach((w) => yeses.push(plain({ id: w.id, to: w.asks, after, at: now(), ...(w.pack ? { pack: w.pack } : {}) }))); return r; };
    return yeses;
  }
  // Claude looks at the sensors, then decides. A yes given in between was not among what it saw, and the record must not say that it was.
  const looked = (yeses) => { yeses.seen = yeses.length; }, stepped = (yeses, n) => { yeses.forEach((y, i) => { if (i >= (yeses.seen || 0) && y.after === n - 1) y.deciding = true; }); };
  // The flight as the program needs it. What the sensors showed is left out: the program works it out again and saves its own.
  // o: { id, at, options, seed, forbid, source, tables, how, plan, pilot, sim, yeses }
  function flight(o) {
    const T = o.pilot.trace, rows = T.filter((r) => r.by === 'Claude' && r.n), before = (r) => { const i = T.indexOf(r); return T.slice(0, i).filter((x) => x.by === 'Claude' && x.n).length; };
    return plain({ id: o.id, flown_on: 'the missions page', created_at: o.at, goal: o.options.instructions, options: { ...o.options, instructions: undefined, seed: undefined }, seed: o.seed, forbid: o.forbid,
      read_from: { source: 'Neo4j', through: o.source.through, at: new Date(o.source.at).toISOString(), sha256: o.numbers }, know_how: { label: o.how.label, live: o.how.live, skills: o.how.skills },
      decisions: rows.map((r) => ({ n: r.n, action: r.action, args: r.args, why: r.why, ...(r.skill ? { skill: r.skill.id } : {}), jd: r.jd, until: r.refused ? r.jd : r.until, outcome: r.outcome, ...(r.refused ? { refused: r.refused } : {}), done_at: r.done_at })),
      yeses: o.yeses, told: T.filter((r) => r.by === 'Human0' && r.says).map((r) => ({ after: before(r), at: r.done_at, says: r.says })), calls: o.pilot.calls });
  }
  // Why this flight can't be saved, in words, or an empty list. The program asks the same two questions.
  const missing = (F, o) => F.missing({ goal: o.options.instructions, agent: 'Claude', halted: o.sim.S.halted, read_from: { source: o.source.from === 'neo4j' ? 'Neo4j' : 'memory' }, steps: o.plan.steps, decisions: o.pilot.trace.filter((r) => r.by === 'Claude' && r.n) }, o.sim);
  const unfit = (F, f) => { try { F.shape(f, Date.now()); return []; } catch (e) { return [e.message]; } };
  // downloads: a promise of the page's file access. Resolves to { ok, says }.
  async function hand(downloads, F, text) {
    const r = F.unpack(text); if (r.problem) return { ok: false, says: r.problem }; let d; try { d = await downloads; } catch (e) { d = null; }
    if (!d || typeof d.save !== 'function') return { ok: false, says: 'This view of the page can\u2019t save files. Open it on claude.ai, on the computer you save missions from, or copy the flight.' };
    try { await d.save({ filename: F.nameOf(r.flight), data: text }); return { ok: true, name: F.nameOf(r.flight), code: F.show(r.code) }; } catch (e) { return { ok: false, says: 'The file was not saved. Press the button again and allow it.' }; }
  }
  return { watch, looked, stepped, flight, missing, unfit, hand };
})();
