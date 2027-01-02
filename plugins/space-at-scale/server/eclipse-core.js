'use strict';
// Space-at-Scale: when does a planet cover the Sun for someone standing on one of its moons, and from which landing site?
//
// Law L9 (a body in the way cuts light) worked out for one place on the ground. Nothing here looks anything up: the caller
// hands in a sky made of orbits, radii and landing sites it read from the graph, and this file does the math.
//
//   sky = { sun_r_km, planet: { name, r_eq_km, r_pol_km, pole: [x,y,z], pos(jd) -> AU from the Sun },
//           moons: { name: { rel(jd) -> AU from the planet, pole: [x,y,z], r_km, sites: [{ id, name, lat_deg, lon_w_deg, source }] } } }
//
// All vectors are ecliptic J2000. A moon keeps one face to its planet: longitude 0 faces the planet and longitude 90 west
// leads along the orbit. The small rocking of a moon on an oval orbit (under 1 degree for the Galilean moons) is left out.
// The planet is an ellipsoid. Its air, which bends a little red light into the shadow, is drawn but does not move the times.

const AU = 149597870.7, D = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), mul = (a, k) => a.map((x) => x * k), add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), unit = (a) => mul(a, 1 / len(a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;

// The three axes fixed in the moon, at a moment: toward the planet, along the orbit, and its pole.
function axes(moon, jd) { const u = unit(mul(moon.rel(jd), -1)), z0 = unit(moon.pole), z = unit(sub(z0, mul(u, dot(z0, u)))); return { u, v: cross(u, z), z }; } // u toward the planet; v = u x z points along the motion
function ground(moon, site, jd) { const A = axes(moon, jd), la = site.lat_deg * D, lo = site.lon_w_deg * D; return add(add(mul(A.u, Math.cos(la) * Math.cos(lo)), mul(A.v, Math.cos(la) * Math.sin(lo))), mul(A.z, Math.sin(la))); }

// How high the planet stands over a site. It hardly moves in the sky, because the moon keeps one face to it.
function planetHeight(sky, name, site, jd) { const m = sky.moons[name], up = ground(m, site, jd), at = add(mul(m.rel(jd), AU), mul(up, m.r_km)); return Math.asin(dot(up, unit(mul(at, -1)))) / D; }

// What the site sees at a moment.
function look(sky, name, site, jd) {
  const m = sky.moons[name], P = sky.planet, up = ground(m, site, jd), at = add(mul(m.rel(jd), AU), mul(up, m.r_km)), toP = mul(at, -1), dP = len(toP), p = mul(toP, 1 / dP);
  const toS = sub(mul(P.pos(jd), -AU), at), dS = len(toS), s = mul(toS, 1 / dS), sunR = Math.asin(sky.sun_r_km / dS), c = Math.min(1, dot(p, s)), sep = Math.acos(c);
  // Edge of the planet in the Sun's direction: an ellipsoid seen from close to its equator is an ellipse with its own tilt.
  const e = sub(s, mul(p, c)), el = len(e), k = el < 1e-12 ? 0 : dot(e, P.pole) / el, sinB = dot(P.pole, p), polar = Math.hypot(P.r_pol_km * Math.sqrt(1 - sinB * sinB), P.r_eq_km * sinB), cosPA = Math.max(-1, Math.min(1, k / Math.max(1e-9, Math.sqrt(1 - sinB * sinB)))), R = 1 / Math.sqrt((1 - cosPA * cosPA) / P.r_eq_km ** 2 + cosPA * cosPA / polar ** 2), planetR = Math.asin(R / dP);
  let covered = 0; if (c > 0 && dS > dP) { if (sep >= planetR + sunR) covered = 0; else if (sep <= planetR - sunR) covered = 1; else { const a = sunR, b = planetR, d = sep, x = Math.acos(Math.max(-1, Math.min(1, (d * d + a * a - b * b) / (2 * d * a)))), y = Math.acos(Math.max(-1, Math.min(1, (d * d + b * b - a * a) / (2 * d * b)))); covered = Math.max(0, Math.min(1, (a * a * (x - Math.sin(2 * x) / 2) + b * b * (y - Math.sin(2 * y) / 2)) / (Math.PI * a * a))); } }
  // Where the Sun sits against the planet, in the camera's own frame: right and up, in degrees.
  const right = unit(cross(p, up)), high = cross(right, p), pole2 = [dot(P.pole, right), dot(P.pole, high)];
  return { jd, covered, sep_deg: sep / D, planet_r_deg: Math.asin(P.r_eq_km / dP) / D, planet_polar_r_deg: Math.asin(polar / dP) / D, sun_r_deg: sunR / D, planet_height_deg: Math.asin(dot(up, p)) / D, sun_height_deg: Math.asin(dot(up, s)) / D, sun_xy_deg: [Math.asin(dot(s, right)) / D, Math.asin(dot(s, high)) / D], pole_tilt_deg: Math.atan2(pole2[0], pole2[1]) / D, in_front: c > 0 && dS > dP };
}

// Next eclipses at a site between two dates. Contacts: first touch, fully covered, first light back, fully back.
function eclipses(sky, name, site, from, to, max = 3) {
  const m = sky.moons[name], out = [], h = 1 / 96, edge = (f, a, b) => { const p = f(a); for (let i = 0; i < 34; i++) { const x = (a + b) / 2; f(x) === p ? a = x : b = x; } return (a + b) / 2; };
  const cov = (jd) => look(sky, name, site, jd).covered, any = (jd) => cov(jd) > 0, all = (jd) => cov(jd) >= 1;
  // Coarse: the moon's centre against the shadow line, cheap. Fine: the site itself.
  const near = (jd) => { const s = unit(sky.planet.pos(jd)), r = mul(m.rel(jd), AU), z = dot(r, s); return z > 0 ? len(sub(r, mul(s, z))) : Infinity; }, reach = sky.planet.r_eq_km + sky.sun_r_km / 200 + m.r_km + 6000;
  let was = any(from) ? null : false; // an eclipse already under way is not offered
  for (let jd = from; jd < to && out.length < max; jd += h) {
    const on = near(jd) < reach && any(jd); if (was === null) { if (!on) was = false; continue; }
    if (on && !was) {
      const c1 = edge(any, jd - h, jd); let end = jd; while (any(end)) end += h; const c4 = edge(any, end - h, end); let best = c1, bv = 0; for (let k = 0; k <= 200; k++) { const x = c1 + (c4 - c1) * k / 200, v = cov(x); if (v > bv) { bv = v; best = x; } if (v >= 1) break; }
      let total = null; if (bv >= 1) { let a = best, b = best; while (all(b)) b += h / 4; const c3 = edge(all, b - h / 4, b); while (all(a)) a -= h / 4; total = [edge(all, a, a + h / 4), c3]; }
      const mid = total ? (total[0] + total[1]) / 2 : best, v = look(sky, name, site, mid); out.push({ n: out.length + 1, starts_jd: c1, total_from_jd: total && total[0], total_to_jd: total && total[1], ends_jd: c4, mid_jd: mid, kind: total ? 'total' : 'partial', most_covered: total ? 1 : bv, total_minutes: total ? r1((total[1] - total[0]) * 1440) : 0, sun_height_deg: r1(v.sun_height_deg), planet_height_deg: r1(v.planet_height_deg) }); jd = end; was = false; continue;
    }
    was = on;
  }
  return out;
}

const MIN_HEIGHT = 10; // degrees: hills on the horizon of an icy moon must not hide the planet
// Which moon and which site? Every site gets its answer and its reason; the ones that work are ranked.
// ready(moon) says when a craft could be on the ground there (jd), or why it cannot.
function pickMoon(sky, { ready, look_ahead_days = 1900 } = {}) {
  const rows = []; for (const name of Object.keys(sky.moons)) {
    const m = sky.moons[name], land = ready(name); if (!m.sites.length) { rows.push({ moon: name, site: null, works: false, why: 'The graph has no landing site on ' + name + '.' }); continue; }
    for (const s of m.sites) {
      const row = { moon: name, site: s.name, site_id: s.id, lat_deg: s.lat_deg, lon_w_deg: s.lon_w_deg }; rows.push(row); const no = (why) => Object.assign(row, { works: false, why });
      if (land.no) { no(land.no); continue; } if (!Number.isFinite(s.lat_deg) || !Number.isFinite(s.lon_w_deg)) { no('The graph has no coordinates for ' + s.name + ', so nobody can say what stands in its sky.'); continue; }
      const h = planetHeight(sky, name, s, land.jd); row.planet_height_deg = r1(h); if (h < MIN_HEIGHT) { no(h < 0 ? sky.planet.name + ' never rises there: the site is on the far side.' : sky.planet.name + ' stands only ' + r1(h) + ' degrees up, too close to the horizon.'); continue; }
      const e = eclipses(sky, name, s, land.jd, land.jd + look_ahead_days, 1)[0]; if (!e) { no('No eclipse there within ' + look_ahead_days + ' days of landing.'); continue; }
      Object.assign(row, { works: true, landed_by_jd: land.jd, first_eclipse: e, wait_days: r1(e.starts_jd - land.jd), fuel_left_kms: land.fuel_left_kms, life_left_days: land.life_left_days, life_left_share: land.life_days ? Math.max(0, Math.round((land.life_left_days - (e.starts_jd - land.jd) / 2) / land.life_days * 100) / 100) : undefined });
    }
  }
  const good = rows.filter((r) => r.works).sort(better), bad = rows.filter((r) => !r.works); good.forEach((r, i) => { r.rank = i + 1; }); return { best: good[0] || null, choices: good, not_possible: bad };
}
// Total before partial, then the share of the craft's electronics life left after the wait (the planet's radiation spends it), then height.
const share = (r) => (r.life_left_share == null ? 1 : r.life_left_share), better = (a, b) => (b.first_eclipse.kind === 'total') - (a.first_eclipse.kind === 'total') || share(b) - share(a) || b.planet_height_deg - a.planet_height_deg;

if (typeof module !== 'undefined') module.exports = { look, eclipses, pickMoon, better, planetHeight, ground, axes, MIN_HEIGHT, unit, AU };
