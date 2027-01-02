'use strict';
// Is everything where NASA JPL says it is? Compares the simulator's positions with saved JPL values, offline.
// The angle is seen from the Sun (planets, Apophis) or from the planet (moons). A tolerance is the most the app may ever miss by.
// Run alone: node jpl-check.js        test.js runs it too.
const REF = require('./fixtures/jpl-reference-2026-12-28.json');
const TOL = { // degrees
  planets: { Mercury: 0.02, Venus: 0.02, Earth: 0.02, Mars: 0.05, Jupiter: 0.2, Saturn: 0.3, Uranus: 0.05, Neptune: 0.03, Pluto: 0.03 },
  Moon: 0.15,
  moons: { Io: 0.4, Europa: 0.3, Ganymede: 0.3, Callisto: 0.3, Titan: 0.6, Rhea: 0.8, Iapetus: 1.5, Enceladus: 1.5, Titania: 0.4, Oberon: 0.4, Miranda: 1.5, Triton: 0.7, Charon: 0.3, Deimos: 0.5, Phobos: 0.6 },
  apophis_au: 0.01, distance_share: 0.02,
};
// What this test cannot cover, and why.
const NOT_COVERED = {
  'galaxy, stars, black holes and the universe (A1 to A13, O12, L12, L14)': 'JPL publishes no positions for them. They are checked against published numbers instead.',
  'forces on craft (F1, F5, C3 to C5, O3)': 'needs tracking data of each craft; not saved here.',
  'light, clocks, heat, ice, air, fields and radiation (L, H, F6 to F10, T1 to T11)': 'they are not positions. They are checked against published numbers instead.',
  'asteroids other than Apophis, dwarf planets other than Pluto, comets (F2, F3)': 'no JPL positions saved yet.',
  'planets before 1902 and after 2042': 'only the shape and tilt of Saturn\'s orbit is compared, 9900 BC to AD 7700.',
};
function check(core, { moonPos = (n, jd) => core.moonRel(n, jd), planetPos = (n, jd) => core.plPos(core.PL.find((p) => p[0] === n), jd), kb = (jd) => core.kbPos(core.KB.find((k) => k[0] === 'Apophis'), jd) } = {}) {
  const out = [], len = (v) => Math.hypot(...v), ang = (a, b) => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; return Math.atan2(len(c), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / core.D; };
  const add = (name, worst, tol, unit, n, far = 0) => out.push({ name, worst: +worst.toPrecision(3), tolerance: tol, unit, dates: n, distance_off: +far.toPrecision(2), pass: Number.isFinite(worst) && worst <= tol && far <= TOL.distance_share });
  const angles = (name, rows, f, tol) => { let w = 0, far = 0; rows.forEach(([jd, ...v]) => { const p = f(jd), a = ang(p, v), d = Math.abs(len(p) / len(v) - 1); w = a >= 0 ? Math.max(w, a) : NaN; far = Math.max(far, d); }); add(name, w, tol, 'degrees', rows.length, far); };
  for (const [n, rows] of Object.entries(REF.planets_au)) angles(n, rows, (jd) => planetPos(n, jd), TOL.planets[n]);
  angles('Moon', REF.moon_km, (jd) => core.moonGeo(jd).map((x) => x * core.AUKM), TOL.Moon);
  for (const [n, rows] of Object.entries(REF.moons_km)) angles(n, rows, (jd) => moonPos(n, jd).map((x) => x * core.AUKM), TOL.moons[n]);
  for (const [name, side] of [['Apophis before April 13, 2029', (jd) => jd < core.FLYBY_2029], ['Apophis after April 13, 2029', (jd) => jd > core.FLYBY_2029]]) { const rows = REF.apophis_au.filter((r) => side(r[0])); add(name, Math.max(...rows.map(([jd, ...v]) => { const p = kb(jd); return len(p.map((x, i) => x - v[i])); })), TOL.apophis_au, 'AU', rows.length); }
  let de = 0, di = 0, dw = 0; const turn = (x) => Math.abs(((x + 540) % 360 + 360) % 360 - 180); REF.saturn_orbit.forEach(([jd, e, i, O, w]) => { const o = core.plEl(core.PL.find((p) => p[0] === 'Saturn'), jd); de = Math.max(de, Math.abs(o.e - e)); di = Math.max(di, Math.abs(o.i - i)); dw = Math.max(dw, turn(o.w + o.O - w - O)); });
  add('Saturn\'s orbit over 17,600 years: stretch', de, 0.006, 'eccentricity', REF.saturn_orbit.length); add('Saturn\'s orbit over 17,600 years: tilt', di, 0.1, 'degrees', REF.saturn_orbit.length); add('Saturn\'s orbit over 17,600 years: direction', dw, 6, 'degrees', REF.saturn_orbit.length);
  return out;
}
module.exports = { check, REF, TOL, NOT_COVERED };
if (require.main === module) { const r = check(require('./physics-core.js')); r.forEach((x) => console.log((x.pass ? 'ok   ' : 'FAIL ') + x.name + ': worst ' + x.worst + ' of ' + x.tolerance + ' ' + x.unit + ' over ' + x.dates + ' dates, distance off by up to ' + (x.distance_off * 100).toFixed(2) + '%')); console.log('Not covered: ' + Object.entries(NOT_COVERED).map(([k, v]) => k + ' (' + v + ')').join('; ')); process.exit(r.every((x) => x.pass) ? 0 : 1); }
