'use strict';
// Space-at-Scale live missions: a simulator that moves one decision at a time, and the pilot that asks a model for each one.
//
// createLiveMission(...)  The simulator. It holds the truth (ice, life, faults). act() checks one action against physics
//                         and the SCW's laws, then resolves only that action and moves time forward. Nothing later is
//                         computed, and no finished mission exists until the pilot has made one.
// observe()               Everything the pilot may know: what the craft's sensors have shown so far. The truth is not in it.
// createPilot(...)        One model call per decision, with a hard cap. If the model cannot be reached or keeps answering
//                         badly, the flight stops and says so. There is no rule-based fallback.
//
// Optional, wired by mission-integrate.js: o.scw checks every action against the mission's read, write and enter lists;
// o.laws refuses a move that rests on a law that does not hold there (mission-graph.js);
// o.skills puts the Context Plane skills that cover the current stage in front of the pilot; o.replanner lets the craft find
// something it didn't expect and send it back to planning. Without them the simulator behaves as it did before.
//
// Runs in Node (tests) and in the browser (app/mission-view.js). No network code: the caller passes in ask(prompt).
//
// Game model. Real: planet positions, launch windows, transfer energy (Hohmann, or a Lambert solution for the fast route),
// light delay, melt physics. Game values: capture cost and time, electronics life under radiation, ice and terrain per
// site, faults, landing risk, heater risk, whether life is there, instrument behavior.

let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const { LIGHT_S_PER_AU, AU_KM, GM_SUN_KM: MU_SUN } = CONST.HOME_UNITS, GM_EARTH = 398600.4418, DAY = 86400;
function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }
const u01 = (key) => fnv1a(key) / 4294967296;
const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10, r0 = (v) => Math.round(v);
const norm = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (a, x, b, y) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
const day = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 10);

// ---- the fast route: a two-body arc that leaves Earth on one date and meets the planet on another (Lambert's problem) ----
function lambert(a, b, days, mu = MU_SUN) { // positions in AU, returns the velocities at both ends in km/s; prograde, less than one turn
  const R1 = a.map((x) => x * AU_KM), R2 = b.map((x) => x * AU_KM), t = days * DAY, n1 = norm(R1), n2 = norm(R2);
  let th = Math.acos(Math.max(-1, Math.min(1, dot(R1, R2) / (n1 * n2)))); if (R1[0] * R2[1] - R1[1] * R2[0] < 0) th = 2 * Math.PI - th;
  const A = Math.sin(th) * Math.sqrt(n1 * n2 / (1 - Math.cos(th))); if (Math.abs(A) < 1) return null;
  const C = (z) => z > 1e-6 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-6 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : 0.5;
  const Sf = (z) => z > 1e-6 ? (Math.sqrt(z) - Math.sin(Math.sqrt(z))) / Math.pow(z, 1.5) : z < -1e-6 ? (Math.sinh(Math.sqrt(-z)) - Math.sqrt(-z)) / Math.pow(-z, 1.5) : 1 / 6;
  const y = (z) => n1 + n2 + A * (z * Sf(z) - 1) / Math.sqrt(C(z)), F = (z) => { const Y = y(z); return Y < 0 ? -Infinity : Math.pow(Y / C(z), 1.5) * Sf(z) + A * Math.sqrt(Y) - Math.sqrt(mu) * t; };
  let lo = -40, hi = 4 * Math.PI * Math.PI - 1e-6; if (F(hi) < 0) return null; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; F(m) < 0 ? lo = m : hi = m; }
  const Y = y((lo + hi) / 2), f = 1 - Y / n1, g = A * Math.sqrt(Y / mu), gd = 1 - Y / n2;
  return { v1: lin(R2, 1 / g, R1, -f / g), v2: lin(R2, gd / g, R1, -1 / g) };
}
function arcPoints(a, v, days, n = 160, mu = MU_SUN) { // follows that arc under the Sun's gravity (RK4), for drawing and for checking
  let r = a.map((x) => x * AU_KM), u = v.slice(); const out = [a.slice()], sub = 8, h = days * DAY / (n * sub), acc = (p) => { const k = -mu / Math.pow(norm(p), 3); return [p[0] * k, p[1] * k, p[2] * k]; };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < sub; j++) { const k1 = u, l1 = acc(r), k2 = lin(u, 1, l1, h / 2), l2 = acc(lin(r, 1, k1, h / 2)), k3 = lin(u, 1, l2, h / 2), l3 = acc(lin(r, 1, k2, h / 2)), k4 = lin(u, 1, l3, h), l4 = acc(lin(r, 1, k3, h)); r = r.map((x, q) => x + h / 6 * (k1[q] + 2 * k2[q] + 2 * k3[q] + k4[q])); u = u.map((x, q) => x + h / 6 * (l1[q] + 2 * l2[q] + 2 * l3[q] + l4[q])); }
    out.push(r.map((x) => x / AU_KM));
  }
  return out;
}

// Per moon: electronics life in life-days, share spent per day while touring the planet's radiation belts, direct-capture
// cost, and how likely a plume is to be active. Game values; Jupiter's belts really are the harsh ones.
const HARSH = {
  Europa: { life: 300, tour_wear: 0.3, direct_kms: 7.5, plume: 0.4 }, Ganymede: { life: 1200, tour_wear: 0.15, direct_kms: 6.5, plume: 0 }, Callisto: { life: 2000, tour_wear: 0.1, direct_kms: 6, plume: 0 },
  Enceladus: { life: 1200, tour_wear: 0.05, direct_kms: 6, plume: 0.95 }, Titan: { life: 2000, tour_wear: 0.05, direct_kms: 4, plume: 0 },
};
const GAME = { life_prior: 0.3, cruise_wear: 1 / 25, orbit_wear: 1, surface_wear: 0.5, pass_days: 5, boost: 1.6, heater_risk_per_10_days: 0.04, sonar_km: 1, landing_risk: { smooth: 0.02, broken: 0.1, 'very rough': 0.3 } };
const INSTR = { 'mass-spectrometer': { sens: 0.85, abiotic: 0.15, noise: 0.03, sees: 'organic molecules' }, microscope: { sens: 0.6, abiotic: 0.05, noise: 0.02, sees: 'cell-like structures' } };
const EVIDENCE = ['none', 'possible', 'repeated', 'independent'];
const EVIDENCE_MEANS = { none: 'no signal seen, or not tested', possible: 'at least one signal seen', repeated: 'the same instrument saw a signal twice, and the blank test was clean', independent: 'two different instruments saw a signal, and the blank test was clean' };

const FAULTS = {
  leak: { says: 'A fuel tank is losing pressure.', options: { isolate: 'seal the tank now and lose the 3 km/s in it for certain', monitor: 'keep using the tank: it may settle after losing 1 km/s, or fail and take 7 km/s; roughly even odds' } },
  storm: { says: 'A solar storm will reach the craft within hours.', options: { shield: 'turn the fuel tank toward the Sun: costs 0.8 km/s and 8 life-days', ride: 'keep pointing at Earth: costs somewhere between 10 and 45 life-days' } },
  radar: { says: 'The ice radar failed its self-test. Its readings may be twice as noisy.', options: { recalibrate: 'spend 5 life-days on a repair that works about 7 times in 10', leave: 'accept noisier readings and save the electronics' } },
};

