'use strict';
// The flyby in a changed history: which steps it has, what each step must know, and the numbers that follow. Pure code.
// The numbers are the program's, worked out from the facts of the changed history. A step that brings numbers of its own is refused.
// Every number is a range, for each reading of the history. Where a fact it needs is unknown, the number is null and says what to measure.
const AU = 149597870.7, C_KMS = require('./constants.js').BASIC.c.value / 1e3, DAY = 86400, YEAR = 365.25;
const t = 'target', h = 'home';
// topics: where on the Context Server a skill for the step may come from. The score alone let a skill for locating icequakes pass for measuring an orbit (0.359, December 31, 2026).
const STEPS = {
  find: { topics: ['aerospace-engineering', 'astronomy'], says: 'find the planet in the sky and measure its orbit', task: 'measure the orbit of a planet from telescope observations of its positions', needs: [[t, 'exists'], [t, 'where_on_a_date'], [t, 'orbit_shape']], laws: ['E2'] },
  window: { topics: ['aerospace-engineering'], says: 'work out when the launch windows open', task: 'plan a spacecraft flyby of a planet with launch window and transfer orbit', needs: [[t, 'orbit_size'], [t, 'where_on_a_date'], [h, 'orbit_size']], laws: ['E2'], after: ['find'] },
  launch: { topics: ['aerospace-engineering'], says: 'leave the home planet on a transfer orbit', task: 'design an interplanetary transfer orbit and the departure burn', needs: [[t, 'orbit_size'], [t, 'orbit_shape'], [h, 'orbit_size']], laws: ['O13'], after: ['window'] },
  cruise: { topics: ['aerospace-engineering', 'space-mission-operations'], says: 'cross to the planet', task: 'spacecraft navigation and course correction burn during interplanetary cruise', needs: [[t, 'orbit_size'], [t, 'orbit_shape']], laws: ['O13'], after: ['launch'] },
  pass: { topics: ['aerospace-engineering', 'space-mission-operations'], says: 'fly past at a safe height', task: 'plan the closest approach of a planetary flyby and how far it bends the path', needs: [[t, 'mass'], [t, 'radius'], [t, 'orbit_size'], [t, 'orbit_shape']], laws: ['O6', 'O13'], after: ['cruise'] },
  look: { topics: ['space-mission-operations'], says: 'look at the surface', task: 'survey a planet surface with cameras and spectrometers during a flyby', needs: [[t, 'surface']], laws: [], after: ['cruise'] },
  send: { topics: ['space-mission-operations', 'eclipse-observation'], says: 'send the results home', task: 'relay science data from a spacecraft to Earth with light delay telemetry', needs: [[t, 'orbit_size'], [t, 'orbit_shape'], [h, 'orbit_size']], laws: ['P5'], after: ['look'] },
};
const HEIGHT_KM = 1000; // the program's own pick for how close to pass; well above any air Mars or Venus has today
const ROUND = 'For the cheapest crossing, with the home planet on a round orbit.';
const HIGH = 'The height is this program\'s own pick, not a finding.';
const r3 = (v) => +v.toPrecision(3), span = (list) => { const v = list.filter(Number.isFinite); return v.length ? { low: r3(Math.min(...v)), high: r3(Math.max(...v)) } : null; };
// facts: one reading's facts. sun_gm in km3/s2. today: { target: { gm }, ... } from Neo4j.
function known(facts, place, part) { const f = facts.find((x) => x.place === place && x.part === part); if (!f || f.status === 'unknown' || f.status === 'gone') return null; if (f.status === 'changed') return f.range ? [f.range.low, f.range.high] : null; if (part === 'mass') return [1, 1]; return typeof f.today === 'number' ? [f.today, f.today] : null; }
const steps = ([lo, hi], n) => (lo === hi ? [lo] : Array.from({ length: n + 1 }, (x, i) => lo + (hi - lo) * i / n));
// The cheapest crossing (half an ellipse that touches both orbits), for every size and shape the target's orbit can have and every place on it where the craft can arrive.
// The planet moves in and out as well as around, so the speed of arrival is not at its highest at the nearest or the farthest point. The home planet is taken to be on a round orbit.
function crossings(a, e, b, gm) {
  const out = []; for (const A of steps(a, 6)) for (const E of steps(e, 8)) for (const q of steps(b, 1)) for (let deg = 0; deg <= (E ? 180 : 0); deg += 2) {
    const p = A * (1 - E * E), n = deg * Math.PI / 180, r = p / (1 + E * Math.cos(n)), s = (r + q) / 2 * AU, v = (x) => Math.sqrt(gm * (2 / (x * AU) - 1 / s)), round = Math.sqrt(gm * p * AU) / (r * AU), inout = Math.sqrt(gm / (p * AU)) * E * Math.sin(n);
    out.push({ days: Math.PI * Math.sqrt(s ** 3 / gm) / DAY, leave: Math.abs(v(q) - Math.sqrt(gm / (q * AU))), arrive: Math.hypot(inout, round - v(r)) });
  } return out;
}
function numbers(kind, facts, { target, home, sun_gm, target_gm }) {
  const a = known(facts, target, 'orbit_size'), e = known(facts, target, 'orbit_shape'), b = known(facts, home, 'orbit_size'), m = known(facts, target, 'mass'), R = known(facts, target, 'radius'), out = {}, lack = (...w) => ({ unknown: 'Can\'t be worked out until this is measured: ' + w.join(', ') + '.' });
  const T = (x) => 2 * Math.PI * Math.sqrt((x * AU) ** 3 / sun_gm) / DAY, dist = a && e ? [a[0] * (1 - e[1]), a[1] * (1 + e[1])] : null, legs = dist && b ? crossings(a, e, b, sun_gm) : null;
  if (kind === 'find') return a ? { year_days: span(a.map(T)), ...(e ? { distance_from_sun_au: span(dist) } : {}), date: null, date_says: 'Where it is on a given date can\'t be worked out, so this step comes first.' } : { ...lack('how large the orbit is'), date: null, date_says: 'Where it is on a given date can\'t be worked out, so this step comes first.' };
  if (kind === 'window') return a && b ? { days_between_windows: span(a.flatMap((x) => b.map((y) => Math.abs(1 / (1 / T(y) - 1 / T(x)))))), first_window: null, date_says: 'No date can be given before the planet has been found.' } : lack('how large the orbit is');
  if (kind === 'launch') return legs ? { speed_beyond_escape_kms: span(legs.map((l) => l.leave)), cheapest: ROUND } : lack('how large the orbit is', 'how round it is'); if (kind === 'cruise') return legs ? { days: span(legs.map((l) => l.days)), cheapest: ROUND } : lack('how large the orbit is', 'how round it is');
  if (kind === 'pass') { if (!m || !R || !target_gm) return lack('its mass', 'its size'); if (!legs) return { height_km: HEIGHT_KM, height_says: HIGH, ...lack('how large the orbit is', 'how round it is') }; return { height_km: HEIGHT_KM, height_says: HIGH, cheapest: ROUND, speed_kms: span(legs.map((l) => l.arrive)), path_bends_deg: span(legs.flatMap((l) => m.flatMap((k) => R.map((q) => 2 * Math.asin(1 / (1 + (q + HEIGHT_KM) * l.arrive ** 2 / (target_gm * k))) * 180 / Math.PI)))) }; }
  if (kind === 'send') return dist && b ? { minutes_to_earth: span([Math.max(0, dist[0] - b[1], b[0] - dist[1]), dist[1] + b[1]].map((x) => x * AU / C_KMS / 60)) } : lack('how large the orbit is', 'how round it is'); if (kind === 'look') { const g = facts.find((x) => x.place === target && x.part === 'surface'); return !g || g.status === 'unknown' ? { unknown: 'Nothing on the surface can be named before it has been seen.' } : out; } return out;
}
module.exports = { STEPS, numbers, known, HEIGHT_KM };
