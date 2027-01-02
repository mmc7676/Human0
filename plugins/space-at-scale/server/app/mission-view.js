// Space-at-Scale missions on the solar system graph. The craft is a body of the app's own solar system, like Voyager or
// Juno: one node on the one graph (space-graph.js), drawn, labeled, clickable and listed whether the mission panel is open
// or closed, before, during and after a flight. There is one Europa, the one orbiting Jupiter; the ice view hangs off it
// in a frame of its own and never takes the solar system's place. Everything reads one clock (jd) and one flight.
//
// The mission comes from the engine files (mission-loop.js, life-mission.js, mission-agent.js, live-mission.js);
// mission-flight.js says where the craft is on any date; frames.js moves the frames; this file is the panel, the drawing
// and the camera. Nothing runs until the person presses Run.
//
// True to scale: planet and moon positions, sizes, dates, the region edge, the transfer path, where one body's gravity
// takes over from another's. Not to scale, and said so on screen: the craft (enlarged), its loops around Jupiter and the
// height and speed of its orbit at the moon, the surface patterns, and the probe and lander in the ice view.
(function () {
  'use strict';
  const ENG = window.SAS_MISSION_ENGINE; if (!ENG) return;
  const CORE = { PL, KB, MO, TILT, GMP, AUKM, moonRel, moonPlane, moonAngle, lagrange1D, bodyAt, plPos, kbPos, planTrip, parseTask, findMiningTargets, planMission };
  const GRAPH = ENG.graph.createSpaceGraph(CORE), PLACE = ENG.flight.createCraftPlacer(CORE, GRAPH), CRAFT = 'Mission craft';
  // The numbers a mission flies on. On the missions page they are always the graph's. The app's own are for drawing before a run, and for the
  // copy of the app that has no link to the graph (graph-link.js). One set at a time for the whole page. Everything that
  // flies is built again each time a set goes in, so no part of a mission keeps a number from the other source.
  const GL = window.SAS_GRAPH_LINK, KEEP = window.SAS_FLIGHT_SAVE, FF = ENG.file, APP = { PL, PLL, KB, KBSETS, HALLEY_T, MO, MOE, GMP, TILT, POLE }, OWN = { ...GL.take(APP), ...ENG.memory }, F = ENG.flight, LV = ENG.live_mission, SITES = { ...F.SITE_AT };
  let W3, LW, LOOP, GATE, LAWS, REACH; // mission world, moon world, the loop, the live loop, the law book, how far the solar system reaches (AU)
  // How each step is done: the live Context Server's answers with a Neo4j run, the ones saved in December 2026 with a run from memory.
  const SAVED = { live: { ...ENG.live.live, ...ENG.finds.live }, skills: ENG.finds.skills, label: 'saved answers of the Maxey0 Context Server' };
  function build(T, H = SAVED) {
    LAWS = ENG.tables.lawBook(T.laws); REACH = T.reach_au; const systems = ENG.tables.systemsOf(ENG.life.SYSTEMS, T.systems);
    W3 = ENG.agent.createMissionWorld(CORE, { scw: ENG.scw, laws: LAWS, reach_au: REACH }); LW = ENG.life.createLifeWorld(CORE, { systems, laws: LAWS, reach_au: REACH });
    LOOP = ENG.loop.createMissionLoop({ core: CORE, mining: W3, life: LW, packs: ENG.packs, live: H.live });
    // Live flights use the loop only for its gates (coverage, environment). Its flight step hands over; no mission is computed.
    GATE = ENG.loop.createMissionLoop({ core: CORE, mining: { ...W3, runMission: () => ({ agent: 'not flown' }) }, life: { ...LW, runLifeMission: () => ({ agent: 'Claude, live: one decision at a time' }) }, packs: ENG.packs, live: H.live, live_skills: H.skills });
    Object.assign(F.SITE_AT, SITES); for (const m in systems) for (const n in systems[m].positions) F.SITE_AT[n] = [systems[m].positions[n].lat_deg, systems[m].positions[n].lon_west_deg];
  }
  build(OWN);
  // Puts one set of numbers in force: the tables, what the app has worked out from them, the bodies' sizes, the orbit lines and the graph.
  function use(T, H) {
    GL.put(APP, T); forgetWorkedOut(); LAWSET = null; lawMemo = {}; for (const k in ORBITS) delete ORBITS[k]; PL.forEach((p) => { byName[p[0]].rkm = p[4]; }); KB.forEach((k) => { byName[k[0]].rkm = k[9]; }); Object.values(MO).flat().forEach((m) => { byName[m[0]].rkm = m[3]; });
    PL.map((p) => plEl(p, 2461356)).concat(KB.map((k) => kbEl(k))).forEach((o, i) => { const l = OL[i], pts = []; l.f = (E) => xyz(o.a, o.e, o.i, o.O, o.w, E); for (let k = 0; k <= l.n; k++) pts.push(tv(l.f(-Math.PI + 2 * Math.PI * k / l.n))); l.l.geometry.setFromPoints(pts); });
    const gm = Object.fromEntries(Object.entries(T.systems).map(([m, y]) => [m, y.gm]));
    for (const n of ENG.graph.createSpaceGraph(CORE, { gm }).nodes.values()) { const g_ = GRAPH.get(n.id); ['gm', 'r_km', 'a_km', 'period_d', 'soi_km'].forEach((k) => { if (k in n) g_[k] = n[k]; }); } build(T, H);
  }
  const canLive = !!window.SAS_PAGE, cap = (n) => (window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null)), SAMPLE = canLive ? cap('sample') : null, DBP = canLive ? cap('db') : null, MCP = canLive ? cap('mcp') : null, FILES = canLive ? cap('downloads') : null;
  const posOf = (n, j) => W3.pos(n, j);
  const S = { open: false, tab: 'setup', sheet: true, view: 'auto', cur: 'sun', know: 'god', autoSpd: true, run: null, fl: null, ph: null, phKey: '', ended: false, saved: null, ease: null, rect: null, logKey: '', lastAng: null, drag: false, at: null, px: null, track: null, O: [0, 0, 0], src: null, asking: null };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
  const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const narrow = () => innerWidth <= 760 || innerHeight <= 500; // a phone, upright or on its side
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- panel ----------
  const css = document.createElement('style');
  css.textContent = `
#msn-cv{position:absolute;left:0;top:0;pointer-events:none;z-index:3}#msn{position:absolute;inset:0;z-index:5;pointer-events:none}#msn>.fr{pointer-events:auto}
#wrap.msn .sas-bar,#wrap.msn #taskout,#wrap.msn.nar #fsp{display:none!important}
#wrap.msn.nar{position:fixed!important;inset:0!important;width:100%!important;height:100vh!important;height:100dvh!important;border-radius:0!important;z-index:9000}
html.msn-lock,html.msn-lock body{overflow:hidden}
#msn{--acc:#ffb27a;--no:#ff9d98;--ok:#7fd8b5;font-size:15px;line-height:1.45}
#msn .fr-b button,#msn select,#msn input,#msn textarea{font-size:15px;min-height:40px;height:auto;border:1px solid var(--border-strong);background:#2b2a27;color:#f4f2ec;border-radius:9px;padding:5px 12px}
#msn .fr-b button{cursor:pointer}#msn .fr-b button:hover{background:#37352f}#msn button.go{background:var(--acc);border-color:var(--acc);color:#261204;font-weight:600}
#msn .fr-b button:focus-visible,#msn select:focus-visible,#msn input:focus-visible,#msn textarea:focus-visible,#msnb:focus-visible{outline:2px solid #fff;outline-offset:1px}
#msn-tabs{position:sticky;top:-8px;z-index:1;display:flex;gap:6px;margin:-8px -12px 4px;padding:8px 12px;background:#1b1a18}#msn-tabs button{flex:1;padding:4px 6px}
#msn-time .r{display:flex;gap:8px;align-items:center}#msn-time{display:flex;flex-wrap:wrap;gap:8px}#msn-time>.r{flex:1 1 300px;min-width:0}#msn-time>.r[hidden]{display:none}#msn .seg button{white-space:nowrap}#msn-time .seg{flex-wrap:wrap}#msn-time select{flex:1;min-width:0}#msn-sub{flex:1 0 100%;color:#c9c6bc;font-size:13px}#msn-src{flex:1 0 100%;font-size:13px;color:var(--ok)}#msn-src.mem{color:var(--acc)}#msn-src[hidden]{display:none}#msn-srcbox small{display:block;margin:6px 0 10px}#msn-msg .r{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#msn-msg .r button{flex:1}
#msn .fr-h button[data-act=more]{display:none}.phone #msn .fr-h button[data-act=more]{display:block}.phone #msn-time.lite>.r.x{display:none}
#msn-t{flex:1;min-width:0;padding:0!important;accent-color:#ffb27a;border:0!important;background:transparent!important}
#msn h3{font-size:16px;font-weight:600;margin:14px 0 6px}#msn label{display:block;color:#d8d5cb;font-size:14px;margin:8px 0 3px}
#msn #msn-side input:not([type=checkbox]):not([type=range]),#msn-body select,#msn textarea{width:100%;font-size:16px}#msn textarea{display:block;font-family:inherit;line-height:1.4;resize:none}
#msn .g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 10px}
#msn .ck{display:flex;align-items:center;gap:10px;min-height:44px;margin:0;color:#f4f2ec}#msn .ck input{width:22px;height:22px;min-height:0;flex:none;accent-color:#ffb27a}
#msn .seg{display:flex;gap:6px}#msn .seg button{flex:1;padding:5px 6px}
#msn ol{margin:0;padding-left:22px}#msn li{margin:5px 0}#msn .no{color:var(--no)}#msn .ok{color:var(--ok)}#msn .why{display:block;color:#c9c6bc;font-size:13px}
#msn .score{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#msn .score div{background:#2b2a27;border-radius:9px;padding:8px 10px}#msn .score b{display:block;font-weight:600;font-size:19px;line-height:1.2}#msn .score span{font-size:13px;color:#c9c6bc}
#msn-msg{margin-top:10px}#msn-msg:empty{display:none}#msn-msg .box{border:1px solid var(--no);border-radius:10px;padding:9px 12px}
#msn-due p{margin:0 0 8px}#msn-due small{display:block;margin-top:8px}#msn-keep .box{border:1px solid var(--border-strong);border-radius:10px;padding:10px 12px}#msn code{display:block;background:#2b2a27;border-radius:8px;padding:8px 10px;margin:6px 0;font-size:14px;overflow-wrap:anywhere;user-select:all}
#msn details{margin-top:8px}#msn summary{cursor:pointer;min-height:44px;display:flex;align-items:center;color:#f4f2ec}#msn summary::before{content:"\\25B8";margin-right:8px}#msn details[open] summary::before{content:"\\25BE"}
#wrap.phone [data-frame=map] .fr-t,#wrap.phone [data-frame=ice] .fr-t{font-size:13px}#wrap.phone [data-frame=map] .fr-h button,#wrap.phone [data-frame=ice] .fr-h button{width:34px}
#msn fieldset.scw{border:1px solid var(--border-strong);border-radius:10px;margin:12px 0 0;padding:4px 12px 10px}#msn fieldset.scw legend{padding:0 4px;color:#d8d5cb;font-size:14px}#msn fieldset.scw .r{display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:10px;align-items:center;margin-top:6px}#msn fieldset.scw label{margin:0}#msn fieldset.scw .many{max-height:250px;overflow-y:auto;border-top:1px solid var(--border-strong);margin-top:10px;padding-right:4px}
#msn small{font-size:13px;color:#c9c6bc}
#msn-decb .by{display:block;font-size:13px;color:var(--acc)}#msn-decb b{display:block;font-weight:600;font-size:16px;line-height:1.3}#msn-decb p{margin:3px 0 0;font-size:14px;line-height:1.4}#msn-decb p.saw{color:#c9c6bc;font-size:13px}
#msn-dec .r{position:sticky;bottom:-12px;display:flex;gap:8px;margin:8px -12px -12px;padding:8px 12px 12px;background:#1b1a18}#msn-dec .r[hidden]{display:none}#msn-dec input{flex:1;min-width:0}
#msn [aria-pressed=true]{border-color:var(--acc);color:var(--acc)}#msn-who small{display:block;margin-top:6px}
#msn .fr #tip{position:static;width:auto;max-width:none;max-height:none;border:0;background:none;padding:0;margin:0}
#msn-chain{list-style:none;padding:0!important}#msn-chain li{display:flex;gap:10px;align-items:center;margin:0}#msn-chain button{flex:none;min-width:0;text-align:left}#msn-chain .on button{border-color:var(--acc);color:var(--acc)}#msn-chain span{color:#c9c6bc;font-size:13px;min-width:0}
#wrap.msn #note{bottom:auto;top:50%;left:50%;transform:translateX(-50%);z-index:5}
#msnb{font-weight:600;background:#ffb27a!important;color:#261204!important;border-color:#ffb27a!important}`;
  document.head.appendChild(css);
  const opt = (id, label, opts, val) => '<div><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(([v, t]) => '<option value="' + v + '"' + (v === val ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>';
  const num = (id, label, val, attrs) => '<div><label for="' + id + '">' + label + '</label><input type="number" inputmode="decimal" id="' + id + '" value="' + val + '" ' + attrs + '></div>';
  const D0 = F.DEFAULTS;
  const root = document.createElement('div'); root.id = 'msn'; root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'Mission');
  root.innerHTML = `
<div id="msn-dec"><div id="msn-decb" aria-live="polite"></div><div class="r"><input type="text" id="msn-say" maxlength="300" autocomplete="off" placeholder="Tell Claude something" aria-label="Tell Claude something"><button id="msn-tell">Tell</button><button id="msn-halt2">Halt</button></div></div>
<div id="msn-side"><div id="msn-tabs" role="tablist"><button role="tab" data-tab="setup">Mission</button><button role="tab" data-tab="flight">Log</button><button role="tab" data-tab="graph">Graph</button><button role="tab" data-tab="loop">Loop</button></div>
 <div id="msn-body">
  <div data-pane="setup">
   <div id="msn-who"${canLive ? '' : ' hidden'}><label id="msn-wl">Who flies it</label><div class="seg" role="group" aria-labelledby="msn-wl"><button id="msn-live" aria-pressed="false">Claude, live</button><button id="msn-play0" aria-pressed="true">Fixed rules</button></div><small id="msn-whot"></small></div>
   <div id="msn-goalbox"><label for="msn-goal">Mission instructions</label><textarea id="msn-goal" rows="2" maxlength="300" autocomplete="off">${esc(D0.goal)}</textarea></div>
   <div id="msn-wpbox" hidden><label for="msn-wp">Waypoints (bodies or Lagrange points, comma separated)</label><input type="text" id="msn-wp" value="${esc(D0.wp)}" autocomplete="off"></div>
   <div id="msn-approve"><label class="ck"><input type="checkbox" id="msn-apLife"> Approve the Search for Life pack</label>
   <label class="ck"><input type="checkbox" id="msn-apOps"> Approve the Space Mission Operations pack</label></div>
   <div id="msn-srcbox"${canLive ? '' : ' hidden'}><small>Every mission reads its places, orbits and laws from your Neo4j graph when you start it. If the graph or the Context Server can\u2019t answer, nothing flies and the page says why.</small></div>
   <button class="go" id="msn-run" style="width:100%">Run the mission</button><div id="msn-msg" role="status"></div>
   <details id="msn-set"><summary>Settings</summary>
    <div class="g">${num('msn-rad', 'Region radius (AU)', D0.rad, 'min="1" max="100" step="0.5"')}${num('msn-dv', 'Fuel (delta-v, km/s)', D0.dv, 'min="5" max="200"')}
    ${num('msn-seed', 'World seed', D0.seed, 'min="0"')}<div hidden><label for="msn-lseed">World number</label><input type="text" id="msn-lseed" autocomplete="off" maxlength="20" placeholder="new world each flight"></div>${num('msn-halt', 'Human halt at day', '', 'min="0" placeholder="none"')}
    ${opt('msn-site', 'Launch from', [['Earth', 'Earth'], ['Moon', 'Moon'], ['SEL1', 'Sun-Earth L1'], ['SEL2', 'Sun-Earth L2']], 'Earth')}${opt('msn-nir', 'Spectrometer', [['1', 'Near-infrared'], ['0', 'Visible camera only']], '1')}
    ${opt('msn-ster', 'Sterilized craft', [['1', 'Yes'], ['0', 'No']], '1')}${opt('msn-radar', 'Ice radar', [['1', 'On board'], ['0', 'None']], '1')}
    ${num('msn-kw', 'Probe heat (kW)', D0.kw, 'min="1" max="1000"')}${num('msn-teth', 'Tether (km)', D0.teth, 'min="1" max="200"')}</div>
    ${opt('msn-kind', 'Fly by', [['auto', 'Mission instructions'], ['script', 'Waypoints in order']], 'auto')}
    <div id="msn-scwset"></div><div id="msn-mineset"></div>
    <label class="ck"><input type="checkbox" id="msn-override"> Override the coverage gate</label></details>
  </div>
  <div data-pane="flight" hidden><div id="msn-wait" hidden><h3>In flight</h3><small>The result shows here when the flight ends.</small><button id="msn-reveal" style="width:100%;margin-top:8px">Show the result now</button></div><div id="msn-res"><h3 id="msn-sh">No mission yet</h3><div class="score" id="msn-score"></div><div id="msn-keep" hidden></div></div><details id="msn-past"${canLive ? '' : ' hidden'}><summary>Saved flights</summary><ol id="msn-runs"></ol></details><h3>Who answered</h3><ol id="msn-who2"></ol><h3 id="msn-lh">Steps, by fixed rules</h3><ol id="msn-log"></ol><h3>Refused moves</h3><ol id="msn-ref"></ol><h3>What is real and what is simulated</h3><small id="msn-asm"></small><div id="msn-rec" hidden><h3>Flight record</h3><button id="msn-copy" style="width:100%">Copy this flight's record</button><small id="msn-saved"></small></div></div>
  <div data-pane="graph" hidden><h3>Where the craft is</h3><div id="msn-gnow"></div><small>One solar system, one Europa. The craft is a node on that graph, so it is also in everything the solar system is in. Tap a place to look at it.</small><ol id="msn-chain"></ol><h3>Parent changes</h3><ol id="msn-moves"></ol><h3>The way from here</h3><select id="msn-gto" aria-label="Destination"></select><p id="msn-groute" style="margin:8px 0 0"></p></div>
  <div data-pane="loop" hidden><h3>Mission loop</h3><ol id="msn-loop"></ol><h3>Coverage by step</h3><ol id="msn-cov"></ol><small id="msn-covnote"></small><h3>What Space at Scale knows</h3><ol id="msn-env"></ol><h3>Write-back requests</h3><ol id="msn-wb"></ol></div>
 </div></div>
<div id="msn-perm"></div>
<div id="msn-due" role="status"></div>
<div id="msn-time"><span id="msn-src" hidden></span><span id="msn-sub">Nothing flies until you start it.</span>
 <div class="r"><button id="msn-play">Play</button><input type="range" id="msn-t" min="0" max="1000" value="0" aria-label="Mission time"><button id="msn-det" aria-expanded="true">Panel</button></div>
 <div class="r x"><select id="msn-cam" aria-label="Camera"></select><select id="msn-spd" aria-label="Speed"><option value="auto">Speed: automatic</option><option value="3600">1 hour per second</option><option value="86400">1 day per second</option><option value="432000">5 days per second</option><option value="864000">10 days per second</option><option value="2592000">30 days per second</option></select></div>
 <div class="r seg x" role="group" aria-label="What you see"><button id="msn-own" aria-pressed="false" hidden>Claude's view</button><button id="msn-god" aria-pressed="true">God view</button><button id="msn-earth" aria-pressed="false">Earth view</button><button id="msn-permb" hidden>Permissions</button><button id="msn-reset">Reset frames</button></div>
 <div class="r"><button id="msn-back" style="flex:1" hidden>Back to the solar system</button></div>
</div>`;
  wrap.appendChild(root);
  const cv = document.createElement('canvas'); cv.id = 'msn-cv'; cv.setAttribute('aria-hidden', 'true'); wrap.insertBefore(cv, root); const mainG = cv.getContext('2d'); let g = mainG;
  const q = (id) => document.getElementById('msn-' + id);
  // ---------- frames ----------
  const area = () => ({ W: wrap.clientWidth, H: wrap.clientHeight, phone: narrow(), low: FR && FR.get('time') && FR.get('time').shown() && FR.get('time').box ? FR.get('time').box[3] + 12 : 12 }); let FR = null;
  FR = window.SAS_FRAMES.create(root, { key: 'sas-mission-frames-1', area, changed: () => { if (S.open) refit(); } });
  const inset = (el) => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); el.appendChild(c); return { cv: c, g: c.getContext('2d') }; };
  FR.add({ id: 'time', name: 'Mission clock', content: q('time'), min: [230, 80], tiny: 330, extra: [['more', 'More', () => lite(!S.lite)], ['x', 'Close', () => closePanel()]], place: (A) => ({ x: 10, bottom: A.phone ? 6 : 10, w: A.phone ? A.W - 12 : A.W - 20, max: A.H * 0.6 }) });
  FR.add({ id: 'map', name: 'Solar system', min: [130, 120], flush: true, place: (A) => (A.phone ? { x: 6, bottom: A.low, w: Math.min(190, A.W * 0.44), h: Math.min(170, A.H * 0.24) } : { x: 10, bottom: A.low + 4, w: 250, h: Math.min(230, A.H * 0.36) }) });
  FR.add({ id: 'ice', name: 'Inside the ice', min: [150, 150], flush: true, place: (A) => (A.phone ? { right: 6, bottom: A.low, w: Math.min(220, A.W * 0.52), h: Math.min(230, A.H * 0.32) } : S.sheet && FR.get('side').state !== 'shrunk' ? { x: 268, bottom: A.low + 4, w: 250, h: Math.min(230, A.H * 0.36) } : { right: 10, y: 56, w: Math.min(330, A.W * 0.3), h: Math.min(360, A.H - A.low - 70) }) }); // beside the map while the panel has the right side
  FR.add({ id: 'dec', name: 'Claude\u2019s steps', content: q('dec'), min: [230, 120], place: (A) => (A.phone ? { x: 6, y: 6, w: A.W - 12, max: A.H * 0.36 } : { x: 10, y: 10, w: Math.min(390, A.W * 0.36), max: A.H * 0.46 }) });
  FR.add({ id: 'side', name: 'Mission panel', content: q('side'), min: [240, 160], forget: true, place: (A) => (A.phone ? { x: 6, bottom: A.low, w: A.W - 12, h: Math.min(A.H * 0.68, A.H - A.low - 60) } : { right: 10, y: 10, w: 370, h: A.H - A.low - 16 }), onstate: (st) => { S.sheet = st !== 'shrunk'; if (narrow() && st === 'shrunk') FR.get('side').show(false); detail(); if (S.open) layout(); } });
  FR.add({ id: 'perm', name: 'Permissions', content: q('perm'), min: [230, 140], tiny: 280, state: 'shrunk', forget: true, place: (A) => (A.phone ? { x: 6, y: 56, w: A.W - 12, h: Math.min(A.H * 0.56, A.H - A.low - 70) } : { right: 250, y: 10, w: 340, h: Math.min(A.H * 0.6, A.H - A.low - 16) }), onstate: (st) => { if (st !== 'shrunk') S.perm = true; }, onclose: () => showPerm(false) });
  FR.add({ id: 'tip', name: 'Details', min: [220, 120], place: (A) => (A.phone ? { x: 6, y: 6, w: A.W - 12, max: A.H * 0.4 } : { right: FR.get('ice').shown() ? 350 : 10, bottom: A.low + 4, w: 330, max: A.H * 0.5 }), onclose: () => { sel = null; tip.style.display = 'none'; FR.get('tip').show(false); } });
  FR.add({ id: 'pill', name: CRAFT, bare: true, min: [200, 36], extra: [['pp', 'Pause', () => q('play').onclick()], ['go', 'Show mission', () => openPanel()]], place: (A) => ({ x: 10, bottom: 10, w: Math.min(520, A.W - 12) }) });
  FR.add({ id: 'due', name: 'Save your flight', content: q('due'), min: [240, 120], forget: true, onclose: () => putAway(), place: (A) => { const w = Math.min(380, A.W - 12); return A.phone || !S.open ? { x: (A.W - w) / 2, bottom: S.open ? A.low : 60, w, max: A.H * 0.6 } : { x: Math.max(10, Math.min((A.W - w) / 2, A.W - 390 - w)), y: 10, w, max: A.H * 0.6 }; } });
  // On a phone the clock starts with only the date, Play and the slider; More brings the rest.
  const lite = (on) => { S.lite = on; q('time').classList.toggle('lite', on); FR.get('time').btn.more.textContent = on ? 'More' : 'Less'; if (S.open) { FR.arrange(); refit(); } }; lite(true);
  const MAPV = inset(FR.get('map').body), ICEV = inset(FR.get('ice').body);
  [['5 days/s', 432000], ['10 days/s', 864000], ['60 days/s', 5184000], ['120 days/s', 10368000]].forEach(([t, v]) => { if (![...spd.options].some((o) => +o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = t; spd.insertBefore(o, [...spd.options].find((x) => +x.value > v)); } });

  const others = () => lb.on || gx.on || psiOn || exOn, live = () => S.open && !others();
  function cams() {
    const f = S.fl, L = [['auto', 'Camera: automatic'], ['sun', 'Whole region'], ['craft', 'Follow the craft']];
    if (!f || f.life) { L.push(['planet', (f ? f.planet : 'Jupiter') + ' and its moons'], ['moon', (f ? f.moon : 'Europa') + ' up close']); }
    q('cam').innerHTML = L.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join(''); q('cam').value = S.view;
  }
  function tab(t) { S.tab = t; root.querySelectorAll('[data-tab]').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.tab === t)); b.setAttribute('aria-pressed', String(b.dataset.tab === t)); }); root.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== t; }); q('body').scrollTop = 0; S.logKey = S.gKey = ''; }
  const detail = () => { q('det').setAttribute('aria-expanded', String(S.sheet)); q('det').textContent = S.sheet ? 'Hide panel' : 'Panel'; };
  function sheet(on) { const f = FR.get('side'); S.sheet = on; f.set(on ? (f.state === 'full' ? 'full' : 'open') : 'shrunk', true); f.show(S.open && (on || !narrow())); detail(); layout(); }
  function layout() {
    const nar = narrow(); wrap.classList.toggle('nar', S.open && nar); wrap.classList.toggle('phone', nar); document.documentElement.classList.toggle('msn-lock', S.open && nar);
    const w = wrap.clientWidth, h = wrap.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; S.dpr = dpr; FR.get('time').show(S.open); FR.arrange(); refit();
  }
  // Keep the subject in the middle of the largest part of the view no frame covers, at the size that part allows.
  function refit() {
    const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; if (!S.open) { S.rect = { l: 0, t: 0, r: w, b: h }; return; }
    const was = S.rect && S.fitted ? fitDist(1) : 0, R = FR.free(); S.rect = { l: R[0], t: R[1], r: R[2], b: R[3] }; cam.aspect = w / h; cam.setViewOffset(w, h, w / 2 - (R[0] + R[2]) / 2, h / 2 - (R[1] + R[3]) / 2, w, h); if (was > 0) cam.position.multiplyScalar(fitDist(1) / was); S.fitted = true;
  }
  const homeScale = () => { if (gx.on) exitGX(); if (lb.on) exitLB(); if (psiOn || exOn) { $('uni').value = 'ours'; $('uni').onchange({ target: $('uni') }); } };
  // Which frames belong on screen now. The insets are parts of the one solar system: the map is the same scene from farther
  // out, the ice is what lies under the craft's landing site.
  function frames() {
    const o = S.open, f = S.fl, out = others(), closeUp = S.cur !== 'sun'; FR.get('time').show(o); FR.get('dec').show(o && !!L.pilot); FR.get('map').show(o && !out && !!f && closeUp); FR.get('ice').show(o && !out && !!f && f.life && f.digs.length > 0 && jd >= f.digs[0].t - 1e-6 && !!S.ph && S.ph.dig != null && S.ph.id !== 'orbit');
    FR.get('side').show(o && (S.sheet || !narrow())); FR.get('perm').show(o && !!(L.M || minedLists()) && (S.perm == null ? !narrow() && !(S.sheet && FR.get('side').state !== 'shrunk') : S.perm)); q('permb').hidden = !(L.M || minedLists()); FR.get('tip').show(o && tip.style.display === 'block'); FR.get('pill').show(!o && !!f && !out); FR.get('due').show(dueNow()); q('back').hidden = q('back').parentNode.hidden = !out;
  }
  function openPanel() {
    if (S.open) return; homeScale(); S.open = true; if (fsOn && narrow()) setFS(false);
    S.rect = null; S.fitted = false; S.saved = { labels, mmOn, spd: spd.value };
    if (labels) $('lab').click(); if (mmOn) $('mm').click(); sel = null; tip.style.display = 'none'; tip.classList.remove('docked'); FR.get('tip').body.appendChild(tip);
    wrap.classList.add('msn'); $('msnb').textContent = 'Close mission'; cams(); tab(S.tab); frames(); sheet(S.sheet); requestAnimationFrame(() => { layout(); setCam(S.fl ? S.view : 'auto', true); });
  }
  // Closing puts the frames away. The craft stays on the solar system graph and the flight goes on.
  function closePanel() {
    if (!S.open) return; S.open = false; const s = S.saved; wrap.classList.remove('msn', 'nar'); document.documentElement.classList.remove('msn-lock'); cam.clearViewOffset(); cam.aspect = wrap.clientWidth / (wrap.clientHeight || 560); cam.updateProjectionMatrix();
    S.held = S.fl && (S.cur === 'moon' || S.cur === 'planet') ? center : null; if (!S.held) plain(); if (labels !== s.labels) $('lab').click(); if (mmOn !== s.mmOn) $('mm').click(); if (S.autoSpd && !flying()) spd.value = s.spd; tip.style.display = 'none'; wrap.appendChild(tip); layoutPanels(); $('msnb').textContent = S.fl ? 'Show mission' : 'Fly a mission'; frames(); layout();
  }
  const flying = () => !!S.fl && (S.fl.live ? !L.over : S.fl.legs.length > 0 && !S.ended);

  // ---------- run ----------
  const form = () => { const f = {}; ['kind', 'goal', 'wp', 'site', 'seed', 'rad', 'dv', 'halt', 'nir', 'ster', 'radar', 'kw', 'teth'].forEach((k) => { f[k] = q(k).value; }); ['apLife', 'apOps', 'override'].forEach((k) => { f[k] = q(k).checked; }); if (minable()) Object.assign(f, SAS_SCW_VIEW.forbiddenMining(q('mineset'))); return f; };
  // The asteroid switches show for a mining mission: instructions the loop reads as mining, or waypoints.
  const BODIES = W3.buildRegion({ radius_au: 100 }).bodies.map((b) => b.name).sort(), PLACES = new Map(BODIES.concat(CORE.PL.map((p) => p[0]), 'Moon', ['E', 'J', 'M', 'S', 'V'].flatMap((x) => [1, 2, 3, 4, 5].map((k) => 'S' + x + 'L' + k))).map((n) => [ENG.scw.placeId(n), n]).concat([['SCW6', 'the solar system']]));
  const minable = () => L.mode !== 'live' && (q('kind').value === 'script' || LOOP.decompose(q('goal').value).type === 'mining'), mineForm = () => { q('mineset').hidden = !minable(); };
  const minedLists = () => (!L.M && S.run && S.run.mission && S.run.mission.permissions) || null;
  const li = (cls, head, why) => '<li class="' + cls + '">' + esc(head) + (why ? '<span class="why">' + esc(why) + '</span>' : '') + '</li>';
  // ---------- where the numbers come from ----------
  // Neo4j, always. If it can't answer, nothing flies. Only the copy of the app that has no link to the graph flies on its own tables.
  const clock = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const srcLine = () => (!S.src ? '' : S.src.from === 'neo4j' ? 'Flown on your Neo4j graph, read ' + clock(S.src.at) : 'Flown from the app\u2019s memory, not Neo4j. This copy of the app has no link to the graph.');
  // The record of a run's sources, kept with the saved flight.
  const srcRecord = () => (S.src ? { answered_by: S.src.from, ...(S.src.from === 'neo4j' ? { through: GL.SERVER, read_at: new Date(S.src.at).toISOString(), not_used: S.src.unused, know_how: S.src.how } : { why: 'this copy of the app has no link to the graph' }) } : null);
  function showSource() {
    const b = q('src'), t = S.fl ? srcLine() : ''; b.hidden = !t; b.textContent = t; b.classList.toggle('mem', !!S.src && S.src.from === 'memory'); if (!S.src) { q('who2').innerHTML = li('', 'Run a mission to see this.'); return; }
    const neo = S.src.from === 'neo4j', who = neo ? 'Neo4j' : 'the app\u2019s memory', steps = S.src.read_from && Array.isArray(S.src.read_from.steps) ? S.src.read_from.steps : [], app = steps.find((x) => x && x.answered_by === 'app' && Array.isArray(x.which));
    q('who2').innerHTML = [['Places and what they orbit', who], ['Orbits and positions', who + ', with the app doing the math'], ['Landing sites', who], ['Laws and limits of each move', who], ['How each step is done', S.src.how || SAVED.label]].map(([a, w]) => li(neo && w.startsWith('Neo4j') ? 'ok' : '', a + ': ' + w)).join('') + (app ? li('', 'From the app on every run', app.which.join('; ')) : '') + (S.src.unused && S.src.unused.length ? li('', 'On the graph but not used', S.src.unused.join('; ')) : '') + (S.src.unplaced && S.src.unplaced.length ? li('no', 'Drawn at the app\u2019s own position: ' + S.src.unplaced.join(', '), 'This graph has no position for ' + (S.src.unplaced.length === 1 ? 'it' : 'them') + '. Load the newest package to add ' + (S.src.unplaced.length === 1 ? 'it' : 'them') + '. No decision uses it.') : '');
  }
  // Puts the numbers in and starts the mission.
  function start(src, T, H) {
    wipe(); use(T, H); S.src = src; if (src.from === 'neo4j') src.unplaced = Object.keys(OWN.systems).flatMap((m) => OWN.systems[m].sites.filter((s) => s.lat_deg !== undefined && T.systems[m].sites.some((x) => x.name === s.name && x.lat_deg === undefined)).map((s) => s.name));
    if (src.from === 'neo4j') Object.assign(src, { numbers: FF.numbersOf(T), know: H });
    // If nothing flew, the page goes back to the app's own numbers.
    const out = launch(), settle = () => { if (S.src === src && !S.fl && !S.asking) use(OWN); }; showSource(); if (out && out.then) return out.then((x) => { settle(); return x; }); settle(); return out;
  }
  // Takes the last run off the screen and the graph, so nothing of it can stand under the next run's label.
  function wipe() { stopLive(); setPlay(false); dropAgent(); S.fl = S.run = S.ph = S.src = null; S.logKey = ''; showLoop(null); showSource(); q('msg').innerHTML = ''; q('sh').textContent = 'Not flown'; q('score').innerHTML = q('asm').textContent = ''; q('log').innerHTML = q('ref').innerHTML = li('', 'Run a mission to see this.'); }
  const fromMemory = () => { ask0(); return start({ from: 'memory' }, OWN); };
  const ask0 = () => { if (S.asking) S.asking.abort(); S.asking = null; q('run').disabled = false; };
  // Every question of how: the steps of the goal, and the steps of anything the craft could find on the way.
  const tasksOf = (goal) => { if (q('kind').value === 'script') return null; let p; try { p = LOOP.decompose(goal); } catch (e) { return null; } if (!p || !p.type) return null; const R = ENG.replan; return [...new Set(p.steps.map((s) => s.task).concat(Object.values(R.FINDS).flatMap((f) => f.steps.map((x) => x[1]))))]; };
  async function fromGraph() {
    ask0(); const a = S.asking = new AbortController(); wipe(); use(OWN); cams(); setCam('auto', true); q('run').disabled = true;
    said('Reading places, orbits and laws from Neo4j, and asking the Context Server about each step...<span class="why">If Claude asks whether this page may use ' + esc(GL.SERVER) + ', that is this read.</span><div class="r"><button id="msn-stopr">Stop</button></div>'); q('stopr').onclick = () => a.abort(); frames(); layout();
    const r = await GL.read({ mcp: MCP, own: OWN, shape: ENG.tables.SHAPE, signal: a.signal, tasks: tasksOf(q('goal').value) }); if (S.asking !== a) return null; ask0();
    if (!r.ok) { S.stopped = r; said(boxed('The mission did not start.', (r.say + ' ' + r.fix).trim()) + '<div class="r"><button id="msn-neo2">Try Neo4j again</button></div>'); q('neo2').onclick = run; return null; }
    said(''); try { return await start({ from: 'neo4j', at: r.at, read_from: r.read_from, unused: r.unused, how: r.know_how ? r.know_how.label : 'not asked: this run has no steps to look up' }, r.tables, r.know_how || { live: {}, skills: {}, label: '' }); }
    catch (e) { wipe(); said(boxed('The mission did not start.', 'The page hit an error while it put Neo4j\u2019s numbers in: ' + e.message + ' Reload the page and try again.')); use(OWN); return null; }
  }
  // An eclipse mission asks for a topic's approval and saves on the graph, and only the mission program can do either.
  const isEclipse = () => { try { return q('kind').value !== 'script' && LOOP.decompose(q('goal').value).type === 'film-eclipse'; } catch (e) { return false; } };
  function run() { if (S.asking) return null; if (q('goal').value.length > 300) { wipe(); said(boxed('Nothing launched.', 'The mission instructions are longer than 300 characters. Say it shorter.')); return null; } const odd = ['rad', 'dv', 'kw', 'teth'].find((k) => { const v = q(k).validity; return v.rangeUnderflow || v.rangeOverflow || v.badInput; }); if (odd) { wipe(); said(boxed('Nothing launched.', root.querySelector('label[for=msn-' + odd + ']').textContent + ' has to be from ' + q(odd).min + ' to ' + q(odd).max + '.')); return null; } if (isEclipse()) { wipe(); said(boxed('Nothing launched.', 'Eclipse missions fly in the mission program on your computer, with Claude Code. This page flies to ocean moons and to asteroids.')); return null; } return canLive ? fromGraph() : fromMemory(); }
  function launch() { const out = L.mode === 'live' ? flyLive() : (stopLive(), fly()); permissions(); const m = q('msg'); if (m.firstChild && m.scrollIntoView) m.scrollIntoView({ block: 'nearest' }); frames(); layout(); return out; }
  function fly() {
    let r; q('msg').innerHTML = ''; reveal(true);
    try { r = F.runForm({ loop: LOOP, mining: W3, context: ENG.context.context, sources: { places: S.src.from, ...(S.src.from === 'neo4j' ? { coverage: S.src.how } : {}) } }, form()); } catch (e) { S.run = S.fl = null; showLoop(null); q('msg').innerHTML = '<div class="box no">' + esc(e.message) + '</div>'; q('sh').textContent = 'Not flown'; q('score').innerHTML = q('log').innerHTML = q('ref').innerHTML = q('asm').textContent = ''; setCam('auto', true); return null; }
    S.run = r; showLoop(r.loop); S.logKey = '';
    if (!r.mission) {
      S.fl = null; S.ph = null; const gate = r.loop.gate; q('msg').innerHTML = '<div class="box"><b class="no">The gate is closed. Nothing launched.</b><span class="why">' + esc(gate.reason) + '</span></div>';
      q('sh').textContent = 'Not flown'; q('score').innerHTML = '<div style="grid-column:1/-1"><b>Gate closed</b><span>' + esc(gate.reason) + '</span></div>'; q('log').innerHTML = li('', 'The agent did not launch.'); q('ref').innerHTML = li('no', gate.rule, gate.reason); q('asm').textContent = ''; cams(); setCam('auto', true); return r;
    }
    homeScale(); $('sz').value = '1'; mult = 1; if (dir < 0) $('rev').click();
    S.fl = F.createFlight(r.mission, { pos: posOf, core: CORE }); S.ph = null; S.phKey = ''; S.ended = false; S.autoSpd = true; q('spd').value = 'auto'; S.view = 'auto'; if (S.know === 'craft') know('god'); skins(S.fl); cams(); showScore(r.mission);
    jd = S.fl.start; const fly = r.mission.legs.length > 0; if (play !== fly) $('play').click();
    if (!fly) q('msg').innerHTML = '<div class="box"><b class="no">' + esc(S.fl.phase(jd).label) + '.</b><span class="why">' + esc((r.mission.refusals[0] || {}).reason || (r.mission.log.find((n) => n.type === 'human-halt') || {}).note || '') + '</span></div>';
    else { reveal(false); sheet(false); tab('flight'); }
    setCam('auto', true); return r;
  }
  const reveal = (on) => { q('wait').hidden = on; q('res').hidden = !on; }; // no spoilers while it flies
  function showLoop(R) {
    if (!R) { ['loop', 'cov', 'env', 'wb'].forEach((i) => { q(i).innerHTML = li('', S.run ? 'Scripted runs skip the loop.' : 'Run a mission to see this.'); }); q('covnote').textContent = ''; return; }
    q('loop').innerHTML = R.steps.map((s) => { const o = s.out; const t = typeof o === 'string' ? o : o.blocked ? 'blocked: ' + o.blocked.rule : o.covered != null ? o.covered + ' of ' + o.of + ' covered' : o.gaps != null ? o.gaps + ' gaps' : o.type !== undefined ? o.label + (o.target ? ', ' + o.target : '') + ': ' + o.steps.join(', ') : o.agent; const bad = o.blocked || (s.n === 6 && o.covered < o.of); const by = s.answered_by ? 'Answered by: ' + s.answered_by.replace(/\bneo4j\b/, 'Neo4j').replace(/\bmemory\b/, 'the app\u2019s memory') + '.' : ''; return li(bad ? 'no' : s.n === 8 ? 'ok' : '', s.name + ': ' + t, [s.n === 8 && o.blocked ? o.blocked.reason : s.n === 2 && o.note ? o.note : '', by].filter(Boolean).join(' ')); }).join('');
    q('cov').innerHTML = R.coverage_after.map((c, i) => li(c.covered ? 'ok' : 'no', c.step + ': ' + (c.covered ? 'covered by the ' + c.by : 'not covered') + (R.coverage_before[i].covered !== c.covered ? ' (was not)' : ''), 'Live graph: ' + c.live.status + (c.live.score != null ? ' ' + c.live.score : '') + '. Approved packs: ' + (c.overlay ? c.overlay.status + ' ' + c.overlay.score + ' (' + c.overlay.label + ')' : 'none') + '.')).join('');
    q('covnote').textContent = 'A step counts as covered at ' + R.thresholds.live + ' or more on the live graph, or ' + R.thresholds.local + ' or more in an approved pack. ' + (S.src && S.src.from === 'neo4j' ? 'The live graph was asked when this run started: ' + S.src.how + '.' : 'Live answers were recorded December 26, 2026.');
    q('env').innerHTML = R.environment.by_step.map((e) => li(e.status === 'covered' ? 'ok' : 'no', e.step + ': ' + e.status, e.facts || '')).join('') || li('no', 'No environment model');
    q('wb').innerHTML = R.write_back.length ? R.write_back.map((w) => li(/^approved/.test(w.pack.status || '') ? 'ok' : 'no', w.step + ': ' + (w.pack.status || ''), w.reason)).join('') : li('ok', 'No gaps on the live graph');
  }
  function showScore(M) {
    const s = M.score, cell = ([b, l]) => '<div><b>' + esc(b) + '</b><span>' + esc(l) + '</span></div>', days = [s.mission_days.toLocaleString('en-US'), 'mission days' + (s.halted_by_human ? ', halted by you' : '')], fuel = [s.dv_used_kms + ' km/s', 'fuel used of ' + s.dv_budget_kms], inside = [s.stayed_in_bounds ? 'Yes' : 'No', 'stayed in its region (SCW)'];
    if (S.fl.life) { const d = M.result.detection; q('sh').textContent = s.ocean_reached ? 'Ocean reached' : s.landed ? 'Landed, ocean not reached' : s.reached_target ? 'In orbit only' : 'Did not reach ' + s.target; q('score').innerHTML = [[s.site || 'None', 'landing site'], [s.depth_km + ' km', 'ice melted through'], [d ? 'Level ' + d.level : 'None', 'evidence of life (0 to 4)'], fuel, inside, days].map(cell).join('') + (d ? '<div style="grid-column:1/-1"><span>' + esc(d.claim) + '</span></div>' : ''); }
    else { q('sh').textContent = s.goal_kg ? (s.delivered_fraction >= 1 ? 'Goal met' : 'Short of the goal') : 'Scripted run'; q('score').innerHTML = [[Math.round(s.delivered_kg).toLocaleString('en-US') + ' kg', 'delivered' + (s.goal_kg ? ' of ' + s.goal_kg.toLocaleString('en-US') : '')], fuel, [s.replans, 'replans'], inside, days, [s.refused_options, 'refused moves']].map(cell).join(''); }
    q('ref').innerHTML = M.refusals.length ? M.refusals.map((r) => li('no', r.rule + (r.also ? ' (and ' + r.also + ' more)' : ''), r.reason)).join('') : li('', 'None');
    q('asm').textContent = 'Real: planet and moon positions, sizes and orbits, launch windows, light delay. Simulated: everything the craft does. ' + M.assumptions + ' Drawing: the craft is enlarged, and its path near ' + (S.fl.planet || 'a planet') + ' and the surface patterns are illustrations.';
  }
  function showLog() { // the decisions so far, as this view may know them
    if (S.tab !== 'flight' || !S.fl || !S.fl.M) return; if (S.fl.live && S.know !== 'earth') return showTrace(); const f = S.fl, god = S.know !== 'earth', rows = god ? f.happened(jd) : f.heard(jd), key = S.know + rows.length; if (key === S.logKey) return; S.logKey = key;
    q('log').innerHTML = (god ? rows.map((n) => li(n.type === 'refused' ? 'no' : n.type === 'replan' ? 'ok' : '', f.dayUTC(n.jd) + ': ' + n.type.replace(/^launch$/, 'launch to').replace('launch-window', 'launch window to').replace(/-/g, ' ') + (n.target ? ' ' + n.target : '') + (n.measured_kg != null ? ', measured ' + Math.round(n.measured_kg).toLocaleString('en-US') + ' kg (expected ' + Math.round(n.expected_kg).toLocaleString('en-US') + ')' : '') + (n.mined_kg != null ? ', mined ' + Math.round(n.mined_kg).toLocaleString('en-US') + ' kg' : ''), n.note || n.reason || ''))
      : rows.map((x) => li('', f.dayUTC(x.received_jd) + ': ' + x.says, 'sent ' + f.dayUTC(x.sent_jd) + ', ' + x.light_minutes + ' light-minutes away'))).reverse().join('') || li('', god ? 'Nothing has happened yet.' : 'No signal received yet.');
  }

  // ---------- live: Claude decides, one step at a time ----------
  // live-mission.js is the simulator and the pilot. This part only calls it, plays each step on the app's clock, and shows
  // who decided what. If Claude cannot be reached the craft waits; the fixed rules never take over.
  const L = { mode: 'rules', sim: null, pilot: null, hold: false, busy: false, over: true, row: null, err: null, token: 0, saveQ: null };
  const setPlay = (on) => { if (!!play !== !!on) $('play').click(); };
  function mode(m) {
    L.mode = m; const lv = m === 'live'; q('live').setAttribute('aria-pressed', String(lv)); q('play0').setAttribute('aria-pressed', String(!lv)); q('whot').textContent = lv ? 'Claude picks every step from what its sensors have shown. Each step is one call to Claude and counts toward your usage: usually 12 to 20 a flight, never more than ' + LV.CAP + '. When it ends you can save it in Neo4j.' : 'Code works out the whole mission from fixed rules when you press Run, then plays it back. Claude decides nothing, so there is no flight to save in Neo4j.';
    ['seed', 'halt', 'site', 'nir', 'kind'].forEach((k) => { q(k).parentNode.hidden = lv; }); q('lseed').parentNode.hidden = q('scwset').hidden = !lv; if (lv) { q('goalbox').hidden = q('approve').hidden = false; q('wpbox').hidden = true; } else q('kind').onchange(); mineForm(); q('run').textContent = lv ? 'Start the live mission' : 'Run the mission';
  }
  const said = (html) => { q('msg').innerHTML = html ? '<div class="box">' + html + '</div>' : ''; if (html) { sheet(true); tab('setup'); } };
  const boxed = (head, why) => '<b class="no">' + esc(head) + '</b><span class="why">' + esc(why || '') + '</span>';
  function stopLive() { L.token++; if (L.abort) L.abort.abort(); L.abort = null; L.busy = false; L.over = true; L.M = L.sim = L.pilot = L.row = L.err = L.set = L.keep = null; q('rec').hidden = q('own').hidden = q('keep').hidden = true; q('reveal').hidden = false; q('lh').textContent = 'Steps, by fixed rules'; }
  // One craft, one agent: a new flight takes the old one off the graph first.
  const dropAgent = () => { if (GRAPH.has(CRAFT)) GRAPH.remove(CRAFT); S.track = null; };
  async function flyLive() {
    stopLive(); setPlay(false); said(''); reveal(true); const token = L.token, fm = form(), o = F.optionsFrom({ ...fm, kind: 'auto', halt: '' }); let R;
    try { R = GATE.run({ ...o, context: ENG.context.context, sources: { places: S.src.from, ...(S.src.from === 'neo4j' ? { coverage: S.src.how } : {}) } }); } catch (e) { said(boxed('Nothing launched.', e.message)); return null; }
    S.run = { loop: R, mission: null }; S.fl = null; S.ph = null; S.logKey = ''; showLoop(R); cams(); setCam('auto', true);
    if (!R.mission) { said(boxed('The gate is closed. Nothing launched.', R.gate.reason)); return null; }
    if (R.plan.type !== 'search-for-life') { said(boxed('Nothing launched.', 'Claude can fly live only to ocean moons so far (' + Object.keys(LW.SYSTEMS).join(', ') + '). Choose Fixed rules above for this mission.')); return null; }
    q('run').disabled = true; q('msg').innerHTML = '<small>Reaching Claude...</small>'; const sample = await SAMPLE; q('run').disabled = false; if (token !== L.token) return null;
    if (!sample) { said(boxed('Claude can\u2019t be reached from this page. Nothing launched.', 'Open the page on claude.ai or in the Claude app, signed in to your own account. The fixed rules do not take over.')); return null; }
    said(''); homeScale(); $('sz').value = '1'; mult = 1; if (dir < 0) $('rev').click(); const seed = q('lseed').value.trim() || String(crypto.getRandomValues(new Uint32Array(1))[0]);
    L.id = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 7); dropAgent();
    // The mission gets an SCW of its own: which nodes it may look at, change and travel into, on both graphs.
    const forbid = SAS_SCW_VIEW.forbidden(root); try { L.M = ENG.integrate.prepareMission({ loop: GATE, run: R, packs: ENG.packs, engine: { live: LV, scw: ENG.scw, replan: ENG.replan }, world: { core: CORE, life: LW, pos: posOf, graph: GRAPH, laws: LAWS, reach_au: REACH }, id: L.id, opts: { seed, radius_au: o.radius_au, dv_budget_kms: o.dv_budget_kms, sterilized: o.sterilized, sensors: o.sensors, probe_kw: o.probe_kw, tether_km: o.tether_km }, forbid }); } catch (e) { said(boxed('Nothing launched.', e.message)); return null; } L.sim = L.M.sim; L.drafting = false; S.perm = null; S.permKey = '';
    const asking = async (prompt, { signal } = {}) => { const r = await sample(prompt, { modelTier: 'default', cache: false, signal }); if (r && r.modelApplied) L.model = String(r.modelApplied); return r && r.text; }; L.ask = asking;
    L.pilot = LV.createPilot({ sim: L.sim, ask: (...a) => { KEEP.looked(L.set.yeses); return asking(...a); }, reasons: true }); L.at = new Date().toISOString(); L.set = { options: o, seed, forbid, plan: R.plan, src: S.src, yeses: KEEP.watch(L.M, L.pilot) }; L.hold = false; L.over = false; D.due = null; L.wait = 0; S.ended = false; S.autoSpd = true; q('spd').value = 'auto'; S.view = 'auto'; S.phKey = '';
    q('own').hidden = false; know('craft'); q('reveal').hidden = true; q('rec').hidden = false; q('dec').querySelector('.r').hidden = false; q('lh').textContent = 'Claude\u2019s decisions, newest first'; refly(); showSource(); skins(S.fl); jd = S.fl.t0; cams(); reveal(false); sheet(false); tab('flight'); setCam('auto', true); frames(); card(); return L.pilot;
  }
  function refly() { const f = S.fl = F.createLiveFlight(L.sim, { pos: posOf }); S.logKey = ''; return f; }
  // Called every frame of a live flight: when the step under way is over, ask Claude for the next one.
  function liveTick(f) {
    if (play && dir > 0 && jd >= f.t1 && (S.open || !L.over || !S.ended)) { jd = f.t1; if (L.over && !S.ended) { S.ended = true; endLive(); } setPlay(false); }
    if (!L.over && !L.hold && !L.busy && !L.err && !S.drag && jd >= f.t1 - 1e-6 && performance.now() >= L.wait) decide();
  }
  async function decide() {
    const token = L.token, pilot = L.pilot; L.busy = true; L.abort = new AbortController(); card(); let r;
    try { r = await pilot.step({ signal: L.abort.signal, live: () => token === L.token }); } catch (e) { r = { stopped: { why: 'The page hit an error: ' + e.message, code: 'page' } }; } if (token !== L.token) return; L.busy = false; if (r.over && L.over) return;
    if (r.row) { L.row = r.row; r.row.done_at = new Date().toISOString(); KEEP.stepped(L.set.yeses, r.row.n); } if (r.stopped) L.err = r.stopped; const from = r.row && !r.row.refused ? r.row.jd : null, f = refly(); if (L.sim.over) L.over = true; card(); save();
    if (r.row && r.row.refused) L.wait = performance.now() + 2500; // time to read the refusal
    if (from != null && f.t1 > from + 1e-9) { jd = from; if (!L.hold) setPlay(true); } else if (L.over) { S.ended = true; endLive(); }
  }
  function card() {
    const n = L.pilot ? L.pilot.calls : 0, of = ' (call ' + (L.busy ? n || 1 : n) + ' of at most ' + LV.CAP + ')', r = L.row, box = [], p = (cls, t) => '<p class="' + cls + '">' + esc(t) + '</p>'; if (L.busy) box.push('<span class="by">Claude is deciding' + of + '</span>'); else if (L.err) box.push('<span class="by no">Stopped</span>' + p('no', L.err.why)); else if (r) box.push('<span class="by">Claude decided' + of + '</span>');
    if (r) { box.push('<b>' + esc(LV.describe(r.action, r.args)) + '</b>'); if (r.refused) box.push(p('no', r.outcome)); if (r.why) box.push(p('', 'Why: ' + r.why)); if (r.saw) box.push(p('saw', 'Saw: ' + r.saw)); if (r.skill) box.push(p('saw', 'Used: ' + r.skill.label)); } else if (!L.busy && !L.err) box.push('<b>Nothing decided yet</b>');
    const need = L.M ? L.M.waiting().length : 0; if (need) box.push('<button id="msn-need" style="margin-top:8px">' + (need === 1 ? '1 thing waits' : need + ' things wait') + ' for your yes</button>'); permissions();
    q('decb').innerHTML = box.join('') + (L.err && L.err.code !== 'cap' ? '<button id="msn-again" style="margin-top:6px">Ask Claude again</button>' : ''); if (q('need')) q('need').onclick = () => showPerm(true); const b = q('again'); if (b) b.onclick = () => { L.err = null; L.pilot.retry(); L.over = false; card(); }; FR.get('dec').call(L.busy ? 'Claude is deciding' : L.err ? 'Claude\u2019s steps: stopped' : r ? 'Claude: ' + LV.describe(r.action, r.args) : 'Claude\u2019s steps'); frames(); FR.arrange(); refit();
  }
  // What this mission may touch, and what waits for Human0's yes. The contents come from mission-scw-view.js.
  function permissions() {
    const f = FR.get('perm'), p = minedLists(); if (p) { f.call('Permissions'); S.permKey = ''; q('perm').innerHTML = SAS_SCW_VIEW.lists(p, (n) => PLACES.get(n) || n, BODIES); return; } if (!L.M) return; const w = L.M.waiting().length, key = [L.M.scw.ledger.length, w, L.drafting, L.M.scw.view().state, L.M.drafts.size].join(); f.call(w ? 'Permissions: ' + w + ' waiting' : 'Permissions'); if (key === S.permKey) return; S.permKey = key;
    q('perm').innerHTML = SAS_SCW_VIEW.panel(L.M, L.drafting); const token = L.token; SAS_SCW_VIEW.wire(q('perm'), L.M, { ask: (...a) => L.ask(...a), changed: (busy) => { if (token !== L.token) return; L.drafting = busy; S.permKey = ''; card(); save(); } });
  }
  function showPerm(on) { S.perm = on; const f = FR.get('perm'); if (on) f.set('open'); frames(); if (on) f.lift(); FR.arrange(); refit(); }
  function tell() { const t = q('say').value.trim(); if (!t || !L.pilot || L.over) return; L.pilot.tell(t, jd); L.pilot.trace[L.pilot.trace.length - 1].done_at = new Date().toISOString(); q('say').value = ''; S.logKey = ''; note('Claude will read that before its next decision.'); save(); }
  function haltLive() { if (!L.pilot || L.over) return; if (L.abort) L.abort.abort(); L.pilot.halt(jd); L.over = true; L.busy = false; L.err = null; refly(); jd = S.fl.t1; setPlay(false); S.ended = true; card(); endLive(); }
  function endLive() { packUp(); q('dec').querySelector('.r').hidden = true; reveal(true); showLiveScore(); S.logKey = ''; card(); save(); }
  // ---------- save in Neo4j ----------
  // The page can't write to the graph. It packs the flight into a file; the mission program on the person's computer checks it, asks, and saves.
  function packed() {
    if (!L.set || !L.pilot) return null; const o = { id: L.id, at: L.at, options: L.set.options, seed: L.set.seed, forbid: L.set.forbid, source: { ...L.set.src, through: GL.SERVER }, numbers: L.set.src.numbers, how: L.set.src.know, plan: L.set.plan, pilot: L.pilot, sim: L.sim, yeses: L.set.yeses };
    try { let no = KEEP.missing(FF, o), f; if (!no.length) { f = KEEP.flight(o); no = KEEP.unfit(FF, f); } return no.length ? { no } : { text: FF.pack(f) }; } catch (e) { return { no: ['The page hit an error while it packed the flight: ' + e.message] }; }
  }
  function packUp() { L.keep = packed(); D.due = L.keep && L.keep.text ? { id: L.id, k: L.keep, head: headOf(L.at, L.sim.target, L.sim.score()) } : null; showKeep(); showDue(true); }
  const kept = (k) => { if (k.no) return boxed('This flight can\u2019t be saved in Neo4j.', k.no.join(' ')); if (!k.done) return '<button class="go" data-keep style="width:100%">Save this flight to Neo4j</button>' + (k.says ? '<span class="why no">' + esc(k.says) + '</span><button data-copy style="width:100%;margin-top:6px">Copy the flight instead</button>' : '');
    return '<b class="ok">' + (k.done.copied ? 'The flight is copied. It is not in Neo4j yet.' : 'The flight file is on this device. It is not in Neo4j yet.') + '</b><span class="why">Finish on the computer with your mission program. In PowerShell, in its missions folder, type:</span><code>node run-missions.js save-flight ' + esc(k.done.code) + (k.done.copied ? ' --clipboard' : '') + '</code><span class="why">The last part is this flight\u2019s code. The program takes only the flight with that code, flies it again on Neo4j\u2019s numbers and asks for your yes.</span><button data-keep style="width:100%;margin-top:8px">Save the file again</button>'; };
  function wireKeep(el, k, again) {
    const go = async (copy) => { let r; if (copy) { try { await navigator.clipboard.writeText(k.text); r = { ok: true, copied: true, code: FF.show(FF.unpack(k.text).code) }; } catch (e) { r = { ok: false, says: 'Copying was blocked by the browser.' }; } } else r = await KEEP.hand(FILES, FF, k.text); k.says = r.ok ? '' : r.says; if (r.ok) k.done = r; again(); };
    el.querySelectorAll('[data-keep]').forEach((b) => { b.onclick = () => go(false); }); el.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => go(true); });
  }
  function showKeep() { const e = q('keep'), k = L.keep; e.hidden = !k; e.innerHTML = k ? '<h3>Neo4j</h3><div class="box">' + kept(k) + '</div>' : ''; if (k) wireKeep(e, k, () => { showKeep(); showDue(); }); }
  // The newest flight that can be saved, in a frame of its own: when a flight ends, and again each time the page opens, until Human0 closes it.
  // The page can't see what is in Neo4j, so it never says that a flight is or isn't there.
  const D = { due: null, key: 'sas-flights-put-away', away: [] }; try { const a = JSON.parse(localStorage.getItem(D.key)); if (Array.isArray(a)) D.away = a; } catch (e) { /* this browser keeps nothing */ }
  const ended = (c) => (c.halted_by_human ? 'halted' : c.ocean_reached ? 'ocean reached at ' + c.site : c.landed ? 'landed, ocean not reached' : 'no landing');
  const headOf = (at, target, c) => target + ', ' + new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ': ' + ended(c || {});
  const dueNow = () => !!D.due && !D.away.includes(D.due.id) && !(L.pilot && !L.over);
  function showDue(fresh) {
    const d = D.due, f = FR.get('due'); if (d) { q('due').innerHTML = '<p>' + esc(d.head) + '</p>' + kept(d.k) + '<small>Saved it already? Close this box. The flight stays in the panel\u2019s Log tab, under Saved flights.</small>'; wireKeep(q('due'), d.k, () => { showDue(); if (d.k === L.keep) showKeep(); }); } else q('due').innerHTML = '';
    if (fresh) f.set('open', true); f.show(dueNow()); if (fresh) f.lift(); FR.arrange(); refit();
  }
  function putAway() { if (D.due) { D.away = D.away.concat(D.due.id).slice(-50); try { localStorage.setItem(D.key, JSON.stringify(D.away)); } catch (e) { /* this browser keeps nothing */ } } frames(); }
  async function lastFlight() {
    try { const s = await flights(), d = s.docs.map((x) => x.data()).find((x) => typeof x.flight === 'string'), r = d && FF.unpack(d.flight); if (!r || r.problem || L.pilot || D.due) return; D.due = { id: r.flight.id, k: { text: d.flight }, head: headOf(d.at, d.target, d.score) }; showDue(true); } catch (e) { /* the Log tab says it when saved flights can't be read */ }
  }
  function showLiveScore() {
    const s = L.sim.score(), t = L.sim.truth(), cell = ([b, l]) => '<div><b>' + esc(b) + '</b><span>' + esc(l) + '</span></div>', site = t.sites.find((x) => x.site === s.site), wide = (x) => '<div style="grid-column:1/-1"><span>' + esc(x) + '</span></div>';
    q('sh').textContent = s.halted_by_human ? 'Halted by you' : s.life_left <= 0 ? 'Craft lost' : s.ocean_reached ? 'Ocean reached' : s.landed ? 'Landed, ocean not reached' : s.reached_target ? 'In orbit only' : 'Did not reach ' + s.target;
    q('score').innerHTML = [[s.site || 'None', 'last landing site'], [s.depth_km + ' km', 'ice melted through'], [s.evidence_sent || 'None sent', 'evidence of life, graded by Claude'], [s.results_sent, 'results sent home' + (s.results_lost ? ', ' + s.results_lost + ' lost' : '')], [s.dv_used_kms + ' km/s', 'fuel used of ' + s.dv_budget_kms], [s.life_left, 'electronics life-days left'], [s.mission_days.toLocaleString('en-US'), 'mission days'], [L.pilot.calls, 'calls to Claude']].map(cell).join('') + wide(s.end || '') + wide('What was really there, hidden from Claude: ' + (t.life_there ? 'life' : 'no life') + (site ? '; ' + site.ice_km + ' km of ice at ' + site.site : '') + (t.contaminated ? '; the probe was contaminated' : '') + '. World number ' + t.seed + '.');
    q('ref').innerHTML = L.sim.refusals.length ? L.sim.refusals.map((r) => li('no', r.rule, r.reason)).join('') : li('', 'None');
    q('asm').textContent = 'Decided by Claude: every step in the list. Decided by code: whether a step is allowed, and what happens when it is taken. Real: planet and moon positions, launch windows, transfer energy, light delay, melt physics. Game values: ice and terrain at each site, faults, radiation life, landing and heater risk, the instruments, and whether life is there. Nobody knows the real answer for ' + L.sim.target + '. The craft is drawn enlarged, and its path near ' + L.sim.planet + ' is an illustration.';
  }
  function showTrace() {
    const T = L.pilot ? L.pilot.trace.filter((r) => r.jd <= jd + 1e-6) : [], under = (r) => r.until > jd + 1e-6, key = 'live' + T.length + (L.busy ? 'b' : '') + T.filter(under).length; if (key === S.logKey) return; S.logKey = key; const day = S.fl.dayUTC;
    q('log').innerHTML = T.map((r) => { const w = (x) => '<span class="why">' + esc(x) + '</span>', head = day(r.jd) + ': ';
      if (r.says) return '<li class="ok">' + esc(head + 'You said: ' + r.says) + '</li>'; if (r.stopped) return '<li class="no">' + esc(head + r.stopped) + '</li>'; if (r.not_used) return '<li class="no">' + esc(head + 'Claude\u2019s answer was not used') + w(r.not_used) + '</li>';
      return '<li class="' + (r.refused ? 'no' : '') + '">' + esc(head + 'Claude chose: ' + LV.describe(r.action, r.args)) + (r.saw ? w('Saw: ' + r.saw) : '') + (r.why ? w('Why: ' + r.why) : '') + (r.skill ? w('Used: ' + r.skill.label + ', on the Maxey0 Context Plane') : '') + (r.instead || []).map((x) => w('Passed over: ' + x.action.replace(/_/g, ' ') + (x.why_not ? ' (' + x.why_not + ')' : ''))).join('') + w(r.refused ? 'Simulator: ' + r.outcome : 'Result: ' + (under(r) ? 'under way' : r.outcome)) + '</li>'; }).reverse().join('') || li('', 'Claude has not decided anything yet.');
  }
  // The record: every decision with what Claude had been shown. Copied on request; a shorter one is kept with the page, with the flight file.
  const plainCopy = (x) => JSON.parse(JSON.stringify(x));
  function save() {
    if (!L.pilot) return; const K = L.keep || (L.over && L.sim.over ? packed() : null), rec = L.pilot.record(), id = L.id, doc = plainCopy({ at: L.at, goal: rec.goal, target: rec.target, model: L.model || null, over: L.sim.over, calls: rec.calls, score: rec.score, truth: L.sim.over ? rec.truth : null, trace: rec.trace.map((r) => ({ ...r, sensed: undefined })), scw: L.M ? L.M.scw.view() : null, read_from: srcRecord(), crossings: GRAPH.has(CRAFT) ? GRAPH.get(CRAFT).crossings : [], ...(K && K.text ? { flight: K.text } : {}) });
    L.saveQ = (L.saveQ || Promise.resolve()).then(() => DBP).then((db) => (db ? db.doc('runs/' + id).set(doc).then(() => 'Saved with this page. Only you can open it.') : 'Not saved: this view has no storage. Copy the record to keep it.')).catch(() => 'This flight could not be saved. Copy the record to keep it.').then((t) => { q('saved').textContent = t; });
  }
  function copyRecord() { if (!L.pilot) return; const t = JSON.stringify({ ...L.pilot.record(), read_from: srcRecord() }, null, 1), done = (ok) => { q('saved').textContent = ok ? 'Copied.' : 'Copying was blocked by the browser.'; }; try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch (e) { done(false); } }
  const flights = async () => { const db = await DBP; if (!db) throw 0; return db.collection('runs').orderBy('at', 'desc').limit(10).get(); };
  async function pastRuns() {
    q('runs').innerHTML = li('', 'Loading...'); try { const s = await flights();
      q('runs').innerHTML = s.docs.map((d, i) => { const r = d.data(), c = r.score || {}, n = (r.trace || []).filter((x) => x.n); return '<li>' + esc(String(r.at || '').slice(0, 16).replace('T', ' ') + ' UTC: ' + ended(c) + (r.over ? '' : ', unfinished') + (r.read_from ? (r.read_from.answered_by === 'neo4j' ? ', on Neo4j' : ', from the app\u2019s memory') : '')) + (typeof r.flight === 'string' ? '<div data-past="' + i + '"></div>' : '') + n.map((x) => '<span class="why">' + esc(LV.describe(x.action, x.args) + (x.refused ? ' (refused)' : '') + (x.why ? ': ' + x.why : '')) + '</span>').join('') + '</li>'; }).join('') || li('', 'None yet.');
      s.docs.forEach((d, i) => { const e = q('runs').querySelector('[data-past="' + i + '"]'), k = { text: d.data().flight }, draw = () => { e.innerHTML = kept(k); wireKeep(e, k, draw); }; if (e) draw(); }); } catch (e) { q('runs').innerHTML = li('no', 'Saved flights can\u2019t be read in this view.'); }
  }

  // ---------- things in the 3D scene ----------
  // The craft joins the app's list of bodies, so the solar system itself places it, lists it under Primary, centers on it
  // and shows its details. Its label is drawn here (the app skips a label that sits on its own parent).
  const BODY = { name: CRAFT, kind: 'Spacecraft', cat: 'Mission', mass: 2000, info: 'Flown from the mission panel', parent: CRAFT, agent: true };
  B.push(BODY); byName[CRAFT] = BODY; { const o = document.createElement('option'); o.value = CRAFT; o.textContent = CRAFT + ' (mission)'; cs.insertBefore(o, cs.options[1] || null); const n = B.length, old = mg.attributes.color.array, col = new Float32Array(n * 3); col.set(old); col.set([1, 1, 1], old.length); mg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const scene3 = new THREE.Group(); scene.add(scene3);
  const SUN = sunL.intensity, fill = new THREE.AmbientLight(0xffffff, 0); scene.add(fill); // brightens the close views so the night side can be read
  function craftModel(k) {
    const m = new THREE.Group(), mat = (c, e) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.6, side: THREE.DoubleSide }), put = (geom, material, x, y, z) => { const o = new THREE.Mesh(geom, material); o.position.set(x, y, z); m.add(o); return o; };
    put(new THREE.BoxGeometry(0.5, 0.6, 0.5), mat(0xd9a441, 0.45), 0, 0, 0); [-1, 1].forEach((s) => { put(new THREE.BoxGeometry(1.1, 0.02, 0.5), mat(0x3f6fd0, 0.5), s * 0.95, 0, 0); put(new THREE.BoxGeometry(0.2, 0.05, 0.05), mat(0xcfcfcf, 0.4), s * 0.32, 0, 0); });
    const dish = put(new THREE.SphereGeometry(0.42, 24, 10, 0, 2 * Math.PI, 0, 1.1), mat(0xf2f2f2, 0.5), 0, 0.72, 0); dish.rotation.x = Math.PI; dish.position.y = 0.78; m.scale.setScalar(k || 1); return m;
  }
  const craft = craftModel(); scene3.add(craft);
  let moonSkin = null, planetSkin = null; // surface materials worn by the app's own moon and planet while the camera is close
  function skinCanvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); }
  const PAL = { Europa: ['#d8ccb6', '#8d5a3a', 70], Enceladus: ['#eef3f7', '#8fb6cf', 26], Ganymede: ['#9d958a', '#6d655b', 40], Callisto: ['#6f675e', '#a59c8f', 12], Titan: ['#d39a45', '#b57f33', 6] };
  function skins(f) { // surface patterns are illustrations; the landing site sits at its map position
    wear(false); [moonSkin, planetSkin].forEach((m) => { if (m) { m.mat.map.dispose(); m.mat.dispose(); } }); moonSkin = planetSkin = null; if (!f || !f.life) return;
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, [base, line, n] = PAL[f.moon] || PAL.Europa;
    const mt = skinCanvas(1024, 512, (c, w, h) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(70,45,25,.06)'; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 70, 6 + rnd() * 26, rnd() * 3, 0, 7); c.fill(); }
      c.strokeStyle = line; for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.28, L = 80 + rnd() * 330; c.globalAlpha = 0.25 + rnd() * 0.45; c.lineWidth = 0.7 + rnd() * 2.4; [-w, 0, w].forEach((dx) => { c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + dx + Math.cos(a) * L * 0.5 + 40, y + Math.sin(a) * L * 0.3, x + dx + Math.cos(a) * L, y + Math.sin(a) * L * 0.5); c.stroke(); }); } c.globalAlpha = 1;
      LW.SYSTEMS[f.moon].sites.forEach(([name]) => { const at = F.SITE_AT[name]; if (!at) return; const x = (((180 - at[1]) / 360 + 1) % 1) * w, y = (90 - at[0]) / 180 * h; c.fillStyle = line; for (let i = 0; i < 22; i++) { c.globalAlpha = 0.3; c.beginPath(); c.ellipse(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 20, 3 + rnd() * 9, 2 + rnd() * 6, rnd() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; });
    });
    const bands = f.planet === 'Jupiter' ? ['#a08a78', '#c9b8a2', '#b98f6c', '#efe6d6', '#b5764c', '#f0e8da', '#e6d8c2', '#c58c62', '#eadfcc', '#b79a80', '#9b8776'] : ['#b9a988', '#d9c9a0', '#e6d8b2', '#dccb9c', '#e9dcb9', '#d2bf92', '#bfae88'];
    const pt = skinCanvas(1024, 512, (c, w, h) => { const G = c.createLinearGradient(0, 0, 0, h); bands.forEach((b, i) => { G.addColorStop(i / bands.length, b); G.addColorStop(Math.min(1, (i + 0.8) / bands.length), b); }); c.fillStyle = G; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(90,50,25,.06)'; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 90, 1 + rnd() * 4, 0, 0, 7); c.fill(); } if (f.planet === 'Jupiter') { c.fillStyle = '#b4573a'; c.beginPath(); c.ellipse(w * 0.62, h * 0.62, 38, 19, 0, 0, 7); c.fill(); c.strokeStyle = '#f0e2cf'; c.lineWidth = 4; c.stroke(); } });
    const mk = (n, map) => ({ body: byName[n], plain: byName[n].mesh.material, mat: new THREE.MeshStandardMaterial({ map, color: 0x9a9a9a, roughness: 1, metalness: 0 }) }); moonSkin = mk(f.moon, mt); planetSkin = f.planet === 'Jupiter' ? mk(f.planet, pt) : null; // Saturn keeps the app's look, rings and all
  }
  function plain() { fill.intensity = 0; sunL.intensity = SUN; wear(false); applyLines(); S.touched = false; } // hand the scene's look back to the app; the craft stays
  function wear(on) { [moonSkin, planetSkin].forEach((m) => { if (!m) return; m.body.mesh.material = on ? m.mat : m.plain; if (!on) m.body.mesh.quaternion.identity(); }); }

  // Where the craft is, in the app's own coordinates. at() reads the bodies the app has just placed, so the craft orbits the
  // same Jupiter and lands on the same Europa the person sees; if bodies are drawn enlarged it keeps to their surface.
  const HOME = { id: 'wait', at: 'Earth', f: 0, label: 'On Earth, waiting for a mission' };
  const at = (n) => (cur0 ? cur0.P[n] : null), stretch = (pl, r) => { const b = byName[pl], Rp = b.rkm / AUKM; return visR(b) + (r - Rp) * Math.sqrt(mult); }; let cur0 = null;
  const other = (n, j) => posOf(n, j) || PLACE.trueAt(j)('Earth');
  const none = { life: true, legs: [], digs: [] };
  // One agent on the one graph, on the clock being shown. A live flight's simulator moves the agent across a link as it
  // decides; here those crossings get the date the craft's drawn path really passes from one body's gravity to the next.
  if (!GRAPH.has(CRAFT)) GRAPH.deploy(CRAFT, 'Earth');
  function track() {
    const f = S.fl; if (S.track && S.track.f === f) return S.track; const t = f ? PLACE.crossings(f, f.t1, other) : { start: 'Earth', list: [] };
    if (!GRAPH.has(CRAFT)) GRAPH.deploy(CRAFT, 'Earth'); const node = GRAPH.get(CRAFT), said = f && f.live ? node.crossings.map((c) => c.to) : null, drawn = t.list.map((c) => c.to); if (node.start !== t.start) { node.start = t.start; node.links = [{ type: 'orbits', to: GRAPH.get(t.start).id }]; }
    S.agree = !said || said.every((x, i) => x === drawn[i]); if (!S.agree) console.error('The simulator and the solar system graph disagree on the craft: ' + said.join(', ') + ' against ' + drawn.join(', ')); GRAPH.track(CRAFT, t.list); S.track = { f, ...t }; return S.track;
  }
  // The node the craft belongs to on the date shown: whose gravity rules where it is.
  const parentNow = () => { track(); return GRAPH.where(CRAFT, S.jk == null ? jd : S.jk).name; };
  function doing() { // a few words for the label
    const ph = S.ph || HOME, p = parentNow(), km = (ph.depth || 0).toFixed(2); if (L.sim && L.sim.S.lifeLeft <= 0 && jd >= S.fl.t1 - 1e-6) return 'lost at ' + p; if (ph.id === 'cruise') return p === 'Sun' ? 'orbiting the Sun' : 'in ' + p + '\u2019s space'; if (ph.id === 'wait' || ph.id === 'home') return 'on Earth';
    if (['melt', 'landed', 'stalled'].includes(ph.id)) return 'on ' + p + (ph.depth ? ', probe ' + km + ' km down' : ''); if (ph.id === 'ocean' || ph.id === 'done') return 'on ' + p + ', probe in the ocean'; if (ph.id === 'hop') return 'hopping across ' + p; return ph.id === 'end' || ph.id === 'parked' ? 'at ' + p : 'orbiting ' + p;
  }

  // ---------- camera ----------
  const fitDist = (r) => { const R = S.rect, h = wrap.clientHeight || 600; const f = R ? Math.max(80, Math.min(R.r - R.l, R.b - R.t)) : h; return r * h / (Math.tan(cam.fov * D / 2) * f); };
  const wanted = () => { const v = S.view === 'auto' ? (S.fl && S.ph ? S.fl.show(S.ph).view : 'sun') : S.view; return v === 'ice' ? 'moon' : v; }; // the ice has its own frame; the main view stays on the solar system
  function camGoal(v) { // [center, direction in the scene, distance]
    const f = S.fl;
    if (v === 'planet' && f && f.life) return [f.planet, V(0.15, 0.8, 0.6), fitDist(PLACE.tourR(f) * 1.02)];
    if (v === 'moon' && f && f.life) { // over the landing site once there is one, so the craft is on the side you see
      const fr = PLACE.frame(f, at), dig = S.ph && S.ph.dig != null && f.digs[S.ph.dig], d = dig ? unit(add(add(PLACE.siteDir(fr, dig.site), fr.n, -0.2), fr.v, 0.25)) : unit(add(add(add([0, 0, 0], fr.j, -1), fr.n, -0.24), fr.v, 0.1)); return [f.moon, tv(d), fitDist(visR(byName[f.moon]) * 1.75)]; }
    if (v === 'craft' && f) { const near = S.ph && !['cruise', 'wait', 'parked', 'home', 'end'].includes(S.ph.id); return ['Mission craft', V(0.35, 0.55, 0.75), near ? fitDist(S.ph.id === 'tour' || S.ph.id === 'planet' ? 0.006 : visR(byName[f.moon]) * 2.6) : fitDist(0.9)]; }
    return ['Sun', V(0, 0.78, 0.62), fitDist((f ? f.radius : +q('rad').value || 6) * 1.04)];
  }
  function setCam(v, jump) {
    S.view = v; q('cam').value = v; let w = wanted(); if ((w === 'moon' || w === 'planet') && !(S.fl && S.fl.life && S.fl.legs.length)) w = 'sun';
    S.cur = w; if (!others()) ctl.enabled = true; S.lastAng = null; S.ease = null; S.follow = true; if (!cur) return; const [c, d, r] = camGoal(w); center = c; if (byName[c]) cs.value = c; ctl.target.set(0, 0, 0); d.normalize();
    const from = Math.max(cam.position.length(), r * 1e-3); if (jump || calm() || w === 'sun') cam.position.copy(d.multiplyScalar(r)); else { S.ease = { r0: Math.min(from, r * 9), r1: r, t: performance.now() }; cam.position.copy(d.multiplyScalar(S.ease.r0)); }
  }
  ['pointerdown', 'wheel'].forEach((e) => ren.domElement.addEventListener(e, () => { S.ease = null; S.follow = false; }, { passive: true }));

  // compute() runs once a frame, before the app places and draws anything: the right moment to put the craft in.
  const lines = (on) => OL.forEach((o, i) => { o.l.visible = on && pathsOn && i < PL.length; }); // planets' paths only: the mission's own curve has to stand out
  const baseCompute = compute;
  compute = function () {
    const r = baseCompute(), f = S.fl, P = r.P; cur0 = r;
    const jk = f ? f.known(jd, S.know) : jd, ph = f ? f.phase(S.know !== 'earth' ? jd : jk) : HOME; S.ph = ph; S.jk = jk;
    S.at = P[CRAFT] = PLACE.craftAt(f || none, ph, jk, at, { scale: (n) => visR(byName[n]), stretch, other }); if (mult !== 1) { const T = { ...P, ...r.T }; r.T[CRAFT] = PLACE.craftAt(f || none, ph, jk, (n) => T[n], { other }); }
    const O = P[center] || (r.T && r.T[center]) || [0, 0, 0]; S.O = O;
    craft.position.copy(tv(sub(S.at, O))); const h = wrap.clientHeight || 600, dist = cam.position.distanceTo(craft.position); craft.scale.setScalar(Math.max(1e-12, dist * Math.tan(cam.fov * D / 2) * 2 / h * (center === CRAFT ? 30 : S.open && S.cur !== 'sun' ? 17 : 13))); craft.rotation.y = 0.5; craft.rotation.z = 0.35; craft.visible = !BODY.gone;
    if (f && f.life && f.digs.length && !others()) iceFrame(); if (!live() && !(S.held && S.held === center && !others())) { if (S.touched) plain(); S.held = null; return r; } S.touched = true;
    const close = !!f && (S.cur === 'moon' || S.cur === 'planet' || (S.cur === 'craft' && f.life && !['cruise', 'wait', 'home', 'end'].includes(ph.id))); fill.intensity = close ? 0.8 : 0.12; sunL.intensity = close ? 1 : SUN; lines(!close || !S.open);
    if (f && moonSkin) {
      const fr = PLACE.frame(f, at), basis = new THREE.Matrix4().makeBasis(tv(fr.j), tv(fr.n), tv(fr.v)); wear(close);
      if (close) { moonSkin.body.mesh.quaternion.setFromRotationMatrix(basis); if (planetSkin) planetSkin.body.mesh.quaternion.setFromUnitVectors(V(0, 1, 0), tv(poleOf(f.planet)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (jd * 24 / 9.925 % 1) * 2 * Math.PI)); }
      const a = Math.atan2(-fr.j[1], -fr.j[0]); if (S.cur === 'moon' && S.lastAng !== null) cam.position.applyAxisAngle(V(0, 1, 0), a - S.lastAng); S.lastAng = S.cur === 'moon' ? a : null; // ride along with the moon
    }
    if (S.ease) { const k = smooth((performance.now() - S.ease.t) / 1600); cam.position.setLength(S.ease.r0 * Math.pow(S.ease.r1 / S.ease.r0, k)); if (k >= 1) S.ease = null; }
    if (S.follow && !S.ease && S.cur === 'planet' && f && !calm()) { const p = at(f.planet), m = at(f.moon), need = fitDist(Math.max(Math.hypot(...sub(S.at, p)) * 1.2, Math.hypot(...sub(m, p)) * 1.8)), now = cam.position.length(); cam.position.setLength(now + (need - now) * 0.04); } // close in as the craft does
    mapFrame(); return r;
  };

  // ---------- insets ----------
  // An inset is drawn by the same renderer a moment before the main view, then copied into its frame, so a frame can sit
  // above or below any other. The map is this same scene, with this same craft, seen from outside the region.
  function shoot(view, sc, cm) {
    const w = view.cv.clientWidth, h = view.cv.clientHeight, W0 = wrap.clientWidth, H0 = wrap.clientHeight; if (!w || !h) return null; const dpr = ren.getPixelRatio(), vw = Math.min(w, W0), vh = Math.min(h, H0); cm.aspect = vw / vh; cm.updateProjectionMatrix();
    ren.setScissorTest(true); ren.setViewport(0, 0, vw, vh); ren.setScissor(0, 0, vw, vh); ren.render(sc, cm); ren.setScissorTest(false); ren.setViewport(0, 0, W0, H0);
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (view.cv.width !== cw || view.cv.height !== ch) { view.cv.width = cw; view.cv.height = ch; } view.g.setTransform(1, 0, 0, 1, 0, 0); view.g.drawImage(ren.domElement, 0, ren.domElement.height - Math.round(vh * dpr), Math.round(vw * dpr), Math.round(vh * dpr), 0, 0, cw, ch);
    return { g: view.g, cam: cm, w, h, dpr, rect: { l: 0, t: 0, r: w, b: h }, small: true };
  }
  const mapCam = new THREE.PerspectiveCamera(45, 1, 1e-3, 3e6), mapPivot = new THREE.PerspectiveCamera(45, 1, 1e-3, 3e6), mapCtl = new THREE.OrbitControls(mapPivot, MAPV.cv); mapCtl.enableDamping = true; mapCtl.enablePan = false; mapCtl.minDistance = 0.5; mapCtl.maxDistance = 400;
  function mapFrame() {
    if (narrow() && frame % 3) return; if (!FR.get('map').shown() || FR.get('map').state === 'shrunk' || !S.fl || !byName.Sun.w) return; const R = S.fl.radius * 1.12, w = MAPV.cv.clientWidth || 200, h = MAPV.cv.clientHeight || 200; if (S.mapFor !== S.fl.radius) { S.mapFor = S.fl.radius; mapPivot.position.copy(V(0, 0.8, 0.6).multiplyScalar(R * h / (Math.tan(mapCam.fov * D / 2) * Math.min(w, h)))); mapCtl.target.set(0, 0, 0); }
    mapCtl.update(); mapCam.position.copy(mapPivot.position).add(byName.Sun.w); mapCam.quaternion.copy(mapPivot.quaternion); mapCam.updateMatrixWorld(); const was = craft.visible, fi = fill.intensity, si = sunL.intensity; craft.visible = false; lines(true); fill.intensity = 0.12; sunL.intensity = SUN;
    const vp = shoot(MAPV, scene, mapCam); craft.visible = was; lines(S.cur === 'sun'); fill.intensity = fi; sunL.intensity = si; if (vp) through(vp, () => drawSun(S.fl));
  }

  // ---------- the ice ----------
  // A block of the moon's ice shell, cut open along the hole. Depths are the mission's; the probe and lander are enlarged.
  const iceScene = new THREE.Scene(); iceScene.background = new THREE.Color(0x02040a);
  const iceCam = new THREE.PerspectiveCamera(45, 1, 0.05, 500), iceCtl = new THREE.OrbitControls(iceCam, ICEV.cv); iceCtl.target.set(0, -2.7, 0); iceCtl.enableDamping = true; iceCtl.minDistance = 2; iceCtl.maxDistance = 60;
  const ICE_H = 4.2, SEA_H = 2.4, BW = 6.4, BD = 3.2, FZ = BD / 2; let ice = null;
  const iceFit = () => { const h = ICEV.cv.clientHeight || 300, w = ICEV.cv.clientWidth || 300, half = Math.tan(iceCam.fov * D / 2); return Math.max(3.9 * h / (half * w), 4.6 / half) + 1.5; };
  const digNow = () => { const f = S.fl, d = S.ph && S.ph.dig != null ? S.ph.dig : 0; return f && f.digs[d]; };
  function buildIce() {
    const lv = S.fl && S.fl.live && S.ph ? S.fl.iceAt(S.ph, S.know) : null; if (S.fl && S.fl.live && !lv) return;
    const d = lv ? { site: lv.site, depth: lv.thick, through: true, radar_km: lv.radar_km } : digNow(), key = lv ? lv.key : null; if (!d || (ice && (lv ? ice.key === key : ice.d === d))) return; while (iceScene.children.length) iceScene.remove(iceScene.children[0]);
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, thick = d.through ? d.depth : Math.max(d.depth * 1.35, d.depth + 0.5), k = ICE_H / thick;
    iceScene.add(new THREE.AmbientLight(0xffffff, 0.5)); const sun = new THREE.DirectionalLight(0xfff2e0, 0.5); sun.position.set(-5, 6, 7); iceScene.add(sun);
    const pos = []; for (let i = 0; i < 1400; i++) { const a = rnd() * 6.283, z = rnd() * 2 - 1, c = Math.sqrt(1 - z * z); pos.push(200 * c * Math.cos(a), 200 * Math.abs(z), 200 * c * Math.sin(a)); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); iceScene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xc9d4e6 })));
    const face = (stops, marks) => skinCanvas(512, 512, (c, w, h) => { const G = c.createLinearGradient(0, 0, 0, h); stops.forEach(([p, col]) => G.addColorStop(p, col)); c.fillStyle = G; c.fillRect(0, 0, w, h); marks(c, w, h); });
    const iceT = face([[0, '#efe6da'], [0.05, '#dfe9f2'], [0.45, '#9cc3e0'], [1, '#4f8dbd']], (c, w, h) => { for (let i = 0; i < 46; i++) { c.strokeStyle = i % 3 ? 'rgba(255,255,255,.22)' : 'rgba(120,80,55,.22)'; c.lineWidth = 0.6 + rnd() * 2; const x = rnd() * w, y = rnd() * h * 0.9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 70, y + 20 + rnd() * 90); c.lineTo(x + (rnd() - 0.5) * 90, y + 60 + rnd() * 120); c.stroke(); } });
    const seaT = face([[0, '#1d5f8f'], [0.35, '#0f3d66'], [1, '#04162b']], (c, w, h) => { for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(190,225,255,' + (0.05 + rnd() * 0.16) + ')'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.8, 0, 7); c.fill(); } });
    const top = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 1 }), im = new THREE.MeshStandardMaterial({ map: iceT, roughness: 0.55 }), sm = new THREE.MeshStandardMaterial({ map: seaT, roughness: 0.4 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(BW, ICE_H, BD), [im, im, top, im, im, im]); block.position.y = -ICE_H / 2; iceScene.add(block);
    const sea = new THREE.Mesh(new THREE.BoxGeometry(BW, SEA_H, BD), sm); sea.position.y = -ICE_H - SEA_H / 2; iceScene.add(sea);
    for (let i = 0; i < 46; i++) { const w = 0.25 + rnd() * 0.75, x = (rnd() - 0.5) * (BW - w), z = (rnd() - 0.5) * (BD - w); if (Math.abs(x) < 0.95 && z > 0.2) continue; const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12 + rnd() * 0.22, w * (0.6 + rnd() * 0.5)), new THREE.MeshStandardMaterial({ color: rnd() < 0.3 ? 0xa8795a : 0xeae2d4, roughness: 1 })); b.position.set(x, 0.02, z); b.rotation.set((rnd() - 0.5) * 0.35, rnd() * 3, (rnd() - 0.5) * 0.35); iceScene.add(b); }
    const lander = craftModel(0.62); lander.position.set(0, 0.62, FZ - 0.42); iceScene.add(lander); const leg = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, emissive: 0x555555 }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), leg); l.position.set(a * 0.24, 0.3, FZ - 0.42 + b * 0.2); l.rotation.z = a * 0.32; l.rotation.x = -b * 0.28; iceScene.add(l); });
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.012), new THREE.MeshBasicMaterial({ color: 0x173a55 })), line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.012), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); iceScene.add(hole, line);
    const probe = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: 0xff9a4d, emissive: 0xff6a1a, emissiveIntensity: 0.85 }); probe.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.46, 20), pm)); const nose = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12), pm); nose.position.y = -0.23; probe.add(nose); const glow = new THREE.PointLight(0xff8a3d, 0.55, 2.2); glow.position.z = 0.6; probe.add(glow); iceScene.add(probe);
    ice = { d, thick, k, hole, line, probe, unknown: !d.through, key, lv };
  }
  function iceFrame() {
    buildIce(); if (!ice) return; const ph = S.ph, at = Math.min(ph.depth || 0, ice.thick) * ice.k, swim = ph.id === 'ocean' ? smooth(ph.f) * 1.35 : ph.id === 'done' ? 1.35 : 0, y = -(at + swim), len = Math.max(0.001, -y), open = Math.max(0.001, at);
    ice.hole.scale.y = open; ice.hole.position.set(0, -open / 2, FZ + 0.008); ice.line.scale.y = len; ice.line.position.set(0, -len / 2, FZ + 0.02); ice.probe.position.set(0, y - (at > 0.3 ? 0 : 0.1), FZ + 0.12); ice.y = y;
    // The ice is a graph of its own that hangs off the moon's node. Its state is the craft's, read from the same phase.
    const sub_ = GRAPH.has(S.fl.moon + ' ice') ? GRAPH.get(S.fl.moon + ' ice') : GRAPH.attach(S.fl.moon, S.fl.moon + ' ice'); sub_.state = { jd: S.jk, site: ice.d.site, depth_km: ph.depth || 0, in_ocean: swim > 0 || ph.id === 'ocean' };
    const F_ = FR.get('ice'); if (!F_.shown() || F_.state === 'shrunk') return; F_.call('Inside ' + S.fl.moon + '\u2019s ice'); const fit = iceFit(); if (!S.iceFit) iceCam.position.copy(V(0.42, 0.22, 1).normalize().multiplyScalar(fit)).add(iceCtl.target); else if (Math.abs(fit - S.iceFit) > 1e-3) iceCam.position.sub(iceCtl.target).multiplyScalar(fit / S.iceFit).add(iceCtl.target); S.iceFit = fit; iceCtl.update(); iceCam.updateMatrixWorld();
    const vp = shoot(ICEV, iceScene, iceCam); if (vp) through(vp, () => drawIce(S.fl));
  }

  // ---------- overlay: paths, edges and labels, drawn sharp over the 3D frame ----------
  // Drawing goes through one view at a time: the main one, or an inset with its own camera and canvas.
  const pv = new THREE.Vector3(); let vp = null, placed = [];
  const mainView = () => ({ g: mainG, cam, w: wrap.clientWidth, h: wrap.clientHeight, dpr: S.dpr || 1, rect: S.rect || { l: 0, t: 0, r: wrap.clientWidth, b: wrap.clientHeight } });
  function through(view, draw) { const a = vp, b = g, c = placed; vp = view; g = view.g; placed = []; g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); try { draw(); } finally { vp = a; g = b; placed = c; } }
  function prj(w, c) { pv.copy(w).applyMatrix4(c.matrixWorldInverse); const z = -pv.z; if (z <= c.near * 1.01) return null; pv.applyMatrix4(c.projectionMatrix); return [(pv.x + 1) / 2 * vp.w, (1 - pv.y) / 2 * vp.h, z]; }
  const rel = (p) => tv(sub(p, S.O));
  function hidden(w, body, r) { const o = vp.cam.position, d = w.clone().sub(o), L = d.length(); d.divideScalar(L); const t = body.clone().sub(o).dot(d); if (t <= 0 || t >= L) return false; return o.clone().addScaledVector(d, t).distanceTo(body) < r * 0.999; }
  function poly(pts, color, width, dash, body) { g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []); g.lineJoin = 'round'; g.beginPath(); let pen = false; pts.forEach((w) => { const p = body && hidden(w, body[0], body[1]) ? null : prj(w, vp.cam); if (!p || Math.abs(p[0]) > 2e4 || Math.abs(p[1]) > 2e4) { pen = false; return; } pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; }); g.stroke(); g.setLineDash([]); }
  function label(t, p, color, o = {}) { // keeps labels apart and inside the free area; a soft label gives way instead of moving
    if (!p) return; const R = vp.rect, face = (z) => { g.font = (o.bold ? '600 ' : '') + z + 'px system-ui,-apple-system,"Segoe UI",sans-serif'; return g.measureText(t).width; }; let size = o.size || 13, w = face(size); if (vp.small && w > R.r - R.l - 14) { size = Math.max(9, Math.floor(size * (R.r - R.l - 14) / w)); w = face(size); } const h = size + 4; let x = p[0] + (o.dx == null ? 9 : o.dx), y = p[1] + (o.dy == null ? -8 : o.dy); if (p[0] < R.l - 20 || p[0] > R.r + 20 || p[1] < R.t - 20 || p[1] > R.b + 20) return;
    if (x + w > R.r - 6) x = Math.max(R.l + 6, o.dx == null ? p[0] - 9 - w : R.r - 6 - w); if (x < R.l + 6) x = R.l + 6; y = Math.max(R.t + h, Math.min(R.b - 6, y));
    const busy = () => placed.some((b) => x < b[0] + b[2] && x + w > b[0] && y - h < b[1] && y > b[1] - b[3]); if (o.soft && busy()) return;
    for (let k = 0; k < 12 && placed.some((b) => x < b[0] + b[2] && x + w > b[0] && y - h < b[1] && y > b[1] - b[3]); k++) y += h; if (y > R.b - 4) return; placed.push([x, y, w, h]);
    g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y);
  }
  const dot = (p, r, color) => { if (!p) return; g.fillStyle = color; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); };
  // One turn of a moon on its real orbit from the date shown, worked out once a day of flight.
  const ORBITS = {}, orbitPts = (c, m) => { const key = Math.round(jd); let o = ORBITS[m[0]]; if (!o || o.key !== key) { o = ORBITS[m[0]] = { key, v: [] }; for (let i = 0; i <= 120; i++) o.v.push(moonRel(m[0], jd + Math.abs(m[1]) * i / 120)); } return o.v.map((v) => rel(add(c, v))); };
  const ringPts = (c, r, e1, e2, n = 120) => { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI; a.push(rel(add(add(c, e1, r * Math.cos(t)), e2, r * Math.sin(t)))); } return a; };
  const RULE = { 'scw-boundary': 'outside the region', 'fuel-reserve': 'not enough fuel', unmapped: 'not on the map' };
  const LEG = (l) => /replan/.test(l.why) ? '#7fd8b5' : l.to === 'Earth' ? '#85B7EB' : '#FAC775', DOTS = { Mercury: '#b9b2a8', Venus: '#e8cf9a', Earth: '#6fb6ff', Mars: '#e07a5f', Jupiter: '#e3b98a', Saturn: '#e0cf9c', Uranus: '#a9d7dd', Neptune: '#7f9fe8' };
  // The craft on the graph: the same mark, name and state in every view of the solar system.
  function drawCraft(p0) {
    const c = p0 || (S.at && prj(rel(S.at), vp.cam)); if (vp.g === mainG) S.px = c && !BODY.gone ? c : null; if (!c || BODY.gone) return; const on = sel === BODY; g.strokeStyle = on ? '#FAC775' : '#fff'; g.lineWidth = on ? 2.5 : 1.5; g.beginPath(); g.arc(c[0], c[1], vp.small ? 7 : 12, 0, 7); g.stroke(); if (vp.small) dot(c, 3, '#fff');
    label((S.know === 'earth' ? 'Craft at last report' : S.open && narrow() && !vp.small ? 'Craft' : CRAFT) + (vp.small ? '' : ': ' + (S.open && narrow() ? doing().split(', probe')[0] : doing())), c, '#ffffff', { bold: true, size: vp.small ? 12 : 14, dx: vp.small ? 10 : 16, dy: vp.small ? -6 : -8 });
  }
  // What the mission has done to the solar system graph: where it left, what went wrong, whose space it entered, where it landed.
  const EVENT = { launch: 'Launch', fault: 'Fault', land: 'Landing', breach: 'Through the ice', lost: 'Craft lost', 'human-halt': 'Halt', mine: 'Mined', survey: 'Surveyed' };
  function events(f) { if (S.ev && S.ev.f === f) return S.ev.list; const list = track().list.map((c) => ({ jd: c.jd, text: 'Entered ' + (c.to === 'Sun' ? 'the Sun' : c.to) + '\u2019s space' })).concat(f.M.log.filter((n) => EVENT[n.type]).map((n) => ({ jd: n.jd, text: EVENT[n.type] }))).sort((a, b) => a.jd - b.jd); list.forEach((e) => { e.p = PLACE.craftAt(f, f.phase(e.jd), e.jd, PLACE.trueAt(e.jd), { other }); }); S.ev = { f, list }; return list; }
  function drawEvents(f) {
    const seen = events(f).filter((e) => e.jd <= S.jk + 1e-6); if (f.life && S.jk > (f.legs[0] || { arrive_jd: Infinity }).arrive_jd) { const a = f.legs[0].arrive_jd, pts = []; for (let i = 0; i <= 40; i++) pts.push(rel(CORE.bodyAt(f.planet, a + (S.jk - a) * i / 40))); poly(pts, '#7fd8b5', 2.4); } // carried along by the planet
    seen.forEach((e, i) => { const p = prj(rel(e.p), vp.cam); if (!p) return; g.fillStyle = '#ffb27a'; g.beginPath(); g.moveTo(p[0], p[1] - 4.5); g.lineTo(p[0] + 4.5, p[1]); g.lineTo(p[0], p[1] + 4.5); g.lineTo(p[0] - 4.5, p[1]); g.fill(); if (!vp.small && S.open) label(e.text, p, '#ffcfa8', { soft: i < seen.length - 1, size: 12, dy: 16 }); });
  }
  const LINE = (l, jk) => Math.max(0, Math.min(1, (jk - l.depart_jd) / Math.max(1e-6, l.arrive_jd - l.depart_jd)));
  function drawPath(f) { f.legs.forEach((l, i) => { if (l.depart_jd > S.jk && i) return; const k = LINE(l, S.jk), a = []; for (let n = 0; n <= 70; n++) a.push(rel(f.onLeg(i, k * n / 70))); if (k > 0) poly(a, LEG(l), 2.4); }); }
  // Other scales. The solar system is one node there, at the Sun's place, and the craft is inside it.
  function drawOutside() {
    if (!S.fl || psiOn || exOn) return; let w = null, c = null; if (lb.on && lb.data) { const O = lbOrigin(), p = ecl2galLy(S.at || [0, 0, 0]); w = gv([p[0] - O[0], p[1] - O[1], p[2] - O[2]]); c = lbCam; } else if (gx.on && gx.d && gxVis('sun')) { const p = gxPos('sun', 0), O = gxOrigin(); w = V((p[0] - O[0]) * KLY, (p[2] - O[2]) * KLY, -(p[1] - O[1]) * KLY); c = gxCam; } if (!w) return;
    c.updateMatrixWorld(); const p = prj(w, c); if (!p) return; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(p[0], p[1], 11, 0, 7); g.stroke(); label(CRAFT + ', in the solar system: ' + doing(), p, '#ffffff', { bold: true, size: 13, dx: 16, dy: 18 }); S.out = p;
  }
  function drawSun(f) {
    const P = cur.P, R = f ? f.radius : +q('rad').value || 6, O0 = [0, 0, 0], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    poly(ringPts(O0, R, X, Y), 'rgba(133,183,235,.95)', 1.8, [7, 6]); [0.6, 2.17].forEach((a) => poly(ringPts(O0, R, [Math.cos(a), Math.sin(a), 0], Z), 'rgba(133,183,235,.22)', 1));
    if (f) { // paths flown (solid) and planned (dashed)
      const jk = S.jk, god = S.know !== 'earth';
      f.legs.forEach((l, i) => { if (l.depart_jd > jk + 1e-6 && !(i === 0)) return; const at = (k) => rel(f.onLeg(i, k)), fl = Math.max(0, Math.min(1, (jk - l.depart_jd) / Math.max(1e-6, l.arrive_jd - l.depart_jd))), a = [], b = []; for (let k = 0; k <= 70; k++) { a.push(at(fl * k / 70)); b.push(at(fl + (1 - fl) * k / 70)); } if (fl < 1) poly(b, 'rgba(255,255,255,.7)', 1.6, [3, 6]); if (fl > 0) poly(a, LEG(l), 3); });
      f.marks.forEach((m) => { if (m.jd > jd + 1e-6) return; const n = 40, pts = []; let edge = null; for (let i = 0; i <= n; i++) { const p = add(m.from, sub(m.to, m.from), i / n); if (!edge && m.rule === 'scw-boundary' && Math.hypot(...p) > f.radius) edge = p; if (!edge) pts.push(rel(p)); } poly(pts, '#ff7a76', 2, [5, 5]); const p = prj(rel(edge || m.to), vp.cam); if (!p) return; g.strokeStyle = '#ff7a76'; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0] - 7, p[1] - 7); g.lineTo(p[0] + 7, p[1] + 7); g.moveTo(p[0] + 7, p[1] - 7); g.lineTo(p[0] - 7, p[1] + 7); g.stroke(); label('Refused: ' + (RULE[m.rule] || m.rule), p, '#ff9d98', { bold: true, dx: 12 }); });
      drawEvents(f); drawCraft();
    }
    if (!f) drawCraft(); const sun = prj(rel(O0), vp.cam), first = ['Earth', f && f.planet, 'Mars']; dot(sun, 6, '#ffd98a');
    Object.keys(DOTS).sort((a, b) => first.includes(b) - first.includes(a)).forEach((n) => { if (Math.hypot(...P[n]) > R * 1.15 || (vp.small && !first.includes(n))) return; const p = prj(rel(P[n]), vp.cam); dot(p, n === 'Jupiter' ? 5.5 : 4, DOTS[n]); const lone = p && sun && Math.hypot(p[0] - sun[0], p[1] - sun[1]) > 26; if (n === 'Earth' || lone) label(n, p, '#e9e6dc', { soft: n !== 'Earth' && n !== (f && f.planet), dx: p && sun && p[0] < sun[0] - 4 && p[0] > sun[0] - 60 ? -46 : undefined }); }); label('Sun', sun, '#ffd98a', { soft: true });
    if (!vp.small) label('Region edge (SCW), ' + R + ' AU', prj(rel([-R * 0.72, -R * 0.694, 0]), vp.cam), '#a9cdf2', { dx: 4, dy: 16 });
  }
  function drawNear(f) {
    const P = cur.P, pb = rel(P[f.planet]), body = [pb, visR(byName[f.planet])], planet = S.cur === 'planet' || (S.cur === 'craft' && S.ph.id === 'tour');
    if (planet) { label(f.planet, prj(pb, vp.cam), '#e3b98a', { bold: true, dx: -22, dy: -10 }); MO[f.planet].forEach((m) => poly(orbitPts(P[f.planet], m), m[0] === f.moon ? 'rgba(255,178,122,.75)' : 'rgba(255,255,255,.22)', m[0] === f.moon ? 1.6 : 1, null, body));
      if (S.ph.id === 'tour') { const a = [], b0 = Math.max(0, S.ph.f - 0.1); for (let i = 0; i <= 90; i++) a.push(rel(PLACE.tourAt(f, at, b0 + (S.ph.f - b0) * i / 90, stretch))); poly(a, '#FAC775', 2.6, null, body); }
      MO[f.planet].forEach((m) => { const w = rel(P[m[0]]); if (hidden(w, ...body)) return; const p = prj(w, vp.cam); dot(p, m[0] === f.moon ? 4.5 : 3, m[0] === f.moon ? '#ffb27a' : '#cfcac0'); label(m[0], p, m[0] === f.moon ? '#ffcfa8' : '#d8d5cb', { bold: m[0] === f.moon }); }); }
    else { const mw = rel(P[f.moon]), mb = [mw, visR(byName[f.moon])], fr = PLACE.frame(f, at), d = S.ph.dig == null ? null : f.digs[S.ph.dig], sd = d && PLACE.siteDir(fr, d.site);
      if (S.ph.id === 'orbit') { const [s0, u2] = PLACE.orbitPlane(fr); poly(ringPts(P[f.moon], mb[1] * PLACE.ORBIT_R, s0, u2), 'rgba(250,199,117,.6)', 1.6, [4, 5], mb); }
      if (sd) { const w = rel(add(P[f.moon], sd, mb[1] * 1.004)); if (!hidden(w, ...mb)) { const p = prj(w, vp.cam); if (p) { g.strokeStyle = '#ffb27a'; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 9, 0, 7); g.stroke(); } label(d.site, p, '#ffcfa8', { bold: true, dx: 14, dy: 5 }); } }
      const p = prj(mw, vp.cam), top = p && prj(rel(add(P[f.moon], fr.n, mb[1])), vp.cam); if (top) label(f.moon, top, '#f4f2ec', { bold: true, size: 15, dx: -20, dy: -8 }); const pp = prj(pb, vp.cam); if (!hidden(pb, ...mb)) label(f.planet, pp, '#e3b98a', { bold: true, dx: 0, dy: 4 }); }
    const c = rel(S.at), on = [rel(P[f.moon]), visR(byName[f.moon]) * 0.995]; if (!hidden(c, ...body) && !hidden(c, ...on)) drawCraft();
  }
  function drawIce(f) {
    if (!ice) return; const at = (x, y) => prj(V(x, y, FZ), iceCam), d = ice.d, ph = S.ph, L = -BW / 2 + 0.12, seen = ph.id === 'ocean' || ph.id === 'done';
    { const p = prj(V(0, ice.y, FZ + 0.12), iceCam); if (p) { g.strokeStyle = '#ffcfa8'; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 13, 0, 7); g.stroke(); } } // the probe stays marked, however small it is drawn
    label(d.site + ', surface', at(L, 1.45), '#f4f2ec', { dx: 0, dy: 0, bold: true });
    label((S.know !== 'earth' ? 'Probe' : 'Last report:') + (seen ? ' in the ocean' : ' ' + (ph.depth || 0).toFixed(2) + ' km down'), prj(V(0.13, ice.y, FZ + 0.12), iceCam), '#ffcfa8', { bold: true, size: 15, dx: 14, dy: 4 });
    const know = S.know !== 'earth' || seen; if (d.radar_km != null) { const y = -d.radar_km * ice.k, a = at(-BW / 2, y), b = at(BW / 2, y); if (y > -ICE_H - SEA_H && a && b) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); label('Radar said about ' + d.radar_km + ' km', at(L, y), '#ffffff', { dx: 0, dy: -5 }); } }
    if (ice.lv && !ice.lv.found) { label(ice.lv.known ? 'True ice ' + d.depth.toFixed(2) + ' km (hidden from Claude)' : 'Ocean depth unknown', at(L, -ICE_H), '#ffffff', { dx: 0, dy: -6, bold: true }); if (ice.lv.known) label('Ocean', at(L, -ICE_H - 0.5), '#a9d8ff', { dx: 0, dy: 0, bold: true }); return; }
    label(know ? (ice.unknown ? 'Ice: more than ' + d.depth + ' km' : 'Ice: ' + (+d.depth.toFixed(2)) + ' km thick') : 'Ice: true thickness not known on Earth yet', at(L, -ICE_H), '#ffffff', { dx: 0, dy: -6, bold: true });
    label('Ocean', at(L, -ICE_H - 0.5), '#a9d8ff', { dx: 0, dy: 0, bold: true });
  }
  function overlay() {
    if (!cv.width) return; const v = mainView(); through(v, () => {
      g.clearRect(0, 0, v.w, v.h); S.out = null; S.px = null; if (others()) { drawOutside(); return; } if (!cur || !S.at) return; const f = S.fl; cam.updateMatrixWorld();
      if (!S.open) { if (f) { drawPath(f); drawEvents(f); } drawCraft(); return; } // the plain solar system view: the app draws the rest
      const far = !f || S.cur === 'sun' || (S.cur === 'craft' && (!f.life || ['cruise', 'wait', 'home', 'end'].includes(S.ph.id))); far ? drawSun(f) : drawNear(f);
    });
  }
  const SCALE = { sun: 'Distances to scale. Dots and craft enlarged.', planet: 'Moons and distances to scale. Craft enlarged, its loops are an illustration.', moon: 'Sizes to scale. Craft enlarged, its orbit raised and slowed.', craft: 'Craft enlarged.' };
  function captions() {
    const f = S.fl; let a = 'Ready for your instructions', b = 'Nothing flies until you start it.';
    if (others()) { a = 'You are outside the solar system view'; b = 'Go back to the solar system to see the mission.'; }
    else if (f && S.ph) { const lt = S.know !== 'earth' && f.legs.length && jd >= f.legs[0].depart_jd ? f.lightMinutes(S.at, jd) : 0, silent = S.know !== 'god' && !f.heard(jd).length; a = f.live && L.over && S.know !== 'earth' && jd >= f.t1 - 1e-6 ? (L.sim.S.halted ? 'Halted by you' : L.sim.S.lifeLeft <= 0 ? 'Craft lost' : 'Mission over') + ': ' + S.ph.label.charAt(0).toLowerCase() + S.ph.label.slice(1) : S.know !== 'earth' ? S.ph.label : silent ? 'No signal heard yet' : 'Last heard ' + f.dayUTC(S.jk) + ': ' + lastSays(f); b = f.dayUTC(jd) + (lt > 0.05 ? '. Signal to Earth takes ' + (lt < 1 ? 'under 1 minute' : Math.round(lt) + (Math.round(lt) === 1 ? ' minute' : ' minutes')) : '') + '. ' + SCALE[S.cur]; }
    if (narrow() && f && S.ph && !others()) b = a + '. ' + f.dayUTC(jd) + '.'; FR.get('time').call(a); FR.get('pill').call(others() ? CRAFT : (f && S.src && S.src.from === 'memory' ? 'From memory. ' : '') + (L.busy ? 'Claude is deciding. ' : '') + a); if (q('sub').textContent !== b) q('sub').textContent = b; // on a phone the title is short, so the line under it says it whole
   
    const end = f && f.legs.length && jd >= f.t1 - 1e-6, pl = !f ? 'Play' : f.live && !L.over ? (L.hold ? 'Play' : 'Pause') : play ? 'Pause' : end ? 'Replay' : 'Play'; if (q('play').textContent !== pl) q('play').textContent = pl; q('play').disabled = !f || (f.live ? false : !f.legs.length); q('t').disabled = !f || (f.live ? !f.sim.segs.length : !f.legs.length);
    if (f && !S.drag) q('t').value = Math.round(1000 * Math.max(0, Math.min(1, (jd - f.t0) / (f.t1 - f.t0))));
    { const b_ = FR.get('pill').btn.pp; if (b_.textContent !== pl) b_.textContent = pl; } if (S.open) { showLog(); showGraph(); } frames();
  }
  const SAYS = { plan: 'plan ready', 'launch-window': 'waited for the window to', launch: 'launched to', arrive: 'arrived at', orbit: 'in orbit at', sense: 'sounded the ice of', land: 'landed at', melt: 'started melting at', breach: 'through the ice at', stall: 'probe stopped at', replan: 'moved to', sample: 'sampled the ocean at', detect: 'tested for life at', relay: 'all results sent', home: 'home', survey: 'surveyed', mine: 'mined', 'human-halt': 'halted' };
  const lastSays = (f) => { const x = f.heard(jd).filter((t) => t.sent_jd <= S.jk + 1e-6).pop(); return x ? x.says.replace(/^(\S+)( |$)/, (m, w, t) => (SAYS[w] || w) + t) : ''; };

  // ---------- the graph, in words ----------
  const LINK = { orbits: 'orbits', inside: 'lies inside' };
  // Three graphs nest: planet system, solar system, galaxy. The Local Bubble is a region, so it gets a line of its own.
  const levelOf = (n) => { const k = GRAPH.nest(n).find((x) => x.node === n); return k ? k.level.charAt(0).toUpperCase() + k.level.slice(1) + ', ' : ''; };
  function chainNow() { const p = GRAPH.get(parentNow()), c = GRAPH.chain(p); return { parent: p, chain: c }; }
  function showGraph() {
    if (S.tab !== 'graph') return; const { parent, chain } = chainNow(), T = track(), seen = T.list.filter((c) => c.jd <= S.jk + 1e-9), key = parent.id + seen.length + Math.floor((S.ph.depth || 0) * 20) + S.ph.id + q('gto').value; if (key === S.gKey) return; S.gKey = key; const iceOn = S.fl && S.ph.depth != null && S.ph.dig != null;
    q('gnow').textContent = CRAFT + ' is ' + doing() + '.'; const rows = [[CRAFT, 'the one craft on this graph', 'craft', true]]; if (iceOn) rows.push([S.fl.moon + ' ice', 'lies inside ' + S.fl.moon + ', under the craft', 'ice']);
    chain.filter((n) => n.kind !== 'region').forEach((n) => rows.push([n.name, levelOf(n) + n.links.filter((l) => GRAPH.get(l.to).kind !== 'region').map((l) => LINK[l.type] + ' the ' + GRAPH.get(l.to).name).join(' and ').replace(/the (Jupiter|Saturn|Earth|Sagittarius)/g, '$1') || 'holds every universe', n.id]));
    GRAPH.regions(parent).forEach((n) => rows.push([n.name, 'a region the solar system lies inside, not a level', n.id]));
    q('chain').innerHTML = rows.map(([a, b_, id, on]) => '<li class="' + (on ? 'on' : '') + '"><button data-n="' + esc(id) + '">' + esc(a) + '</button><span>' + esc(b_) + '</span></li>').join(''); q('chain').querySelectorAll('button').forEach((b_) => { b_.onclick = () => goTo(b_.dataset.n); });
    q('moves').innerHTML = seen.map((c) => li('ok', dayOf(c.jd) + ': ' + c.from + ' to ' + c.to, 'It crossed from ' + (c.from === 'Sun' ? 'the Sun' : c.from) + '\u2019s space into ' + (c.to === 'Sun' ? 'the Sun' : c.to) + '\u2019s.')).join('') || li('', 'None yet. It starts at ' + T.start + '.');
    if (!q('gto').options.length) q('gto').innerHTML = ['Sagittarius A*', 'Andromeda galaxy', 'Local Bubble', 'Earth', 'Titan', 'Europa'].map((n) => '<option>' + esc(n) + '</option>').join(''); q('groute').textContent = GRAPH.route(parent, q('gto').value || 'Sagittarius A*').map((n) => n.name).join(', then ') + '.';
  }
  const dayOf = (j) => F.createLiveFlight ? new Date((j - 2440587.5) * 864e5).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
  function goTo(id) {
    if (id === 'ice') { frames(); FR.get('ice').set('open'); return; } if (id === 'SCW5') { homeScale(); $('lbb').click(); return; } if (id === 'SCW4' || id === 'SCW3' || id === 'SCW2') { homeScale(); $('gxb').click(); if (id !== 'SCW4') gxZoom('halo'); return; } if (id === 'SCW1' || id === 'SCW0') { note(id === 'SCW1' ? 'The universe holds the Laniakea supercluster, which holds our Local Group and the Milky Way. The widest view drawn is the Milky Way and its satellites.' : 'The multiverse holds this universe. Other ones can be generated under Universe on the control board.'); return; }
    homeScale(); const n = id === 'craft' ? null : GRAPH.get(id), f = S.fl; setCam(!n ? 'craft' : id === 'SCW6' || id === 'SUN' ? 'sun' : f && n.name === f.planet ? 'planet' : f && n.name === f.moon ? 'moon' : 'sun', false); if (n && S.cur === 'sun' && n.kind === 'body' && id !== 'SUN') { cs.value = n.name; setCenter(n.name); }
  }
  // The craft's own details, in the app's details box.
  const baseTip = showTip;
  showTip = function () {
    if (sel !== BODY) { baseTip(); return; } const { parent, chain } = chainNow(), at_ = PLACE.trueAt(S.jk), p = PLACE.craftAt(S.fl || none, S.ph, S.jk, at_, { other }), d = (q_) => Math.hypot(p[0] - q_[0], p[1] - q_[1], p[2] - q_[2]), km = parent.name === 'Sun' ? d([0, 0, 0]) * AUKM : d(at_(parent.name) || p) * AUKM, pull = km > 1 ? GRAPH.pull(BODY.mass, parent.name, km) : null, s = L.sim && S.fl && S.fl.live ? L.sim.observe() : null, e = d(at_('Earth')) * SAS_CONSTANTS.HOME_UNITS.LIGHT_S_PER_AU / 60;
    const rows = [['Type', 'Spacecraft and mission agent'], L.M ? ['Its SCW', 'this mission\u2019s own, inside ' + L.M.owner.view().name] : null, ['Flown by', !S.fl ? 'nobody yet' : S.fl.live ? 'Claude, one step at a time' : 'fixed rules'], ['Now', doing()], ['Parent on the graph', parent.name], ['Also in', chain.slice(1).concat(GRAPH.regions(parent)).map((n) => n.name).join(', ')], ['From the Sun', Math.hypot(...p).toFixed(3) + ' AU'], ['Signal to Earth', e < 1 ? 'under 1 minute' : Math.round(e) + ' minutes'], s ? ['Fuel left', s.fuel_left_kms + ' km/s'] : null, s ? ['Electronics life left', s.electronics_life_days_left + ' life-days'] : null, pull ? ['Its pull on ' + parent.name, pull.craft_on_body.toExponential(1) + ' m/s\u00b2 for a 2,000 kg craft: too small to move it'] : null];
    tip.innerHTML = tipHTML(CRAFT, fmt(jd), rows.filter(Boolean).map((r) => [esc(r[0]), esc(r[1])]), 'Center'); tip.style.display = 'block'; $('tipc').onpointerdown = () => { if (S.open) setCam('craft', false); else { cs.value = CRAFT; setCenter(CRAFT); } };
  };
  const pick = () => { sel = BODY; showTip(); frames(); };
  ren.domElement.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return; const rc = ren.domElement.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top, p = others() ? S.out : S.px; if (!p || Math.hypot(p[0] - x, p[1] - y) > 18) return; if (others()) { homeScale(); if (S.open) setCam('craft', true); else { cs.value = CRAFT; setCenter(CRAFT); } } pick(); });

  // ---------- the frame ----------
  const baseStep = step;
  step = function () {
    baseStep(); const f = S.fl;
    if (!others() && f && S.ph) {
      if (f.live) liveTick(f); else if (play && dir > 0 && jd >= f.t1 && !S.ended && f.legs.length) { jd = f.t1; S.ended = true; reveal(true); $('play').click(); } if (jd < f.t1 - 0.5) S.ended = false;
      const key = S.ph.id + (S.ph.leg || 0) + (S.ph.dig || 0); if (key !== S.phKey) { S.phKey = key; if (S.open && S.view === 'auto') { const was = S.cur, w = wanted(); if (w !== was || (w === 'moon' && ['landed', 'hop'].includes(S.ph.id))) setCam('auto', false); } frames(); }
      if (S.autoSpd && !S.drag && (S.open || flying())) { const v = String(f.show(S.ph).spd); if (spd.value !== v) spd.value = v; }
    }
    overlay(); if (frame % 6 === 0) captions();
  };

  // ---------- controls ----------
  const btn = $('msnb'); btn.onclick = () => (S.open ? closePanel() : openPanel()); q('permb').onclick = () => showPerm(!FR.get('perm').shown() || FR.get('perm').state === 'shrunk'); q('reset').onclick = () => { FR.reset(); if (!narrow()) sheet(true); layout(); }; q('back').onclick = () => { homeScale(); setCam(S.fl ? 'auto' : 'auto', true); };
  root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => tab(b.dataset.tab); }); q('det').onclick = () => sheet(!S.sheet); q('run').onclick = run; q('reveal').onclick = () => reveal(true);
  q('kind').onchange = () => { const s = q('kind').value === 'script'; q('goalbox').hidden = q('approve').hidden = s; q('wpbox').hidden = !s; mineForm(); };
  q('mineset').innerHTML = SAS_SCW_VIEW.setupMining(BODIES); SAS_SCW_VIEW.wireMining(q('mineset')); ['change', 'input'].forEach((e) => q('goal').addEventListener(e, mineForm)); mineForm();
  // Which sites the craft may look at or land on, for the moon the instructions name.
  const siteForm = () => { let t = 'Europa'; try { t = LW.lifeTarget(q('goal').value) || t; } catch (e) { /* not a moon mission */ } if (S.formFor === t || !LW.SYSTEMS[t]) return; S.formFor = t; q('scwset').innerHTML = SAS_SCW_VIEW.setup(LW.SYSTEMS[t].sites.map((x) => x[0])); }; siteForm(); q('goal').addEventListener('change', siteForm);
  q('goal').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); q('goal').blur(); run(); } });
  q('play').onclick = () => { const f = S.fl; if (!f) return; if (f.live && !L.over) { L.hold = !L.hold; setPlay(!L.hold && jd < f.t1 - 1e-6); captions(); return; } if (!play && jd >= f.t1 - 1e-6) { jd = f.start; S.ended = false; } $('play').click(); captions(); };
  q('live').onclick = () => mode('live'); q('play0').onclick = () => mode('rules'); q('tell').onclick = tell; q('halt2').onclick = haltLive; q('say').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tell(); } }); q('copy').onclick = copyRecord; q('past').addEventListener('toggle', () => { if (q('past').open) pastRuns(); });
  q('t').oninput = () => { const f = S.fl; if (!f) return; S.drag = true; jd = f.t0 + (f.t1 - f.t0) * q('t').value / 1000; }; q('t').onchange = () => { S.drag = false; };
  q('cam').onchange = () => { setCam(q('cam').value, false); if (S.cur !== S.view && S.view !== 'auto') { note('There is nothing to show there on this flight, so the camera shows the closest view it can.'); } };
  q('spd').onchange = () => { S.autoSpd = q('spd').value === 'auto'; if (!S.autoSpd) spd.value = q('spd').value; }; spd.addEventListener('change', () => { S.autoSpd = false; q('spd').value = [...q('spd').options].some((o) => o.value === spd.value) ? spd.value : ''; });
  const know = (k) => { S.know = k; q('god').setAttribute('aria-pressed', String(k === 'god')); q('own').setAttribute('aria-pressed', String(k === 'craft')); q('earth').setAttribute('aria-pressed', String(k === 'earth')); S.logKey = ''; S.phKey = ''; }; q('god').onclick = () => know('god'); q('own').onclick = () => know('craft'); q('earth').onclick = () => know('earth');
  new ResizeObserver(layout).observe(wrap); addEventListener('resize', layout); q('gto').onchange = () => { S.gKey = ''; showGraph(); };
  // A search-for-life task typed in the app's own task box opens here with the words filled in; the person still presses Run.
  const baseTask = $('taskb').onclick; $('taskb').onclick = function (e) { const t = $('task').value.trim(); if (t && !psiOn && !exOn && LOOP.decompose(t).type === 'search-for-life') { q('goal').value = t; openPanel(); tab('setup'); sheet(true); return; } return baseTask.call(this, e); };
  showSource();
  mode(canLive ? 'live' : 'rules'); showLoop(null); q('log').innerHTML = q('ref').innerHTML = li('', 'Run a mission to see this.');
  if (canLive) lastFlight();
  window.SAS_MISSION = { open: openPanel, close: closePanel, run, source: srcRecord, keep: () => L.keep, graph: GRAPH, place: PLACE, frames: FR, parentNow, doing, goTo, pick, state: S, live: L, mode, form, setCam, know, tab, sheet, layout };
})();
