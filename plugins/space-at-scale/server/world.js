'use strict';
// A universe with one or more constants changed, worked out from the bottom up: constants, atoms, nuclei, stars, worlds, orbits.
// It hands laws-core.js the numbers that the constants alone don't give: how large a planet is, how bright the Sun, how stiff ice.
// Human0's universe is not touched: with no change nothing here runs.
//
// Three grades of answer, and every row in a comparison carries one:
//   computed  a law's own formula with the new constants
//   estimate  also leans on a scaling rule or on the star model below
//   unknown   nobody can work it out; the row says why and gives no number
const SAS_WORLD = (() => { // its own scope, because the app loads this file as a plain script
let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // the app loads constants.js first
const PI = Math.PI, H = CONST.HOME, ALL = Object.keys(CONST.BASIC).filter((k) => !CONST.BASIC[k].set); // the rest have no ratio to home

// ---- nuclei: the liquid drop (von Weizsaecker). Numbers in MeV as listed by Rohlf 1994, Modern Physics from alpha to Z0. ----
// The four nuclear terms move with the proton's mass energy and the nuclear force; the electric term moves with the electric force.
const DROP = { vol: 15.75, surf: 17.8, coul: 0.711, asym: 23.7, pair: 11.18 };
function nuclei(K) {
  const m = K.mp * K.c ** 2 / (H.mp * H.c ** 2), n = m * K.strong, q = m * K.alpha / H.alpha, gap = (K.dm - (K.mH - K.mp)) * K.c ** 2 / H.e / 1e6; // gap: neutron minus hydrogen atom, MeV of Human0's universe
  const bind = (Z, A) => n * (DROP.vol * A - DROP.surf * A ** (2 / 3) - DROP.asym * (A - 2 * Z) ** 2 / A + (A % 2 ? 0 : Z % 2 ? -1 : 1) * DROP.pair / Math.sqrt(A)) - q * DROP.coul * Z * Z / Math.cbrt(A);
  const split = (Z, A) => q * DROP.coul * Z * Z / (2 * n * DROP.surf * A); // 1 or more: the push of its charge beats its skin, and it splits at once
  const calm = (A) => { let best = 1, b = -Infinity; for (let Z = 1; Z <= A; Z++) { const x = bind(Z, A) - Z * gap; if (x > b) { b = x; best = Z; } } return best; }; // the most settled charge for this many particles: hydrogen atoms weigh less than neutrons by the gap
  const last = (limit) => { let z = 0; for (let A = 4; A <= 420; A++) { const Z = calm(A); if (bind(Z, A) > 0 && split(Z, A) < limit) z = Math.max(z, Z); } return z; };
  return { bind, split, calm, last, gap };
}
const URANIUM = nuclei(H).split(92, 238);

// ---- beta decay ----
const phase = (q) => { if (q <= 1) return 0; const n = 400, h = (q - 1) / n, f = (e) => e * Math.sqrt(Math.max(0, e * e - 1)) * (q - e) ** 2; let s = 0; for (let i = 1; i < n; i++) s += f(1 + i * h) * (i % 2 ? 4 : 2); return s * h / 3; };
const neutronLife = (K) => { const f = phase(K.dm / K.me); return f ? 878.4 * (K.h * K.mp ** 4 / (K.me ** 5 * K.c ** 2 * K.weak ** 2 * f)) / (H.h * H.mp ** 4 / (H.me ** 5 * H.c ** 2 * phase(H.dm / H.me))) : Infinity; };

// ---- a star: pull against heat, heat that leaks out as light, and fusion that makes up for the leak ----
// A ball with the density profile of an n = 3 polytrope, set once to the Sun (center 15.7 million K and 162 g/cm3). After Eddington 1926
// and Adams 2008, Stars in other universes, JCAP 08 (2008) 010. Light is held back by free electrons and by hot atoms (Kramers).
const LE = (() => { const out = []; let x = 1e-4, y = 1, z = 0; const h = 0.02, f = (a, b, c) => [c, -(Math.max(b, 0) ** 3) - 2 * c / a]; while (y > 0.02) { out.push([x, y]); const k1 = f(x, y, z), k2 = f(x + h / 2, y + h / 2 * k1[0], z + h / 2 * k1[1]), k3 = f(x + h / 2, y + h / 2 * k2[0], z + h / 2 * k2[1]), k4 = f(x + h, y + h * k3[0], z + h * k3[1]); y += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); z += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); x += h; } return out; })();
const SUN = { T: 1.57e7, rho: 1.62e5, es: 0.34, atoms: 1.1, cno: 0.01 }, LIGHT_SHARE = 0.003 * 0.6 ** 4;
// share: the part of the Sun's own blocking done by free electrons. Nobody has one number for the whole Sun, so answers are also given for 0.15 and 0.35.
function starModel(K, share = SUN.es / (SUN.es + SUN.atoms)) {
  const own = { es: share * (SUN.es + SUN.atoms), atoms: (1 - share) * (SUN.es + SUN.atoms) };
  const R = (k) => K[k] / H[k], mc2 = R('mp') * R('c') ** 2, hot = R('h') * R('mp') ** 4 / (R('me') ** 5 * R('c') ** 2 * R('weak') ** 2); // hot: time scale of the weak step
  const q = LIGHT_SHARE * R('sb') / R('c') * R('G') ** 3 * R('mp') ** 4 / R('kB') ** 4, betaOf = (qm) => { let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const b = (lo + hi) / 2; (1 - b) / b ** 4 > qm ? lo = b : hi = b; } return (lo + hi) / 2; }, b0 = betaOf(LIGHT_SHARE);
  const elec = R('e') ** 2 / R('eps0'), kr = elec ** 3 * R('h') ** 2 / (R('me') ** 1.5 * R('c') * R('mp') ** 2), es = own.es * R('sT') / R('mp');
  // Energy left when two protons become heavy hydrogen: what binds it, less the neutron's extra mass. It must make a positron, or this step is closed.
  const E_D = 2.2246 * mc2 * K.deut - 1.2933 * R('dm') * R('c') ** 2, first = E_D > 0.511 * R('me') * R('c') ** 2, qe = (k, mm) => (k === H ? 0.9313 : E_D) / (0.511 * k.me * k.c ** 2 / (H.me * H.c ** 2)), S_weak = (R('h') ** 3 / (R('mp') * R('c')) ** 3) * R('mp') * R('c') * R('alpha') / hot * phase(qe(K, mc2)) / phase(qe(H, 1)), S_em = R('alpha') * R('h') ** 2 / R('mp');
  const EG = (k, Z, mu) => 2 * mu * k.mp * (PI * Z * k.e ** 2 / (2 * k.eps0 * k.h)) ** 2, lnRate = (eg, kT) => -3 * Math.cbrt(eg / (4 * kT)) + Math.log(eg) / 6 - 2 / 3 * Math.log(kT); // log of the Gamow factor and width
  const fire = (kTc, k) => { const t0 = lnRate(EG(k, 1, 0.5), kTc), c0 = lnRate(EG(k, 7, 14 / 15), kTc); let p = 0, c = 0; for (const [x, y] of LE) { const w = y ** 6 * x * x; p += w * Math.exp(lnRate(EG(k, 1, 0.5), kTc * y) - t0); c += w * Math.exp(lnRate(EG(k, 7, 14 / 15), kTc * y) - c0); } return [t0 + Math.log(p), c0 + Math.log(c)]; }, kT0 = SUN.T * H.kB, f0 = fire(kT0, H);
  const heat = (m, r) => kT0 * betaOf(q * m * m) / b0 * m / r * R('G') * R('mp');
  const lnNuc = (m, r) => { const [p, c] = fire(heat(m, r), K), dens = 2 * Math.log(m / r ** 3 / R('mp')) + 3 * Math.log(r) + Math.log(mc2 * K.strong) - 0.5 * Math.log(R('mp')), a = p - f0[0] + Math.log(S_weak) + Math.log(1 - SUN.cno), b = c - f0[1] + Math.log(S_em) + Math.log(SUN.cno), top = Math.max(a, b); return dens + top + Math.log(Math.exp(a - top) + Math.exp(b - top)); };
  const block = (m, r) => es + own.atoms * kr * (m / r ** 3) * (heat(m, r) / kT0) ** -3.5, lnRad = (m, r) => Math.log(R('sb')) + 4 * Math.log(heat(m, r) / kT0 / R('kB')) + Math.log(r) - Math.log(block(m, r) / (SUN.es + SUN.atoms)) - Math.log(m / r ** 3);
  // Cold matter holds itself up once its electrons are packed. A star must light before that.
  const packed = (m) => 0.0126 * m ** (-1 / 3) * R('h') ** 2 / (R('G') * R('me') * R('mp') ** (5 / 3)), MIN_RATIO = 15.6997;
  const size = (m) => { let lo = -25, hi = 25; for (let i = 0; i < 70; i++) { const x = (lo + hi) / 2; lnNuc(m, Math.exp(x)) > lnRad(m, Math.exp(x)) ? lo = x : hi = x; } return Math.exp((lo + hi) / 2); };
  const lights = (m) => size(m) > MIN_RATIO * packed(m);
  const most = 150 * Math.sqrt(LIGHT_SHARE / q); let least = null; { let lo = -12, hi = 12; if (lights(Math.exp(hi))) { for (let i = 0; i < 40; i++) { const x = (lo + hi) / 2; lights(Math.exp(x)) ? hi = x : lo = x; } least = Math.exp((lo + hi) / 2); } }
  const at = (m) => { const r = size(m), ok = lights(m) && m < most; if (!lights(m)) return { m, lit: false, why: 'too light', R: packed(m), L: 1e-6, T: 1, Tc: heat(m, MIN_RATIO * packed(m)) / kT0 / R('kB'), es: 1, step: 1 }; const L = Math.exp(lnRad(m, r)), kap = block(m, r); return { m, lit: ok, why: ok ? null : 'too heavy', R: r, L, T: (L / (r * r * R('sb'))) ** 0.25, Tc: heat(m, r) / kT0 / R('kB'), es: es / kap, step: (SUN.es + SUN.atoms) / kap * r ** 3 / m }; };
  return { at, least, most, first };
}

