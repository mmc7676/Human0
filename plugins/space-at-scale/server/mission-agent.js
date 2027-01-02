'use strict';
// Space-at-Scale mission agents: give an agent a goal (or a script), it plans, flies, surveys, replans and comes home,
// inside an SCW the runtime enforces. Runs in Node (MCP tools) and in the browser (Mission Control page).
//
// Roles (Human0's model): the agent is the pilot; the spacecraft is its body (fuel as delta-v, cargo, sensors); the SCW
// is the region it is cleared to fly in, with physics as law and the edge as a wall; the route is what the agent picks
// inside the SCW. The simulator knows the truth; the agent knows only what it has mapped or sensed; Earth knows only
// what the craft's signals have delivered (light delay). Motion is continuous physics on real ephemerides; the plan
// graph holds only decision nodes (launch, arrival, survey, mine, replan, return).
//
// Two agent kinds act here:
//   builder  - maps a region before anyone flies in: every body inside the SCW with its catalog estimate, plus the
//              moving anchors (Lagrange points) for staging. A mission may plan only over a mapped region.
//   mission  - autonomous (a goal: "return 20,000 kg of platinum to Earth") or scripted (waypoints, no replanning).
//
// Game assumptions, stated in every result: circular-coplanar Hohmann legs with the plane change at the slower point,
// no phasing wait between legs after the first launch window, aerocapture at Earth on return, a fixed stay per stop.

let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const { GM_SUN_KM, AU_KM, LIGHT_S_PER_AU } = CONST.HOME_UNITS, D2R = Math.PI / 180;
const GM_KM = { Earth: 398600.4418, Mars: 42828.37, Jupiter: 126686534, Saturn: 37931187, Venus: 324858.59, Mercury: 22031.78, Uranus: 5793939, Neptune: 6836529 };
// Departure delta-v saved against a low-Earth-orbit start (game assumptions, rounded): the Moon starts outside most of
// Earth's well; a Sun-Earth L1/L2 staging point is already near escape.
const LAUNCH_SITES = { Earth: { offset_kms: 0, note: 'low Earth orbit' }, Moon: { offset_kms: 1.9, note: 'low lunar orbit, outside most of Earth\'s gravity well' }, SEL1: { offset_kms: 3.0, note: 'Sun-Earth L1 staging point' }, SEL2: { offset_kms: 3.0, note: 'Sun-Earth L2 staging point' } };
// Context Plane domains that count as relevant to spaceflight when judging a route_task answer.
const SPACE_DOMAINS = new Set(['engineering', 'math-physical-sciences', 'agentic-systems']);

function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const norm = (a) => Math.hypot(a[0], a[1], a[2]);
const r2 = (v) => Math.round(v * 100) / 100, r0 = (v) => Math.round(v);

