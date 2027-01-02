'use strict';
// Scripted pilots for the team tests: they choose moves by simple rules, so a whole team can fly without a model.
const GO = { why: 'the test chose it' };
// Flies one craft to its end. how: { sites: where to look, land: where to land or null, window, route, film, tell, before(view) }
async function pilot(teams, team, craft, how = {}) {
  const seat = await teams.take(team, craft), key = seat.your_key, notes = { key, seat, waits: 0, refused: [], heard: new Set(), moves: 0 }; let v = seat;
  const hear = (x) => { (x.messages_that_reached_you || x.new_messages || []).forEach((m) => notes.heard.add(m.id)); return x; }, go = async (action, args = {}) => { for (;;) { v = hear(await teams.fly(key, { action, args, ...GO })); if (v.you_wait_for) { notes.waits++; if (notes.waits > 50) throw new Error(craft + ' waited too often: ' + v.you_wait_for); if (v.moved !== false) return v; continue; } if (v.new_messages) continue; if (v.refused_by) notes.refused.push(v.refused_by); notes.moves++; return v; } };
  hear(v); while (v.you_wait_for) v = hear(await teams.fly(key, {})); let told = false, landed = false, n = 0; const scanned = new Set();
  while (v.flying && n++ < 38) {
    while (v.you_wait_for && !v.open_actions) v = hear(await teams.fly(key, {})); const open = v.open_actions || [], has = (a) => open.some((x) => x.action === a), s = v.sensors; if (how.before) await how.before({ v, key, notes, go });
    if (has('launch')) await go('launch', { window: how.window || 1, route: how.route || 'efficient' }); else if (has('respond')) await go('respond', open[0].args); else if (has('replan')) await go('replan'); else if (has('capture')) await go('capture', { mode: 'tour' });
    else if (has('scan') && (how.sites || []).some((x) => !scanned.has(x))) { const x = how.sites.find((q) => !scanned.has(q)); scanned.add(x); await go('scan', { site: x, passes: 1 }); }
    else if (how.tell && !told) { told = true; notes.sent = await teams.send(key, { to: 'all', text: how.tell }); v = hear(await teams.fly(key, {})); }
    else if (how.land && !landed && has('land')) { const r = await go('land', { site: how.land }); landed = r.moved || how.land_next === undefined; if (!r.moved && how.land_next) how.land = how.land_next; }
    else if (how.film && has('film') && !s.recording) await go('film', { eclipse: 1, start_minutes_before: 20, stop_minutes_after: 20 }); else if (has('send_film')) await go('send_film', { claim: s.recording.shows.split(' ')[0] });
    else if (landed && !how.film && has('melt') && s.hole && s.hole.probe !== 'ocean' && !how.shallow) await go('melt', { days: 60, power: 'normal' });
    else if (has('report') && s.unsent_results) await go('report', { evidence: 'none', message: 'what this craft found' }); else await go('finish', { reason: 'done' });
  }
  notes.end = v; return notes;
}
module.exports = { pilot };
