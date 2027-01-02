'use strict';
// Which moon, which landing site, and when does the planet cover the Sun there? This builds the sky for eclipse-core.js out of the
// numbers the mission is flying on (mission-graph.js puts Neo4j's in place) and answers for every place, with a reason for each no.
//
// From the graph: which moon goes round which planet, every orbit, the planet's size and pole, the landing sites and their
// coordinates, and law L9 (a body in the way cuts light). From the app: the math, how flat each planet is, the Sun's radius, and
// the game costs of flying there. A place the graph doesn't have is a no, and is never filled in here.
const EC = require('./eclipse-core.js'), { HARSH, GAME } = require('./live-mission.js');
const SUN_R_KM = 695700; // IAU nominal solar radius
// Equator and pole against the mean radius: how flat the planet is. IAU 2015 values, from the same sources as laws-core.js.
const FLAT = { Mars: [3396.19, 3376.2, 3389.5], Jupiter: [71492, 66854, 69911], Saturn: [60268, 54364, 58232], Uranus: [25559, 24973, 25362], Neptune: [24764, 24341, 24622] };
const r2 = (v) => Math.round(v * 100) / 100, norm = (a) => Math.hypot(a[0], a[1], a[2]);

function createEclipseWorld({ core, systems, laws }) {
  const PL = Object.fromEntries(core.PL.map((p) => [p[0], p])), hosts = Object.keys(core.MO).filter((p) => PL[p] && FLAT[p] && core.MO[p].length), hostOf = (m) => hosts.find((p) => core.MO[p].some((x) => x[0] === m)) || null;
  function sky(planet) {
    const p = PL[planet], f = FLAT[planet]; if (!p || !f) throw new Error('The app has no shape for ' + planet + ', so it cannot say when it covers the Sun.');
    const moons = {}; for (const m of core.MO[planet]) { const y = systems[m[0]], at = (y && y.positions) || {}; moons[m[0]] = { rel: (jd) => core.moonRel(m[0], jd), pole: core.moonPlane(m[0]).z, r_km: m[3], sites: y ? y.sites.map(([name]) => ({ id: name, name, lat_deg: at[name] && at[name].lat_deg, lon_w_deg: at[name] && at[name].lon_west_deg, source: at[name] && at[name].position_source })) : [] }; }
    return { sun_r_km: SUN_R_KM, planet: { name: planet, r_eq_km: p[4] * f[0] / f[2], r_pol_km: p[4] * f[1] / f[2], pole: core.poleOf(planet), pos: (jd) => core.plPos(p, jd) }, moons };
  }
  // The earliest a craft could stand on the ground there, what it has left, or why it can't go.
  function ready(moon, { jd, dv_budget_kms = 40, radius_au = 6 }) {
    const y = systems[moon], H = HARSH[moon]; if (!y || !H) return { no: 'The app has no craft that can fly to ' + moon + '.' };
    const t = core.planTrip(moon, jd), out = t.launch_windows_jd.find((x) => x >= jd) || t.launch_windows_jd[0], there = out + t.transfer_days, far = norm(core.plPos(PL[y.planet], there)), land = 1.2 * Math.sqrt(y.gm / y.r_km), left = dv_budget_kms - t.dv.dv_total_kms - y.capture_kms - land;
    if (far > radius_au) return { no: y.planet + ' is ' + r2(far) + ' AU from the Sun on arrival, outside the ' + radius_au + ' AU this mission may fly in.' }; if (left < 0) return { no: 'It takes ' + r2(-left) + ' km/s more fuel than the craft carries.' };
    return { jd: there + 180 + 10, fuel_left_kms: r2(left), life_left_days: Math.round(H.life - t.transfer_days * GAME.cruise_wear - 180 * H.tour_wear - 10), life_days: H.life };
  }
  // The names in his words: a moon, or a planet, or neither.
  function named(text) { const t = String(text || '').toLowerCase(), hit = (n) => new RegExp('\\b' + n.toLowerCase() + '\\b').test(t); const moon = hosts.flatMap((p) => core.MO[p].map((m) => m[0])).find((m) => m !== 'Moon' && hit(m)) || null; return { moon, planet: moon ? hostOf(moon) : hosts.find(hit) || null }; }
  function eclipsePlan({ moon, site, planet, jd = 2461771.5, dv_budget_kms, radius_au, look_ahead_days = 1900 } = {}) {
    if (moon && !hostOf(moon)) return { best: null, choices: [], not_possible: [{ moon, site: null, works: false, why: moon + ' is not a moon on the space graph.' }] };
    const none = moon ? !systems[moon] && moon : planet && !(hosts.includes(planet) && core.MO[planet].some((m) => systems[m[0]])) && 'a moon of ' + planet; if (none) return { best: null, choices: [], not_possible: [{ moon: moon || null, site: null, works: false, why: 'The space graph has no landing site on ' + none + '.' }] };
    const bad = laws && laws.check('film', { planet: planet || hostOf(moon) || 'Jupiter', moon: moon || 'Europa' }); if (bad) return { best: null, choices: [], not_possible: [{ moon: moon || null, site: null, works: false, why: bad.reason }] };
    const skies = (moon ? [hostOf(moon)] : planet ? [planet] : hosts.filter((p) => core.MO[p].some((m) => systems[m[0]]))).map((p) => { const s = sky(p); if (moon) s.moons = { [moon]: s.moons[moon] }; return s; });
    const all = skies.map((s) => EC.pickMoon(s, { ready: (m) => ready(m, { jd, dv_budget_kms, radius_au }), look_ahead_days })), mine = (r) => !site || r.site === site, choices = all.flatMap((x) => x.choices).filter(mine).sort(EC.better); choices.forEach((r, i) => { r.rank = i + 1; });
    return { best: choices[0] || null, choices, not_possible: all.flatMap((x) => x.not_possible).filter(mine), chosen_by: site ? 'the goal names this landing site' : 'a total eclipse first, then the most electronics life left after the wait, then the planet higher in the sky' };
  }
  return { sky, ready, named, eclipsePlan, hostOf };
}
module.exports = { createEclipseWorld, SUN_R_KM, FLAT };
