// The missions page's way to the Neo4j graph. The page asks the person's own connector (Space-at-Scale-preview, his preview server) for
// everything a mission reads: places, orbits, landing sites, laws and limits, in one read. The server holds the database login; this page
// never sees it and has no place for it.
//
// One source per run, and it never changes by itself. If Neo4j can't answer, read() says what is wrong and how to fix it, and the
// mission stays on the ground. The app's own tables are for the drawing before a run; they never fly a mission on the page.
window.SAS_GRAPH_LINK = (function () {
  'use strict';
  const SERVER = 'Space-at-Scale-preview', TOOL = 'mission_places';
  const stop = (say, fix, more) => ({ ok: false, say, fix, ...more });

  // ---- what went wrong, in words, by the connector's error code ----
  const VIEW = ['This view of the page can\u2019t use your connectors.', 'Open the page on claude.ai or in the Claude app, signed in to your own account.'];
  const ALLOW = ['This page isn\u2019t allowed to use your ' + SERVER + ' connector.', 'Press Try Neo4j again and choose Allow when Claude asks. If Claude doesn\u2019t ask, reload the page first.'];
  const GONE = ['Your ' + SERVER + ' connector isn\u2019t connected.', 'Connect it in claude.ai, under Settings, Connectors. The name has to be exactly ' + SERVER + '.'];
  const OLD = ['Your preview server doesn\u2019t offer what this page needs. It is most likely an older version.', 'Put the new preview server online, then try again.'];
  const SAY = {
    needs_reauth: ['Your ' + SERVER + ' connector is signed out.', 'Reconnect it in claude.ai, under Settings, Connectors.'], server_not_connected: GONE, server_not_found: GONE,
    selection_required: ['You have more than one connector called ' + SERVER + '.', 'Choose one when Claude asks, or remove the extra one, then try again.'],
    approval_required: ALLOW, consent_required: ALLOW, not_in_manifest: ALLOW, blocked_by_policy: OLD,
    not_granted: VIEW, capability_disabled: VIEW, capability_removed: VIEW, held_export: VIEW, user_changed: ['Another account is signed in now.', 'Reload the page.'],
    server_unavailable: ['Your preview server didn\u2019t answer.', 'Wait a minute, then try again.'], rate_limited: ['Claude is holding back calls to your preview server for a moment.', 'Wait a minute, then try again.'],
    cancelled: ['You stopped the read.', ''],
  };
  const OTHER = ['Your preview server didn\u2019t give an answer this page can use.', 'Try again. If it keeps happening, put the newest preview server online and reload the page.'];
  function told(e) { // a tool's own refusal carries the server's words, which already say how to fix it
    if (e && e.code === 'tool_error') { const c = e.result && Array.isArray(e.result.content) ? e.result.content.find((x) => x && x.type === 'text') : null, t = String((c && c.text) || e.message || '').trim().slice(0, 700); if (/unknown tool|tool .{0,60}(not found|not offered)/i.test(t)) return stop(...OLD, { code: 'old-server' }); return t ? stop(t, '', { code: 'graph' }) : stop(...OTHER, { code: 'graph' }); }
    const code = (e && e.code) || 'unknown'; return stop(...(SAY[code] || OTHER), { code });
  }

  // ---- is the answer whole? The server has checked it against its own copy of the app; this checks it against the copy on this page ----
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  // Where the page holds a number, the answer needs one; where it holds a list, one as long. Returns the first thing that is wrong.
  function lacks(own, got, at) {
    if (num(own)) return num(got) ? null : at; if (own === null || own === undefined) return got === null || got === undefined || num(got) ? null : at;
    if (Array.isArray(own)) { if (!Array.isArray(got) || got.length !== own.length) return at; for (let i = 0; i < own.length; i++) { const w = lacks(own[i], got[i], at); if (w) return w; } return null; }
    if (typeof own === 'object') { if (!got || typeof got !== 'object' || Array.isArray(got)) return at; for (const k in own) { const w = lacks(own[k], got[k], at + ', ' + k); if (w) return w; } return null; }
    return typeof got === typeof own ? null : at;
  }
  const by = (rows) => new Map((Array.isArray(rows) ? rows : []).filter(Array.isArray).map((r) => [r[0], r]));
  function faults(own, T, shape, p) {
    if (!p || p.answered_by !== 'neo4j' || !T || typeof T !== 'object') return ['the answer did not come from Neo4j']; if (p.shape !== shape) return ['the page and the server are from different versions'];
    const bad = [], unused = (p.read_from || {}).on_the_graph_but_not_used, left = Array.isArray(unused) ? unused.map(String) : [], add = (w) => { if (w) bad.push(w); }, row = (o, g, n) => add(g ? lacks(o.slice(1), g.slice(1, o.length), n) || (g.length < o.length ? n : null) : n);
    ['PL', 'KB'].forEach((k) => { const g = by(T[k]); own[k].forEach((r) => row(r, g.get(r[0]), r[0])); });
    for (const p_ in own.MO) { const g = by((T.MO || {})[p_]); own.MO[p_].forEach((r) => row(r, g.get(r[0]), r[0])); }
    ['PLL', 'KBSETS', 'MOE', 'GMP', 'TILT', 'POLE'].forEach((k) => { for (const n in own[k]) add(lacks(own[k][n], (T[k] || {})[n], n)); }); add(lacks(own.HALLEY_T, T.HALLEY_T, 'the returns of Halley\u2019s Comet')); if (!(num(T.reach_au) && T.reach_au > 0)) bad.push('how far the solar system reaches');
    own.PL.concat(own.KB).forEach((r) => { const g = by(T.PL).get(r[0]) || by(T.KB).get(r[0]), size = own.PL.includes(r) ? 4 : 9; if (g && !(g[size] > 0)) bad.push('the size of ' + r[0]); });
    for (const m in own.systems) { const o = own.systems[m], g = (T.systems || {})[m]; if (!g || g.planet !== o.planet || g.ocean !== o.ocean || !(g.gm > 0) || !(g.r_km > 0) || !Array.isArray(g.sites)) { bad.push(m); continue; } o.sites.forEach((s) => { if (!g.sites.some((x) => x && x.name === s.name) && !left.some((t) => t.startsWith('nothing at ' + s.name + ' on ' + m + ':'))) bad.push('the landing site ' + s.name); }); g.sites.forEach((s) => { if (!s || typeof s.name !== 'string' || !o.sites.some((x) => x.name === s.name) || typeof s.note !== 'string' || ((s.lat_deg !== undefined || s.lon_west_deg !== undefined) && !(num(s.lat_deg) && num(s.lon_west_deg)))) bad.push('a landing site on ' + m); }); }
    for (const c in own.laws) { const g = (T.laws || {})[c]; if (!g || typeof g.name !== 'string' || !g.at || typeof g.at !== 'object') { bad.push('law ' + c); continue; } for (const id in own.laws[c].at) if (!g.at[id] || typeof g.at[id].applies !== 'boolean') bad.push('law ' + c + ' at ' + id); }
    return [...new Set(bad)];
  }

  // ---- ask ----
  // mcp: a promise of the page's connector access (null when this view has none). own, shape: what the page itself holds. signal stops it.
  async function read({ mcp, own, shape, signal, tasks, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    const stopped = new Promise((r) => { if (signal) { if (signal.aborted) r('stop'); else signal.addEventListener('abort', () => r('stop'), { once: true }); } });
    let api; try { api = await Promise.race([mcp, stopped]); } catch (e) { api = null; } if (api === 'stop') return told({ code: 'cancelled' }); if (!api || typeof api.callTool !== 'function') return stop(...VIEW, { code: 'no-connectors' });
    for (let turn = 0; ; turn++) {
      let r; try { r = await Promise.race([api.callTool(SERVER, TOOL, tasks ? { tasks } : {}, { cache: false, signal }), stopped]); } // never a saved answer: a mission flies on what the graph holds now
      catch (e) { if (turn === 0 && e && e.retryable === true && !(signal && signal.aborted)) { if (await Promise.race([wait(Math.min(10000, num(e.retryAfterMs) ? e.retryAfterMs : 400 + Math.random() * 800)), stopped]) === 'stop') return told({ code: 'cancelled' }); continue; } return told(e); }
      if (r === 'stop') return told({ code: 'cancelled' }); if (r && r.isError) return told({ code: 'tool_error', result: r }); let p = r && r.payload; if (p === undefined && r && Array.isArray(r.content)) p = (r.content.find((x) => x && x.type === 'text') || {}).text; if (typeof p === 'string') try { p = JSON.parse(p); } catch (e) { p = null; } if (!p || typeof p !== 'object' || !p.tables) return stop(...OTHER, { code: 'mismatch' });
      const T = p && p.tables, bad = faults(own, T, shape, p); if (bad.length) return stop('Neo4j\u2019s answer doesn\u2019t match this page: ' + bad.slice(0, 3).join('; ') + (bad.length > 3 ? '; and ' + (bad.length - 3) + ' more' : '') + '.', 'Load the graph, the preview server and this page from the same version, then try again.', { code: 'mismatch' });
      const how = p.know_how; if (tasks && !(how && how.live && how.skills && typeof how.label === 'string' && tasks.every((t) => how.live[t] && Array.isArray(how.live[t].paths)))) return stop('The Context Server\u2019s answer is missing for a step.', 'Put the newest preview server online, then try again.', { code: 'mismatch' });
      const mine = new Set(own.PL.concat(own.KB, ...Object.values(own.MO)).map((x) => x[0])), extra = T.PL.concat(T.KB, ...Object.values(T.MO)).map((x) => String(x && x[0])).filter((n) => !mine.has(n)), rf = p.read_from || {}, when = Date.parse(p.read_at);
      return { ok: true, tables: T, at: num(when) ? when : Date.now(), read_from: rf, know_how: tasks ? how : null, unused: (Array.isArray(rf.on_the_graph_but_not_used) ? rf.on_the_graph_but_not_used.map(String) : []).concat(extra.map((n) => n + ' (not on this page, so it is not drawn or flown to)')) };
    }
  }

  // ---- put a set of numbers in force on the whole page: the drawing, the clock and the mission read the same tables ----
  // Rows are changed in place, by name, because the app's bodies hold on to them. The page keeps its own order, names and colors.
  const copy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  function put(app, T) {
    const rows = (own, from, keep) => { const g = by(from); own.forEach((r) => { const n = g.get(r[0]); for (let i = 1; i < r.length; i++) if (!keep.includes(i)) r[i] = copy(n[i]); }); };
    rows(app.PL, T.PL, [3]); rows(app.KB, T.KB, [8, 10]); for (const p in app.MO) rows(app.MO[p], T.MO[p], []);
    ['PLL', 'KBSETS', 'MOE', 'GMP', 'TILT', 'POLE'].forEach((k) => { for (const n in app[k]) app[k][n] = copy(T[k][n]); }); app.HALLEY_T.splice(0, app.HALLEY_T.length, ...T.HALLEY_T);
  }
  const TABLES = ['PL', 'PLL', 'KB', 'KBSETS', 'HALLEY_T', 'MO', 'MOE', 'GMP', 'TILT', 'POLE'], take = (app) => Object.fromEntries(TABLES.map((k) => [k, copy(app[k])]));
  return { SERVER, TOOL, read, put, take, faults };
})();
