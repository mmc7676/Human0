'use strict';
// Turns a finished mission (life-mission.js or mission-agent.js) into something a clock can play: where the craft is at
// any date, which phase it is in, what Earth has heard so far, and which camera and speed suit the phase.
// It computes no mission results. Every number shown comes from the mission object, so Space at Scale's 3D view and the
// Mission Control page, which run the same engine with the same options, report the same mission.
//
// Runs in Node (tests) and in the browser (app/mission-view.js). Pure functions, no drawing.

let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const TAU = 2 * Math.PI, { LIGHT_S_PER_AU } = CONST.HOME_UNITS;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const r2 = (v) => Math.round(v * 100) / 100;
const dayUTC = (jd) => new Date((jd - 2440587.5) * 864e5).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

// The panel's fields, with Mission Control's defaults. Values are strings, as a form gives them.
const DEFAULTS = { kind: 'auto', goal: 'Reach Europa, breach the surface and search for life', wp: 'Apophis, SJL4', apLife: false, apOps: false, override: false,
  site: 'Earth', seed: '1', rad: '6', dv: '40', halt: '', nir: '1', ster: '1', radar: '1', kw: '10', teth: '15' };

// Same reading of the fields as Mission Control, so the same settings give the same mission on both pages.
function optionsFrom(form) {
  const f = { ...DEFAULTS, ...form }, sensors = f.nir === '1' ? ['visible', 'near-ir'] : ['visible'];
  const o = { seed: +f.seed || 0, launch_site: f.site, radius_au: +f.rad || 5, dv_budget_kms: +f.dv || 40, sensors, sterilized: f.ster === '1', probe_kw: +f.kw || 10, tether_km: +f.teth || 15 };
  if (f.halt !== '') o.halt_after_days = +f.halt;
  ['keep_off', 'keep_out'].forEach((k) => { if (f[k] && f[k].length) o[k] = f[k]; }); // a mining mission's lists: look but don't mine, don't look at all
  if (f.kind === 'script') return { ...o, waypoints: f.wp.split(',').map((s) => s.trim()).filter(Boolean) };
  const packs = []; if (f.apLife) packs.push('search-for-life'); if (f.apOps) packs.push('space-mission-operations');
  return { ...o, instructions: f.goal, approve_packs: packs, allow_uncovered: !!f.override, sensors: f.radar === '1' ? sensors.concat('radar') : sensors };
}
function runForm({ loop, mining, context, sources }, form) {
  const o = optionsFrom(form);
  if (o.waypoints) return { loop: null, mission: mining.runMission({ ...o, context }) };
  const R = loop.run({ ...o, context, sources }); return { loop: R, mission: R.mission };
}

// ---- the transfer curve ----
// The mission's energy model is a Hohmann transfer, so the curve drawn is that transfer's ellipse: closest to the Sun at
// one end, passing through the real departure and arrival positions, timed by Kepler's equation and stretched to the
// mission's own arrival date. Legs whose ends are not about half a turn apart (hops with no phasing wait) fall back to
// an even sweep in angle and distance, as on Mission Control's map.
function transferCurve(a, b) {
  const pol = (p) => ({ r: Math.hypot(p[0], p[1]), th: Math.atan2(p[1], p[0]), z: p[2] || 0 });
  const A = pol(a), B = pol(b); let sweep = (B.th - A.th) % TAU; if (sweep < 0) sweep += TAU;
  const at = (g, r) => { const th = A.th + sweep * g; return [r * Math.cos(th), r * Math.sin(th), A.z + (B.z - A.z) * g]; };
  const out = B.r >= A.r, r1 = out ? A.r : B.r, r2_ = out ? B.r : A.r, den = r1 - r2_ * Math.cos(sweep), e = den > 0 ? (r2_ - r1) / den : -1;
  if (!(e >= 0 && e < 0.97 && Math.abs(sweep - Math.PI) < 0.25)) return { shape: 'sweep', e: null, at: (f) => at(clamp01(f), A.r + (B.r - A.r) * clamp01(f)) };
  const k = Math.sqrt((1 - e) / (1 + e));
  const meanOf = (nu) => { const E = 2 * Math.atan2(k * Math.sin(nu / 2), Math.cos(nu / 2)); return E - e * Math.sin(E); }; // nu in 0..2 pi
  const M1 = meanOf(sweep), rOf = (nu) => r1 * (1 + e) / (1 + e * Math.cos(nu));
  const nuOf = (M) => { let E = M + e * Math.sin(M); for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); let nu = 2 * Math.atan2(Math.sin(E / 2), k * Math.cos(E / 2)); return nu < 0 ? nu + TAU : nu; };
  return { shape: 'transfer ellipse', e, at: (f) => { f = clamp01(f); if (f === 0) return a.slice(); if (f === 1) return b.slice(); const nu = nuOf(M1 * (out ? f : 1 - f)); return at(out ? nu / sweep : 1 - nu / sweep, rOf(nu)); } };
}

