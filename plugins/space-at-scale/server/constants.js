'use strict';
// Every constant of Space at Scale, in one place. The app, the server, the laws and the missions all read this file.
//
//   BASIC    typed here once, with a source. A changed universe changes one or more of these. Most take a factor; the few that are
//            zero or unknown at home (marked set) take a value.
//   DERIVED  worked out from the basic ones, never typed. Change a basic constant and these follow.
//   RULERS   lengths, times and amounts that people chose or measured (the AU, a year, the Sun's mass). They are not laws,
//            and a changed universe keeps them, so its numbers can be laid beside Human0's own.
//
// Only pure ratios of constants can be told apart by an experiment. "Light at half speed" means something only once it is said
// what else stays the same. Here every basic constant that is not named keeps its value. HELD says so in words.
// The unit of each number is the unit of Human0's universe: its meter, its second, its kilogram.
const SAS_CONSTANTS = (() => { // its own scope, because the app loads this file as a plain script
const PI = Math.PI;
const CODATA = 'CODATA 2018', PDG = 'Particle Data Group 2026 (looked up December 31, 2026)', PLANCK = 'Planck 2018, as listed by the Particle Data Group 2026 (looked up December 31, 2026)';
const MW = 80362.5, MZ = 91187.9, GF_HOME = 1.1663785e-5, V_HOME = 1e3 / Math.sqrt(Math.SQRT2 * GF_HOME), MEV = 1.602176634e-13 / 299792458 ** 2; // MEV: one MeV of Human0's universe as kilograms, a ruler
const BASIC = {
  c: { name: 'Speed of light', value: 299792458, unit: 'm/s', source: CODATA + ', exact' },
  G: { name: 'Strength of gravity', value: 6.6743e-11, unit: 'm3 kg-1 s-2', source: CODATA },
  h: { name: 'Planck constant', value: 6.62607015e-34, unit: 'J s', source: CODATA + ', exact' },
  e: { name: 'Charge of the electron', value: 1.602176634e-19, unit: 'C', source: CODATA + ', exact' },
  eps0: { name: 'Electric constant', value: 8.8541878128e-12, unit: 'F/m', source: CODATA, note: 'Sets how hard two charges push: smaller means a stronger push.' },
  kB: { name: 'Boltzmann constant', value: 1.380649e-23, unit: 'J/K', source: CODATA + ', exact', note: 'Only turns energy into degrees. Changing it changes what thermometers read and nothing else.' },
  me: { name: 'Mass of the electron', value: 9.1093837e-31, unit: 'kg', source: CODATA + ', rounded' },
  mp: { name: 'Mass of the proton', value: 1.67262192e-27, unit: 'kg', source: CODATA + ', rounded', note: 'The neutron moves with it: the gap between the two is a constant of its own. In nature it follows from the strong coupling and the quarks. Changed directly, it takes the Higgs field, W and Z with it, so that the weak force keeps its strength against the proton\'s mass; the electron stays.' },
  dm: { name: 'Extra mass of the neutron over the proton', value: 1.67492749804e-27 - 1.67262192e-27, unit: 'kg', source: CODATA },
  strong: { name: 'Strength of the nuclear force', value: 1, unit: 'times Human0\'s', source: 'set to 1 here; it scales the energy that holds nuclei together', note: 'Measured against the proton\'s mass energy, so it stays put when c changes.' },
  weak: { name: 'Strength of the weak force', value: 1, unit: 'times Human0\'s', source: 'set to 1 here; it scales the pull behind beta decay and the first step of the Sun\'s fusion', note: 'Measured without units, as the Fermi constant x proton mass^2 x c / hbar^3.' },
  H0: { name: 'Expansion rate of space', value: 67.4, unit: 'km/s per megaparsec', source: 'Planck 2018, textbook' },
  Om: { name: 'Share of matter in the universe', value: 0.315, unit: 'share', source: 'Planck 2018, textbook', note: 'What matter and curvature leave over is dark energy, so its amount moves the other way.' },
  T0: { name: 'Temperature of the glow of the Big Bang', value: 2.7255, unit: 'K', source: 'Planck 2018, textbook' },
  // ---- The Standard Model of particles (December 31, 2026). Masses are in MeV as mass, so they stay put when c changes, as me and mp do. ----
  // The proton's mass, the neutron's extra mass, and the strong and weak strengths above are not free in nature: they follow from the
  // constants below. They stay here as they were, as shortcuts that can be changed directly, and they move when one of these changes.
  vHiggs: { name: 'Strength of the Higgs field', value: V_HOME, unit: 'MeV as mass', source: PDG + ', from the Fermi constant 1.1663785e-5 per GeV2', note: 'Every quark, the electron, the muon, the tau, W and Z get their mass from it.' },
  mHiggs: { name: 'Mass of the Higgs particle', value: 125130, pm: 110, unit: 'MeV as mass', source: PDG },
  alphaS: { name: 'Strength of the strong force between quarks', value: 0.1180, pm: 0.0009, unit: 'none', source: PDG, note: 'Up close, at 91.188 GeV. It sets the proton\'s mass, and small changes of it do a lot.' },
  sin2W: { name: 'Mix of the electric and the weak force (weak angle)', value: 0.23122, pm: 0.00006, unit: 'sin2 of the angle', source: PDG + ', at the mass of Z' },
  mmuon: { name: 'Mass of the muon', value: 105.6583755, pm: 2.3e-6, unit: 'MeV as mass', source: PDG }, mtau: { name: 'Mass of the tau', value: 1776.93, pm: 0.09, unit: 'MeV as mass', source: PDG },
  mup: { name: 'Mass of the up quark', value: 2.16, pm: 0.07, unit: 'MeV as mass', source: PDG + ', at 2 GeV' }, mdown: { name: 'Mass of the down quark', value: 4.70, pm: 0.07, unit: 'MeV as mass', source: PDG + ', at 2 GeV' }, mstrange: { name: 'Mass of the strange quark', value: 92.9, pm: 0.7, unit: 'MeV as mass', source: PDG + ', at 2 GeV' },
  mcharm: { name: 'Mass of the charm quark', value: 1272.9, pm: 4.5, unit: 'MeV as mass', source: PDG + ', at its own mass' }, mbottom: { name: 'Mass of the bottom quark', value: 4186, pm: 6, unit: 'MeV as mass', source: PDG + ', at its own mass' }, mtop: { name: 'Mass of the top quark', value: 172600, pm: 270, unit: 'MeV as mass', source: PDG + ', measured directly' },
  ckm12: { name: 'First mixing angle of the quarks', value: 0.22501, pm: 0.00068, unit: 'sine', max: 1, source: PDG + ', quark mixing' }, ckm23: { name: 'Second mixing angle of the quarks', value: 0.04183, pm: 0.0008, unit: 'sine', max: 1, source: PDG + ', quark mixing' }, ckm13: { name: 'Third mixing angle of the quarks', value: 0.003732, pm: 0.00009, unit: 'sine', max: 1, source: PDG + ', quark mixing' }, ckmD: { name: 'Phase that sets quarks and antiquarks apart', value: 1.147, pm: 0.026, unit: 'radians', source: PDG + ', quark mixing' },
  thetaQCD: { name: 'Mirror angle of the strong force', value: 0, set: true, to: 3.1, limit: 'below about 1e-10', unit: 'radians', source: 'never seen to differ from zero; the limit comes from the neutron, ' + PDG, note: 'Zero as far as anyone can tell, so you give a value, not a factor.' },
  // ---- Neutrinos, which the first Standard Model took to weigh nothing ----
  nu1: { name: 'Mass of the lightest neutrino', value: 0, set: true, limit: 'below 0.45 eV', unit: 'eV as mass', source: 'not known; zero is the least it can be, and the limit is from ' + PDG, note: 'Nobody knows it, so you give a value in eV, not a factor.' },
  dm21: { name: 'First gap between the neutrino masses, squared', value: 7.60e-5, pm: 1.7e-6, unit: 'eV2 as mass', source: PDG }, dm32: { name: 'Second gap between the neutrino masses, squared', value: 2.445e-3, pm: 2.3e-5, unit: 'eV2 as mass', source: PDG + ', if the third is the heaviest, which is not settled' },
  nu12: { name: 'First mixing angle of the neutrinos', value: 0.307, pm: 0.012, unit: 'sin2 of the angle', max: 1, source: PDG }, nu23: { name: 'Second mixing angle of the neutrinos', value: 0.533, pm: 0.018, unit: 'sin2 of the angle', max: 1, source: PDG }, nu13: { name: 'Third mixing angle of the neutrinos', value: 0.0217, pm: 0.0007, unit: 'sin2 of the angle', max: 1, source: PDG }, nuD: { name: 'Phase that sets neutrinos and antineutrinos apart', value: 1.21 * PI, pm: 0.6, unit: 'radians', source: PDG + ', poorly known' },
  // ---- the universe ----
  Ob: { name: 'Share of ordinary matter in the universe', value: 0.0492, pm: 0.0004, unit: 'share', source: PLANCK }, As: { name: 'Size of the ripples the universe began with', value: 2.1e-9, pm: 3e-11, unit: 'none', source: PLANCK }, ns: { name: 'How even those ripples are from large to small', value: 0.965, pm: 0.004, unit: 'none', source: PLANCK, note: '1 would mean the same size at every scale.' },
  wDE: { name: 'Push of dark energy over its density', value: -1, set: true, from: -3, to: 0.33, limit: '-1.028, give or take 0.031', unit: 'none', source: PLANCK, note: 'Exactly -1 if dark energy is a property of empty space. You give a value, not a factor.' }, Ok: { name: 'Curvature of space as a whole', value: 0, set: true, from: -0.3, to: 0.6, limit: '0.0007, give or take 0.0019', unit: 'share', source: PLANCK, note: 'Zero means flat. You give a value, not a factor.' },
};
// name, unit, the basic constants it comes from, and the sum itself. K holds the basic ones and every derived one above it.
const D = (name, unit, from, formula, f) => ({ name, unit, from, formula, f });
const DERIVED = {
  mu0: D('Magnetic constant', 'N/A2', ['c', 'eps0'], '1 / (eps0 c^2)', (k) => 1 / (k.eps0 * k.c * k.c)),
  hbar: D('Planck constant over 2 pi', 'J s', ['h'], 'h / (2 pi)', (k) => k.h / (2 * PI)),
  sb: D('Stefan-Boltzmann constant', 'W m-2 K-4', ['h', 'c', 'kB'], '2 pi^5 kB^4 / (15 h^3 c^2)', (k) => 2 * PI ** 5 * k.kB ** 4 / (15 * k.h ** 3 * k.c ** 2)),
  wien: D('Wien constant', 'm K', ['h', 'c', 'kB'], 'h c / (4.965114231744276 kB)', (k) => k.h * k.c / (4.965114231744276 * k.kB)),
  mn: D('Mass of the neutron', 'kg', ['mp', 'dm'], 'mp + dm', (k) => k.mp + k.dm),
  alpha: D('Fine-structure constant', 'none', ['e', 'eps0', 'h', 'c'], 'e^2 / (2 eps0 h c)', (k) => k.e ** 2 / (2 * k.eps0 * k.h * k.c)),
  alphaG: D('Pull between two protons, without units', 'none', ['G', 'mp', 'h', 'c'], 'G mp^2 / (hbar c)', (k) => k.G * k.mp ** 2 / (k.hbar * k.c)),
  a0: D('Bohr radius, the size of hydrogen', 'm', ['eps0', 'h', 'me', 'e'], 'eps0 h^2 / (pi me e^2)', (k) => k.eps0 * k.h ** 2 / (PI * k.me * k.e ** 2)),
  Eh: D('Hartree energy, the energy scale of atoms', 'J', ['me', 'e', 'eps0', 'h'], 'me e^4 / (4 eps0^2 h^2)', (k) => k.me * k.e ** 4 / (4 * k.eps0 ** 2 * k.h ** 2)),
  sT: D('Thomson cross-section, how large an electron looks to light', 'm2', ['e', 'eps0', 'me', 'c'], '(8 pi / 3) (e^2 / (4 pi eps0 me c^2))^2', (k) => 8 * PI / 3 * (k.e ** 2 / (4 * PI * k.eps0 * k.me * k.c ** 2)) ** 2),
  // These two are weighed in the laboratory to more digits than a formula gives, so the formula only moves the weighed value.
  mH: D('Mass of a hydrogen atom', 'kg', ['mp', 'me', 'e', 'eps0', 'h', 'c'], 'mp + me - Eh / (2 c^2), set to the weighed 1.6735575e-27', (k) => 1.6735575e-27 * (k.mp + k.me - k.Eh / (2 * k.c ** 2)) / MH_HOME),
  amu: D('Atomic mass unit', 'kg', ['mp'], 'moves with mp, set to the weighed 1.66053907e-27', (k) => 1.66053907e-27 * (k.mp / BASIC.mp.value)),
  // ---- what the Standard Model constants add up to ----
  GF: D('Fermi constant, the weak force seen from afar', 'per GeV2 as mass', ['vHiggs'], '1 / (sqrt(2) v^2)', (k) => 1e6 / (Math.SQRT2 * k.vHiggs ** 2)),
  lamH: D('Pull of the Higgs field on itself', 'none', ['mHiggs', 'vHiggs'], 'm_H^2 / (2 v^2)', (k) => k.mHiggs ** 2 / (2 * k.vHiggs ** 2)),
  alphaZ: D('Strength of the electric force up close, at 91.188 GeV', 'none', ['e', 'eps0', 'h', 'c', 'me', 'mmuon', 'mtau'], 'alpha / (1 - charged pairs that screen it)', (k) => { const x = 1 / k.alpha - screen(k); return x > 1 ? 1 / x : NaN; }),
  mW: D('Mass of W', 'MeV as mass', ['vHiggs', 'e', 'eps0', 'h', 'c', 'sin2W'], 'g v / 2, set to the measured 80362.5', (k) => MW * tree(k)[0] / tree(HOME_TREE())[0]),
  mZ: D('Mass of Z', 'MeV as mass', ['vHiggs', 'e', 'eps0', 'h', 'c', 'sin2W'], 'm_W / cos(weak angle), set to the measured 91187.9', (k) => MZ * tree(k)[1] / tree(HOME_TREE())[1]),
  qcd: D('Mass scale of the strong force: where quarks can no longer come apart', 'MeV as mass', ['alphaS', 'mcharm', 'mbottom', 'mtop'], 'where the strong coupling has grown to 1', (k) => strongScale(k)),
  mpi: D('Mass of the pion, which carries the force between protons and neutrons', 'MeV as mass', ['mup', 'mdown', 'alphaS'], 'sqrt((mu + md) x strong scale), set to the measured 139.57039', (k) => 139.57039 * Math.sqrt((k.mup + k.mdown) / 6.86 * k.qcd / QCD_HOME()) * tilt(k)),
  Lambda: D('Cosmological constant, the amount of dark energy', 'per m2', ['H0', 'Om', 'Ok', 'c'], '3 H0^2 (1 - Om - Ok) / c^2', (k) => 3 * (k.H0 * 1e3 / 3.0856775814913673e22) ** 2 * (1 - k.Om - k.Ok) / k.c ** 2),
  mPl: D('Planck mass, where gravity is as strong as the other forces', 'kg', ['h', 'c', 'G'], 'sqrt(hbar c / G)', (k) => Math.sqrt(k.hbar * k.c / k.G)),
  lPl: D('Planck length', 'm', ['h', 'c', 'G'], 'sqrt(hbar G / c^3)', (k) => Math.sqrt(k.hbar * k.G / k.c ** 3)),
};
// Pairs of charged particles screen a charge, so from close by it looks stronger. Leptons are worked out; the quarks' part 0.02760 is measured
// (Particle Data Group 2025), and the last part turns the result into the scheme that the 0.23122 of the weak angle belongs to.
function screen(k) { const m = MZ, lep = [k.me / MEV, k.mmuon, k.mtau].reduce((s, x) => s + (Math.log(m * m / (x * x)) - 5 / 3) / (3 * PI), 0), pi = 7.2973525693e-3; return lep + 0.02760 / pi + (100 / 27 - 1 / 6 - 7 / 4 * Math.log((MZ / MW) ** 2)) / PI; }
const tree = (k) => { const w = k.vHiggs * Math.sqrt(PI * k.alphaZ / k.sin2W); return [w, w / Math.sqrt(1 - k.sin2W)]; };
let TREE = null; const HOME_TREE = () => TREE || (TREE = (() => { const k = {}; for (const n in BASIC) k[n] = BASIC[n].value; k.alpha = DERIVED.alpha.f(k); k.alphaZ = DERIVED.alphaZ.f(k); return k; })());
// The strong coupling between quarks at a mass scale (MeV): two steps of the exact running, with a quark counted once the scale is above its mass.
const running = (nf) => { const b0 = (33 - 2 * nf) / (12 * PI), b1 = (153 - 19 * nf) / (24 * PI * PI); return { t: (a) => 1 / (b0 * a) + b1 / (b0 * b0) * Math.log(a / (b0 + b1 * a)) }; }; // d a / d ln(m^2) = -(b0 a^2 + b1 a^3); t(a) is ln(m^2) up to a constant
const invert = (r, t) => { let lo = -80, hi = 12; for (let i = 0; i < 90; i++) { const x = (lo + hi) / 2; r.t(Math.exp(x)) > t ? lo = x : hi = x; } return Math.exp((lo + hi) / 2); };
const quarks = (k) => [k.mup, k.mdown, k.mstrange, k.mcharm, k.mbottom, k.mtop].sort((a, b) => a - b);
function strongAt(k, mu) { const q = quarks(k), M = MZ, up = mu > M, stops = q.filter((x) => (up ? x > M && x < mu : x < M && x > mu)); if (!up) stops.reverse(); let a = k.alphaS, at = M; for (const s of stops.concat(mu)) { const mid = Math.sqrt(at * s), r = running(q.filter((x) => x < mid).length), t = r.t(a) + 2 * Math.log(s / at); if (t <= r.t(Math.exp(12))) return Infinity; a = invert(r, t); at = s; } return a; }
function strongScale(k) { let lo = -60, hi = 60; for (let i = 0; i < 70; i++) { const x = (lo + hi) / 2; strongAt(k, Math.exp(x)) > 1 ? lo = x : hi = x; } return Math.exp((lo + hi) / 2); }
let QCD = 0; const QCD_HOME = () => QCD || (QCD = strongScale(Object.fromEntries(Object.entries(BASIC).map(([n, b]) => [n, b.value]))));
// The constants that move the proton, the neutron and the nuclear and weak strengths, and how. An unchanged universe never comes here.
//   proton mass   follows the strong scale, except 4.0% that comes from the up and down quarks and 5.8% from the strange quark (Borsanyi et al., arXiv 2007.03319)
//                 (a straight line for lighter quarks, a power for heavier ones, where a line would run away)
//   neutron gap   2.29 MeV from the down quark being heavier than the up, less 1.00 for the proton's charge (Borsanyi et al. 2015). The second part is kept as today when the electric force changes; law V13 says what it would do.
//   heavy hydrogen comes apart once the light quarks are 2.5 times as heavy (Flambaum and Wiringa 2007, arXiv 0709.0077); in between a straight line
//   nuclear hold  weakens as the light quarks get heavier and is gone for heavy nuclei at 1.64 times today's (Damour and Donoghue 2008)
const DEEP = ['vHiggs', 'alphaS', 'thetaQCD', 'mup', 'mdown', 'mstrange', 'mcharm', 'mbottom', 'mtop'];
// The mirror angle of the strong force makes pions a little lighter (leading order; Vafa and Witten 1984).
function tilt(k) { return k.thetaQCD ? (1 - 4 * k.mup * k.mdown / (k.mup + k.mdown) ** 2 * Math.sin(k.thetaQCD / 2) ** 2) ** 0.25 : 1; }
function settle(K, r) { // r: factors of the constants named
  const B = BASIC, v = r('vHiggs'); ['me', 'mmuon', 'mtau', 'mup', 'mdown', 'mstrange', 'mcharm', 'mbottom', 'mtop'].forEach((k) => { K[k] *= v; });
  if (DEEP.some((k) => r(k) !== 1) || K.thetaQCD) { const q = strongScale(K) / QCD_HOME(), light = (K.mup + K.mdown) / (B.mup.value + B.mdown.value), heavy = K.mstrange / B.mstrange.value, part = (x, s) => (x > 1 ? x ** s : 1 - s + s * x), mp = q * part(light / q, 0.0398) * part(heavy / q, 0.0577);
    if (Math.abs(mp - 1) < 1e-12 && Math.abs(v - 1) < 1e-12 && !K.thetaQCD && K.mstrange > 4 * K.mdown && K.mtop > 10 * K.mdown) return; // a quark that the strong scale never meets
    K.mp *= mp; K.dm = r('dm') * MEV * (B.dm.value / MEV + 2.2933 * ((K.mdown - K.mup) / (B.mdown.value - B.mup.value) - 1) - (q - 1)); K.weak *= (mp / v) ** 2; const x = light / q * tilt(K) ** 2; K.strong *= Math.max(0.02, 1 - 1.045 * (x - 1)); K.lightQuarks = x; K.deut = Math.max(0, 1 - (x - 1) / 1.5);
    // Past these ends the straight lines above are not to be trusted, and an answer says that nobody can work it out.
    const far = (why) => { K.beyond = K.beyond || why; }; if (q < 0.4 || q > 2.5) far('the strong force is so far from today\'s that nobody can work out what protons and nuclei would be'); if (K.mstrange < 4 * K.mdown || K.mcharm < 10 * K.mdown || K.mbottom < 10 * K.mdown || K.mtop < 10 * K.mdown) far('a heavier kind of quark is now nearly as light as the down quark, so ordinary matter would hold it too, and nobody can work out what that would be'); if (heavy / q > 3) far('the strange quark is so heavy that nobody can say how much of the proton\'s mass follows it'); if (x < 0.5 || x > 2.5) K.noNuclei = true;
    if (!K.beyond && (x < 0.7 || x > 1.64)) K.nuclei = 'the light quarks are so far from today\'s weight that nobody can work out how nuclei hold and how the Sun would burn'; }
  K.vHiggs = V_HOME * (K.mp / B.mp.value) / Math.sqrt(K.weak); // what the weak strength and the proton say the field must be; the same as v when only v was changed
}
let MH_HOME = BASIC.mp.value + BASIC.me.value - BASIC.me.value * BASIC.e.value ** 4 / (8 * BASIC.eps0.value ** 2 * BASIC.h.value ** 2 * BASIC.c.value ** 2);
const RULERS = { MEV, AU: 1.495978707e11, yr: 31557600, day: 86400, pc: 3.0856775814913673e16, ly: 9.4607304725808e15, Ms: 1.98841e30, Rs: 6.957e8, Ls: 3.828e26, GMs: 1.32712440018e20 };
const HELD = ['Every basic constant that is not named keeps its value, the masses of the electron, the proton and the neutron included. Change a quark mass, the Higgs field or the strong coupling and those masses follow.', 'Each body keeps its mass. How large it is follows from the size of its atoms, and how bright the Sun is from the star model.', 'Each body keeps its distance from what it orbits, and moves at the speed that keeps it there. What would happen on a sudden switch is listed apart.', 'The nuclear and weak forces keep their strength against the proton\'s mass energy.', 'Things people built (antenna width, radio power, panel area) stay as built, and so do reflectivity, air by weight, magnetic fields, the solar wind, dust grains, the energy of a supernova and how much a planet gives under tides, as measured.', 'Each spinning world keeps its spin momentum, so it turns slower if it is larger. Moons, Mercury and Pluto stay locked to their orbits.', 'Meters, seconds, kilograms and light years are those of Human0\'s universe.'];

// The constants of a universe. changes: { c: 0.5 } means light at half of Human0's speed. No changes: his own universe.
function constantsOf(changes = {}) {
  const K = {};
  for (const k in changes) { if (!(k in BASIC)) throw new Error(k in DERIVED ? DERIVED[k].name + ' is worked out from ' + DERIVED[k].from.join(', ') + '. Change one of those.' : 'There is no constant "' + k + '". Constants: ' + Object.keys(BASIC).join(', ') + '.'); const b = BASIC[k], x = changes[k]; if (b.set) { const lo = b.from === undefined ? 0 : b.from, hi = b.to === undefined ? 1e4 : b.to; if (!(Number.isFinite(x) && x >= lo && x <= hi)) throw new Error(b.name + ' takes a value from ' + lo + ' to ' + hi + ' (' + b.unit + '), not a factor.'); continue; } if (!(Number.isFinite(x) && x > 0)) throw new Error('The factor for ' + k + ' must be a number above zero.'); if (x < 1e-4 || x > 1e4) throw new Error('The factor for ' + k + ' must lie between 0.0001 and 10,000. Beyond that the laws here say nothing sensible.'); if (b.max && b.value * x > b.max) throw new Error(b.name + ' cannot be more than ' + b.max + '; the factor ' + x + ' makes it ' + +(b.value * x).toPrecision(4) + '.'); }
  for (const k in BASIC) K[k] = k in changes ? (BASIC[k].set ? changes[k] : BASIC[k].value * changes[k]) : BASIC[k].value;
  if (K.Om >= 1) throw new Error('The share of matter must stay below 1; the factor ' + changes.Om + ' makes it ' + K.Om + '.');
  K.deut = 1; K.lightQuarks = 1; // how well heavy hydrogen holds, and how heavy the light quarks are against the strong scale: 1 at home
  if (K.sin2W >= 1) throw new Error('The weak angle has no meaning at 1 or more.');
  if (K.Ob > K.Om) throw new Error('Ordinary matter cannot be more than all matter.');
  if (Object.keys(changes).some((k) => DEEP.includes(k) || k === 'weak' || k === 'mp')) settle(K, (k) => (k in changes && !BASIC[k].set ? changes[k] : 1));
  for (const k in DERIVED) K[k] = DERIVED[k].f(K);
  return Object.assign(K, RULERS, { GMs: changes.G ? RULERS.GMs * changes.G : RULERS.GMs });
}
// The basic constants under any constant.
const basicOf = (k) => (k in BASIC ? [k] : k in DERIVED ? DERIVED[k].from.slice() : k === 'GMs' ? ['G'] : []);
const HOME = Object.freeze(constantsOf());
// The same constants in the units the app and the missions use, rounded as they always were.
const UNITS = (K) => { const at = (x, d) => +x.toFixed(d); return { C_KMS: K.c / 1e3, AU_KM: K.AU / 1e3, LY_AU: at(K.ly / K.AU, 3), LIGHT_S_PER_AU: at(K.AU / K.c, 6), PC_LY: at(K.pc / K.ly, 9), GM_SUN_KM: K.GMs / 1e9, RS_SUN_KM: at(2 * K.GMs / K.c ** 2 / 1e3, 3) }; };
return { strongAt, FOLLOWS: { mp: ['alphaS', 'mup', 'mdown', 'mstrange', 'mcharm', 'mbottom', 'mtop'], dm: ['mup', 'mdown', 'alphaS'], me: ['vHiggs'], strong: ['mup', 'mdown', 'alphaS'], weak: ['vHiggs', 'alphaS'] }, BASIC, DERIVED, RULERS, HELD, HOME, constantsOf, basicOf, UNITS, HOME_UNITS: Object.freeze(UNITS(HOME)) };
})();
if (typeof module !== 'undefined') module.exports = SAS_CONSTANTS;
