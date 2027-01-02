'use strict';
// The file a finished flight travels in, from the missions page to the mission program on Human0's own computer. The page makes it
// (app/flight-save.js), the program reads it (page-flight.js), and both use this file, so they agree on what a flight is and on its code.
//
// The code is the first 12 signs of the flight's SHA-256. The page shows it, and Human0 gives it to the program himself. Anyone can put a
// fitting code inside a file, so that proves nothing; the code that comes from the page by his own hand does. A file that differs from the
// flight on the page in one letter has another code, and the program turns it down.
// No secrets go in here, and nothing here writes anywhere.
const KIND = 'space-at-scale-flight', FORMAT = 1, NAME = /^space-at-scale-flight-[\w() .-]{1,80}\.json$/i, MOST = 1500000;

// SHA-256 without a library, because the page has to work it out at once and the program must get the same.
const K = [], H0 = []; for (let n = 2; K.length < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (H0.length < 8) H0.push((Math.sqrt(n) % 1 * 4294967296) | 0); K.push((Math.cbrt(n) % 1 * 4294967296) | 0); } }
function sha256(text) {
  const u = unescape(encodeURIComponent(String(text))), n = u.length, w = new Int32Array((((n + 8) >> 6) + 1) * 16), h = H0.slice(), m = new Int32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k)); for (let i = 0; i < n; i++) w[i >> 2] |= u.charCodeAt(i) << (24 - (i % 4) * 8); w[n >> 2] |= 0x80 << (24 - (n % 4) * 8); w[w.length - 2] = Math.floor(n / 536870912); w[w.length - 1] = (n << 3) | 0;
  for (let o = 0; o < w.length; o += 16) { let [a, b, c, d, e, f, g, z] = h; for (let i = 0; i < 64; i++) { m[i] = i < 16 ? w[o + i] : ((r(m[i - 2], 17) ^ r(m[i - 2], 19) ^ (m[i - 2] >>> 10)) + m[i - 7] + (r(m[i - 15], 7) ^ r(m[i - 15], 18) ^ (m[i - 15] >>> 3)) + m[i - 16]) | 0; const t = (z + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + m[i]) | 0, q = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; z = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + q) | 0; } [a, b, c, d, e, f, g, z].forEach((x, i) => { h[i] = (h[i] + x) | 0; }); }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const codeOf = (flight) => sha256(JSON.stringify(flight)), show = (code) => String(code).slice(0, 12).toUpperCase().replace(/(....)(?=.)/g, '$1-'); // 3F2A-91BC-77D0