// ---- the flight ----
// pos(name, jd): heliocentric position in AU from the app's own ephemerides. core: physics core (planTrip).
function createFlight(M, { pos, core }) {
  const life = M.kind === 'search-for-life', legs = M.legs, log = M.log, curves = M.paths.map((p) => transferCurve(p[0], p[1]));
  const first = log[0].jd, lastHeard = M.telemetry.reduce((m, x) => Math.max(m, x.received_jd), 0), lastLog = log[log.length - 1].jd;
  const t0 = first, t1 = Math.max(first + 1, lastLog, lastHeard + 0.02); // runs until Earth has heard the last report
  const ev = (type, after = -Infinity) => log.find((n) => n.type === type && n.jd >= after);
  const planet = life ? M.log[0].planet || (legs[0] && legs[0].to) : null, moon = life ? M.goal.target : null;
  const orbit = life ? ev('orbit') : null, digs = life ? log.filter((n) => (n.type === 'land' || n.type === 'replan') && n.site).map((n) => {
    const end = log.find((x) => (x.type === 'breach' || x.type === 'stall') && x.site === n.site && x.jd >= n.jd), radar = /~([\d.]+) km/.exec(n.note || '');
    return { site: n.site, t: n.jd, end: end ? end.jd : null, through: !!end && end.type === 'breach', depth: end ? end.depth_km : 0, radar_km: radar ? +radar[1] : null };
  }) : [];
  const sample = life ? ev('sample') : null, halt = ev('human-halt');

  function phase(jd) {
    if (!legs.length) return { id: 'home', at: 'Earth', label: M.refusals.length ? 'Not launched: the agent refused the plan' : 'The craft stayed home' };
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i];
      if (life && i > 0) break; // after arrival a life mission follows its own steps
      if (jd < l.depart_jd) return i === 0 ? { id: 'wait', at: l.from, label: 'Waiting for the launch window, ' + dayUTC(l.depart_jd), f: 0 } : { id: 'parked', at: l.from, label: 'At ' + l.from + ', day ' + Math.floor(jd - legs[i - 1].arrive_jd) + ' of ' + Math.round(l.depart_jd - legs[i - 1].arrive_jd) };
      if (jd < l.arrive_jd) return { id: 'cruise', leg: i, at: null, f: (jd - l.depart_jd) / (l.arrive_jd - l.depart_jd), label: (l.to === 'Earth' ? 'Flying home to Earth' : 'Cruising to ' + l.to) + ', day ' + Math.floor(jd - l.depart_jd) + ' of ' + Math.round(l.arrive_jd - l.depart_jd) };
    }
    if (!life) return { id: 'end', at: legs[legs.length - 1].to, label: legs[legs.length - 1].to === 'Earth' ? 'Home on Earth' : 'Stopped at ' + legs[legs.length - 1].to };
    if (!orbit) return { id: 'planet', at: planet, label: 'Stopped at ' + planet + (halt ? ' by the human' : '') };
    if (jd < orbit.jd) { const f = clamp01((jd - legs[0].arrive_jd) / (orbit.jd - legs[0].arrive_jd)); return { id: 'tour', at: planet, f, label: 'Captured by ' + planet + ', spiraling in to ' + moon + ', day ' + Math.floor(jd - legs[0].arrive_jd) + ' of ' + Math.round(orbit.jd - legs[0].arrive_jd) }; }
    if (!digs.length) return { id: 'orbit', at: moon, f: 0, label: 'In orbit at ' + moon + (halt ? ', halted by the human' : ', no landing') };
    if (jd < digs[0].t) return { id: 'orbit', at: moon, dig: 0, f: clamp01((jd - orbit.jd) / (digs[0].t - orbit.jd)), label: digs[0].t - jd < 1.5 ? 'Landing at ' + digs[0].site : 'Orbiting ' + moon + ', radar sounding the ice' };
    const ret = legs[1]; // sample return
    if (ret && jd >= ret.depart_jd) return jd < ret.arrive_jd ? { id: 'cruise', leg: 1, at: null, f: (jd - ret.depart_jd) / (ret.arrive_jd - ret.depart_jd), label: 'Bringing the sample home' } : { id: 'end', at: 'Earth', label: 'Sample home on Earth' };
    let i = digs.length - 1; while (i > 0 && jd < digs[i].t) i--;
    const d = digs[i];
    if (d.end == null) return { id: 'landed', at: moon, dig: i, depth: 0, label: 'Landed at ' + d.site };
    if (jd < d.end) { const f = clamp01((jd - d.t) / (d.end - d.t)); return { id: 'melt', at: moon, dig: i, f, depth: d.depth * f, label: 'Melting through the ice at ' + d.site + ', ' + r2(d.depth * f).toFixed(2) + ' km down' }; }
    if (d.through) { const end = sample ? sample.jd : lastLog, f = end > d.end ? clamp01((jd - d.end) / (end - d.end)) : 1; return { id: f < 1 ? 'ocean' : 'done', at: moon, dig: i, f, depth: d.depth, label: f < 1 ? 'Through the ice: the probe is in the ocean' : sample ? 'Ocean sampled, results sent home' : 'The probe is in the ocean' }; }
    const next = digs[i + 1];
    return next ? { id: 'hop', at: moon, dig: i, to: i + 1, f: clamp01((jd - d.end) / (next.t - d.end)), depth: d.depth, label: 'Probe stopped at ' + d.depth + ' km; moving to ' + next.site } : { id: 'stalled', at: moon, dig: i, depth: d.depth, label: 'Probe stopped at ' + d.depth + ' km, ocean not reached' };
  }

  // What each view may know. God view: the simulator's clock. Earth view: the moment the newest arrived signal was sent.
  function known(jd, view) { if (view !== 'earth') return jd; let k = t0; M.telemetry.forEach((x) => { if (x.received_jd <= jd + 1e-6 && x.sent_jd > k) k = x.sent_jd; }); return k; }
  const heard = (jd) => M.telemetry.filter((x) => x.received_jd <= jd + 1e-6);
  const happened = (jd) => log.filter((n) => n.jd <= jd + 1e-6);

  // Heliocentric position on a leg, or null when the craft rides a body (phase().at names it).
  const onLeg = (i, f) => curves[i].at(f);
  const lightMinutes = (p, jd) => { const e = pos('Earth', jd); return Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) * LIGHT_S_PER_AU / 60; };

  // Where to draw a refused move: from where the craft was to where it was not allowed to go.
  const marks = M.refusals.filter((r) => r.rule !== 'tether' && r.rule !== 'planetary-protection').map((r) => {
    let to = null, from = null; const before = legs.filter((l) => l.arrive_jd <= r.jd + 1e-6).pop();
    if (life) { if (r.rule === 'scw-boundary') { const trip = core.planTrip(moon, first), lw = trip.launch_windows_jd.find((x) => x >= first) || trip.launch_windows_jd[0]; from = pos('Earth', lw); to = pos(planet, lw + trip.transfer_days); } }
    else if (r.target) { from = pos(before ? before.to : 'Earth', r.jd); to = pos(r.target, r.jd); }
    return from && to ? { rule: r.rule, reason: r.reason, jd: r.jd, from, to } : null;
  }).filter(Boolean);

  // Camera and clock speed (seconds of flight per second) that suit a phase when both are on automatic.
  function show(ph) {
    const D = 86400;
    switch (ph.id) {
      case 'wait': return { view: 'sun', spd: 5 * D };
      case 'cruise': return { view: 'sun', spd: 30 * D };
      case 'parked': return { view: 'sun', spd: 5 * D };
      case 'tour': return { view: 'planet', spd: 10 * D };
      case 'planet': return { view: 'planet', spd: D };
      case 'orbit': return { view: 'moon', spd: D };
      case 'hop': return { view: 'moon', spd: 5 * D };
      case 'melt': { const d = digs[ph.dig]; return { view: 'ice', spd: d.end - d.t > 300 ? 30 * D : 10 * D }; }
      case 'ocean': return { view: 'ice', spd: 5 * D };
      case 'done': case 'stalled': case 'landed': return { view: 'ice', spd: D };
      default: return { view: 'sun', spd: 5 * D };
    }
  }
  return { M, life, planet, moon, t0, t1, start: legs.length ? Math.max(t0, legs[0].depart_jd - 15) : t0, legs, curves, digs, orbit, marks, phase, known, heard, happened, onLeg, lightMinutes, show, radius: M.scw.radius_au, dayUTC };
}

