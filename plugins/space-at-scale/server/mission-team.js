'use strict';
// The rules several agents fly by when they share one mission. Pure: no clock, no files, no network, so the mission program and a
// page can both use it. team-program.js keeps the files and asks the questions; the simulator (live-mission.js) flies each craft.
//
//   One lead        splits the goal, gives each craft its own goal and its own ground, and never flies.
//   One pilot each  flies one craft. It knows its own sensors and the messages that reached it, and nothing else.
//   One nest        SCW1 holds the team's space, which holds one space per craft. A child only ever narrows.
//   One writer      no two craft may change the same landing site.
//   One clock       a craft may decide only when no teammate it listens to is still earlier in time, so a message can never arrive
//                   from a past that is being written. Messages travel at the speed of light. A teammate whose agent has gone
//                   silent is left behind after a while: from then on nothing it sends reaches the craft that flew on.
//   One Human0      his keep-off lists bind every craft, and his halt stops them all.
let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const { LIGHT_S_PER_AU } = CONST.HOME_UNITS, DAY = 86400, MAX_CRAFT = 4, MAX_MESSAGES = 20;
const slugOf = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20).replace(/-$/, '');
const line = (s, n) => String(s || '').replace(/[\p{Cc}\p{Cf}\u2028\u2029\s]+/gu, ' ').trim().slice(0, n);

// What is wrong with the lead's list of craft before anything is asked. Empty means nothing.
function planProblems(crafts) {
  const out = [], seen = new Set(); if (!Array.isArray(crafts) || crafts.length < 2 || crafts.length > MAX_CRAFT) return ['A team has 2 to ' + MAX_CRAFT + ' craft. One craft is a mission of its own: use mission_start.'];
  crafts.forEach((c, i) => { const k = slugOf(c.name); if (!k) out.push('Craft ' + (i + 1) + ' needs a name.'); else if (['all', 'lead', 'team', 'human0'].includes(k)) out.push('"' + c.name + '" is not a name a craft can have.'); else if (seen.has(k)) out.push('Two craft are called ' + c.name + '.'); seen.add(k); if (line(c.goal, 300).length < 3) out.push((c.name || 'Craft ' + (i + 1)) + ' needs its own goal.'); });
  return out;
}
// Who may land where. crafts: [{ name, target, all: every site on its moon, sites: what the lead asked for, or undefined }].
// Nothing asked for: every site on that moon that no other craft was given. An empty list is a scout: it lands nowhere.
function ground(crafts) {
  const out = [], bad = [], real = crafts.map((c) => (c.sites === undefined || c.sites === null ? null : c.sites.map((s) => { const hit = c.all.find((x) => x.toLowerCase() === String(s).trim().toLowerCase()); if (!hit) bad.push('"' + s + '" is not a landing site on ' + c.target + '. ' + c.name + ' can be given: ' + c.all.join(', ') + '.'); return hit; }).filter(Boolean)));
  const taken = new Map(); real.forEach((l, i) => (l || []).forEach((s) => { const k = crafts[i].target + '#' + s; if (taken.has(k) && taken.get(k) !== i) bad.push(crafts[taken.get(k)].name + ' and ' + crafts[i].name + ' were both given ' + s + '. Only one craft may change a landing site.'); taken.set(k, i); }));
  const open = crafts.map((c, i) => i).filter((i) => real[i] === null); open.forEach((i) => open.filter((j) => j > i && crafts[j].target === crafts[i].target).forEach((j) => bad.push(crafts[i].name + ' and ' + crafts[j].name + ' both go to ' + crafts[i].target + '. Say which landing sites each one may use, or give one of them an empty list to make it a scout.')));
  crafts.forEach((c, i) => { out.push(real[i] || c.all.filter((s) => !taken.has(c.target + '#' + s))); }); return bad.length ? { problems: bad } : { ground: out };
}

// Whom each craft listens to. crafts: [{ craft, name, target, listens_to: names, or undefined }]. Nothing said: the craft on the same moon.
// A craft waits only for those it listens to, and only their messages reach it, so craft with nothing to tell each other fly freely.
function listening(crafts) {
  const bad = [], out = crafts.map((c) => (c.listens_to === undefined || c.listens_to === null ? crafts.filter((x) => x !== c && x.target === c.target).map((x) => x.craft) : [...new Set(c.listens_to.map((n) => { const hit = crafts.find((x) => x.craft === slugOf(n)); if (!hit || hit === c) bad.push(c.name + ' can\'t listen to "' + n + '". It can listen to: ' + crafts.filter((x) => x !== c).map((x) => x.name).join(', ') + '.'); return hit && hit.craft; }).filter(Boolean))])); return bad.length ? { problems: bad } : { listens: out };
}

// ---- the one clock ----
// craft: { craft, name, jd, over }. The teammates this one must let go first: they are earlier in time and can still speak.
const behind = (me, all, listens = all.map((c) => c.craft)) => all.filter((c) => c.craft !== me.craft && listens.includes(c.craft) && !c.over && c.jd < me.jd - 1e-9);
// The date up to which nothing more can happen: the earliest craft still flying. The lead, on Earth, lives at this date.
const settled = (all) => { const f = all.filter((c) => !c.over); return f.length ? Math.min(...f.map((c) => c.jd)) : Math.max(...all.map((c) => c.jd)); };

// ---- the messages ----
// m: { id, from, to, sent_jd, position_au }. at: { craft, jd, position_au }. When the message reaches someone who is there now.
// At least a second always passes, so nothing said on a date is known on that same date.
const lightDays = (a, b) => Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * LIGHT_S_PER_AU) / DAY;
const arrival = (m, at) => m.sent_jd + lightDays(m.position_au, at.position_au);
const isFor = (m, craft) => m.from !== craft && (m.to === 'all' || m.to === craft);
const reached = (messages, at) => messages.filter((m) => isFor(m, at.craft) && arrival(m, at) <= at.jd + 1e-12).sort((a, b) => a.sent_jd - b.sent_jd || (a.id < b.id ? -1 : 1));

if (typeof module !== 'undefined') module.exports = { MAX_CRAFT, MAX_MESSAGES, slugOf, line, planProblems, ground, listening, behind, settled, lightDays, arrival, isFor, reached };