// o.universe: a changed universe (missionUniverse in what-if.js). The craft then flies, and senses, by that universe's constants.
function createLiveMission(world_, o = {}) {
  const U = o.universe || null, { core, life, pos, graph } = U ? U.wrap(world_) : world_, LIGHT = U ? U.light_s_per_au : LIGHT_S_PER_AU, MU = U ? U.gm_sun : MU_SUN, GME = U ? U.gm_earth : GM_EARTH;
  const target = o.target || life.lifeTarget(o.goal) || 'Europa', sys = life.SYSTEMS[target], H = U && HARSH[target] ? { ...HARSH[target], direct_kms: r2(HARSH[target].direct_kms * U.speed) } : HARSH[target]; if (!sys || !H) throw new Error('No ocean-world record for ' + target + '.');
  // The mission is deployed on the space graph (space-graph.js), on the bodies the app draws. The craft is one agent node
  // there, parented to the body it orbits; it moves one link at a time, and a target the graph lacks cannot be flown to.
  if (graph) { if (!graph.has(target) || graph.parentOf(target).name !== sys.planet) throw new Error(target + ' is not on the solar system graph under ' + sys.planet + '.'); }
  const agent = graph ? graph.deploy(o.craft_name || 'Mission craft', 'Earth', { mission: target }) : null, hop = (to) => { if (agent && !S.over) for (const n of graph.route(agent.links[0].to, to).slice(1)) { const c = graph.cross(agent, n.id, S.jd); if (c && c.refused) throw new Error(c.reason); } };
  // o.craft_key: several craft in one world. Ice, ground, plumes, life and finds are the world's, the same for all of them; faults,
  // instrument noise, landings and contamination are each craft's own (ownRnd). Without a key nothing changes.
  // What this mission can do. A search for life carries melt probes; an eclipse film carries cameras; a mission of a kind nobody
  // has a recipe for carries both, and its steps say which it uses. o.eclipse: { sky, core: eclipse-core.js }, for anything that films.
  const kind = o.kind || 'search-for-life', films = kind !== 'search-for-life' && !!o.eclipse, probes_ = kind !== 'film-eclipse', EC = films ? o.eclipse.core : null, SKY = films ? o.eclipse.sky : null, gear = probes_ ? 'probe' : 'camera';
  const seed = o.seed == null || o.seed === '' ? 1 : o.seed, rnd = (k) => u01('live:' + seed + ':' + target + ':' + k), ownRnd = (k) => (o.craft_key ? rnd(o.craft_key + ':' + k) : rnd(k)), scw = o.scw || null, plans = o.replanner || null, radius = scw ? scw.limits.radius_au : o.radius_au || 6, budget = scw ? scw.limits.dv_budget_kms : o.dv_budget_kms || 40, start = o.jd || 2461771.5, goal = o.goal || 'search for life on ' + target;
  const craft = { sterilized: o.sterilized !== false, sensors: o.sensors || (probes_ ? ['visible', 'radar'] : ['visible']), instruments: Object.keys(INSTR), probe_kw: o.probe_kw || 10, tether_km: o.tether_km || 15, probes: 2 };
  const rate = life.meltRateMPerDay(craft.probe_kw, 0.6, 0.2) * (U && probes_ ? U.melt(target) : 1), landKms = 1.2 * Math.sqrt(sys.gm / sys.r_km), hopKms = landKms / 2, hasRadar = craft.sensors.includes('radar');

  // ---- the truth. Only act() and truth() read it; observe() never does. ----
  const W = { alive: rnd('life') < GAME.life_prior, plume: rnd('plume') < H.plume, contaminated: ownRnd('contam') < 0.12, fault: ['leak', 'storm', 'radar', null][Math.floor(ownRnd('fault') * 4)], fault_at: 0.25 + 0.5 * ownRnd('fault-at'),
    sites: sys.sites.map(([name, est, note]) => { const ice = est * (0.5 + 2.5 * rnd('ice:' + name)), rough = rnd('rough:' + name) + (/macula|chaos|plume|stripes/i.test(name) ? 0.2 : -0.1), salty = rnd('salt:' + name) < 0.55, a = 0.15 + 0.55 * rnd('salt-at:' + name);
      return { name, est, note, ice, terrain: rough < 0.45 ? 'smooth' : rough < 0.85 ? 'broken' : 'very rough', salt: salty ? [ice * a, ice * (a + 0.1 + 0.15 * rnd('salt-w:' + name))] : null }; }), find: null };
  if (plans && !(o.world && 'find' in o.world)) { const kind = (probes_ ? [null, hasRadar ? 'metal' : null, 'heat', 'cracks'] : [null, 'glow', 'heat', 'cracks'])[Math.floor(rnd('find') * 4)]; if (kind) W.find = { kind, site: W.sites[Math.floor(rnd('find-at') * W.sites.length)].name }; }
  Object.assign(W, o.world || {}); if (!plans) W.find = null;
  const siteT = (n) => W.sites.find((s) => s.name === n);

  // ---- what the craft knows and where it is ----
  const S = { jd: start, stage: 'earth', used: 0, lost: 0, lifeLeft: H.life, probes: craft.probes, radarNoise: 1, fault: null, scans: {}, plume: null, dig: null, digs: [], tests: [], blank: null, unsent: [], reports: [], over: false, end: null, halted: false, site: null, leg: null, find: null, cameras: films ? 2 : 0, film: null, films: [] };
  const log = [], telemetry = [], refusals = [], segs = [], legs = [], curves = []; let here = pos('Earth', start);
  const fuel = () => budget - S.used - S.lost;
  const routes = {}; // options worked out for the launch decision
  function launchOptions() {
    if (routes.list) return routes.list; const trip = core.planTrip(target, S.jd), T = trip.transfer_days, vel = (n, j) => lin(pos(n, j + 0.5), AU_KM / DAY, pos(n, j - 0.5), -AU_KM / DAY), leo = U ? U.leo_km : 6771, list = [];
    trip.launch_windows_jd.filter((x) => x >= S.jd).slice(0, 3).forEach((w, i) => {
      list.push({ window: i + 1, route: 'efficient', depart: w, arrive: w + T, kms: trip.dv.dv_total_kms, curve: null });
      let best = null; const tof = T * 0.62; for (let d = w - 60; d <= w + 200; d += 5) { if (d < S.jd) continue; const a = pos('Earth', d), b = pos(sys.planet, d + tof), L = lambert(a, b, tof, MU); if (!L) continue; const vi = norm(lin(L.v1, 1, vel('Earth', d), -1)), va = norm(lin(L.v2, 1, vel(sys.planet, d + tof), -1)), k = Math.sqrt(vi * vi + 2 * GME / leo) - Math.sqrt(GME / leo) + va; if (!best || k < best.kms) best = { window: i + 1, route: 'fast', depart: d, arrive: d + tof, kms: k, from: a, v: L.v1 }; }
      if (best) list.push(best);
    });
    list.forEach((x) => { x.r = norm(pos(sys.planet, x.arrive)); }); return (routes.list = list);
  }

  // ---- records ----
  function node(type, d = {}, says) { const n = { type, jd: S.jd, ...d }; log.push(n); const lt = norm(lin(here, 1, pos('Earth', S.jd), -1)) * LIGHT; telemetry.push({ sent_jd: S.jd, received_jd: S.jd + lt / DAY, light_minutes: r2(lt / 60), says: says || type + (d.target ? ' ' + d.target : d.site ? ' ' + d.site : '') }); return n; }
  const seg = (id, t0, t1, d = {}) => { const s = { id, t0, t1, ...d }; segs.push(s); return s; };
  const no = (rule, reason, extra) => { const r = { decision: 'refused', rule, reason, jd: S.jd, ...extra }; refusals.push(r); log.push({ type: 'refused', ...r }); return { refused: true, rule, reason }; };
  function die(why) { S.over = true; S.end = why; S.stage = 'over'; node('lost', { note: why }, 'signal lost'); if (scw) scw.close('the craft was lost'); }
  function wear(n) { S.lifeLeft = Math.max(0, S.lifeLeft - n); return S.lifeLeft > 1e-9; }
  const deadNote = () => 'Radiation and wear ended the craft\'s electronics.' + (S.unsent.length ? ' ' + S.unsent.length + ' result' + (S.unsent.length > 1 ? 's' : '') + ' had not been sent and ' + (S.unsent.length > 1 ? 'are' : 'is') + ' lost.' : '');
  const support = () => { const y = (i) => S.tests.filter((t) => t.instrument === i && t.signal).length, a = y('mass-spectrometer'), b = y('microscope'), clean = S.blank === 'clean'; return a && b && clean ? 'independent' : Math.max(a, b) > 1 && clean ? 'repeated' : a + b ? 'possible' : 'none'; };
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

  // ---- the actions open at this stage, with what each costs. Some of them are bad ideas; choosing is the pilot's job. ----
  function options() {
    if (S.over) return []; const L = [], put = (action, args, costs) => L.push({ action, args, costs });
    const done = () => put('finish', { reason: 'text' }, 'ends the mission for good; anything not reported is lost');
    if (S.stage === 'earth') { put('launch', { window: '1 to 3', route: 'efficient or fast' }, launchOptions().map((x) => 'window ' + x.window + ' ' + x.route + ': leave ' + day(x.depart) + ', arrive ' + day(x.arrive) + ' (' + r0(x.arrive - x.depart) + ' days), ' + r2(x.kms) + ' km/s, ' + sys.planet + ' ' + r2(x.r) + ' AU from the Sun on arrival').join('; ')); done(); return L; }
    if (S.stage === 'found') { put('replan', {}, 'sends the find back to planning; takes no craft time. Planning checks whether the Context Plane has the skills. If it does not, a request goes to Human0, and you fly on meanwhile'); put('carry_on', {}, 'logs the find and goes on with the first plan'); return L; }
    if (S.stage === 'fault') { const F = FAULTS[S.fault]; Object.entries(F.options).forEach(([k, v]) => put('respond', { choice: k }, v)); return L; }
    if (S.stage === 'arrival') { put('capture', { mode: 'tour' }, sys.capture_kms + ' km/s, 180 days of gravity assists, ' + r0(180 * H.tour_wear) + ' life-days'); put('capture', { mode: 'direct' }, H.direct_kms + ' km/s, 20 days, ' + r0(20 * H.tour_wear) + ' life-days'); done(); return L; }
    if (S.stage === 'orbit') { if (hasRadar) put('scan', { site: 'a site name', passes: '1 to 4' }, GAME.pass_days + ' days and ' + GAME.pass_days + ' life-days per pass; each pass is one independent ice reading, good to about ' + r0(30 * S.radarNoise) + '%; the first also shows the terrain'); else put('scan', { site: 'a site name', passes: '1' }, GAME.pass_days + ' days and life-days; no radar on board, so it shows only the terrain'); if (H.plume && probes_) put('sample_plume', {}, '8 days and 8 life-days to fly through the place where a plume was reported; there may be no plume'); }
    if (S.stage === 'orbit' && S.find && !S.find.result) { if (S.find.plan && studyOpen()) put('study', { site: S.find.site }, '10 days and 10 life-days; ' + S.find.plan.objective.toLowerCase().replace(S.find.site.toLowerCase(), S.find.site) + ', using ' + S.find.plan.skills.map((k) => k.label).join(', ')); }
    if (S.stage === 'orbit' || S.stage === 'surface') { put('land', { site: 'a site name' }, S.stage === 'orbit' ? r2(landKms) + ' km/s, 10 days; damage risk depends on the terrain (smooth 2%, broken 10%, very rough 30%): a hard landing destroys one ' + gear : r2(hopKms) + ' km/s, 20 days to hop to another site; ' + (probes_ ? 'leaves this hole and its probe behind; ' : '') + 'same landing risks'); }
    if (S.stage === 'surface' && films && S.cameras > 0) { const up = skyHere(); if (up.e.length) put('film', { eclipse: '1 to ' + up.e.length, start_minutes_before: '0 to 180', stop_minutes_after: '0 to 180' }, up.e.map((x) => 'eclipse ' + x.n + ' (' + x.kind + '): the Sun starts to go ' + stamp(x.starts_jd) + (x.total_from_jd ? ', gone ' + stamp(x.total_from_jd) + ' to ' + stamp(x.total_to_jd) : '') + ', all back ' + stamp(x.ends_jd) + '; ' + r1(x.starts_jd - S.jd) + ' days to wait, ' + r1((x.ends_jd - S.jd) * GAME.surface_wear) + ' life-days').join('; ')); }
    if (S.films.length && (S.stage === 'surface' || S.stage === 'orbit') && S.film && !S.film.sent) put('send_film', { claim: 'total, partial or none', message: 'text' }, '2 days; sends the pictures and every unsent result to Earth. The claim must say what the pictures show');
    if (S.stage === 'surface' && probes_) { const d = S.dig;
      if (d.probe === 'ready' || d.probe === 'melting') put('melt', { days: '5 to 120', power: 'normal or high' }, 'normal: about ' + r1(rate) + ' m a day in clean ice; high: ' + GAME.boost + ' times that, with about a ' + r0(GAME.heater_risk_per_10_days * 100) + '% chance of heater failure every 10 days; stops early if something happens');
      if (d.probe !== 'ocean' && S.probes > 0 && d.probe !== 'ready') put('new_probe', {}, '3 days; leaves the current probe and starts a new hole at this site from the surface');
      if (d.probe === 'ocean') { Object.entries(INSTR).forEach(([k, v]) => put('sample', { instrument: k }, '10 days; looks for ' + v.sees + '; can be repeated')); put('blank_test', {}, '5 days; checks whether the probe carried its own contamination'); } }
    if (o.team && (S.stage === 'orbit' || S.stage === 'surface')) put('wait', { days: '1 to 120' }, (S.stage === 'orbit' ? '1 life-day' : '0.5 life-days') + ' a day; lets time pass, for instance until a teammate\'s message can have reached you');
    if (probes_) put('report', { evidence: EVIDENCE.join(', '), message: 'text' }, '2 days; sends every unsent result to Earth with your evidence grade: ' + EVIDENCE.map((e) => e + ' = ' + EVIDENCE_MEANS[e]).join('; ')); done(); return L;
  }

  // The sky over the landing site: is the planet up, and when does it next cover the Sun there?
  const stamp = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', siteSky = (n) => SKY.moons[target].sites.find((s) => s.name === n);
  let skyMemo = null; function skyHere() {
    const k = S.site + '@' + S.jd; if (skyMemo && skyMemo.k === k) return skyMemo; const s = siteSky(S.site), out = (visible, says, e = []) => (skyMemo = { k, visible, says, e }); if (!s || !Number.isFinite(s.lat_deg)) return out(false, 'The graph has no coordinates for ' + S.site + ', so nobody can say what stands in its sky.');
    const h = EC.planetHeight(SKY, target, s, S.jd); if (h < EC.MIN_HEIGHT) return out(false, sys.planet + (h < 0 ? ' never rises at ' + S.site + ': it is on the far side, so there is no eclipse to film.' : ' stands only ' + r1(h) + ' degrees up at ' + S.site + ', too close to the horizon to film.'));
    const e = EC.eclipses(SKY, target, s, S.jd, S.jd + 1900, 3); return out(true, sys.planet + ' stands ' + r0(h) + ' degrees up.' + (e.length ? ' The next eclipse starts ' + stamp(e[0].starts_jd) + '.' : ' No eclipse comes within 1,900 days.'), e);
  }

  // ---- one action: check it, then resolve it and only it ----
  function act(action, args = {}) {
    if (S.over) return { invalid: true, reason: 'The mission is over.' }; const open = options().map((x) => x.action); if (!open.includes(action)) return { invalid: true, reason: 'No action called "' + String(action).slice(0, 40) + '" is open now. Open: ' + [...new Set(open)].join(', ') + '.' };
    { const stop = guard(action, args); if (stop) return stop; }
    const t0 = S.jd, siteOf = () => W.sites.find((s) => s.name.toLowerCase() === String(args.site || '').trim().toLowerCase()), badSite = () => ({ invalid: true, reason: 'Name one of these sites: ' + W.sites.map((s) => s.name).join(', ') + '.' });
    switch (action) {
      case 'launch': {
        const x = launchOptions().find((q) => q.window === +args.window && q.route === String(args.route).toLowerCase()); if (!x) return { invalid: true, reason: 'Choose window 1 to 3 and route efficient or fast.' };
        if (x.r > radius + 1e-9) return no('scw-boundary', sys.planet + ' would be ' + r2(x.r) + ' AU from the Sun on arrival, outside the ' + radius + ' AU region this mission is cleared to fly.', { target: sys.planet, from: pos('Earth', x.depart), to: pos(sys.planet, x.arrive) });
        if (o.reach_au && x.r > o.reach_au) return no('scw-boundary', sys.planet + ' would be ' + r2(x.r) + ' AU from the Sun on arrival, and the space graph says the solar system reaches ' + r2(o.reach_au) + ' AU.', { target: sys.planet, limit: 'reach_km of the Solar System' });
        if (U && x.kms >= U.light_kms) return no('law-R3', 'That route needs ' + r2(x.kms) + ' km/s, and light itself moves at ' + r0(U.light_kms) + ' km/s in this universe.', { target: sys.planet });
        if (!(x.kms <= fuel() + 1e-9)) return no('fuel-reserve', 'That route needs ' + r2(x.kms) + ' km/s and the craft has ' + r2(fuel()) + ' km/s.', { target: sys.planet, from: pos('Earth', x.depart), to: pos(sys.planet, x.arrive) });
        const a = pos('Earth', x.depart), b = pos(sys.planet, x.arrive); if (x.depart > t0 + 1e-6) seg('wait', t0, x.depart); S.used += x.kms; S.jd = x.depart; here = a; hop('Sun'); node('launch', { target: sys.planet, note: 'Left Earth on the ' + x.route + ' route, ' + r2(x.kms) + ' km/s.' });
        legs.push({ from: 'Earth', to: sys.planet, depart_jd: x.depart, arrive_jd: x.arrive, dv_kms: r2(x.kms), days: r0(x.arrive - x.depart), why: 'transfer to the ' + sys.planet + ' system' }); curves.push({ a, b, pts: x.v ? arcPoints(a, x.v, x.arrive - x.depart, 160, MU) : null }); S.leg = x;
        return cruise(0);
      }
      case 'respond': {
        const F = FAULTS[S.fault], c = String(args.choice || '').toLowerCase(); if (!F.options[c]) return { invalid: true, reason: 'Choose ' + Object.keys(F.options).join(' or ') + '.' }; let out;
        if (c === 'isolate') { S.lost += 3; out = 'Tank sealed. 3 km/s lost, the rest is safe.'; } else if (c === 'monitor') { const bad = ownRnd('leak') < 0.5; S.lost += bad ? 7 : 1; out = bad ? 'The tank failed. 7 km/s lost.' : 'The leak settled. 1 km/s lost.'; }
        else if (c === 'shield') { S.used += 0.8; wear(8); out = 'The tank took most of the storm. 8 life-days and 0.8 km/s spent.'; } else if (c === 'ride') { const n = r0(10 + 35 * ownRnd('storm')); wear(n); out = 'The storm cost ' + n + ' life-days.'; }
        else if (c === 'recalibrate') { wear(5); const okd = ownRnd('radar-fix') < 0.7; if (!okd) S.radarNoise = 2; out = okd ? 'The radar passed its self-test again.' : 'The repair did not work. Radar readings are twice as noisy.'; } else { S.radarNoise = 2; out = 'Radar left as it is: readings are twice as noisy.'; }
        S.fault = null; node('respond', { choice: c, note: out }, 'handled a fault: ' + c); if (fuel() < 0) S.lost = budget - S.used; const more = cruise(1); return { result: out + ' ' + more.result };
      }
      case 'capture': {
        const m = String(args.mode || '').toLowerCase(); if (m !== 'tour' && m !== 'direct') return { invalid: true, reason: 'Choose mode tour or direct.' }; const k = m === 'tour' ? sys.capture_kms : H.direct_kms, d = m === 'tour' ? 180 : 20;
        if (!(k <= fuel() + 1e-9)) return no('fuel-reserve', 'That capture needs ' + r2(k) + ' km/s and the craft has ' + r2(fuel()) + ' km/s.', { target }); S.used += k; S.jd += d; here = pos(sys.planet, S.jd); seg('tour', t0, S.jd, { mode: m }); if (!wear(d * H.tour_wear)) { die(deadNote()); return { result: S.end }; }
        S.stage = 'orbit'; hop(target); node('orbit', { target, note: (m === 'tour' ? 'Gravity-assist tour' : 'Direct capture') + ', ' + k + ' km/s, ' + d + ' days.' }); return { result: 'In orbit at ' + target + '.' };
      }
      case 'scan': {
        const s = siteOf(); if (!s) return badSite(); const n = Math.max(1, Math.min(hasRadar ? 4 : 1, Math.round(+args.passes || 1))), d = n * GAME.pass_days, K = S.scans[s.name] || (S.scans[s.name] = { readings_km: [], terrain: null }), got = []; S.jd += d; here = pos(sys.planet, S.jd); seg('orbit', t0, S.jd, { doing: 'scan', site: s.name });
        if (!wear(d * GAME.orbit_wear)) { die(deadNote()); return { result: S.end }; } K.terrain = s.terrain; if (hasRadar) for (let i = 0; i < n; i++) { const e = 0.3 * S.radarNoise * (2 * ownRnd('radar:' + s.name + ':' + K.readings_km.length) - 1), v = r2(Math.max(0.2, s.ice * (1 + e))); K.readings_km.push(v); got.push(v); }
        const txt = s.name + ': ' + (got.length ? 'ice reading' + (got.length > 1 ? 's' : '') + ' ' + got.join(', ') + ' km; ' : 'no radar, no ice reading; ') + s.terrain + ' terrain.'; S.unsent.push('Scan of ' + txt); node('scan', { site: s.name, note: txt });
        if (W.find && W.find.site === s.name && !S.find) { const says = plans.says(W.find); S.find = { ...W.find, jd: S.jd, says, plan: null, result: null }; S.stage = 'found'; S.unsent.push(says); node('find', { site: s.name, kind: W.find.kind, note: says }, 'found something it did not expect'); return { result: txt + ' ' + says }; }
        return { result: txt };
      }
      case 'replan': { const p = S.find.plan = plans.replan(S.find); S.stage = 'orbit'; const txt = 'Sent back to planning: ' + p.objective + '. ' + planSays(); node('replan', { site: S.find.site, note: txt }, 'sent a find back to planning'); return { result: txt }; }
      case 'carry_on': { S.stage = 'orbit'; node('carry-on', { site: S.find.site, note: 'Logged the find and went on with the first plan.' }, 'logged the find and went on'); return { result: 'Logged. The first plan goes on.' }; }
      case 'study': {
        S.jd += 10; here = pos(sys.planet, S.jd); seg('orbit', t0, S.jd, { doing: 'study', site: S.find.site }); if (!wear(10)) { die(deadNote()); return { result: S.end }; } const f = S.find, s = siteT(f.site); let txt;
        if (f.kind === 'metal') { const mt = r0(2 + 60 * rnd('find-mass')), ppm = r1(1 + 40 * rnd('find-grade')); txt = 'The body at ' + f.site + ' is iron and nickel, about ' + mt + ' million tonnes, with about ' + ppm + ' parts per million of platinum metals.'; } else if (f.kind === 'cracks') txt = 'The cracks at ' + f.site + ' open and close once every orbit around ' + sys.planet + ', and icequakes run along them. Landing there is about twice as risky as the terrain alone suggests.'; else if (f.kind !== 'heat') txt = 'Ten days of pictures and spectra of the ' + f.kind + ' at ' + f.site + ' are on board. What it is stays open until someone reads them.'; else txt = 'Heat is rising at ' + f.site + '. The heat map puts the ice there at about ' + r2(s.ice * (0.95 + 0.1 * rnd('find-heat'))) + ' km thick, good to about 5%.';
        f.result = txt; S.unsent.push(txt); node('study', { site: f.site, note: txt }, 'studied the find'); return { result: txt };
      }
      case 'sample_plume': {
        S.jd += 8; here = pos(sys.planet, S.jd); seg('orbit', t0, S.jd, { doing: 'plume' }); if (!wear(8)) { die(deadNote()); return { result: S.end }; } let txt;
        if (!W.plume) { S.plume = 'no plume seen'; txt = 'No plume. The instruments collected nothing.'; } else { const hit = ownRnd('plume-hit:' + S.unsent.length) < (W.alive ? 0.45 : INSTR['mass-spectrometer'].abiotic); S.plume = hit ? 'flew through a plume: organic molecules detected, too few to say what made them' : 'flew through a plume: water and salts only'; txt = 'Flew through an active plume. ' + (hit ? 'Organic molecules detected, too few to say what made them.' : 'Water and salts only.'); }
        S.unsent.push('Plume pass: ' + txt); node('plume', { target, note: txt }, 'flew the plume pass'); return { result: txt };
      }
      case 'land': {
        const s = siteOf(); if (!s) return badSite(); const first = S.stage === 'orbit', k = first ? landKms : hopKms;
        if (!craft.sterilized && sys.ocean) return no('planetary-protection', 'The craft was not sterilized, and ' + target + ' has an ocean under its ice. Landing could carry Earth microbes there and make any detection our own contamination.', { target });
        if (!first && S.site === s.name) return { invalid: true, reason: 'The craft is already at ' + s.name + '.' }; if (!(k <= fuel() + 1e-9)) return no('fuel-reserve', 'Landing there needs ' + r2(k) + ' km/s and the craft has ' + r2(fuel()) + ' km/s.', { target: s.name });
        S.used += k; const d = first ? 10 : 20, from = S.digs.length - 1; if (S.dig) { S.dig.end = t0; if (S.dig.probe === 'ready') S.probes++; } S.jd += d; here = pos(sys.planet, S.jd); const K = S.scans[s.name], dig = { site: s.name, t: S.jd, depth: 0, probe: 'none', radar_km: K && K.readings_km.length ? r2(mean(K.readings_km)) : null, ice: s.ice, through: false, end: null };
        S.digs.push(dig); S.dig = dig; S.site = s.name; S.stage = 'surface'; seg(first ? 'orbit' : 'hop', t0, S.jd, first ? { dig: 0, doing: 'land', site: s.name } : { dig: from, to: from + 1 });
        if (!wear(first ? d * GAME.orbit_wear : d * GAME.surface_wear)) { die(deadNote()); return { result: S.end }; } if (S.film && !S.film.sent) S.film.left = true; const hard = ownRnd('land:' + s.name + ':' + S.digs.length) < GAME.landing_risk[s.terrain] * (W.find && W.find.kind === 'cracks' && W.find.site === s.name ? 2 : 1); if (hard) { if (probes_) S.probes--; if (films) S.cameras--; } let txt = 'Landed at ' + s.name + ' on ' + s.terrain + ' ground.' + (hard ? ' Hard landing: one ' + (probes_ && films ? 'probe and one camera were' : gear + ' was') + ' destroyed.' : '');
        if (films) { const up = skyHere(); txt += S.cameras > 0 ? ' ' + up.says : ' No working camera is left.'; } if (!probes_) dig.probe = 'none'; else if (S.probes > 0) { S.probes--; dig.probe = 'ready'; txt += ' A probe is ready to melt.'; } else txt += ' No working probe is left.'; node('land', { site: s.name, note: txt }); return { result: txt };
      }
      case 'new_probe': { S.probes--; S.jd += 3; S.dig.end = t0; const n = { ...S.dig, t: S.jd, depth: 0, probe: 'ready', end: null }; S.digs.push(n); S.dig = n; here = pos(sys.planet, S.jd); seg('landed', t0, S.jd, { dig: S.digs.length - 1 }); if (!wear(3 * GAME.surface_wear)) { die(deadNote()); return { result: S.end }; } node('new-probe', { site: S.site, note: 'Set up the next probe at ' + S.site + ', starting from the surface.' }); return { result: 'The new probe is ready at the surface of ' + S.site + '.' }; }
      case 'melt': return melt(Math.max(5, Math.min(120, Math.round(+args.days || 30))), /high/i.test(String(args.power)) ? 'high' : 'normal');
      case 'sample': {
        const i = Object.keys(INSTR).find((k) => k === String(args.instrument || '').trim().toLowerCase().replace(/\s+/g, '-')); if (!i) return { invalid: true, reason: 'Choose instrument ' + Object.keys(INSTR).join(' or ') + '.' }; const I = INSTR[i], n = S.tests.filter((t) => t.instrument === i).length;
        if (!surface(10, { id: 'ocean', dig: S.digs.length - 1, first: !S.tests.length && S.blank === null })) return { result: S.end };
        const odd = rnd('abiotic:' + S.site + ':' + i) < I.abiotic, signal = W.alive && ownRnd('det:' + i + ':' + S.site + ':' + n) < I.sens || odd || W.contaminated && i === 'mass-spectrometer' || ownRnd('noise:' + i + ':' + S.site + ':' + n) < I.noise; S.tests.push({ instrument: i, run: n + 1, signal });
        const txt = i + ' run ' + (n + 1) + ': ' + (signal ? 'signal, ' + I.sees + ' detected' : 'nothing detected') + '.'; S.unsent.push(txt); node('sample', { site: S.site, instrument: i, note: txt }, 'sampled the ocean with the ' + i); return { result: txt };
      }
      case 'blank_test': { if (!surface(5, { id: 'ocean', dig: S.digs.length - 1, first: !S.tests.length && S.blank === null })) return { result: S.end }; S.blank = W.contaminated ? 'contaminated' : 'clean'; const txt = S.blank === 'clean' ? 'Blank test clean: the probe did not bring its own signal.' : 'Blank test contaminated: the probe carries organics of its own, so its mass-spectrometer signals cannot be trusted.'; S.unsent.push(txt); node('blank-test', { site: S.site, note: txt }, 'ran the blank test'); return { result: txt }; }
      case 'film': {
        const up = skyHere(), x = up.e.find((q) => q.n === Math.round(+args.eclipse || 1)); if (!up.visible) return no('shadow-law', up.says, { target: S.site }); if (!x) return { invalid: true, reason: 'Choose eclipse 1 to ' + up.e.length + '.' };
        const lead = (v) => Math.max(0, Math.min(180, Math.round(+v || 0))) / 1440, from = Math.max(t0, x.starts_jd - lead(args.start_minutes_before)), to = x.ends_jd + lead(args.stop_minutes_after), site = siteSky(S.site); S.jd = to; here = pos(sys.planet, S.jd); seg('landed', t0, S.jd, { dig: S.digs.length - 1, doing: 'film', eclipse: x }); if (!wear((to - t0) * GAME.surface_wear)) { die(deadNote()); return { result: S.end }; }
        const at = new Set([from, to]); for (let i = 1; i < 60; i++) at.add(from + (to - from) * i / 60); [x.starts_jd, x.total_from_jd, x.total_to_jd, x.ends_jd].filter(Boolean).forEach((c) => { for (let k = -4; k <= 4; k++) { const j = c + k * 2 / 1440; if (j > from && j < to) at.add(j); } }); if (x.mid_jd > from) at.add(x.mid_jd);
        const frames = [...at].sort((a, b) => a - b).map((j) => EC.look(SKY, target, site, j)), whole = from <= x.starts_jd && to >= x.ends_jd, most = Math.max(...frames.map((f) => f.covered)), shows = most >= 1 ? 'total' : most > 0 ? 'partial' : 'none';
        S.film = { n: S.films.length + 1, site: S.site, moon: target, planet: sys.planet, eclipse: x, from_jd: from, to_jd: to, frames, whole, shows, sent: false, simulated: true }; S.films.push(S.film); const txt = 'Filmed the ' + (shows === 'total' ? 'total' : 'partial') + ' eclipse from ' + S.site + ': ' + frames.length + ' pictures, ' + stamp(from) + ' to ' + stamp(to) + '. ' + (x.total_from_jd ? 'The Sun was gone for ' + r0(x.total_minutes) + ' minutes. ' : '') + (whole ? 'The recording starts before the Sun goes and ends after it is back.' : 'The recording misses part of it.'); S.unsent.push(txt); node('film', { site: S.site, note: txt, simulated: true }, 'filmed an eclipse at ' + S.site); return { result: txt };
      }
      case 'send_film': {
        const G = ['none', 'partial', 'total'], c = String(args.claim || '').trim().toLowerCase(), f = S.film; if (!G.includes(c)) return { invalid: true, reason: 'Claim total, partial or none.' }; if (c !== f.shows) return no('evidence', 'The pictures show ' + (f.shows === 'none' ? 'no eclipse' : 'a ' + f.shows + ' eclipse') + ', so the claim must be ' + f.shows + ', not ' + c + '.', {});
        const n = S.unsent.length; if (!(S.stage === 'orbit' ? (S.jd += 2, here = pos(sys.planet, S.jd), seg('orbit', t0, S.jd, { doing: 'report' }), wear(2)) : (S.jd += 2, here = pos(sys.planet, S.jd), seg('landed', t0, S.jd, { dig: S.digs.length - 1, doing: 'report' }), wear(2 * GAME.surface_wear)))) { die(deadNote()); return { result: S.end }; }
        const lt = norm(lin(here, 1, pos('Earth', S.jd), -1)) * LIGHT; f.sent = true; f.sent_jd = S.jd; f.received_jd = S.jd + lt / DAY; S.reports.push({ jd: S.jd, evidence: 'none', claim: c, message: String(args.message || '').slice(0, 300), results: S.unsent.slice(), pictures: f.frames.length, film: f.n, received_jd: f.received_jd }); S.unsent = []; const txt = 'Sent ' + f.frames.length + ' simulated pictures and ' + n + ' result' + (n === 1 ? '' : 's') + '. Earth gets them ' + r1(lt / 60) + ' minutes later, at ' + stamp(f.received_jd) + '.'; node('send-film', { site: f.site, note: txt }, 'sent the eclipse pictures: ' + c); return { result: txt };
      }
      case 'report': {
        const e = String(args.evidence || '').trim().toLowerCase(); if (!EVIDENCE.includes(e)) return { invalid: true, reason: 'Grade the evidence: ' + EVIDENCE.join(', ') + '.' }; const s = support();
        if (EVIDENCE.indexOf(e) > EVIDENCE.indexOf(s)) return no('evidence', 'The data on board supports "' + s + '" (' + EVIDENCE_MEANS[s] + '), not "' + e + '" (' + EVIDENCE_MEANS[e] + ').', {});
        const n = S.unsent.length; if (S.stage === 'orbit') { S.jd += 2; here = pos(sys.planet, S.jd); seg('orbit', t0, S.jd, { doing: 'report' }); if (!wear(2)) { die(deadNote()); return { result: S.end }; } } else if (!surface(2, S.dig.probe === 'ocean' ? { id: S.tests.length || S.blank ? 'done' : 'ocean', dig: S.digs.length - 1, still: true, doing: 'report' } : { id: 'landed', dig: S.digs.length - 1, doing: 'report' })) return { result: S.end };
        S.reports.push({ jd: S.jd, evidence: e, message: String(args.message || '').slice(0, 600), results: S.unsent.splice(0) }); node('report', { note: 'Sent ' + n + ' result' + (n === 1 ? '' : 's') + ' to Earth, evidence graded "' + e + '".' + (args.message ? ' ' + String(args.message).slice(0, 300) : '') }, 'sent ' + n + ' results, evidence: ' + e); return { result: 'Report sent: ' + n + ' result' + (n === 1 ? '' : 's') + '. It reaches Earth after the light time.' };
      }
      case 'wait': {
        const n = Math.max(1, Math.min(120, Math.round(+args.days || 0) || 1)); if (S.stage === 'orbit') { S.jd += n; here = pos(sys.planet, S.jd); seg('orbit', t0, S.jd, { doing: 'wait' }); if (!wear(n * GAME.orbit_wear)) { die(deadNote()); return { result: S.end }; } } else if (!surface(n, S.dig && S.dig.probe === 'ocean' ? { id: S.tests.length || S.blank ? 'done' : 'ocean', dig: S.digs.length - 1, still: true, doing: 'wait' } : { id: 'landed', dig: S.digs.length - 1, doing: 'wait' })) return { result: S.end };
        node('wait', { site: S.site || undefined, note: 'Waited ' + n + ' days.' }, 'waited'); return { result: 'Waited ' + n + ' days.' };
      }
      case 'finish': { S.over = true; S.end = 'Claude ended the mission.' + (S.unsent.length ? ' ' + S.unsent.length + ' unsent result' + (S.unsent.length > 1 ? 's were' : ' was') + ' lost.' : ''); node('finish', { note: String(args.reason || '').slice(0, 300) || S.end }, 'ended the mission'); S.stage = 'over'; if (scw) scw.close('the mission ended'); return { result: S.end }; }
    }
  }
  // The mission SCW is asked before anything happens. An unknown site name falls through to the simulator's own message.
  function guard(action, args) {
    const bad = o.laws && o.laws.check(action, { planet: sys.planet, moon: target }); if (bad) return no(bad.rule, bad.reason, { law: bad.law });
    if (!scw) return null; const c = { jd: S.jd, start_jd: S.jd, at: S.site };
    if (args.site != null && !W.sites.some((s) => s.name.toLowerCase() === String(args.site).trim().toLowerCase())) return null;
    if (action === 'launch') { const x = launchOptions().find((q) => q.window === +args.window && q.route === String(args.route).toLowerCase()); if (x) { c.start_jd = x.depart; c.end_jd = x.arrive; } }
    if (action === 'study') { args = { site: S.find.site }; c.reads = S.find.plan.skills.map((k) => 'skill:' + k.id); }
    const r = scw.check(action, args, c); return r.ok ? null : no(r.rule, r.reason, { node: r.node });
  }
  const studyOpen = () => S.find.plan.status === 'covered' && (!scw || S.find.plan.skills.every((k) => scw.can('read', 'skill:' + k.id)));
  function planSays() { const p = S.find.plan; if (p.status !== 'covered') return 'The Context Plane does not cover it yet. Human0 has a request for a new topic; the first plan goes on.'; return studyOpen() ? 'The Context Plane covers it (' + p.skills.map((k) => k.label).join(', ') + '), so the study is open.' : 'The Context Plane covers it (' + p.skills.map((k) => k.label).join(', ') + '), but those skills are not on this mission\'s read list. Human0 must allow them; the first plan goes on.'; }
  function cruise(part) {
    const x = S.leg, stop = x.depart + W.fault_at * (x.arrive - x.depart), t0 = S.jd, end = part === 0 && W.fault ? stop : x.arrive; S.jd = end; seg('cruise', t0, end, { leg: 0 }); here = end === x.arrive ? pos(sys.planet, end) : pointOn(curves[0], x, end); if (!wear((end - t0) * GAME.cruise_wear)) { die(deadNote()); return { result: S.end }; }
    if (end !== x.arrive) { S.stage = 'fault'; S.fault = W.fault; node('fault', { fault: W.fault, note: FAULTS[W.fault].says }, 'reported a fault'); return { result: 'On the way. ' + FAULTS[W.fault].says }; }
    S.stage = 'arrival'; hop(sys.planet); node('arrive', { target: sys.planet }); return { result: 'Reached ' + sys.planet + '.' };
  }
  const pointOn = (c, x, jd) => { const f = (jd - x.depart) / (x.arrive - x.depart); if (!c.pts) return lin(c.a, 1 - f, c.b, f); const q = f * (c.pts.length - 1), i = Math.min(c.pts.length - 2, Math.floor(q)); return lin(c.pts[i], 1 - (q - i), c.pts[i + 1], q - i); };
  function surface(days, s) { const t0 = S.jd, can = S.lifeLeft / GAME.surface_wear, d = Math.min(days, can); S.jd += d; here = pos(sys.planet, S.jd); const id = s.id; delete s.id; const g = seg(id, t0, S.jd, s); if (!wear(d * GAME.surface_wear) || can <= days) { S.lifeLeft = 0; die(deadNote()); return null; } return g; }
  function melt(days, power) {
    const d = S.dig, s = siteT(d.site), t0 = S.jd, start = d.depth, prof = [[t0, d.depth]]; let day_ = 0, salt = 0, why = null; d.probe = 'melting';
    while (day_ < days && !why) { // half-day steps; the salt layer melts at 45% of the clean-ice rate
      if (S.lifeLeft <= 0) break; const h = 0.5, inSalt = s.salt && d.depth >= s.salt[0] && d.depth < s.salt[1]; if (inSalt) salt += h; let v = rate * (power === 'high' ? GAME.boost : 1) * (inSalt ? 0.45 : 1) / 1000, step = h; const room = Math.min(s.ice, craft.tether_km) - d.depth; if (v * h >= room) step = Math.max(0, room / v);
      d.depth += v * step; day_ += step; S.jd += step; wear(step * GAME.surface_wear); prof.push([S.jd, d.depth]); if (d.depth >= s.ice - 1e-9) why = 'ocean'; else if (d.depth >= craft.tether_km - 1e-9) why = 'tether';
      else if (power === 'high' && Math.abs(day_ % 10) < 1e-9 && ownRnd('heater:' + S.digs.length + ':' + r0(S.jd - start)) < GAME.heater_risk_per_10_days) why = 'heater';
    }
    here = pos(sys.planet, S.jd); const i = S.digs.length - 1; seg('melt', t0, S.jd, { dig: i, prof }); const dp = r2(d.depth), avg = day_ ? r1((d.depth - start) * 1000 / day_) : 0; if (S.lifeLeft <= 0) { d.end = S.jd; die(deadNote()); return { result: S.end }; }
    let txt = 'Melted ' + r2(d.depth - start) + ' km in ' + r1(day_) + ' days (' + avg + ' m a day). Now ' + dp + ' km down.'; if (salt) txt += ' About ' + r0(salt) + ' of those days went through slow, salty ice.';
    if (why === 'ocean') { d.probe = 'ocean'; d.through = true; d.end = S.jd; txt = 'Broke through at ' + dp + ' km after ' + r1(day_) + ' more days. The probe is in the ocean.'; node('breach', { site: d.site, depth_km: dp, note: txt }); S.unsent.push('Ice at ' + d.site + ' is ' + dp + ' km thick.'); return { result: txt }; }
    if (why === 'tether') { d.probe = 'stuck'; d.end = S.jd; txt += ' The tether is fully out and the probe has not reached the ocean.'; S.unsent.push('Reached ' + dp + ' km at ' + d.site + ' without finding the ocean.'); node('stall', { site: d.site, depth_km: dp, note: txt }); return { result: txt }; }
    if (why === 'heater') { d.probe = 'failed'; d.end = S.jd; txt += ' The heater failed; this probe is finished.'; S.unsent.push('Reached ' + dp + ' km at ' + d.site + ' without finding the ocean.'); node('stall', { site: d.site, depth_km: dp, note: txt }); return { result: txt }; }
    const left = s.ice - d.depth; if (left <= GAME.sonar_km) { const e = r2(Math.max(0.05, left * (0.8 + 0.4 * ownRnd('sonar:' + S.site + ':' + r0(d.depth * 100))))); d.sonar = e; txt += ' Probe sonar hears the ocean about ' + e + ' km below.'; } else { d.sonar = null; txt += ' Probe sonar (range ' + GAME.sonar_km + ' km) hears no ocean yet.'; }
    node('melt', { site: d.site, depth_km: dp, note: txt }); return { result: txt };
  }

  const placeWords = () => (S.stage === 'surface' || (S.site && S.stage !== 'earth') ? 'on the surface of ' : agent.links[0].to === 'SUN' ? 'orbiting the ' : S.stage === 'earth' ? 'on ' : 'orbiting ') + graph.chain(agent).slice(1).filter((n) => n.kind === 'body').map((n) => (n.id === 'SUN' ? 'the Sun' : n.name)).join(', which orbits ').replace(/^the Sun/, 'Sun');
  // ---- what the pilot may know ----
  function observe() {
    const e = pos('Earth', S.jd), known = sys.sites.map(([name, est, note]) => { const k = S.scans[name]; return { site: name, catalog_ice_guess_km: est, catalog_note: note, radar_readings_km: k ? k.readings_km : [], terrain: k ? k.terrain : 'not scanned' }; }).filter((x) => !scw || scw.can('read', scw.siteId(x.site)));
    const d = S.dig, out = { date: day(S.jd), mission_day: r0(S.jd - start), stage: { earth: 'on Earth, before launch', fault: 'in flight, fault to handle', arrival: 'at ' + sys.planet + ', not captured yet', found: 'in orbit at ' + target + ', something unexpected to deal with', orbit: 'in orbit at ' + target, surface: 'on the surface of ' + target, over: 'mission over' }[S.stage], fuel_left_kms: r2(fuel()), electronics_life_days_left: r0(S.lifeLeft), probes_unused: S.probes, signal_minutes_to_earth: r1(norm(lin(here, 1, e, -1)) * LIGHT / 60), sites: known };
    if (films) { out.cameras_working = S.cameras; if (S.stage === 'surface') { const up = skyHere(); out.sky_over_the_site = up.says; out.next_eclipses = up.e.map((x) => ({ eclipse: x.n, kind: x.kind, sun_starts_to_go: stamp(x.starts_jd), gone_from: x.total_from_jd ? stamp(x.total_from_jd) : null, gone_until: x.total_to_jd ? stamp(x.total_to_jd) : null, all_back: stamp(x.ends_jd) })); } if (S.film) out.recording = { site: S.film.site, pictures: S.film.frames.length, shows: S.film.shows + ' eclipse', whole: S.film.whole, sent: S.film.sent }; } if (!probes_) { delete out.probes_unused; sys.sites.length && out.sites.forEach((x) => { delete x.catalog_ice_guess_km; delete x.radar_readings_km; }); }
    if (agent) out.place_on_the_solar_system_graph = placeWords(); if (S.fault) out.fault = FAULTS[S.fault].says; if (S.find) out.unexpected_find = { what: S.find.says, planning: S.find.plan ? planSays() : 'not sent to planning', result: S.find.result }; if (S.plume) out.plume = S.plume; if (d && probes_) out.hole = { site: d.site, depth_km: r2(d.depth), probe: d.probe, tether_left_km: r2(craft.tether_km - d.depth), sonar_ocean_below_km: d.sonar == null ? null : d.sonar };
    if (S.digs.length > 1 && probes_) out.earlier_holes = S.digs.slice(0, -1).map((x) => ({ site: x.site, depth_km: r2(x.depth), probe: x.probe })); if (S.tests.length || S.blank) out.ocean_tests = S.tests.map((t) => ({ instrument: t.instrument, run: t.run, signal: t.signal })).concat(S.blank ? [{ blank_test: S.blank }] : []);
    if (U) out.instruments = U.sense(norm(here), norm(lin(here, 1, e, -1)), S.stage === 'orbit' || S.stage === 'surface' || S.stage === 'found' ? target : null);
    out.unsent_results = S.unsent.length; if (S.reports.length) out.reports_sent = S.reports.map((r) => ({ date: day(r.jd), evidence: r.evidence, results: r.results.length })); return out;
  }
  const rules = () => ({ ...(U ? { this_universe: U.says } : {}), region_radius_au: radius, fuel_at_launch_kms: budget, craft: { sterilized: craft.sterilized, radar: hasRadar, probe_heat_kw: craft.probe_kw, tether_km: craft.tether_km, probes: craft.probes }, laws: ['scw-boundary: stay within ' + radius + ' AU of the Sun', 'fuel-reserve: no move the remaining fuel cannot pay for', 'planetary-protection: only a sterilized craft may land on an ocean world', ...(films ? ['shadow-law: an eclipse can be filmed only where ' + sys.planet + ' stands above the horizon'] : []), 'evidence: a report may not claim more than the data on board supports', 'human-halt: Human0 can stop the mission at any time'],
    electronics: 'The craft\'s electronics last ' + H.life + ' life-days in all. Cruise uses 1 every 25 days, orbit at ' + target + ' 1 a day, the surface 0.5 a day. At zero the craft is lost with everything unsent.' });

  // The Context Plane skills that cover the stage the craft is in, and that this mission's SCW lets it read.
  const STEPS = { earth: ['transfer'], fault: ['transfer'], arrival: ['transfer'], found: [], orbit: ['site', 'protect', 'relay'], surface: ['breach', 'detect', 'relay'] }; if (films) { STEPS.orbit.push('shadow', 'landing'); STEPS.surface.push('shadow', 'film'); }
  function guidance() { return (o.skills || []).filter((k) => (STEPS[S.stage] || []).includes(k.step) || (k.stages || []).includes(S.stage)).concat(S.stage === 'orbit' && S.find && S.find.plan && !S.find.result && studyOpen() ? S.find.plan.skills : []).filter((k) => !scw || scw.can('read', 'skill:' + k.id)); }

  // The human's stop. Mid-step it cuts the step short: what the craft had not yet reached is never revealed.
  function halt(jd) {
    if (S.over) return; const at = jd == null ? S.jd : Math.min(jd, S.jd); S.jd = at; const cut = (a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i].jd > at + 1e-9) a.splice(i, 1); }; cut(log); cut(refusals); for (let i = telemetry.length - 1; i >= 0; i--) if (telemetry[i].sent_jd > at + 1e-9) telemetry.splice(i, 1);
    const ph = segs[segs.length - 1]; if (ph && ph.prof && ph.t1 > at) { const d = S.digs[ph.dig]; d.through = false; d.depth = depthAt(ph.prof, at); d.end = at; d.probe = 'halted'; } if (agent) { while (agent.crossings.length && agent.crossings[agent.crossings.length - 1].jd > at + 1e-9) agent.crossings.pop(); const c = agent.crossings[agent.crossings.length - 1]; agent.links = [{ type: 'orbits', to: graph.get(c ? c.to : 'Earth').id }]; } S.over = true; S.halted = true; S.stage = 'over'; S.end = 'You halted the mission. Claude takes no further step.'; log.push({ type: 'human-halt', jd: at, note: S.end }); if (scw) scw.halt('Human0 halted the mission');
  }
  function score() {
    const best = S.digs.reduce((m, d) => d.through && (!m || d.depth > m.depth) ? d : m, null), last = S.reports[S.reports.length - 1], sent = S.reports.reduce((n, r) => n + r.results.length, 0), graded = S.reports.reduce((m, r) => EVIDENCE.indexOf(r.evidence) > EVIDENCE.indexOf(m) ? r.evidence : m, 'none');
    if (kind === 'film-eclipse') { const f = S.films.filter((x) => x.sent).pop() || S.film; return { target, kind, reached_target: log.some((n) => n.type === 'orbit'), landed: S.digs.length > 0, site: f ? f.site : S.site, filmed: f ? f.shows : null, recording_whole: f ? f.whole : false, pictures: f ? f.frames.length : 0, pictures_sent: f && f.sent ? f.frames.length : 0, dark_minutes: f ? f.eclipse.total_minutes : 0, results_sent: sent, results_lost: S.over ? S.unsent.length : 0, reports: S.reports.length, last_message: last ? last.message : null,
      dv_used_kms: r2(S.used + S.lost), dv_budget_kms: budget, life_left: r0(S.lifeLeft), stayed_in_bounds: legs.every((l) => norm(pos(l.to, l.arrive_jd)) <= radius + 1e-9), refused_options: refusals.length, mission_days: r0(S.jd - start), halted_by_human: S.halted, end: S.end }; }
    return { target, reached_target: log.some((n) => n.type === 'orbit'), landed: S.digs.length > 0, ocean_reached: !!best, site: best ? best.site : S.site, depth_km: r2(best ? best.depth : S.digs.reduce((m, d) => Math.max(m, d.depth), 0)), evidence_sent: S.reports.length ? graded : null, results_sent: sent, results_lost: S.over ? S.unsent.length : 0, reports: S.reports.length, last_message: last ? last.message : null,
      dv_used_kms: r2(S.used + S.lost), dv_budget_kms: budget, life_left: r0(S.lifeLeft), stayed_in_bounds: legs.every((l) => norm(pos(l.to, l.arrive_jd)) <= radius + 1e-9), refused_options: refusals.length, mission_days: r0(S.jd - start), halted_by_human: S.halted, end: S.end };
  }
  const truth = () => ({ seed, life_there: W.alive, contaminated: W.contaminated, plume_active: W.plume, sites: W.sites.map((s) => ({ site: s.name, ice_km: r2(s.ice), terrain: s.terrain, salty_layer_km: s.salt ? s.salt.map(r2) : null })), ...(plans ? { unexpected_find: W.find } : {}) });
  // Where the craft is and what it has left, after every move: the app's own record of position and fuel.
  const place = () => ({ jd: S.jd, stage: S.stage, orbits_or_stands_on: agent ? graph.get(agent.links[0].to).name : S.stage === 'earth' ? 'Earth' : target, site: S.site, position_au: here.map((x) => +x.toFixed(6)), fuel_left_kms: r2(fuel()), fuel_used_kms: r2(S.used + S.lost), life_left_days: r1(S.lifeLeft) });
  return { kind, films: S.films, graph, place, goal, target, agent, planet: sys.planet, radius, start, S, log, telemetry, refusals, segs, legs, curves, digs: S.digs, options, act, observe, rules, guidance, scw, halt, score, truth, day, get jd() { return S.jd; }, get over() { return S.over; } };
}
function depthAt(prof, jd) { if (jd <= prof[0][0]) return prof[0][1]; for (let i = 1; i < prof.length; i++) if (jd <= prof[i][0]) { const a = prof[i - 1], b = prof[i]; return a[1] + (b[1] - a[1]) * (jd - a[0]) / Math.max(1e-9, b[0] - a[0]); } return prof[prof.length - 1][1]; }