// ---- where the craft is ----
// One position for every view: heliocentric AU, continuous from launch to landing, measured against the app's own bodies.
// at(name) gives a body's position at the date shown. scale(name) gives how large the app draws a body, in AU, and
// stretch(planet, r) how far from it that size pushes its moons; both default to true scale.
const vadd = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], vlen = (a) => Math.hypot(a[0], a[1], a[2]), vunit = (a) => { const n = vlen(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
function createCraftPlacer(core, graph) {
  const RAD = Math.PI / 180, AU = core.AUKM, PARK = vunit([0.6, -0.6, 0.5]);
  // A moon's true position, by the same function the app draws it with: its own ellipse, its own plane, its turning axes.
  const moonAt = (name, jd, P) => vadd(P, core.moonRel(name, jd));
  // Its orbit's plane: x and y in it, n the side it goes round counterclockwise from.
  const planeOf = (moon) => { const p = core.moonPlane(moon); return { x: p.x, y: p.y, n: p.z }; };
  function trueAt(jd) { const memo = {}; return (n) => { if (memo[n]) return memo[n]; if (n === 'Sun') return (memo[n] = [0, 0, 0]); for (const par of Object.keys(core.MO)) { const k = core.MO[par].findIndex((m) => m[0] === n); if (k >= 0 && n !== 'Moon') return (memo[n] = moonAt(n, jd, core.bodyAt(par, jd))); } try { return (memo[n] = core.bodyAt(n, jd)); } catch (e) { return null; } }; }
  // Directions at a moon: j to the planet, n its orbit's axis, v the way it moves. Moons keep one face to their planet, so
  // a landing site stays put in this frame.
  function frame(f, at) { const j = vunit(vadd(at(f.planet), at(f.moon), -1)), n0 = planeOf(f.moon).n, v = vunit(vcross(j, n0)); return { j, n: vcross(v, j), v }; }
  function siteDir(fr, name) { const q = SITE_AT[name] || [0, 180], la = q[0] * RAD, lo = q[1] * RAD; return vunit(vadd(vadd(vadd([0, 0, 0], fr.j, Math.cos(la) * Math.cos(lo)), fr.v, Math.cos(la) * Math.sin(lo)), fr.n, Math.sin(la))); }
  const ORBIT_R = 1.55, tourR = (f) => Math.max(...core.MO[f.planet].map((m) => m[2])) / AU * 1.5;
  const orbitPlane = (fr) => { const s0 = siteDir(fr, null); return [s0, vunit(vcross(s0, fr.v))]; };
  const orbitDir = (f, fr, jd) => { const [a, b] = orbitPlane(fr), w = TAU * (jd - f.orbit.jd) / 2.5; return vunit(vadd(vadd([0, 0, 0], a, Math.cos(w)), b, Math.sin(w))); };
  // The side of the planet the craft arrives on, from where its path meets the planet's sphere of influence.
  function entry(f) {
    if (f.entry_ != null) return f.entry_; const l = f.legs[0], soi = graph.get(f.planet).soi_km / AU, rel = (k) => { const jd = l.depart_jd + k * (l.arrive_jd - l.depart_jd); return vadd(f.onLeg(0, k), core.bodyAt(f.planet, jd), -1); };
    let lo = 0.5, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; vlen(rel(m)) > soi ? (lo = m) : (hi = m); } const r = rel(lo), pl = planeOf(f.moon), dot = (u) => r[0] * u[0] + r[1] * u[1] + r[2] * u[2]; return (f.entry_ = Math.atan2(dot(pl.y), dot(pl.x)));
  }
  function tourAt(f, at, ff, stretch) { // an illustration: it starts where the craft came in and ends at the moon on the day the capture ends
    const pl = planeOf(f.moon), a = core.MO[f.planet].find((x) => x[0] === f.moon)[2] / AU, th0 = entry(f), end = f.orbit ? core.moonAngle(f.moon, f.orbit.jd) : th0, sweep = ((((end - th0) % TAU) + TAU) % TAU) + TAU * (f.direct ? 2 : 8);
    const spot = (g) => { const th = th0 + sweep * Math.pow(g, 1.6), r = stretch(f.planet, a + (tourR(f) - a) * Math.pow(1 - g, 1.35)); return vadd(vadd([0, 0, 0], pl.x, Math.cos(th) * r), pl.y, Math.sin(th) * r); };
    let p = spot(ff); const w = f.orbit ? smooth((ff - 0.6) / 0.4) : 0; // the spiral is flat and round; the moon's orbit is neither, so it closes on where the moon really is
    if (w) { const m = core.moonRel(f.moon, f.orbit.jd), d = vlen(m); p = vadd(p, vadd(vadd([0, 0, 0], m, stretch(f.planet, d) / d), spot(1), -1), w); } return vadd(at(f.planet), p);
  }
  function craftAt(f, ph, jd, at, o = {}) {
    const R = o.scale || ((n) => graph.get(n).r_km / AU), stretch = o.stretch || ((p, r) => r), parked = () => vadd(at('Earth'), PARK, R('Earth') * 1.3);
    if (ph.id === 'cruise') {
      const p = f.onLeg(ph.leg, ph.f), l = f.legs[ph.leg]; if (!f.life) return p; const bend = (q, n, off) => { const d = vlen(vadd(q, at(n), -1)) / (graph.get(n).soi_km / AU); return d < 1 ? vadd(q, off, smooth(1 - d)) : q; };
      const out = bend(p, 'Earth', vadd(parked(), at('Earth'), -1)); return l.to === f.planet ? bend(out, f.planet, vadd(tourAt(f, at, 0, stretch), at(f.planet), -1)) : out;
    }
    if (ph.id === 'home' || ph.id === 'wait' || ph.at === 'Earth') return parked(); if (!f.life || ph.id === 'end') return (graph.has(ph.at) && at(ph.at)) || o.other(ph.at, jd);
    if (ph.id === 'planet') return tourAt(f, at, 0, stretch);
    const fr = frame(f, at), M = at(f.moon), r = R(f.moon), low = (jd_) => vadd(M, orbitDir(f, fr, jd_), r * ORBIT_R);
    if (ph.id === 'tour') { const p = tourAt(f, at, ph.f, stretch), w = smooth((ph.f - 0.9) / 0.1); return w ? vadd(p, vadd(low(jd), M, -1), w) : p; }
    const dig = f.digs[ph.dig == null ? 0 : ph.dig];
    if (ph.id === 'orbit') { if (ph.dig == null || !dig) return low(jd); const w = smooth((1.2 - (dig.t - jd)) / 1.2); if (!w) return low(jd); return vadd(M, vunit(vadd(vadd([0, 0, 0], orbitDir(f, fr, jd), 1 - w), siteDir(fr, dig.site), w + 1e-6)), r * (1 + (ORBIT_R - 1) * (1 - w))); }
    const sd = siteDir(fr, dig ? dig.site : null); if (ph.id === 'hop') { const w = smooth(ph.f); return vadd(M, vunit(vadd(vadd([0, 0, 0], sd, 1 - w), siteDir(fr, f.digs[ph.to].site), w + 1e-6)), r * (1 + 0.35 * Math.sin(Math.PI * w))); }
    return vadd(M, sd, r);
  }
  // The node the craft belongs to at a date: the body whose gravity rules where it really is.
  // The loops of a moon tour are drawn as an illustration, so passing another moon there is no crossing: of the moons, only
  // the one the craft is going to counts.
  function parentAt(f, jd, other) { const counts = f.moon ? (n) => !/^SCW8:/.test(n.id) || n.name === f.moon || graph.parentOf(n).name !== f.planet : null; const ph = f.phase(jd), at = trueAt(jd); if (!f.life && ph.id !== 'cruise' && graph.has(ph.at)) return graph.get(ph.at); return graph.ruler(craftAt(f, ph, jd, at, { other: other || (() => at('Earth')) }), at, counts); }
  // Every change of parent from t0 to now, found by walking the flight and narrowing each change down to the minute.
  function crossings(f, upto, other) {
    const out = [], stops = [f.t0]; f.legs.forEach((l) => { for (let i = 0; i <= 160; i++) stops.push(l.depart_jd + (l.arrive_jd - l.depart_jd) * i / 160); }); (f.sim ? f.sim.segs : f.M.log.map((n, i, a) => ({ t0: n.jd, t1: (a[i + 1] || n).jd }))).forEach((s) => { for (let i = 0; i <= 12; i++) stops.push(s.t0 + (s.t1 - s.t0) * i / 12); });
    const T = [...new Set(stops.filter((t) => t <= upto + 1e-9))].sort((a, b) => a - b); T.push(upto); let t = T[0], here = parentAt(f, t, other); const start = here;
    const step = (a, pa, b, pb, depth) => { if (pa === pb) return; let lo = a, hi = b, ph = pb; for (let i = 0; i < 40 && hi - lo > 1 / 1440; i++) { const m = (lo + hi) / 2, q = parentAt(f, m, other); if (q === pa) lo = m; else { hi = m; ph = q; } } out.push({ jd: hi, from: pa.name, to: ph.name }); if (ph !== pb && depth < 6) step(hi, ph, b, pb, depth + 1); };
    for (const n of T.slice(1)) { const p = parentAt(f, n, other); step(t, here, n, p, 0); t = n; here = p; } return { start: start.name, now: here.name, list: out };
  }
  return { craftAt, trueAt, frame, siteDir, tourAt, tourR, orbitPlane, parentAt, crossings, ORBIT_R };
}

// ---- a live flight ----
// The same interface for a mission that is still being decided (live-mission.js). It knows only the steps already taken;
// t1 is the end of the newest one, and phase() past it holds the craft where that step left it.
function createLiveFlight(sim, { pos }) {
  const at = (c) => c.pts ? (f) => { const q = clamp01(f) * (c.pts.length - 1), i = Math.min(c.pts.length - 2, Math.floor(q)), k = q - i; return c.pts[i].map((x, j) => x + (c.pts[i + 1][j] - x) * k); } : transferCurve(c.a, c.b).at;
  const curves = sim.curves.map((c) => ({ shape: c.pts ? 'computed arc' : 'transfer ellipse', at: at(c) })), segs = sim.segs, digs = sim.digs, moon = sim.target, planet = sim.planet, legs = sim.legs;
  const tour = segs.find((s) => s.id === 'tour'), heardLast = sim.telemetry.reduce((m, x) => Math.max(m, x.received_jd), 0), end = segs.length ? segs[segs.length - 1].t1 : sim.start;
  const t0 = sim.start, t1 = sim.S.halted ? sim.jd : sim.over ? Math.max(end, heardLast + 0.02) : end;
  const depthAt = (p, jd) => { if (jd <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (jd <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (jd - p[i - 1][0]) / Math.max(1e-9, p[i][0] - p[i - 1][0]); return p[p.length - 1][1]; };
  function phase(jd) {
    let i = segs.length - 1; while (i > 0 && jd < segs[i].t0 - 1e-9) i--; const s = segs[i], hold = !!s && i === segs.length - 1 && jd >= s.t1 - 1e-9, lost = sim.over && !sim.S.halted && sim.S.lifeLeft <= 0 && hold;
    if (!s) return { id: 'wait', at: 'Earth', f: 0, hold: true, label: 'On Earth, before launch' };
    const f = clamp01((jd - s.t0) / Math.max(1e-9, s.t1 - s.t0)), d = s.dig != null ? digs[s.dig] : null, out = { id: s.id, at: moon, dig: s.dig, f, hold, seg: i }, say = (a, b) => (lost ? 'Craft lost' : hold ? b : a);
    if (s.id === 'wait') return { ...out, at: 'Earth', label: 'Waiting for the launch date, ' + dayUTC(s.t1) };
    if (s.id === 'cruise') { const l = legs[s.leg], g = clamp01((jd - l.depart_jd) / (l.arrive_jd - l.depart_jd)); return g < 1 || !hold ? { ...out, leg: s.leg, at: null, f: g, label: lost ? 'Craft lost' : 'Cruising to ' + l.to + ', day ' + Math.floor(jd - l.depart_jd) + ' of ' + Math.round(l.arrive_jd - l.depart_jd) } : { ...out, id: 'planet', at: planet, label: say('', 'Arrived at ' + planet) }; }
    if (s.id === 'tour') return hold ? { ...out, id: 'orbit', f: 0, label: 'In orbit at ' + moon } : { ...out, at: planet, label: 'Captured by ' + planet + ', heading in to ' + moon + ', day ' + Math.floor(jd - s.t0) + ' of ' + Math.round(s.t1 - s.t0) };
    if (s.id === 'orbit') { if (s.doing === 'land') return hold ? { ...out, id: 'landed', depth: 0, label: say('', 'Landed at ' + s.site) } : { ...out, label: 'Landing at ' + s.site }; return { ...out, dig: undefined, label: say({ scan: 'Radar sounding the ice at ' + s.site, plume: 'Flying through the plume region', report: 'Sending results to Earth', study: 'Studying the find at ' + s.site }[s.doing], 'In orbit at ' + moon) }; }
    if (s.id === 'hop') return hold ? { ...out, id: 'landed', dig: s.to, depth: 0, label: say('', 'Landed at ' + digs[s.to].site) } : { ...out, to: s.to, depth: digs[s.dig].depth, label: 'Hopping to ' + digs[s.to].site };
    if (s.id === 'melt') { const depth = depthAt(s.prof, jd); if (hold && d.through) return { ...out, id: 'ocean', f: 0, depth: d.depth, label: say('', 'Through the ice: the probe is in the ocean') }; return { ...out, depth, label: say('Melting through the ice at ' + d.site + ', ' + r2(depth).toFixed(2) + ' km down', 'Probe at ' + r2(depth).toFixed(2) + ' km, ' + d.site) }; }
    if (s.id === 'ocean' || s.id === 'done') return { ...out, id: s.still ? s.id : s.first && f < 1 ? 'ocean' : 'done', f: s.still ? 0 : f, depth: d.depth, label: say(s.doing === 'report' ? 'Sending results to Earth' : 'Testing the ocean below ' + r2(d.depth).toFixed(2) + ' km of ice', 'The probe is in the ocean') };
    return { ...out, depth: s.doing === 'report' ? depthBefore(i) : 0, label: say(s.doing === 'report' ? 'Sending results to Earth' : 'Setting up the next probe', 'On the ice at ' + d.site) };
  }
  const depthBefore = (i) => { for (let k = i; k >= 0; k--) if (segs[k].prof && segs[k].dig === segs[i].dig) return segs[k].prof[segs[k].prof.length - 1][1]; return 0; };
  function known(jd, view) { if (view !== 'earth') return jd; let k = t0; sim.telemetry.forEach((x) => { if (x.received_jd <= jd + 1e-6 && x.sent_jd > k) k = x.sent_jd; }); return k; }
  const marks = sim.refusals.filter((r) => r.from && r.to).map((r) => ({ rule: r.rule, reason: r.reason, jd: r.jd, from: r.from, to: r.to }));
  const lightMinutes = (p, jd) => { const e = pos('Earth', jd); return Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) * LIGHT_S_PER_AU / 60; }, VIEW = { wait: 'sun', cruise: 'sun', planet: 'planet', tour: 'planet', orbit: 'moon', hop: 'moon' };
  // Camera for the step, and a speed that plays it in a few seconds (cruises longer).
  function show(ph) { const s = segs[ph.seg], days = s ? s.t1 - s.t0 : 1, want = days / (ph.id === 'cruise' ? 18 : ph.id === 'melt' || ph.id === 'tour' ? 9 : 6), D = [1, 5, 10, 30, 60, 120]; return { view: VIEW[ph.id] || 'ice', spd: (D.find((x) => x >= want) || 120) * 86400 }; }
  // The ice block to draw. Until the probe breaks through, only God view may show the true thickness.
  function iceAt(ph, view) { const d = digs[ph.dig == null ? digs.length - 1 : ph.dig]; if (!d) return null; const found = ph.id === 'ocean' || ph.id === 'done', know = found || view === 'god', guess = (() => { let g = Math.max(d.radar_km || 0, 1) * 1.35; while (g < (ph.depth || 0) * 1.1) g *= 1.35; return g; })(); return { site: d.site, thick: know ? d.ice : guess, known: know, found, radar_km: d.radar_km, key: ph.dig + (know ? ':true' : ':guess' + guess.toFixed(2)) }; }
  return { live: true, sim, M: { log: sim.log, telemetry: sim.telemetry, refusals: sim.refusals, legs }, life: true, planet, moon, t0, t1, start: t0, legs, curves, digs, orbit: tour ? { jd: tour.t1 } : null, direct: !!tour && tour.mode === 'direct', marks, phase, known, heard: (jd) => sim.telemetry.filter((x) => x.received_jd <= jd + 1e-6), happened: (jd) => sim.log.filter((n) => n.jd <= jd + 1e-6), onLeg: (i, f) => curves[i].at(f), lightMinutes, show, iceAt, radius: sim.radius, dayUTC };
}

// Landing sites on the moon: latitude (north positive) and west longitude in degrees, with longitude 0 facing the planet.
// SITE_FROM names the published center each one is taken from. A site it leaves out is a kind of ground or a wide area: its position
// only says where the app draws it, and it never goes on the graph.
const SITE_AT = { 'Thera Macula': [-46.7, 181.2], 'Conamara Chaos': [9.7, 272.7], 'Pwyll plume region': [-25.2, 271.4], 'Ridged plains': [20, 220], Callanish: [-16.7, 334.5], 'Tiger stripes': [-80, 180], 'South polar terrain': [-65, 200], 'Equatorial plains': [0, 180], 'Grooved terrain': [10, 200], 'Dark terrain': [20, 130], 'Tros crater': [11.14, 27.26], 'Valhalla basin': [14.7, 56], 'Selk crater': [7, 199], 'Ontario Lacus shore': [-72, 183] };
const GAZ = (n, of) => ({ position_of: of, position_source: 'USGS Gazetteer of Planetary Nomenclature, feature ' + n + ' (read December 28, 2026)' });
const SITE_FROM = { 'Thera Macula': GAZ(5967, 'the center of Thera Macula'), 'Conamara Chaos': GAZ(1282, 'the center of Conamara Chaos'), 'Pwyll plume region': GAZ(4878, 'the center of Pwyll, the crater the region is named for'), Callanish: GAZ(974, 'the center of Callanish'), 'Tros crater': GAZ(6091, 'the center of Tros'), 'Valhalla basin': GAZ(6284, 'the center of Valhalla'), 'Selk crater': GAZ(14334, 'the center of Selk'), 'Ontario Lacus shore': GAZ(7003, 'the center of Ontario Lacus, the lake the shore belongs to') };
// The sites with a published position, as the graph holds them: latitude, longitude west of the planet-facing meridian, and where it was read.
const SITE_POSITIONS = Object.fromEntries(Object.keys(SITE_FROM).map((n) => [n, { lat_deg: SITE_AT[n][0], lon_west_deg: SITE_AT[n][1], ...SITE_FROM[n] }]));

if (typeof module !== 'undefined') module.exports = { DEFAULTS, optionsFrom, runForm, transferCurve, createFlight, createLiveFlight, createCraftPlacer, SITE_AT, SITE_POSITIONS };
