'use strict';
// Space at Scale: the frame that shows what a live mission may touch, and the one list of things that wait for Human0.
// Draws what mission-integrate.js returns; holds no rules of its own. app/mission-view.js owns where the frame sits.
//   SAS_SCW_VIEW.setup(sites, sys)       the landing-site switches for the setup form (HTML)
//   SAS_SCW_VIEW.forbidden(root)         what those switches take away: { read, write }
//   SAS_SCW_VIEW.setupMining(bodies)     the same switches for the asteroids of a mining mission (HTML)
//   SAS_SCW_VIEW.wireMining(root)        its "all asteroids" switch
//   SAS_SCW_VIEW.forbiddenMining(root)   what they take away: { keep_off, keep_out }
//   SAS_SCW_VIEW.lists(p, nameOf)        the frame's contents for a finished plan's lists, mission.permissions (HTML)
//   SAS_SCW_VIEW.panel(M, busy)          the frame's contents during a flight (HTML)
//   SAS_SCW_VIEW.wire(root, M, o)        its buttons. o: { ask(prompt, {signal, kind}), changed() }
(function (host) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const li = (cls, head, why) => '<li class="' + cls + '">' + esc(head) + (why ? '<span class="why">' + esc(why) + '</span>' : '') + '</li>';
  function setup(sites) {
    return '<fieldset class="scw"><legend>What the craft may do at each site</legend>' + sites.map((s, i) => '<div class="r"><label for="scw-s' + i + '">' + esc(s) + '</label><select id="scw-s' + i + '" data-scw-site="' + esc(s) + '"><option value="land">Look and land</option><option value="look">Look only</option><option value="none">Off limits</option></select></div>').join('') + '</fieldset>';
  }
  function forbidden(root) { const out = { read: [], write: [] }; root.querySelectorAll('[data-scw-site]').forEach((e) => { if (e.value !== 'land') out.write.push(e.dataset.scwSite); if (e.value === 'none') out.read.push(e.dataset.scwSite); }); return out; }
  const LEVELS = '<option value="mine">Look and mine</option><option value="look">Look, don\'t mine</option><option value="none">Don\'t look at all</option>';
  function setupMining(bodies) {
    const row = (id, name, attr, first) => '<div class="r"><label for="' + id + '">' + esc(name) + '</label><select id="' + id + '" ' + attr + '>' + (first || '') + LEVELS + '</select></div>';
    return '<fieldset class="scw"><legend>What the craft may do at each asteroid</legend>' + row('scw-all', 'All asteroids', 'data-scw-all', '<option value="">Set one by one</option>') + '<div class="many">' + bodies.map((b) => row('scw-b-' + b.toLowerCase().replace(/[^a-z0-9]+/g, '-'), b, 'data-scw-body="' + esc(b) + '"')).join('') + '</div></fieldset>';
  }
  function wireMining(root) {
    const all = root.querySelector('[data-scw-all]'), each = [...root.querySelectorAll('[data-scw-body]')]; if (!all) return;
    all.onchange = () => { if (all.value) each.forEach((e) => { e.value = all.value; }); }; each.forEach((e) => { e.onchange = () => { all.value = ''; }; });
  }
  function forbiddenMining(root) { const out = { keep_off: [], keep_out: [] }; root.querySelectorAll('[data-scw-body]').forEach((e) => { if (e.value === 'look') out.keep_off.push(e.dataset.scwBody); if (e.value === 'none') out.keep_out.push(e.dataset.scwBody); }); return out; }
  function lists(p, nameOf, bodies) {
    const name = (n) => n.startsWith('craft:') ? 'its own craft' : n.startsWith('log:') ? 'its own log' : nameOf(n), show = (w) => p[w].filter((n) => !n.startsWith('skill:')).map(name).join(', '), skills = p.read.filter((n) => n.startsWith('skill:')).map((n) => n.slice(6).replace(/-/g, ' '));
    const has = (w, b) => p[w].some((n) => nameOf(n) === b), look = bodies.filter((b) => has('read', b) && !has('write', b)), out = bodies.filter((b) => !has('read', b));
    return '<h3>What you took away</h3><ol>' + (look.length ? li('no', 'Look, don\'t mine', look.join(', ')) : '') + (out.length ? li('no', 'Don\'t look at all', out.join(', ')) : '') + (look.length || out.length ? '' : li('', 'Nothing')) + '</ol>'
      + '<h3>This mission\'s SCW: ' + esc(p.state) + '</h3><ol>' + li('ok', 'May look at', show('read')) + li('ok', 'May change', show('write')) + li('ok', 'May travel into', show('enter')) + (skills.length ? li('ok', 'May use these Context Plane skills', skills.join(', ')) : '') + li('ok', 'Limits', 'Within ' + p.limits.radius_au + ' AU of the Sun, ' + p.limits.dv_budget_kms + ' km/s of fuel') + '</ol><small>Every move these lists refused is in the Log tab, with its reason.</small>';
  }
  function panel(M, busy) {
    const v = M.scw.view(), name = (n) => n.startsWith('craft:') ? 'its own craft' : n.startsWith('log:') ? 'its own log' : n === 'queue:topic-packs' ? 'the list of drafted topics' : M.scw.label(n), nodes = (w) => v[w].filter((n) => !n.startsWith('skill:')).map(name).join(', '), skills = v.read.filter((n) => n.startsWith('skill:')).map((n) => n.slice(6)), label = (id) => { const k = M.skills.concat(M.replanner.records.flatMap((r) => r.skills)).find((x) => x.id === id); return k ? k.label : id; };
    const no = M.scw.ledger.filter((d) => d.decision === 'refused'), w = M.waiting(), can = w.some((x) => x.kind !== 'needs-draft'), draft = w.find((x) => x.kind === 'needs-draft');
    return '<h3>Waiting for you</h3><ol>' + (w.length ? w.map((x) => li('', x.objective, x.asks + (x.draft && x.draft.problems.length ? ' Last draft: ' + x.draft.status + '. ' + x.draft.problems[0] : '') + (x.draft && x.draft.notes.length ? ' The checker noted: ' + x.draft.notes.join(' ') : ''))).join('') : li('', 'Nothing')) + '</ol>'
      + (can ? '<button data-scw="approve" style="width:100%">Approve ' + (w.filter((x) => x.kind !== 'needs-draft').length > 1 ? 'all' : 'it') + '</button>' : '') + (draft ? '<button data-scw="draft" style="width:100%;margin-top:6px"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Drafting...' : 'Have Claude draft that topic (2 to 4 calls)') + '</button>' : '')
      + '<h3>This mission\'s SCW: ' + esc(v.state) + '</h3><ol>' + li('ok', 'May look at', nodes('read')) + li('ok', 'May change', nodes('write')) + li('ok', 'May travel into', nodes('enter')) + li('ok', 'May use these Context Plane skills', skills.map(label).join(', ')) + li('ok', 'Limits', 'Within ' + v.limits.radius_au + ' AU of the Sun, ' + v.limits.dv_budget_kms + ' km/s of fuel') + '</ol>'
      + '<h3>Refused by the SCW</h3><ol>' + (no.length ? no.slice(-8).reverse().map((d) => li('no', d.rule, d.reason)).join('') : li('', 'None')) + '</ol>';
  }
  function wire(root, M, o) {
    const on = (k, f) => { const b = root.querySelector('[data-scw="' + k + '"]'); if (b) b.onclick = f; };
    on('approve', () => { M.approve('all', 'Human0'); o.changed(false); });
    on('draft', async () => { o.changed(true); try { await M.draft(o.ask, { signal: o.signal, at: new Date().toISOString().slice(0, 10) }); } finally { o.changed(false); } });
  }
  host.SAS_SCW_VIEW = { setup, forbidden, setupMining, wireMining, forbiddenMining, lists, panel, wire };
})(typeof window !== 'undefined' ? window : module.exports);