const readCode = (x) => { const c = String(x === undefined || x === null ? '' : x).replace(/[\s-]/g, '').toUpperCase(); return /^[0-9A-F]{12}$/.test(c) ? c.replace(/(....)(?=.)/g, '$1-') : null; };
// The numbers a flight flew on, as Neo4j gave them. The same numbers give the same mark on the page and in the program, in whatever order Neo4j lists them.
const inOrder = (x) => (Array.isArray(x) ? x.map(inOrder) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, k === 'more' && Array.isArray(x[k]) ? x[k].map(inOrder).sort((a, b) => (a.name < b.name ? -1 : 1)) : inOrder(x[k])])) : x);
const numbersOf = ({ links, ...tables }) => sha256(JSON.stringify(inOrder(tables)));
const nameOf = (flight) => 'space-at-scale-flight-' + flight.id + '.json';
// Letters outside plain ASCII are written as codes, so no clipboard or editor can garble them.
const pack = (flight) => JSON.stringify({ kind: KIND, format: FORMAT, code: codeOf(flight), flight }).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
function unpack(text) {
  const no = (why) => ({ problem: why }); if (typeof text !== 'string' || text.length > MOST) return no('This is not a flight file from the missions page: it is too big.'); let f; try { f = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { return no('This is not a whole flight file from the missions page. Save it from the page again.'); }
  if (!f || f.kind !== KIND || !f.flight || typeof f.flight !== 'object' || Array.isArray(f.flight)) return no('This is not a flight file from the missions page.'); if (f.format !== FORMAT) return no('This flight file is from another version of the missions page. Use the page and the program from the same version.');
  const code = codeOf(f.flight); return code === f.code ? { flight: f.flight, code } : no('This flight file was changed after the page made it, so nothing was saved. Save it from the page again.');
}
// The same words with the same numbers. A browser and Node can round the last printed digit differently, so a number may be one unit off there.
function same(a, b) {
  const N = /\d+(?:\.\d+)?/g, x = String(a), y = String(b); if (x === y) return true; if (x.replace(N, '#') !== y.replace(N, '#')) return false; const p = x.match(N) || [], q = y.match(N) || [];
  return p.every((n, i) => Math.abs(n - q[i]) <= 1.01 * Math.pow(10, -Math.max((n.split('.')[1] || '').length, (q[i].split('.')[1] || '').length)));
}

class Refused extends Error {}
const refuse = (m) => { throw new Refused(m); };
// Words from the file, made safe to show and to keep: one line, no control characters and none that look like nothing.
const clean = (x, n = 500) => { const s = String(x === undefined || x === null ? '' : x).replace(/[\p{Cc}\p{Cf}\u2028\u2029\s\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2800\u3164\uffa0]+/gu, ' ').trim(); return (s.toWellFormed ? s.toWellFormed() : s).slice(0, n); };
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), num = (x) => typeof x === 'number' && Number.isFinite(x), STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/, time = (x) => (typeof x === 'string' && STAMP.test(x) && Number.isFinite(Date.parse(x)) ? Date.parse(x) : NaN);
const OPTIONS = { launch_site: 'string', radius_au: 'number', dv_budget_kms: 'number', sensors: 'list', sterilized: 'boolean', probe_kw: 'number', tether_km: 'number', approve_packs: 'list', allow_uncovered: 'boolean' };
const words = (x) => /[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(clean(x)); // a reason or a goal needs something to read

// Is this a flight at all? Everything the rest leans on, and nothing else gets past here. The page asks this too before it offers a save.
function shape(f, now, most = 30) {
  if (typeof f.id !== 'string' || !/^\d{14}-[a-z0-9]{1,12}$/.test(f.id)) refuse('This flight has no proper name.'); if (typeof f.goal !== 'string' || !words(f.goal)) refuse('This flight has no goal.'); if (f.goal.length > 300) refuse('The goal of this flight is longer than 300 characters, so you could not read it whole before you say yes.');
  if (!obj(f.options) || Object.keys(f.options).some((k) => !Object.hasOwn(OPTIONS, k)) || Object.keys(OPTIONS).some((k) => { const v = f.options[k], t = OPTIONS[k]; return t === 'list' ? !Array.isArray(v) || v.length > 9 || !v.every((x) => typeof x === 'string') : t === 'number' ? !num(v) : typeof v !== t; })) refuse('The settings of this flight can\'t be read.'); if (typeof f.seed !== 'string' || !f.seed || f.seed.length > 20) refuse('This flight does not say which simulated world it was flown in.');
  if (!obj(f.forbid) || !['read', 'write'].every((k) => Array.isArray(f.forbid[k]) && f.forbid[k].length < 30 && f.forbid[k].every((x) => typeof x === 'string')) || Object.keys(f.forbid).length !== 2) refuse('The places this craft was kept away from can\'t be read.');
  if (!obj(f.read_from) || f.read_from.source !== 'Neo4j' || !/^[0-9a-f]{64}$/.test(f.read_from.sha256)) refuse('This flight was not flown on Neo4j\'s numbers, so it can\'t go on the graph.');
  const H = f.know_how, answer = (a) => obj(a) && Array.isArray(a.paths) && a.paths.length <= 1 && a.paths.every((p) => obj(p) && ['topic', 'skill', 'concept', 'domain'].every((k) => typeof p[k] === 'string') && num(p.score)); if (!obj(H) || typeof H.label !== 'string' || !obj(H.live) || !obj(H.skills) || !Object.keys(H.live).length || Object.keys(H.live).length > 40 || Object.keys(H.live).some((t) => t.length > 300) || !Object.values(H.live).every(answer) || !Object.values(H.skills).every(obj)) refuse('This flight does not say how its steps were known.');
  const D = f.decisions, C = most; if (!Array.isArray(D) || !D.length || D.length > C) refuse('This flight has no decisions, or more than the ' + C + ' one flight may have.'); if (!num(f.calls) || f.calls < D.length || f.calls > C) refuse('The number of calls to Claude does not fit the number of decisions.');
  D.forEach((d, i) => { if (obj(d) && obj(d.args) && JSON.stringify(d.args).length > 20000) refuse('What Claude wrote at step ' + (i + 1) + ' is too long to keep: over 20,000 characters.'); if (!obj(d) || d.n !== i + 1 || typeof d.action !== 'string' || d.action.length > 40 || !obj(d.args) || typeof d.why !== 'string' || !words(d.why) || typeof d.outcome !== 'string' || !num(d.jd) || !num(d.until) || !(d.refused === undefined || typeof d.refused === 'string') || !(d.skill === undefined || (typeof d.skill === 'string' && /^[a-z0-9-]{1,80}$/.test(d.skill)))) refuse('Step ' + (i + 1) + ' of this flight can\'t be read.'); });
  const Y = f.yeses, W = f.told; if (!Array.isArray(Y) || Y.length > 20 || !Y.every((y) => obj(y) && typeof y.id === 'string' && Number.isInteger(y.after) && y.after >= 0 && y.after <= D.length && (y.pack === undefined || obj(y.pack)) && (y.deciding === undefined || y.deciding === true))) refuse('The approvals during this flight can\'t be read.'); if (!Array.isArray(W) || W.length > 60 || !W.every((w) => obj(w) && typeof w.says === 'string')) refuse('What you told Claude during this flight can\'t be read.');
  // Times go forward: the numbers were read, the flight began, each step followed the one before, and all of it has happened.
  let last = time(f.created_at); const read = time(f.read_from.at); if (!Number.isFinite(last) || !Number.isFinite(read)) refuse('This flight does not say when it was flown.'); if (read > last + 10 * 60e3) refuse('This flight says it began before its numbers were read.'); // the read is timed by the server's clock, the rest by the browser's
  D.forEach((d) => { const t = time(d.done_at); if (!(t >= last)) refuse('The times of this flight do not run forward at step ' + d.n + '.'); last = t; }); Y.concat(W).forEach((y) => { const t = time(y.at); if (!(t >= time(f.created_at) && t <= last)) refuse('Something in this flight was approved or said outside the time it was flown.'); });
  if (last > now) refuse('This flight says it ended in the future. If the clock of this computer is right, fly it again; if the clock is behind, set it right first.');
}

// What is missing before a flight can go on the graph. Empty means it is whole. The page asks this before it offers to save, and both programs before they do.
function missing(run, sim) {
  const out = [], S = sim.S; if (run.halted) return ['The mission was halted, so there is no finished result.']; if (!S.over) out.push('The mission is still flying.'); if (S.over && !sim.log.some((n) => n.type === 'finish')) out.push('The mission did not finish: ' + S.end);
  if (!run.goal) out.push('No goal.'); if (!run.agent) out.push('No agent: nothing says who flew it.'); const scout = run.team && !run.team.ground.length; if (!S.site && !(scout && sim.log.some((n) => n.type === 'orbit'))) out.push(scout ? 'No place: the scout never reached its moon.' : 'No place: the craft never stood anywhere.'); if (!run.read_from || run.read_from.source !== 'Neo4j') out.push('No source: its numbers did not come from Neo4j.');
  run.decisions.forEach((d) => { if (!d.done_at) out.push('No time on step ' + d.n + '.'); if (!d.why) out.push('No reason on step ' + d.n + '.'); });
  if (sim.kind !== 'search-for-life') { const need = run.steps.filter((s) => s.action && s.action !== 'none').map((s) => s.action), did = new Set(run.decisions.filter((d) => !d.refused).map((d) => d.action)); need.filter((a) => !did.has(a)).forEach((a) => out.push('The plan has a step that was never done: ' + a + '.')); }
  if (sim.kind === 'film-eclipse' || run.steps.some((s) => s.action === 'film')) { const f = sim.films.filter((x) => x.sent).pop() || S.film; if (!f) out.push('No recording.'); else { if (!f.whole) out.push('The recording misses the start or the end of the eclipse.'); if (f.shows === 'none') out.push('The pictures show no eclipse.'); if (!f.sent) out.push('The pictures were never sent home.'); if (!f.received_jd) out.push('Nothing says when Earth received them.'); if (!run.report) out.push('There is no report.'); } }
  else if (!S.reports.length) out.push('No report was sent home.');
  if (S.unsent.length) out.push(S.unsent.length + ' result' + (S.unsent.length > 1 ? 's were' : ' was') + ' never sent home.'); return out;
}
if (typeof module !== 'undefined') module.exports = { KIND, FORMAT, NAME, MOST, sha256, codeOf, show, readCode, numbersOf, nameOf, pack, unpack, same, missing, shape, clean, words, Refused, refuse };
