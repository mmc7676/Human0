'use strict';
// The integrated mission loop between Space at Scale and the Maxey0 Context Plane (Human0's process, Dec 26, 2026).
//
//   1 instructions      the human's words
//   2 decompose         classify the mission type (mining, search for life, ...) and split it into steps
//   3 coverage          for each step, is domain -> topic -> concept -> skill on the graph, in scope, above threshold?
//   4 write-back        each gap becomes a topic-generation request with lineage (an agent drafts, an MCP validates)
//   5 add to graph      packs the human approved join the graph (here: a local overlay; the live SCW3 build is his step)
//   6 re-run coverage   every step must now be covered, or the gate stops the mission (the human may override)
//   7 environment       for each step, what Space at Scale knows: is the target in the environment graph, where is it,
//                       what windows and laws apply; a missing target is an environment gap for a builder agent
//   8 execute           the mission agent runs inside its SCW; sensing updates environment context as it flies;
//                       every refusal carries its rule; Earth hears only light-delayed signals
//   9 provenance        a ledger joins each step to the graph node it used, the environment facts it used and the outcome
//
// Two graphs, one rule: when the graph does not cover a step, an agent goes and writes that part of the graph. The
// Context Plane is the "how" graph (skills, agents, tools); Space at Scale is the "where and when" graph (bodies,
// positions, windows, laws). Neither write is trusted until it is validated and the human approves it.

const SPACE_DOMAINS = new Set(['engineering', 'math-physical-sciences', 'agentic-systems']);
// Topics inside those domains that are about Earth's air or ground. On December 28, 2026 the live graph offered a drone skill for
// landing on an airless moon (0.421) and for predicting an eclipse there (0.251); a craft with wings has nothing to fly on.
const NOT_SPACE = new Set(['drones-and-uav-operations', 'civil-and-environmental-engineering']);
// Thresholds (see calibrate()): live = hosted route_task hybrid score (TF-IDF 0.3 + bge-m3 0.7); local = TF-IDF cosine
// over the overlay packs only. The two scorers are on different scales, so each has its own threshold.
// local 0.36: calibrate() on Dec 26, 2026 found the lowest real step at 0.347 (mining replan) and the highest uncovered
// in-domain step at 0.353 (space debris avoidance, on the word "plan"): they overlap. The threshold sits just above the
// negatives, because a missed skill costs one write-back and an approval, while a false match flies with the wrong
// skill. live 0.25: real aerospace matches scored 0.254 to 0.324; off-domain matches scored up to 0.370 (archaeology),
// so on the live graph the scope check, not the score, rejects them.
const DEFAULT_THRESHOLDS = { live: 0.25, local: 0.36 };
const STOP = new Set('a an and the of to in on for with by from at into is are be it its this that or as so do does not no your my our we you i'.split(' '));

const MISSION_TYPES = {
  'film-eclipse': {
    label: 'Film an eclipse', topic: 'eclipse-observation', scope: ['eclipse-observation', 'space-mission-operations'],
    match: (t) => /\beclips(e|es|ed|ing)\b/.test(t),
    steps: () => [
      ['transfer', 'plan interplanetary transfer from Earth to Jupiter with launch window and gravity assist'],
      ['shadow', 'predict when a planet covers the Sun for a landing site on its moon'],
      ['site', 'choose a landing site on a moon where the planet stands above the horizon during an eclipse'],
      ['landing', 'land a spacecraft on an airless moon with a powered descent and a fuel reserve'],
      ['film', 'film an eclipse from the surface of a moon with a lander camera, from before the Sun goes until after it returns'],
      ['relay', 'send pictures from a lander home to Earth with light delay telemetry'],
      ['record', 'check a mission record for who, when, where and source before saving it to a graph'],
    ],
  },
  'search-for-life': {
    label: 'Search for life', topic: 'search-for-life', scope: ['search-for-life', 'space-mission-operations'],
    match: (t) => /\b(life|alive|living|biosignatures?|habitab\w*|microb\w*|organisms?|astrobiolog\w*)\b/.test(t),
    steps: (target) => [
      ['classify', 'search for life on ' + target + ' astrobiology mission'],
      ['transfer', 'plan interplanetary transfer from Earth to Jupiter with launch window and gravity assist'],
      ['site', 'select a ' + target + ' landing site where the ice shell is thinnest, chaos terrain or plume source'],
      ['protect', 'planetary protection: sterilize the spacecraft so it does not contaminate ' + target + '\'s ocean'],
      ['breach', 'melt probe breaches the ice shell to reach the subsurface ocean'],
      ['detect', 'sample ocean water and detect biosignatures of life'],
      ['relay', 'relay science data from the probe to Earth with light delay telemetry'],
    ],
  },
  mining: {
    label: 'Mining', topic: 'space-mission-operations', scope: ['space-mission-operations'],
    match: (t, core) => !!core.parseTask(t).element || /\b(mine|mining|ore|extract\w*|prospect\w*)\b/.test(t),
    steps: () => [
      ['plan', 'plan a spacecraft trip to Mars with launch windows and delta-v'],
      ['navigate', 'spacecraft navigation and course correction burn during interplanetary cruise'],
      ['survey', 'survey an asteroid and assay its mineral composition with remote sensing'],
      ['replan', 'replan a mission when the target delivers less than expected, choose a new target within the fuel budget'],
      ['return', 'return a spacecraft with cargo to Earth using aerocapture'],
    ],
  },
};