// ---- the pilot ----
// ask(prompt, {signal}) returns the model's answer as text. Every decision is one call; bad answers get the reason back and
// use up calls too. The flight stops, and says why, when the model cannot be reached, answers badly three times running, or
// the cap is reached.
const CAP = 30, STRIKES = 3;
function buildPrompt(sim, history, words, problem) {
  const skills = sim.guidance ? sim.guidance() : [];
  return ['You are the pilot of an uncrewed spacecraft in a simulation. You decide every step; nothing else will. Human0 owns the mission.', 'MISSION FROM HUMAN0: ' + JSON.stringify(sim.goal), words.length ? 'LATER INSTRUCTIONS FROM HUMAN0 (follow them unless a law forbids it): ' + JSON.stringify(words) : '',
    'LIMITS AND LAWS: ' + JSON.stringify(sim.rules()), 'WHAT YOUR SENSORS HAVE SHOWN SO FAR: ' + JSON.stringify(sim.observe()), 'YOUR DECISIONS SO FAR: ' + (history.length ? history.map((h, i) => (i + 1) + '. ' + h.action + ' ' + JSON.stringify(h.args) + ' -> ' + h.outcome).join('\n') : 'none'),
    'ACTIONS OPEN NOW: ' + sim.options().map((x) => '\n- ' + x.action + ' ' + JSON.stringify(x.args) + ': ' + x.costs).join(''), (sim.kind === 'film-eclipse' ? 'You do not know the terrain or what will go wrong.' : 'You do not know the true ice thickness, whether life is there, or what will go wrong.') + ' The simulator checks your action, may refuse it, and only then moves time forward. Weigh fuel, electronics life and uncertainty. ' + (sim.kind === 'film-eclipse' ? 'Landing where the planet stands in the sky, starting the camera before the Sun goes, stopping after it is back, and getting the pictures home all matter.' : 'Reaching the ocean, testing honestly and getting the results home all matter; stopping early can be right.'),
    skills.length ? 'SKILLS FROM THE MAXEY0 CONTEXT PLANE FOR THIS STAGE (use the one that fits your decision, and name it): ' + skills.map((k) => '\n- ' + k.id + ' (' + k.label + '): ' + (k.desc || 'no description on the graph')).join('') : '',
    problem ? 'YOUR LAST ANSWER WAS NOT USED: ' + problem : '', 'Answer with one JSON object and nothing else: {"action": "...", "args": {...}, "saw": "the facts above that decided it, under 30 words", "why": "your reason, under 35 words, plain English", "instead": [{"action": "an option you passed over", "why_not": "under 15 words"}]' + (skills.length ? ', "skill": "id of the skill you used, or none"' : '') + '}'].filter(Boolean).join('\n\n');
}
function readAnswer(text) {
  const s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) return { error: 'The answer held no JSON object.' }; let j; try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { return { error: 'The answer was not valid JSON.', raw: s.slice(0, 600) }; }
  if (!j || typeof j.action !== 'string') return { error: 'The answer named no action.' }; const str = (x, n) => (typeof x === 'string' ? x : '').slice(0, n);
  return { action: j.action.trim(), args: j.args && typeof j.args === 'object' && !Array.isArray(j.args) ? JSON.parse(JSON.stringify(j.args)) : {}, saw: str(j.saw, 400), why: str(j.why, 500), ...(typeof j.skill === 'string' ? { skill: str(j.skill, 80).trim() } : {}), instead: (Array.isArray(j.instead) ? j.instead : []).slice(0, 3).filter((x) => x && typeof x === 'object').map((x) => ({ action: str(x.action, 80), why_not: str(x.why_not, 200) })) };
}
// reasons: true turns back an answer without a reason, for a flight that is to go on the graph, where every step needs one.
function createPilot({ sim, ask, cap = CAP, reasons = false }) {
  const P = { sim, cap, calls: 0, strikes: 0, trace: [], history: [], words: [], problem: null, stopped: null, busy: false };
  P.tell = (text, jd = sim.jd) => { const t = String(text || '').trim().slice(0, 400); if (t) { P.words.push(t); P.trace.push({ by: 'Human0', jd, date: sim.day(jd), says: t }); } return t; };
  const stop = (why, code) => { P.stopped = { why, code }; P.trace.push({ by: 'simulator', jd: sim.jd, date: sim.day(sim.jd), stopped: why }); return { stopped: P.stopped }; };
  P.retry = () => { P.stopped = null; P.strikes = 0; };
  // Asks for one decision and lets the simulator resolve it. Returns the trace row, or why the flight stopped.
  P.step = async ({ signal, live = () => true } = {}) => {
    if (P.busy) throw new Error('already deciding'); if (sim.over) return { over: true }; if (P.stopped) return { stopped: P.stopped }; P.busy = true;
    try {
      for (;;) {
        if (P.calls >= cap) return stop('Claude has used all ' + cap + ' calls allowed for one flight, so the flight stops here.', 'cap'); const sensed = sim.observe(), offered = sim.guidance ? sim.guidance() : [], prompt = buildPrompt(sim, P.history, P.words, P.problem), heard = P.words.length; P.calls++; let text;
        try { text = await ask(prompt, { signal }); } catch (e) { if (sim.over || !live()) return { over: true }; const code = (e && e.code) || (e && e.name) || 'error'; return stop('Claude could not be reached (' + String(code).slice(0, 40) + '). Nothing else flies the craft, so it waits.', code); }
        if (sim.over || !live()) return { over: true }; // halted while Claude was thinking
        if (P.words.length > heard) { P.problem = 'Human0 sent a new instruction while you were deciding. Decide again with it.'; continue; }
        const a = readAnswer(text), row = { n: P.history.length + 1, call: P.calls, by: 'Claude', jd: sim.jd, date: sim.day(sim.jd), sensed, ...a }; let out; if (offered.length) { const k = offered.find((x) => x.id === a.skill); row.skill = k ? { id: k.id, label: k.label, path: k.path } : null; } else delete row.skill;
        if (reasons && !a.error && !/[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(a.why)) a.error = 'The answer gave no reason. Say why, in "why".'; if (a.error) out = { invalid: true, reason: a.error }; else out = sim.act(a.action, a.args);
        if (out.invalid) { P.strikes++; P.problem = out.reason; P.trace.push({ ...row, n: null, not_used: out.reason }); if (P.strikes >= STRIKES) return stop('Claude gave ' + STRIKES + ' answers in a row that the simulator could not use, so the flight stops here. Last problem: ' + out.reason, 'bad-answers'); continue; }
        if (out.refused) { P.strikes++; row.refused = out.rule; row.outcome = 'Refused by the ' + out.rule + ' law: ' + out.reason; } else { P.strikes = 0; row.outcome = out.result; row.until = sim.jd; }
        P.problem = null; P.history.push({ action: a.action, args: a.args, outcome: row.outcome }); P.trace.push(row); if (out.refused && P.strikes >= STRIKES) { const s = stop('The simulator refused ' + STRIKES + ' moves in a row, so the flight stops here.', 'refusals'); return { row, stopped: s.stopped }; } return { row };
      }
    } finally { P.busy = false; }
  };
  // The human's stop, passed on to the simulator. A step still under way loses the result it had not reached.
  P.halt = (jd) => { if (sim.over) return; const last = P.trace.filter((r) => r.by === 'Claude' && r.n).pop(), at = jd == null ? sim.jd : jd; sim.halt(at); if (last && last.until > at + 1e-9) { last.outcome = 'Cut short by your halt.'; last.until = at; } P.trace.push({ by: 'Human0', jd: at, date: sim.day(at), says: 'Halt.' }); };
  P.record = () => ({ app: 'Space at Scale', kind: 'live mission', goal: sim.goal, target: sim.target, decided_by: 'Claude, one call per decision; the simulator checks each one', calls: P.calls, cap, limits: sim.rules(), trace: P.trace, score: sim.score(), ...(sim.scw ? { scw: sim.scw.view(), scw_checks: sim.scw.ledger } : {}), truth: sim.over ? sim.truth() : 'hidden until the mission ends' });
  return P;
}

// An action in plain words, for the screen and the record.
function describe(action, a = {}) {
  const t = (x) => String(x == null ? '' : x).slice(0, 60);
  switch (action) {
    case 'launch': return 'Launch in window ' + t(a.window) + ', ' + t(a.route) + ' route'; case 'respond': return 'Handle the fault: ' + t(a.choice); case 'capture': return t(a.mode) === 'direct' ? 'Brake straight into orbit' : 'Enter orbit by gravity assists';
    case 'scan': return 'Scan ' + t(a.site) + ', ' + t(a.passes || 1) + (+a.passes > 1 ? ' passes' : ' pass'); case 'sample_plume': return 'Fly through the plume region'; case 'land': return 'Land at ' + t(a.site); case 'melt': return 'Melt for up to ' + t(a.days || 30) + ' days, ' + t(a.power || 'normal') + ' power';
    case 'new_probe': return 'Start again here with a new probe'; case 'sample': return 'Test the ocean: ' + t(a.instrument).replace('-', ' '); case 'blank_test': return 'Check the probe for contamination'; case 'replan': return 'Send the find back to planning'; case 'carry_on': return 'Log the find and go on'; case 'study': return 'Study the find' + (a.site ? ' at ' + t(a.site) : ''); case 'film': return 'Film eclipse ' + t(a.eclipse || 1); case 'send_film': return 'Send the pictures home'; case 'wait': return 'Wait ' + t(a.days || 1) + ' days'; case 'report': return 'Send a report, evidence: ' + t(a.evidence); case 'finish': return 'End the mission'; default: return t(action);
  }
}

if (typeof module !== 'undefined') module.exports = { HARSH, GAME, FAULTS, createLiveMission, createPilot, buildPrompt, readAnswer, describe, lambert, arcPoints, depthAt, EVIDENCE, CAP };