function createMissionWorld(core, opts = {}) {
  const PLN = Object.fromEntries(core.PL.map((p) => [p[0], p]));
  const KBN = Object.fromEntries(core.KB.map((k) => [k[0], k]));
  const pos = (name, jd) => {
    if (PLN[name]) return core.plPos(PLN[name], jd);
    if (KBN[name]) return core.kbPos(KBN[name], jd);
    const L = lagrange(name, jd); if (L) return L.pos;
    if (name === 'Moon') { const e = core.plPos(PLN.Earth, jd), m = core.moonRel('Moon', jd); return e.map((c, i) => c + m[i]); }
    return null;
  };
  // ---- Lagrange points: moving anchors tied to a Sun-planet pair ----
  function lagrange(id, jd) {
    const m = /^S([A-Z])L([1-5])$/.exec(id); if (!m) return null;
    const planet = { E: 'Earth', J: 'Jupiter', M: 'Mars', S: 'Saturn', V: 'Venus' }[m[1]]; if (!planet) return null;
    const p = core.plPos(PLN[planet], jd), k = +m[2], gm = core.GMP[planet] || GM_KM[planet], mu = planet === 'Earth' ? 1 / 328901.56 : gm / (gm + GM_SUN_KM); // Earth counts with its Moon
    let q;
    if (k === 1) q = p.map((v) => v * (1 - core.lagrange1D(mu, -1))); else if (k === 2) q = p.map((v) => v * (1 + core.lagrange1D(mu, 1))); else if (k === 3) q = p.map((v) => -v);
    else { const a = (k === 4 ? 60 : -60) * D2R, c = Math.cos(a), s = Math.sin(a); q = [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }
    return { id, pair: 'Sun-' + planet, point: 'L' + k, pos: q, moving: true };
  }
  const aOf = (name) => PLN[name] ? PLN[name][1][0] : KBN[name] ? KBN[name][1] : null;
  const incOf = (name) => PLN[name] ? PLN[name][1][2] : KBN[name] ? KBN[name][3] : 0;

  // Hohmann leg between two heliocentric circular orbits plus a plane change at the slower end (game model).
  function leg(a1, a2, di) {
    const r1 = a1 * AU_KM, r2_ = a2 * AU_KM, at = (r1 + r2_) / 2;
    const v1 = Math.sqrt(GM_SUN_KM / r1), v2 = Math.sqrt(GM_SUN_KM / r2_);
    const vt1 = Math.sqrt(GM_SUN_KM * (2 / r1 - 1 / at)), vt2 = Math.sqrt(GM_SUN_KM * (2 / r2_ - 1 / at));
    const plane = 2 * Math.min(vt2, vt1) * Math.sin(Math.abs(di) * D2R / 2);
    const dv = Math.abs(vt1 - v1) + Math.abs(v2 - vt2) + plane;
    return { dv_kms: dv, days: Math.PI * Math.sqrt(at * at * at / GM_SUN_KM) / 86400 };
  }

  // ---- builder agent: map the region ----
  function buildRegion({ center = 'Sun', radius_au = 5, jd = 2461771.5, element = 'Pt', sensors = ['visible', 'near-ir'] } = {}) {
    if (!(radius_au > 0 && radius_au <= 100)) throw new Error('radius_au must be greater than 0 and at most 100.');
    const q = { element, usd: null, maxAU: null, fromEarth: false };
    const est = core.findMiningTargets(q, jd).targets; // catalog estimates (taxonomy analog x size)
    const bodies = [], skipped = [];
    for (const t of est) { const p = pos(t.name, jd); const r = norm(p); (r <= radius_au ? bodies : skipped).push({ name: t.name, a_au: t.a_au, inc_deg: t.inc_deg, r_au: r2(r), taxonomy: t.taxonomy, analog: t.analog, estimate_kg: t.contained_kg, ppm: t.ppm, density_measured: t.density_measured }); }
    const planets = core.PL.map((p) => p[0]).filter((n) => n !== 'Pluto' && norm(pos(n, jd)) <= radius_au);
    const anchors = ['SEL1', 'SEL2', 'SJL4', 'SJL5', 'SML4', 'SML5'].map((id) => lagrange(id, jd)).filter((L) => norm(L.pos) <= radius_au).map((L) => ({ id: L.id, pair: L.pair, point: L.point, r_au: r2(norm(L.pos)) }));
    return { agent: 'builder', scw: { id: 'SCW1:mission-region', center, radius_au, element, sensors }, jd, mapped: bodies.length, bodies, planets, anchors,
      outside_bound: skipped.map((b) => b.name), note: 'Estimates are catalog analogs (taxonomy x size), not assays. Lagrange points move with their pair.' };
  }

  // ---- the truth the simulator holds (the agent cannot read it until it is close enough to assay) ----
  const truthFactor = (seed, name) => { const u = (fnv1a(seed + ':' + name) % 10000) / 10000; return 0.2 + 1.3 * u; }; // 0.2x to 1.5x the catalog estimate

  function parseGoal(text) {
    const t = String(text || '').toLowerCase().replace(/,/g, '');
    const q = core.parseTask(t);
    const m = /([\d.]+)\s*(billion|million|thousand)?\s*(kg|kilograms?|t\b|tons?|tonnes?|metric tons?)/.exec(t);
    if (!q.element) throw new Error('No material recognized in "' + text + '". Try platinum, gold, nickel, cobalt, lithium, iron or water.');
    if (!m) throw new Error('Say how much, e.g. "return 20,000 kg of platinum to Earth".');
    const mult = { billion: 1e9, million: 1e6, thousand: 1e3 }[m[2]] || 1, unit = /^(t|ton|tonne|metric)/.test(m[3]) ? 1000 : 1;
    return { element: q.element, amount_kg: +m[1] * mult * unit, text };
  }

  // ---- context: which Context Plane skill the agent consulted for a phase, and whether it fits ----
  function consult(context, phase) {
    const r = context && context[phase];
    if (!r) return { phase, status: 'not consulted', note: 'No route_task result supplied for this phase.' };
    const p = (r.paths || [])[0];
    if (!p) return { phase, task: r.task, status: 'gap', note: 'The Context Plane has no skill for this; the agent used its built-in procedure. See the space-mission-operations topic pack proposal.' };
    const fits = SPACE_DOMAINS.has(p.domain);
    return { phase, task: r.task, status: fits ? 'used' : 'gap', skill: p.domain + ' > ' + p.topic + ' > ' + p.concept + ' > ' + p.skill, agent: ((p.agents || []).find((a) => a.role === 'primary') || {}).name || null,
      note: fits ? undefined : 'Best match is outside spaceflight (' + p.domain + '); treated as a gap. See the topic pack proposal.' };
  }

  // ---- mission agent ----
  function runMission(o = {}) {
    const seed = o.seed == null ? 1 : o.seed | 0;
    const kind = o.waypoints && o.waypoints.length ? 'scripted' : 'autonomous';
    const site = o.launch_site || 'Earth'; if (!LAUNCH_SITES[site]) throw new Error('launch_site must be one of ' + Object.keys(LAUNCH_SITES).join(', '));
    const craft = { dv_budget_kms: o.dv_budget_kms || 40, cargo_kg: o.cargo_kg || 25000, process_t_per_day: o.process_t_per_day || 50000, efficiency: o.efficiency || 0.9, stay_days: o.stay_days || 30, sensors: o.sensors || ['visible', 'near-ir'], detect_au: o.detect_au || 0.5 };
    const goal = kind === 'autonomous' ? parseGoal(o.goal) : { element: o.element || 'Pt', amount_kg: 0, text: 'scripted: ' + o.waypoints.join(' > ') };
    const startJD = o.jd || 2461771.5;
    const region = o.region || buildRegion({ radius_au: o.radius_au || 5, jd: startJD, element: goal.element, sensors: craft.sensors });
    const mapped = new Map(region.bodies.map((b) => [b.name, b]));
    // The mission's own SCW: which nodes it may look at, change and enter. A mining mission never flies without one.
    if (!opts.scw) throw new Error('A mission needs its SCW: pass mission-scw.js to createMissionWorld as { scw }.');
    const skillOf = (r) => { const p = r && (r.paths || [])[0]; return p && SPACE_DOMAINS.has(p.domain) ? p.skill : null; }, scripted = (o.waypoints || []).filter((w) => lagrange(w, startJD));
    const guard = opts.scw.createMiningScw({ id: o.id || 'mining-' + seed, goal: goal.text, bodies: [...mapped.keys()], stops: region.planets.concat(region.anchors.map((a) => a.id), scripted), site, skills: Object.values(o.context || {}).map(skillOf).filter(Boolean),
      keep_off: o.keep_off, keep_out: o.keep_out, known: [...Object.keys(PLN), ...Object.keys(KBN), 'Moon', 'SEL1', 'SEL2', 'SJL4', 'SJL5', 'SML4', 'SML5'], radius_au: region.scw.radius_au, dv_budget_kms: craft.dv_budget_kms, not_after_jd: o.not_after_jd });
    [...mapped.keys()].forEach((n) => { if (!guard.may('read', n)) mapped.delete(n); }); // a body off the read list is not on the agent's map
    const scw = region.scw, log = [], telemetry = [], refusals = [], ctx = [], legs = [];
    let halted = false, jd = startJD, dvUsed = 0, cargo = 0, at = site, replans = 0, here = pos(site === 'Earth' ? 'Earth' : site, jd);
    // The human's override: from halt_after_days on, the agent takes no new target and brings the craft home.
    const haltNow = () => { if (halted) return true; if (o.halt_after_days != null && jd - startJD >= o.halt_after_days) { node('human-halt', { note: 'The human halted the mission at day ' + r0(jd - startJD) + '. No new targets; the craft comes home with what it has.' }); halted = true; } return halted; };
    const ctxPhase = (ph) => { let c = consult(o.context, ph); if (c.status === 'used') { const g = guard.scw.check('consult', { skill: skillOf(o.context[ph]) }, { jd }); if (!g.ok) { refuse(g.rule, g.reason, { phase: ph }); c = { phase: ph, task: c.task, status: 'refused', note: g.reason }; } } ctx.push(c); return c; };
    const node = (type, detail) => { if (!legs.length && at === site) here = pos(site, jd); const n = { type, jd: r2(jd), at, ...detail }; log.push(n); report(n); return n; };
    function report(n) { // the craft's signal home: Earth hears it after the light time
      const e = pos('Earth', jd), lt = dist(here, e) * LIGHT_S_PER_AU;
      telemetry.push({ sent_jd: r2(jd), received_jd: r2(jd + lt / 86400), light_minutes: r2(lt / 60), says: n.type + (n.target ? ' ' + n.target : '') + (n.measured_kg != null ? ': measured ' + r0(n.measured_kg) + ' kg' : '') + (n.cargo_kg != null ? ', cargo ' + r0(n.cargo_kg) + ' kg' : '') });
    }
    let quiet = false;
    const refuse = (rule, reason, extra) => { const r = { decision: 'refused', rule, reason, jd: r2(jd), ...extra }; if (!quiet) { refusals.push(r); log.push({ type: 'refused', ...r }); } return r; };
    // Every candidate leg is checked before the agent commits: mapped, inside the SCW at arrival, fuel left for the trip home.
    function check(target) {
      // Lists first, asked quietly: a place taken off them is refused as that, not as unmapped. fly(), survey and mining ask again and record it.
      if (guard.knows(target)) for (const a of kind === 'autonomous' ? ['fly', 'survey', 'mine'] : ['fly']) { const g = guard.scw.check(a, { target }, { jd, dry: true }); if (!g.ok) return refuse(g.rule, g.reason, { target }); }
      if (!mapped.has(target) && !region.planets.includes(target) && !lagrange(target, jd)) return refuse('unmapped', target + ' is not in the mapped region. The builder agent maps a region before a mission may plan in it.', { target });
      const bad = opts.laws && opts.laws.check('fly'); if (bad) return refuse(bad.rule, bad.reason, { target, law: bad.law });
      const fromA = at === site ? 1 : aOf(at) || norm(here), toA = aOf(target) || norm(pos(target, jd));
      const l = leg(fromA, toA, incOf(target) - (at === site ? 0 : incOf(at)));
      const depart = at === site ? Math.max(0.2, l.dv_kms - LAUNCH_SITES[site].offset_kms) : l.dv_kms;
      const arrive = pos(target, jd + l.days), r = norm(arrive);
      if (r > scw.radius_au) return refuse('scw-boundary', target + ' would be ' + r2(r) + ' AU from the Sun at arrival, outside the ' + scw.radius_au + ' AU region this mission is cleared to fly. The agent cannot leave its SCW.', { target });
      if (opts.reach_au && r > opts.reach_au) return refuse('scw-boundary', target + ' would be ' + r2(r) + ' AU from the Sun on arrival, and the space graph says the solar system reaches ' + r2(opts.reach_au) + ' AU.', { target, limit: 'reach_km of the Solar System' });
      const home = leg(aOf(target) || r, 1, incOf(target)).dv_kms; // a Lagrange point is priced from where it will be on arrival, as the trip home is
      if (!(dvUsed + depart + home <= craft.dv_budget_kms + 1e-9)) return refuse('fuel-reserve', 'Going to ' + target + ' costs ' + r2(depart) + ' km/s and the trip home ' + r2(home) + ' km/s; with ' + r2(dvUsed) + ' km/s used, that passes the ' + craft.dv_budget_kms + ' km/s budget. The agent always keeps fuel to return.', { target });
      const back = jd + l.days + (mapped.has(target) ? craft.stay_days : 0) + leg(aOf(target) || r, 1, incOf(target)).days, d = guard.scw.check('fly', { target }, { jd, end_jd: back, dry: true });
      if (!d.ok) return refuse(d.rule, d.reason, { target });
      return { ok: true, target, dv_kms: depart, days: l.days, arrive, home_kms: home, home_by_jd: back };
    }
    function fly(c, why) {
      const g = guard.scw.check('fly', { target: c.target }, { jd, end_jd: c.home_by_jd }); if (!g.ok) { refuse(g.rule, g.reason, { target: c.target }); return false; }
      const from = here, t0 = jd; dvUsed += c.dv_kms; jd += c.days; here = c.arrive;
      legs.push({ from: at, to: c.target, depart_jd: r2(t0), arrive_jd: r2(jd), dv_kms: r2(c.dv_kms), days: r0(c.days), why, path: [from, c.arrive] });
      at = c.target; node('arrive', { target: c.target, dv_kms: r2(c.dv_kms), days: r0(c.days) }); return true;
    }
    // Yield per stay: rock processed (t/day x days) x grade x extraction efficiency, capped by the body's content and the cargo hold.
    const perStay = (ppm, contained) => Math.min(craft.process_t_per_day * 1000 * craft.stay_days * ppm * 1e-6 * craft.efficiency, contained);
    function surveyAndMine(target) {
      if (!craft.sensors.includes('near-ir')) { refuse('sensor', 'Assay needs a near-infrared spectrometer; this craft carries ' + craft.sensors.join(', ') + '. Without an assay the agent will not mine or pick more targets.', { target }); return null; }
      const b = mapped.get(target); if (!b) return 0;
      const look = guard.scw.check('survey', { target }, { jd }); if (!look.ok) { refuse(look.rule, look.reason, { target }); return 0; }
      const f = truthFactor(seed, target), want_ = perStay(b.ppm, b.estimate_kg), got = perStay(b.ppm * f, b.estimate_kg * f);
      node('survey', { target, expected_kg: r0(want_), measured_kg: r0(got), grade_ppm_catalog: r2(b.ppm), grade_ppm_measured: r2(b.ppm * f) });
      const dig = guard.scw.check('mine', { target }, { jd }); if (!dig.ok) { b.assayed_kg = got; refuse(dig.rule, dig.reason, { target }); return 0; } // assayed, and nothing taken
      const take = Math.min(got, craft.cargo_kg - cargo, Math.max(0, wantTotal - cargo));
      jd += craft.stay_days; cargo += take; b.assayed_kg = got;
      node('mine', { target, mined_kg: r0(take), cargo_kg: r0(cargo) });
      return take;
    }
    // Remote assay: bodies within sensor range of the craft are measured from a distance (true grade within 10%).
    function senseNearby() {
      const seen = [];
      for (const b of mapped.values()) if (b.assayed_kg == null && b.remote_ppm == null && dist(pos(b.name, jd), here) <= craft.detect_au) { b.remote_ppm = b.ppm * truthFactor(seed, b.name) * (0.9 + 0.2 * ((fnv1a('n' + seed + b.name) % 100) / 100)); seen.push(b.name); }
      if (seen.length) guard.scw.check('sense', {}, { jd, reads: seen.map(opts.scw.placeId) });
      if (seen.length) node('sense', { bodies: seen, note: seen.length + ' bod' + (seen.length > 1 ? 'ies' : 'y') + ' within ' + craft.detect_au + ' AU measured remotely' });
    }
    const expected = (b) => perStay(b.remote_ppm != null ? b.remote_ppm : b.ppm, b.estimate_kg);

    // 1. plan
    ctxPhase('plan');
    const feasible = [...mapped.values()].reduce((s, b) => s + perStay(b.ppm, b.estimate_kg), 0);
    node('plan', { kind, goal: goal.text, launch_site: site, mapped_bodies: mapped.size, estimated_one_stay_each_kg: r0(feasible) });
    if (kind === 'autonomous' && goal.amount_kg > craft.cargo_kg) node('note', { note: 'The goal (' + r0(goal.amount_kg) + ' kg) is larger than one craft\'s cargo (' + craft.cargo_kg + ' kg). This run flies one trip and reports the shortfall.' });
    if (kind === 'autonomous' && goal.amount_kg > feasible) node('note', { note: 'One stay at every mapped body is estimated to yield ' + r0(feasible) + ' kg, less than the goal.' });
    // first launch waits for a real launch window to the first target
    const want = Math.min(goal.amount_kg || craft.cargo_kg, craft.cargo_kg), wantTotal = want;
    // Weigh every unassayed mapped body; checks run quietly, then one example of each rule that ruled options out is recorded.
    const pick = () => {
      const opts = [], out = {}; quiet = true;
      for (const b of mapped.values()) { if (b.assayed_kg != null) continue; const c = check(b.name); if (c.ok) opts.push({ c, score: Math.min(expected(b), want - cargo) / (c.dv_kms + 0.5) }); else (out[c.rule] = out[c.rule] || []).push(c); }
      quiet = false;
      const counts = Object.entries(out).map(([k, v]) => v.length + ' by ' + k);
      if (counts.length) { node('weigh', { options: opts.length, ruled_out: counts.join(', ') }); Object.values(out).forEach((v) => refuse(v[0].rule, v[0].reason, { target: v[0].target, ...(v[0].law ? { law: v[0].law } : {}), also: v.length - 1 })); }
      return opts.sort((a, b) => b.score - a.score)[0];
    };

    if (kind === 'scripted') {
      ctxPhase('navigate');
      for (const w of o.waypoints) { let c = check(w); if (!c.ok) break; if (!legs.length && KBN[w]) { try { const lw = core.planMission(w, jd).launch_windows_jd[0]; if (lw > jd) { jd = lw; node('launch-window', { target: w }); c = check(w); } } catch (e) { /* planets have no mission plan */ } } if (!c.ok || !fly(c, 'scripted waypoint')) break; if (mapped.has(w)) surveyAndMine(w); }
    } else {
      let best = haltNow() ? null : pick();
      if (halted) node('stop', { note: 'Halted before launch; the craft never left.' });
      else if (!best) node('abort', { note: 'No mapped target is reachable within the SCW and the fuel budget.' });
      else {
        try { const lw = core.planMission(best.c.target, jd).launch_windows_jd[0]; if (lw > jd) { jd = lw; node('launch-window', { target: best.c.target }); best = pick(); } } catch (e) { /* keep current date */ }
        if (!best) node('abort', { note: 'By the launch window no target fits the SCW and the fuel budget any more. The craft never left.' });
        else if (!haltNow()) {
          ctxPhase('navigate');
          node('launch', { target: best.c.target });
          let got = null; if (fly(best.c, 'best expected yield per km/s')) { ctxPhase('survey'); got = surveyAndMine(best.c.target); }
          while (got !== null && cargo < want - 1e-6 && !haltNow() && replans < 6) {
            const short = want - cargo;
            senseNearby();
            const next = pick();
            if (!next) { node('stop', { note: 'Short by ' + r0(short) + ' kg; no further target fits the SCW and the fuel reserve.' }); break; }
            replans++; ctxPhase('replan');
            node('replan', { target: next.c.target, short_kg: r0(short), note: 'Found less than planned; next best reachable target with fuel kept for home.' });
            if (!fly(next.c, 'replan ' + replans)) break;
            got = surveyAndMine(next.c.target);
          }
        }
      }
    }
    // 3. return home (aerocapture at Earth: no capture burn)
    if (at !== site && legs.length) {
      ctxPhase('return');
      guard.scw.check('return', {}, { jd }); const back = leg(aOf(at) || norm(here), 1, incOf(at)), from = here; dvUsed += back.dv_kms; jd += back.days; here = pos('Earth', jd);
      legs.push({ from: at, to: 'Earth', depart_jd: r2(jd - back.days), arrive_jd: r2(jd), dv_kms: r2(back.dv_kms), days: r0(back.days), why: 'return with cargo', path: [from, here] });
      at = 'Earth'; node('home', { cargo_kg: r0(cargo) });
    }
    const delivered = cargo; guard.scw.close(legs.length ? 'the craft is home' : 'the craft never left');
    const score = { goal_kg: kind === 'autonomous' ? r0(goal.amount_kg) : null, delivered_kg: r0(delivered), delivered_fraction: kind === 'autonomous' ? r2(Math.min(1, delivered / goal.amount_kg)) : null,
      dv_used_kms: r2(dvUsed), dv_budget_kms: craft.dv_budget_kms, stayed_in_bounds: legs.every((l) => norm(l.path[1]) <= scw.radius_au + 1e-9), replans,
      mission_days: r0(jd - startJD), refused_options: refusals.length, halted_by_human: halted };
    return { agent: kind + ' mission', goal, launch_site: { id: site, ...LAUNCH_SITES[site] }, scw, permissions: guard.scw.view(), craft, score, legs: legs.map(({ path, ...l }) => l), log, telemetry, context: ctx, refusals,
      region: { mapped: region.mapped, anchors: region.anchors.filter((a) => guard.may('read', a.id)), planets: region.planets.filter((p) => guard.may('read', p)) }, paths: legs.map((l) => l.path),
      assumptions: 'Game model: Hohmann legs with the plane change at the slower end, no phasing wait after the first launch window, aerocapture at Earth, ' + craft.stay_days + '-day stay per stop processing ' + craft.process_t_per_day.toLocaleString() + ' t of rock a day at ' + craft.efficiency * 100 + '% extraction, solar-electric propulsion (delta-v budget ' + craft.dv_budget_kms + ' km/s). True grade is the catalog grade times a seeded factor from 0.2 to 1.5 (seed ' + seed + ').' };
  }

  return { buildRegion, runMission, lagrange, leg, parseGoal, pos, LAUNCH_SITES, truthFactor };
}

if (typeof module !== 'undefined') module.exports = { createMissionWorld, LAUNCH_SITES };