function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
const r3 = (v) => Math.round(v * 1000) / 1000, slugOf = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tok = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map((w) => w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

// Local scorer: TF-IDF cosine between a step and every skill of the overlay packs (the hosted graph adds a dense signal).
function overlayIndex(packs) {
  const docs = [];
  for (const p of packs) {
    const con = Object.fromEntries(p.concepts.map((c) => [c[0], c]));
    for (const s of p.skills) { const c = con[s[1]]; docs.push({ pack: p.id, topic: p.topic.id, concept: s[1], skill: s[0], label: s[2], agents: s[5], text: [s[2], s[3], c[1], c[3], (c[4] || []).join(' ')].join(' ') }); }
  }
  const df = {}; docs.forEach((d) => { d.tf = {}; tok(d.text).forEach((w) => { d.tf[w] = (d.tf[w] || 0) + 1; }); Object.keys(d.tf).forEach((w) => { df[w] = (df[w] || 0) + 1; }); });
  const N = docs.length, idf = (w) => Math.log((N + 1) / ((df[w] || 0) + 1)) + 1;
  const vec = (tf) => { const v = {}; let n = 0; for (const w in tf) { v[w] = tf[w] * idf(w); n += v[w] * v[w]; } return { v, n: Math.sqrt(n) || 1 }; };
  docs.forEach((d) => { d.vec = vec(d.tf); });
  return { size: N, score(task) { const tf = {}; tok(task).forEach((w) => { if (df[w]) tf[w] = (tf[w] || 0) + 1; }); const q = vec(tf); return docs.map((d) => { let dot = 0; for (const w in q.v) if (d.vec.v[w]) dot += q.v[w] * d.vec.v[w]; return { ...d, score: dot / (q.n * d.vec.n) }; }).sort((a, b) => b.score - a.score); } };
}

// Steps for a kind of mission nobody has a recipe for: the caller's Claude breaks the words down, code checks the answer.
// Each step names the one thing it needs to know how to do, and the craft action it uses, or "none" when the app has no such action.
const CRAFT_ACTIONS = ['launch', 'capture', 'scan', 'sample_plume', 'land', 'melt', 'sample', 'film', 'send_film', 'report', 'none'];
const stepsPrompt = (words) => 'Break this goal into the steps a spacecraft and its team must do, in order: ' + JSON.stringify(String(words)) + '. Give 3 to 10 steps as [{"id": "one-word", "task": "what someone must know how to do, under 25 words, with the words a skill library would use", "action": one of ' + JSON.stringify(CRAFT_ACTIONS) + '}]. Use action "none" for a step the craft has no action for. Do not leave a step out because it looks impossible.';
function readSteps(list) {
  const bad = [], seen = new Set(); if (!Array.isArray(list) || list.length < 3 || list.length > 10) return { problems: ['Give 3 to 10 steps.'] };
  list.forEach((s, i) => { const id = String((s && s.id) || '').toLowerCase(); if (!/^[a-z][a-z0-9-]{1,30}$/.test(id)) bad.push('Step ' + (i + 1) + ' needs a short id in lowercase letters.'); else if (seen.has(id)) bad.push('Two steps are called ' + id + '.'); seen.add(id); const n = String((s && s.task) || '').trim().split(/\s+/).filter(Boolean).length; if (n < 3 || n > 30) bad.push('Step ' + (id || i + 1) + ' needs 3 to 30 words on what must be known.'); if (!CRAFT_ACTIONS.includes(s && s.action)) bad.push('Step ' + (id || i + 1) + ' needs an action: ' + CRAFT_ACTIONS.join(', ') + '.'); });
  return bad.length ? { problems: bad } : { steps: list.map((s) => ({ id: s.id.toLowerCase(), task: s.task.trim(), action: s.action })) };
}

// Does the goal name a place this mission can't go to? A place nobody knows, or a real one with no moon to land on, is said out loud.
// Another moon is never put in its place without a word. usable: moons and planets this kind of mission can use, and the landing sites.
const PLAIN = new Set(('a an the one any some its their our my his her this that these those each every both all two three four first last start beginning end begin inside outside above below under up down over orbit orbiting space ground land surface ice icy ocean crust sky there here where wherever home time top bottom board film camera video photo picture purpose arrival landing launch far near close high low deep dark day night whole least most once best better good great total partial full another other different whichever whatever which what who when how anywhere somewhere everywhere something anything jovian saturnian moon moons planet planets world worlds eclipse eclipses life sun solar system galaxy milky way craft probe lander rover spacecraft mission human0 maxey0 claude neo4j context server graph app christmas easter thanksgiving halloween hanukkah ramadan diwali new year eve once galilean gallelean gallilean galilaean sunset sunrise dawn dusk noon midday midnight maximum totality minimum last next sight january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday and or then with without beneath under into its').split(' '));
function placeProblem(text, core, usable, moons) {
  const words = ' ' + String(text || '').normalize('NFC').replace(/[\u2018\u2019]/g, "'") + ' ', t = words.replace(/\b(to|for|with|toward|towards|reaches|reach|on its way to)\s+(the\s+)?earth\b/gi, ' '), esc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ok = new Map(usable.map((u) => [u.toLowerCase(), u]));
  const bodies = core.PL.concat(core.KB, ...Object.values(core.MO)).map((x) => x[0]).filter((n) => !/[()]/.test(n)), at = '(?:from|on|at|of|in|around|near|by|over|above|to|reach|probe|visit|explore|orbit)\\s+(?:the\\s+)?', can = 'This kind of mission can go to a moon with a landing site: ' + moons.join(', ') + '. Say which one.';
  const says = (n) => new RegExp('\\b' + esc(n) + '\\b', 'i').test(t), settled = usable.some((u) => u !== 'Moon' && !core.PL.some((p) => p[0] === u) && says(u)); // a moon or a site he named by its own name
  if (/\blunar eclipses?\b/i.test(t) && !settled) return 'A lunar eclipse is Earth\'s shadow on Earth\'s Moon, and this program has no landing site there. It films a planet covering the Sun, seen from the ground of a moon. ' + can;
  if (/\b(earth's|our|the)\s+moon\b(?!\s+(of|around|that|called|named)\b)/i.test(t) && !/\bthe moon,? [A-Z]/.test(t) && !bodies.some((n) => n !== 'Moon' && ok.has(n.toLowerCase()) && new RegExp('\\b' + esc(n) + '\\b', 'i').test(t))) return 'The goal names Earth\'s Moon, and this program has no landing site there. ' + can;
  for (const n of bodies) if (n !== 'Moon' && !ok.has(n.toLowerCase()) && new RegExp('\\b' + at + esc(n) + '\\b|\\b' + esc(n) + "'s\\b", 'i').test(t)) return 'The goal names ' + n + ', and the space graph has no landing site there' + (core.MO[n] && core.MO[n].length ? ' or on a moon of it' : '') + '. ' + can;
  const known = new Set([...bodies.flatMap((n) => n.toLowerCase().split(/\s+/)), ...usable.flatMap((u) => u.toLowerCase().split(/\s+/))]), strange = (w) => { const x = w.toLowerCase().replace(/'s$/, ''); return x.length > 1 && !PLAIN.has(x) && !known.has(x); }, tell = (w) => 'The goal names "' + w.replace(/'s$/, '') + '", and no moon or landing site this program can use has that name. ' + can;
  for (const [re, plainToo] of [[/\b(?:from|on|around|at)\s+(\p{L}[\p{L}\p{N}'-]*)/giu, true], [/\b(?:called|named)\s+(\p{L}[\p{L}\p{N}'-]*)/giu, true], [/\b(?:moon|planet|reach|Reach|probe|Probe|visit|Visit|explore|Explore|orbit|Orbit|to|of|in|at|near|over|above|from the|on the)\s+(?:the\s+)?(\p{Lu}[\p{L}\p{N}'-]*)/gu, false]]) for (const m of t.matchAll(re)) if (strange(m[1]) && !(settled && !/^(from|called|named)/i.test(m[0])) && (plainToo || /^\p{Lu}/u.test(m[1]))) return tell(m[1]);
  // two usable names that don't belong together, such as a moon of Jupiter and Saturn
  const has = (n) => new RegExp('\\b' + esc(n) + '\\b', 'i').test(t), moon = Object.values(core.MO).flat().map((m) => m[0]).find((n) => n !== 'Moon' && ok.has(n.toLowerCase()) && has(n)), host = (n) => Object.keys(core.MO).find((p) => core.MO[p].some((m) => m[0] === n)), planet = Object.keys(core.MO).find((p) => p !== 'Earth' && ok.has(p.toLowerCase()) && has(p) && p !== (moon && host(moon)));
  if (moon && planet && !has(host(moon))) return moon + ' goes around ' + host(moon) + ', not ' + planet + '. Say which one you mean.'; return null;
}

function createMissionLoop({ core, mining, life, packs = [], live = {}, live_skills = {} }) {
  // ---- 2. decompose ----
  // given: steps the caller broke an unknown goal into (readSteps has checked them); target: the moon, when it is known.
  function decompose(instructions, given, target_) {
    if (given) return { type: 'custom', label: 'A kind of mission with no recipe yet', matches: [], target: target_ || null, topic: 'mission-' + slugOf(given[0].id + '-' + given[given.length - 1].id), scope: ['space-mission-operations', 'search-for-life', 'eclipse-observation', 'mission-' + slugOf(given[0].id + '-' + given[given.length - 1].id)], steps: given, note: 'No recipe fits these words, so Claude broke them into steps.' };
    const t = String(instructions || '').toLowerCase();
    const matches = Object.entries(MISSION_TYPES).filter(([, T]) => T.match(t, core)).map(([k]) => k);
    if (!matches.length) return { type: null, label: 'Unmapped mission type', matches, steps: [{ id: 'classify', task: String(instructions || '') }], needs_steps: stepsPrompt(instructions), note: 'No kind of mission we know fits these words. Break them into steps, and each step is checked like any other.' };
    const bySite = () => { const hit = Object.entries(life.SYSTEMS || {}).find(([, y]) => y.sites.some((s) => t.includes(s[0].toLowerCase()))); return hit ? hit[0] : null; }; // a landing site names its moon
    const type = matches[0], T = MISSION_TYPES[type], target = type === 'search-for-life' ? (life.lifeTarget(t) || bySite() || 'Europa') : type === 'film-eclipse' ? target_ || (life.named ? life.named(t).moon : life.lifeTarget(t)) || bySite() : null, planet = type === 'film-eclipse' && life.named ? life.named(t).planet : null;
    const site = type === 'film-eclipse' && life.SYSTEMS && life.SYSTEMS[target] ? (life.SYSTEMS[target].sites.map((s) => s[0]).find((n) => t.includes(n.toLowerCase())) || null) : null, said = target && new RegExp('\\b' + target + '\\b', 'i').test(t) || bySite(); // said: do his own words name the moon?
    // A moon given by its own name settles it. Without one, the places in the words must be places this mission can use.
    const own = life.SYSTEMS || {}, place_problem = !target_ && (type === 'film-eclipse' || type === 'search-for-life') ? placeProblem(instructions, core, [...new Set(Object.keys(own).concat(Object.values(own).map((y) => y.planet), Object.values(own).flatMap((y) => y.sites.map((s) => s[0]))))], Object.keys(own)) || (type === 'search-for-life' && !life.lifeTarget(t) && Object.values(own).some((y) => y.planet !== 'Jupiter' && new RegExp('\\b' + y.planet + '\\b', 'i').test(t)) ? 'The goal names a planet but no moon. Say which moon to search: ' + Object.keys(own).filter((m) => new RegExp('\\b' + own[m].planet + '\\b', 'i').test(t)).join(' or ') + '.' : null) : null;
    return { type, label: T.label, matches, target, ...(place_problem ? { place_problem } : {}), ...(planet ? { planet } : {}), ...(site ? { site } : {}), ...(said || place_problem || (type !== 'film-eclipse' && type !== 'search-for-life') ? {} : { not_named: 'The goal does not name a moon' + (planet ? ', only ' + planet : '') + ', so ' + (target ? 'this run goes to ' + target + '.' : 'one is picked from the graph.') }), steps: T.steps(target).map(([id, task]) => ({ id, task })), note: matches.length > 1 ? 'These instructions fit ' + matches.join(' and ') + '; this run flies ' + type + '. Fly the other as its own mission.' : undefined };
  }
  // ---- 3 and 6. coverage ----
  function coverage(plan, overlay, th) {
    const idx = overlay.length ? overlayIndex(overlay) : null, scope = new Set(plan.scope || (MISSION_TYPES[plan.type] ? MISSION_TYPES[plan.type].scope : []));
    return plan.steps.map((s) => {
      const L = live[s.task], p = L && (L.paths || [])[0];
      const liveRow = !L ? { status: 'not checked live' } : !p ? { status: 'no match' } : { status: SPACE_DOMAINS.has(p.domain) && !NOT_SPACE.has(p.topic) ? (p.score >= th.live ? 'covered' : 'below threshold') : 'out of scope', path: p.domain + ' > ' + p.topic + ' > ' + p.concept + ' > ' + p.skill, domain: p.domain, score: p.score };
      let localRow = null;
      if (idx) { const b = idx.score(s.task).find((d) => scope.has(d.topic)); if (b) localRow = { status: b.score >= th.local ? 'covered' : 'below threshold', pack: b.pack, path: b.topic + ' > ' + b.concept + ' > ' + b.skill, label: b.label, score: r3(b.score), primary: (b.agents.find((a) => a[1] === 'primary') || [])[0] }; }
      const covered = liveRow.status === 'covered' || (localRow && localRow.status === 'covered');
      return { step: s.id, task: s.task, covered, by: liveRow.status === 'covered' ? 'live graph' : localRow && localRow.status === 'covered' ? 'overlay ' + localRow.pack : null, live: liveRow, overlay: localRow };
    });
  }
  // ---- 4. write-back requests ----
  function gapRequests(plan, cov, instructions, approved, th) {
    const topic = plan.topic || (MISSION_TYPES[plan.type] ? MISSION_TYPES[plan.type].topic : 'new-mission-type');
    return cov.filter((c) => !c.covered).map((c) => {
      const pack = packs.find((p) => p.topic.id === topic);
      return { step: c.step, task: c.task, reason: c.live.status === 'out of scope' ? 'best live match is outside spaceflight (' + c.live.path.split(' > ')[1] + ', ' + c.live.score + ')' : c.live.status === 'below threshold' ? 'live score ' + c.live.score + ' under ' + th.live : c.live.status === 'no match' ? 'no live match' : 'not checked against the live graph',
        proposed_topic: topic, drafted_by: 'topic-graph-generator skill (an agent drafts concepts, skills, agents, real MCP servers)', validated_by: 'validate_topic_pack (the Context Plane MCP checks schema, ids and MCP sources)', approved_by: 'Human0',
        pack: pack ? { id: pack.id, concepts: pack.concepts.length, skills: pack.skills.length, status: approved.includes(pack.id) ? 'approved: in the overlay for this run' : 'drafted and validated: waiting for approval' } : { status: 'needs generation' },
        lineage: { instructions, step: c.step, live_result: c.live, thresholds: th, source: 'route_task fixture or live call' } };
    });
  }
  // The skill behind a covered step, with the words an agent needs to use it.
  function skillOf(c, overlay = packs) {
    if (c.by === 'live graph') { const id = c.live.path.split(' > ').pop(), k = live_skills[id] || {}; return { step: c.step, id, label: k.label || id, desc: k.desc || null, path: c.live.path, by: c.by, score: c.live.score, primary: k.primary || null, checker: k.checker || null }; }
    const p = overlay.find((q) => q.id === c.overlay.pack), s = p.skills.find((q) => q[0] === c.overlay.path.split(' > ').pop()), who = (r) => p.agents[(s[5].find((a) => a[1] === r) || [])[0]] || null;
    return { step: c.step, id: s[0], label: s[2], desc: s[3], path: c.overlay.path, by: c.by, score: c.overlay.score, primary: who('primary'), checker: who('checker') };
  }
  // How well one topic covers a step: scored inside the whole overlay and alone, whichever is lower.
  function scoreStep(task, pack, others = []) { const best = (ps) => overlayIndex(ps).score(task).find((d) => d.pack === pack.id), a = best([pack]), b = best(others.filter((p) => p.id !== pack.id).concat(pack)), m = a.score <= b.score ? a : b; return { skill: m.skill, score: r3(m.score) }; }
  // ---- 7. environment context from Space at Scale ----
  function environment(plan, o) {
    if (plan.place_problem) return { status: 'gap', by_step: [], summary: { note: plan.place_problem } };
    if (plan.type === 'search-for-life') {
      const e = life.environment({ target: plan.target, jd: o.jd || 2461771.5, radius_au: o.radius_au || 6 });
      const use = { classify: e.status === 'covered' ? plan.target + ' is an ocean world in the environment graph' : e.note, transfer: e.status === 'covered' ? 'windows ' + e.launch_windows_utc.join(', ') + '; ' + e.transfer_days + ' days; ' + e.trip_dv_kms + ' km/s; ' + e.planet + ' at ' + e.planet_r_au_at_arrival + ' AU on arrival (region ' + e.region_radius_au + ' AU: ' + (e.inside_region ? 'inside' : 'outside') + ')' : null,
        site: e.sites ? e.sites.map((s) => s.name + ' ~' + s.ice_estimate_km + ' km').join(', ') + '; orbital radar refines these in flight' : null, protect: 'law: planetary-protection', breach: 'ice truth is held by the simulator; the probe learns it by melting', detect: 'biosignature truth is held by the simulator', relay: 'light delay from real Earth and ' + (e.planet || 'planet') + ' positions' };
      return { status: e.status, summary: e, by_step: plan.steps.map((s) => ({ step: s.id, facts: use[s.id] || null, status: e.status === 'covered' && use[s.id] ? 'covered' : 'gap' })) };
    }
    if (plan.type === 'mining') {
      const r = mining.buildRegion({ radius_au: o.radius_au || 5, jd: o.jd || 2461771.5, element: core.parseTask(String(o.instructions).toLowerCase()).element || 'Pt' });
      const facts = { plan: r.mapped + ' bodies mapped by the builder agent, ' + r.anchors.length + ' Lagrange anchors', navigate: 'real ephemerides for every mapped body', survey: 'catalog estimates; assays and remote sensing reveal the truth in flight', replan: 'the same map, minus assayed bodies', return: 'Earth position on return' };
      return { status: r.mapped ? 'covered' : 'gap', summary: { mapped: r.mapped, anchors: r.anchors, outside_bound: r.outside_bound.length }, by_step: plan.steps.map((s) => ({ step: s.id, facts: facts[s.id], status: r.mapped ? 'covered' : 'gap' })) };
    }
    if (plan.type === 'film-eclipse') {
      if (!life.eclipsePlan) return { status: 'gap', by_step: [], summary: { note: 'This page has no eclipse finder. Ask Claude to run this mission with the mission program.' } };
      const e = life.eclipsePlan({ moon: plan.target, site: plan.site, planet: plan.planet, jd: o.jd || 2461771.5, dv_budget_kms: o.dv_budget_kms || 40, radius_au: o.radius_au || 6 }), b = e.best, ok = !!b, day = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
      const facts = ok ? { transfer: 'on the ground by ' + day(b.landed_by_jd) + ' at the earliest', shadow: 'first eclipse at ' + b.site + ' starts ' + day(b.first_eclipse.starts_jd) + ', ' + b.first_eclipse.kind, site: e.choices.length + ' of ' + (e.choices.length + e.not_possible.length) + ' sites can see one; ' + b.site + ' on ' + b.moon + ' has the planet ' + b.planet_height_deg + ' degrees up', landing: b.fuel_left_kms + ' km/s left after landing', film: 'the Sun is gone for ' + b.first_eclipse.total_minutes + ' minutes', relay: 'light delay from real positions', record: 'places and laws have ids on the graph' } : {};
      return { status: ok ? 'covered' : 'gap', summary: e, by_step: plan.steps.map((s) => ({ step: s.id, facts: facts[s.id] || null, status: ok ? 'covered' : 'gap' })) };
    }
    if (plan.type === 'custom') { const sys = plan.target && life.SYSTEMS[plan.target], e = sys ? life.environment({ target: plan.target, jd: o.jd || 2461771.5, radius_au: o.radius_au || 6 }) : null, cannot = plan.steps.filter((s) => s.action === 'none').map((s) => s.id); return { status: e && e.status === 'covered' ? 'covered' : 'gap', summary: e || { note: plan.target ? 'The app has no craft that can fly to ' + plan.target + '.' : 'Name the moon this mission goes to.' }, no_action_for: cannot, by_step: plan.steps.map((s) => ({ step: s.id, facts: s.action === 'none' ? 'the craft has no action for this' : 'craft action: ' + s.action, status: e && s.action !== 'none' ? 'covered' : 'gap' })) }; }
    return { status: 'gap', by_step: [], summary: { note: 'No environment model for an unmapped mission type.' } };
  }

  // ---- the whole loop ----
  function run(o = {}) {
    const th = { ...DEFAULT_THRESHOLDS, ...(o.thresholds || {}) }, approved = o.approve_packs || [];
    const instructions = o.instructions || o.goal || '';
    const steps = [];
    steps.push({ n: 1, name: 'Mission instructions', out: instructions });
    const plan = decompose(instructions, o.steps, o.target);
    if (plan.type !== 'mining' && [].concat(o.keep_off || [], o.keep_out || []).length) throw new Error('Here keep_off and keep_out work on mining missions only. For a moon mission use a live flight (mission_fly), which has its own lists.');
    steps.push({ n: 2, name: 'Decompose', out: { type: plan.type, label: plan.label, target: plan.target, steps: plan.steps.map((s) => s.id), note: plan.note } });
    const before = coverage(plan, [], th);
    steps.push({ n: 3, name: 'Coverage on the live graph', out: { covered: before.filter((c) => c.covered).length, of: before.length } });
    const requests = gapRequests(plan, before, instructions, approved, th);
    steps.push({ n: 4, name: 'Write-back requests', out: { gaps: requests.length } });
    const overlay = packs.filter((p) => approved.includes(p.id));
    const added = overlay.map((p) => ({ pack: p.id, topic: p.topic.id, skills: p.skills.length, fnv1a: fnv1a(JSON.stringify(p)).toString(16), approved_by: 'Human0', where: 'local overlay for this run; the live SCW3 graph changes only after his build and deploy' }));
    steps.push({ n: 5, name: 'Add to graph', out: added.length ? added.map((a) => a.pack).join(', ') : 'nothing approved yet' });
    const after = coverage(plan, overlay, th), uncovered = after.filter((c) => !c.covered);
    steps.push({ n: 6, name: 'Re-run coverage', out: { covered: after.length - uncovered.length, of: after.length } });
    const env = environment(plan, { ...o, instructions });
    steps.push({ n: 7, name: 'Environment context', out: { status: env.status, covered: env.by_step.filter((e) => e.status === 'covered').length, of: env.by_step.length } });
    let gate = { open: true };
    if (!plan.type) gate = { open: false, rule: 'unmapped-mission-type', reason: plan.note };
    else if (plan.place_problem) gate = { open: false, rule: 'environment-gate', reason: plan.place_problem };
    else if (uncovered.length && !o.allow_uncovered) gate = { open: false, rule: 'coverage-gate', reason: uncovered.length + ' of ' + after.length + ' steps have no graph coverage (' + uncovered.map((c) => c.step).join(', ') + '). Approve the drafted pack, or override as the human.' };
    else if (env.status !== 'covered' && env.summary.not_possible) gate = { open: false, rule: 'environment-gate', reason: 'No landing site works: ' + (env.summary.not_possible.map((x) => (x.site ? x.site + ' on ' + x.moon + ': ' : '') + x.why).join(' ') || 'the graph has none to check.') };
    else if (env.status !== 'covered') gate = { open: false, rule: 'environment-gate', reason: (plan.type === 'custom' || plan.type === 'film-eclipse') && env.summary.note ? env.summary.note : 'The environment graph does not cover this mission. A builder agent must map it first.' };
    if (gate.open && (env.no_action_for || []).length && !o.allow_uncovered && !o.fly_without) gate = { open: false, rule: 'craft-gate', reason: 'The craft has no action for: ' + env.no_action_for.join(', ') + '. Human0 can let it fly without them.' };
    if (gate.open && uncovered.length) gate.override = 'Human0 overrode the coverage gate; uncovered steps (' + uncovered.map((c) => c.step).join(', ') + ') fly on the agent\'s built-in procedure.';
    let mission = null;
    if (gate.open) {
      const params = { ...o, goal: instructions };
      mission = plan.type === 'film-eclipse' || plan.type === 'custom' ? { agent: 'the caller, one decision at a time', score: null } : plan.type === 'search-for-life' ? life.runLifeMission({ ...params, target: plan.target }) : mining.runMission({ ...params, context: o.context });
    }
    steps.push({ n: 8, name: 'Execute', out: gate.open ? { agent: mission.agent, score: mission.score } : { blocked: gate } });
    const ledger = after.map((c) => ({ step: c.step, graph: c.covered ? { by: c.by, path: c.by === 'live graph' ? c.live.path : c.overlay.path, score: c.by === 'live graph' ? c.live.score : c.overlay.score } : null, environment: (env.by_step.find((e) => e.step === c.step) || {}).facts || null }));
    steps.push({ n: 9, name: 'Provenance ledger', out: ledger.length + ' steps recorded' });
    // which source answered each step: o.sources = { places, coverage }, set by the caller
    const from = { places: 'memory', coverage: 'saved Context Server answers', ...(o.sources || {}) }; env.answered_by = from.places; steps.forEach((s) => { s.answered_by = { 1: 'your words', 3: from.coverage, 6: from.coverage, 7: from.places, 8: 'app, flying on the numbers of: ' + from.places }[s.n] || 'app'; });
    const skills = after.filter((c) => c.covered).map((c) => skillOf(c, overlay));
    return { instructions, plan, thresholds: th, skills, coverage_before: before, write_back: requests, added, coverage_after: after, environment: env, gate, mission, ledger, steps };
  }

  // Threshold calibration for the local scorer. The threshold has one job: inside a mission type, tell a covered step
  // from a step the graph does not hold. Positives: every step of every mission type against the packs in its scope.
  // Negatives (in-domain): spaceflight steps these packs do not cover. A threshold works when min(positive) >
  // max(negative); the suggestion is the midpoint. Off-domain tasks (hockey rinks, wedding plans) are reported apart:
  // a score alone does not reject them (shared words), which is why step 2 classifies and step 3 checks scope first.
  const IN_DOMAIN_NEGATIVES = ['dock with the space station and transfer the crew', 'repair a solar array during a spacewalk', 'train astronauts for long-duration microgravity',
    'design life support for a lunar habitat', 'build a radio telescope on the far side of the Moon', 'test combustion stability in a rocket engine', 'track space debris and plan a collision avoidance maneuver', 'deorbit a dead satellite safely'];
  const OFF_DOMAIN = ['estimate sea level rise along the California coast', 'plan a wedding seating chart', 'file a small business tax return', 'resurface the ice at a hockey rink',
    'write a cover letter for a data engineer job', 'sample customer survey responses for a market study', 'relay race training plan for a high school team', 'mine bitcoin with a GPU rig'];
  function calibrate(extra = {}) {
    const rows = [], all = overlayIndex(packs), best = (task) => { const b = all.score(task)[0]; return { nearest: b.skill, score: r3(b.score) }; };
    for (const [type, T] of Object.entries(MISSION_TYPES)) {
      const scoped = packs.filter((p) => T.scope.includes(p.topic.id)); if (!scoped.length) continue;
      const idx = overlayIndex(scoped);
      T.steps('Europa').forEach(([id, task]) => { const b = idx.score(task)[0]; rows.push({ label: 'positive', type, step: id, task, nearest: b.skill, score: r3(b.score) }); });
    }
    IN_DOMAIN_NEGATIVES.concat(extra.negatives || []).forEach((task) => rows.push({ label: 'negative', task, ...best(task) }));
    OFF_DOMAIN.forEach((task) => rows.push({ label: 'off-domain', task, ...best(task) }));
    const sc = (l) => rows.filter((r) => r.label === l).map((r) => r.score), minP = Math.min(...sc('positive')), maxN = Math.max(...sc('negative'));
    return { rows, min_positive: minP, max_negative: maxN, separable: minP > maxN, suggested: r3((minP + maxN) / 2), in_use: DEFAULT_THRESHOLDS.local,
      off_domain_max: Math.max(...sc('off-domain')), note: 'Off-domain tasks can outscore real steps on shared words, so the score is the third filter, after the mission-type classifier and the scope check.' };
  }
  return { run, decompose, coverage, calibrate, gapRequests, skillOf, scoreStep, thresholds: (t) => ({ ...DEFAULT_THRESHOLDS, ...(t || {}) }), MISSION_TYPES };
}

if (typeof module !== 'undefined') module.exports = { createMissionLoop, overlayIndex, MISSION_TYPES, DEFAULT_THRESHOLDS, readSteps, stepsPrompt, CRAFT_ACTIONS };
