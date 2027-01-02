'use strict';
// Checks of the laws in laws-more.js when a constant is changed. Run in server/ after the laws are joined: node test-laws-more.js
// (Their numbers in Human0's own universe are checked by the laws' own evals, against the "known" list.)
const W = require('./what-if.js'), U = require('./universe.js'), JD = 2461402.5; let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; }, near = (a, b, t = 5e-4) => Math.abs(a - b) <= t * Math.abs(b), pick = (L, id, place, q) => L.run(id, JD).find((x) => x.place === place && x.quantity.startsWith(q));
const OU = 'Observable universe', MW = 'Milky Way', E = 'Earth';
// worked out by hand: change, law, place, start of the quantity, expected factor
const HAND = [
  [{ c: 0.5 }, 'L39', E, 'gain', 4], [{ c: 0.5 }, 'B8', OU, 'time an atom', 1 / 8], [{ c: 0.5 }, 'L31', OU, 'drops', 8], [{ c: 0.5 }, 'L38', MW, 'turning', 8], [{ c: 0.5 }, 'A43', MW, 'least', 4], [{ c: 0.5 }, 'Z9', OU, 'first', 1], [{ c: 0.5 }, 'L36', OU, 'light', 8], [{ c: 0.5 }, 'W3', E, 'lowest radio', 0.5], [{ c: 0.5 }, 'A42', 'GW170817 (neutron stars merge in NGC 4993)', 'time', 0.5 ** 5, 0.02], [{ c: 0.5 }, 'L32', OU, 'X-ray', 1], [{ c: 0.5 }, 'A41', OU, 'its age', 0.5 ** 2.5],
  [{ G: 2 }, 'B1', OU, 'electric pull in', 0.5], [{ G: 2 }, 'A41', OU, 'its age', 0.5 ** 0.5], [{ G: 2 }, 'O14', 'Jupiter', 'gap', 1], [{ G: 2 }, 'A32', 'Solar System', 'shear', 2 ** 0.5], [{ G: 2 }, 'U4', 'Moon', 'length', 2, 0.02], [{ G: 2 }, 'A37', 'Sagittarius A*', 'gas', 4], [{ G: 2 }, 'A38', OU, 'fastest', 1],
  [{ h: 1.2 }, 'Z8', OU, 'beat', 1 / 1.2], [{ h: 1.2 }, 'Z9', OU, 'first', 1.2], [{ h: 1.2 }, 'R23', OU, 'enclosed', 1.2], [{ h: 1.2 }, 'Z10', MW, 'radio', 1.2 / 1.44 ** 2], [{ h: 1.2 }, 'L31', OU, 'drops', 1.2 ** -6],
  [{ e: 1.1 }, 'B7', OU, 'turns', 1.1], [{ e: 1.1 }, 'L32', OU, 'X-ray', 1.1 ** 4], [{ e: 1.1 }, 'L31', OU, 'drops', 1.1 ** 10], [{ e: 1.1 }, 'H38', 'Perseverance', 'oxygen', 1 / 1.1], [{ e: 1.1 }, 'Z16', OU, 'strength', 1.1 ** 4 / 1.1 ** 12],
  [{ me: 2 }, 'Z2', OU, 'top', 2], [{ me: 2 }, 'Z10', MW, 'radio', 4], [{ me: 2 }, 'L33', OU, 'shift', 0.5], [{ me: 2 }, 'L30', OU, 'longest', 0.5], [{ mp: 1.5 }, 'B14', OU, 'swings', 1 / 1.5], [{ mp: 1.5 }, 'Z14', OU, 'one whirl', 1 / 1.5], [{ mp: 1.5 }, 'Z13', OU, 'heat', 1 / 1.5],
  [{ kB: 2 }, 'H39', E, 'voltage', 1], [{ kB: 2 }, 'Z13', OU, 'heat', 0.5], [{ kB: 2 }, 'H34', E, 'tries', 1], [{ H0: 1.1 }, 'A39', OU, 'width', 1 / 1.1], [{ T0: 1.1 }, 'L27', OU, 'strongest', 1.1], [{ T0: 1.1 }, 'A44', OU, 'frequency', 1.1], [{ eps0: 2 }, 'B1', OU, 'electric pull in', 0.5], [{ Om: 1.2 }, 'A38', OU, 'fastest', 1],
];
const cache = new Map(), lawsOf = (f) => { const k = JSON.stringify(f); if (!cache.has(k)) cache.set(k, W.lawsOf(f).laws); return cache.get(k); };
HAND.forEach(([f, id, place, q, want, tol]) => { const a = pick(U.LAWSET, id, place, q), b = pick(lawsOf(f), id, place, q), x = b.value / a.value; ok(near(x, want, tol), Object.entries(f).map((y) => y.join(' x ')).join() + ': ' + id + ' ' + place + ', ' + a.quantity + ': x ' + x.toPrecision(4) + ' against ' + want.toPrecision(4)); });
// what an independent check found wrong in changed universes, January 1, 2027
const at = (f, id, q, place) => { const r = lawsOf(f).run(id, JD).find((x) => x.quantity.startsWith(q) && (!place || x.place === place)); return r.unknown ? 'unknown' : r.value; };
ok(at({ h: 0.3 }, 'T12', 'lean') < 0.01 && at({ h: 2 }, 'T12', 'lean') < 90, 'the Moon\'s lean is a true answer of its equation, however stiff or soft the Moon');
ok(near(at({ mmuon: 1.1 }, 'R16', 'life of a muon') / at({ mmuon: 1.1 }, 'V19', 'life of a muon'), 29.327), 'the fast muon lives by the same law as the muon at rest');
ok(at({ mmuon: 0.004 }, 'R16', 'life of a muon') === 'unknown', 'a muon too light to fall apart has no life to stretch');
ok(at({ h: 0.3 }, 'L35', 'color') === 'unknown', 'a laser too weak for the shake gives no redder light'); ok(at({ c: 90 }, 'R17', 'how far') === 'unknown', 'no proton has less than its energy at rest');
ok(near(at({ G: 2 }, 'H42', 'path', E) * at({ G: 2 }, 'H41', 'hits', E), at({ G: 1.0000001 }, 'H42', 'path', E) * at({ G: 1.0000001 }, 'H41', 'hits', E), 1e-3) && at({ G: 2 }, 'H42', 'path', E) < 40, 'air at sea level is as thick as that world makes it');
ok(near(at({ mp: 1.5 }, 'H36', 'drop', E), 1.5 * 1.8595), 'heavier water has fewer molecules in a kilogram, so the same salt counts for more');
[['V44', 'closest'], ['V47', 'depth'], ['H28', 'lead'], ['Z1', 'protons']].forEach(([id, q]) => ok(at({ c: 0.5 }, id, q) === 'unknown' && at({ G: 2 }, id, q) !== 'unknown', id + ': no number for a nucleus that splits at once there'));
ok(at({ G: 2 }, 'V42', 'life') !== 'unknown' && at({ G: 2 }, 'A36', 'radius') !== 'unknown' && at({ c: 0.5 }, 'V42', 'life') === 'unknown', 'gravity alone does not hide the life of Z or the bubble around a hot star');
// nothing typed that should come from constants.js, and no number that is not a number
const src = require('fs').readFileSync(__dirname + '/laws-more.js', 'utf8').replace(/^\s*\/\/.*$/gm, ''); ok(!/\b(299792(458|\.458)?|6\.67430?e-\d+|6\.6260\d*e-34|1\.0545\d*e-34|1\.3806\d*e-23|5\.6703\d*e-8|9\.109\d*e-31|1\.6726\d*e-27|1\.6605\d*e-27|1\.6021\d*e-19|8\.854\d*e-12|6\.022\d*e23|8\.314\d*)\b/.test(src.split('const known = [')[0]), 'No constant is typed in laws-more.js');
const mine = [...src.matchAll(/^\s*law\('(\w+)'/gm)].map((m) => m[1]); [{ c: 0.1 }, { c: 10 }, { G: 0.1 }, { h: 2 }, { e: 2 }, { me: 10 }, { mp: 0.5 }, { T0: 10 }].forEach((f) => { const L = lawsOf(f), home = mine.reduce((n, id) => n + U.LAWSET.run(id, JD).length, 0), rows = mine.flatMap((id) => L.run(id, JD)); ok(rows.length === home && rows.every((x) => x.unknown || typeof x.value === 'string' || Number.isFinite(x.value)), JSON.stringify(f) + ': all ' + home + ' values of the ' + mine.length + ' laws are there, ' + rows.filter((x) => x.unknown).length + ' of them unknown, each with its reason'); });
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exitCode = fails ? 1 : 0;