// ---- the world handed to createLaws ----
function createWorld(changes = {}, { strict = false, nudge = false, full = false } = {}) { // nudge: a wrong Sun on purpose, to see which numbers rest on it
  const K = CONST.constantsOf(changes), R = (k) => K[k] / H[k], r = {}; ALL.forEach((k) => { r[k] = R(k); }); r.qcd = R('qcd'); // how far the strong scale moved
  const did = (...ks) => ks.some((k) => r[k] !== 1);
  const same = !full && !did('c', 'G', 'h', 'e', 'eps0', 'kB', 'me', 'mp', 'dm', 'strong', 'weak') && K.deut === 1; // nothing that a star is made of has changed
  const model = strict ? null : same ? HOME_STAR : starModel(K), home = strict ? null : HOME_STAR, one = { lit: true, L: 1, R: 1, T: 1, Tc: 1, es: 1, step: 1 };
  const atHome = new Map(), ratio = (m) => { if (strict || same) return one; const a = model.at(m); if (!atHome.has(m)) atHome.set(m, home.at(m)); const b = atHome.get(m); return { ...a, L: a.L / b.L, R: a.R / b.R, T: a.T / b.T, Tc: a.Tc / b.Tc, step: a.step / b.step }; };
  const sun = strict ? { ...one, T: 1 / r.kB, Tc: 1 / r.kB } : ratio(1); if (nudge) { sun.L *= 1.5; sun.R *= 1.2; sun.T *= 1.1; sun.Tc *= 1.1; sun.step *= 1.3; } const S = (f) => (strict ? 1 : f());
  Object.assign(K, { Ls: K.Ls * sun.L, Rs: K.Rs * sun.R });
  const g = r.G, len = R('a0'), en = R('Eh'), size = len / Math.cbrt(r.mp), press = en / len ** 3, den = r.mp / len ** 3, tK = en / r.kB, alpha = R('alpha'), warm = S(() => (sun.L / R('sb')) ** 0.25 * 1) * (strict ? 1 / r.kB : 1);
  // One rule for every cold world: atoms side by side when small, squeezed electrons when large (Lynden-Bell and O'Dwyer 2001, astro-ph/0104450).
  // The mass at which worlds are widest is set to 3 Jupiters at home.
  const pull = r.e ** 2 / (r.eps0 * r.G * r.mp ** 2), wide = (gm) => { const M = gm / 1.26686534e8 / 3, x = Math.cbrt(M), M2 = M / (r.mp * pull ** 1.5), y = Math.cbrt(M2); return len * Math.sqrt(pull) * (y / (1 + y * y)) / (x / (1 + x * x)); };
  const grow = (n, b) => (strict ? 1 : n === 'Sun' ? sun.R : wide(b.gm));
  const body = (B) => { const out = {}; for (const n in B) { const b = B[n], w = grow(n, b), x = { ...b, gm: b.gm * g, rm: b.rm * w, rho: b.rho / w ** 3 }; if (b.req) x.req = b.req * w; if (b.rot) x.rot = n === 'Mercury' || n === 'Pluto' ? b.rot / Math.sqrt(g) : b.rot * w * w; if (b.J2) x.J2 = strict ? b.J2 : b.J2 / (w * g); if (b.T) x.T = ((b.T * warm) ** 4 + (K.T0 / r.kB) ** 4) ** 0.25; if (b.P) x.P = b.P * (strict ? 1 : g / w ** 4); if (b.H) x.H = b.H * (strict ? 1 : warm * r.kB / r.mp * w * w / g); if (b.air) x.air = b.air * (strict ? 1 : g / w ** 4 * r.mp / (r.kB * warm)); if (b.kq) x.kq = b.kq * (strict ? 1 : den * g / (w * press)); out[n] = x; } return out; };
  let BODY = null; const earth = strict ? 1 : wide(398600.4418), airE = strict ? 1 : g / earth ** 4 * r.mp / (r.kB * warm);
  const core = (C) => { const PAR = {}; for (const n in C.PAR) { const w = strict ? 1 : wide(C.PAR[n][1]); PAR[n] = [C.PAR[n][0] * w, C.PAR[n][1] * g, ...C.PAR[n].slice(2)]; }
    const orbTurn = (o) => { const t = C.orbTurn(o), p = C.PAR[o[2]], P = PAR[o[2]], w = P[0] / p[0], f = (x) => { const q = x[0] + o[3], Q = x[0] + o[4], a = (q + Q) / 2, e = (Q - q) / (Q + q); return Math.sqrt(x[1] / a ** 3) / (a * (1 - e * e)) ** 2; }, k = f(P) / f(p) * w * w * (strict ? 1 : 1 / (w * g)); return { node: t.node * k, peri: t.peri * k }; };
    return Object.assign({}, C, { PAR, orbTurn, secPullTotal: (p) => C.secPullTotal(p) * Math.sqrt(g), secPairTurn: (a, b) => C.secPairTurn(a, b) * Math.sqrt(g), grTurnAsYr: (a, e, m) => C.grTurnAsYr(a, e, m) * g ** 1.5 / r.c ** 2, hohmann: (a, i) => { const h = C.hohmann(a, i), o = { ...h, transfer_days: h.transfer_days / Math.sqrt(g) }; for (const k in o) if (/_kms$/.test(k)) o[k] = h[k] * Math.sqrt(g); return o; } }); };
  const gxc = (X) => Object.assign({}, X, { vcirc: (a, b) => X.vcirc(a, b) * Math.sqrt(g), vc2parts: (a) => { const p = X.vc2parts(a), o = {}; for (const k in p) o[k] = p[k] * g; return o; }, peters: (a, b, c, d) => { const p = X.peters(a, b, c, d); return { ...p, pbdot: p.pbdot * g ** 2.5 / r.c ** 5, merge_yr: p.merge_yr * r.c ** 5 / g ** 3, L_W: p.L_W * g ** 4 / r.c ** 5 }; } });
  const N = nuclei(K), touched = { gravity: did('G'), matter: did('me', 'mp') || Math.abs(len - 1) > 1e-9 || Math.abs(en - 1) > 1e-9, speed: did('c'), light: did('c') || (!strict && Math.abs(sun.L - 1) > 1e-9), nuclei: alpha !== 1 || did('strong', 'mp', 'dm', 'c', 'h'), electric: Math.abs(alpha - 1) > 0.02, strong: did('strong') };
  const plutonium = N.split(94, 238), visc = r.h / Math.sqrt(r.me * r.mp) * den, vs = Math.sqrt(press / den), life = neutronLife(K);
  const own = changes.strong || 1, noD = own < 0.95 || K.deut <= 0;
  const W = { noD, sticky: own > 1.06 || K.lightQuarks < 0.7, changes, strict, K, r, sun, model, nuclei: N, body: (B) => (BODY = body(B)), core, gxc, starL: (m) => ratio(m).L, star: (m) => (model ? model.at(m) : null), touched,
    unknown: (needs, v, why) => (needs.split(' ').some((t) => touched[t]) ? { unknown: why } : v), puWhy: plutonium >= 1 ? 'plutonium could not hold together at all (law N3)' : null,
    g, tf: 1 / Math.sqrt(g), vf: Math.sqrt(g), T: 1 / r.kB, hfs: alpha ** 2 * en / r.h * r.me / r.mp, cp: r.kB / r.mp, nl: S(() => r.h / (r.mp * r.c)), chand: S(() => (r.h * r.c / g) ** 1.5 / r.mp ** 2),
    len: S(() => len), size: S(() => size), en: S(() => en), den: S(() => den), press: S(() => press), tK: strict ? 1 / r.kB : tK, visc: S(() => visc), chem: S(() => Math.sqrt(en / r.mp)), kice: S(() => r.kB * vs / len ** 2) * (strict ? 1 : tK), sigma: S(() => r.e ** 2 / len ** 3 / (visc * len)),
    flat: S(() => 1 / (earth * g)), eqv: S(() => 1 / earth), nod: S(() => earth * Math.sqrt(g) / g), refr: S(() => airE / r.mp * len ** 3), air: airE, drift: S(() => sun.L / r.c / (den * size) / Math.sqrt(g)), beta: sun.L / (r.c * g) / S(() => den),
    zone: S(() => Math.sqrt(sun.L / R('sb')) / tK ** 2), teq1: strict ? 1 / r.kB : warm, tumble: S(() => press / (den * size ** 2) * size ** 6), fielda: S(() => Math.sqrt(r.c ** 3 / (r.eps0 * r.c ** 2)) / (r.h / (r.mp * r.c)) ** 2),
    step: sun.step, orad: R('sb') / r.c ** 3 * (r.T0 / r.kB) ** 4 * g / r.H0 ** 2, trec: S(() => clearing(K, r) / (r.T0 / r.kB)), freeze: S(() => Math.cbrt(Math.sqrt(g / r.h) * r.c ** 5.5 * r.mp ** 4 / r.weak ** 2)), wait: S(() => Math.sqrt(r.h ** 3 * r.c ** 5 / g) / (r.mp * r.c ** 2 * r.strong) ** 2 * (1 - Math.log(r.Ob * r.H0 ** 2 / (r.G * r.mp) / (r.T0 / r.kB * r.kB / (r.h * r.c)) ** 3) / 35) ** 2), nlife: S(() => (life === Infinity ? 1e300 : life / 878.4)), neutron_s: life };
  return W;
}
// Temperature at which half the hydrogen of the young universe has caught its electrons (Saha), against the same sum at home.
function clearing(K, r) { const solve = (k, nb, en) => { let lo = 1, hi = 1e9; const g = (T) => 1.5 * Math.log(2 * PI * k.me * k.kB * T / k.h ** 2) - 13.598 * H.e * en / (k.kB * T) - Math.log(nb) - 3 * Math.log(T); for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); g(m) < Math.log(0.5) ? lo = m : hi = m; } return Math.sqrt(lo * hi); }, nb = 0.25 / 2.7255 ** 3; return solve(K, nb * r.Ob * r.H0 ** 2 / r.G / r.mp / (r.T0 / r.kB) ** 3, K.Eh / H.Eh) / solve(H, nb, 1); }
const HOME_STAR = starModel(H);
return { createWorld, starModel, nuclei, neutronLife, phase, URANIUM, DROP, HOME_STAR };
})();
if (typeof module !== 'undefined') module.exports = SAS_WORLD;
