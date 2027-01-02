'use strict';
// How Space at Scale works, as nodes and links beside the universe: the programs and their tools, who may do what, the SCWs and what each lets
// an agent read, change and enter, the kinds of mission with their steps and moves, the rules that refuse a move, and the rule for which source
// answers which question.
//
// Everything is read from the running code: the tool lists by registering them, the SCW lists by making the SCWs, the moves and what refuses
// them by flying. Only the words that say what a rule means are written here, and the build stops when the code has a rule without words, or
// words without a rule. The programs don't read any of this back: it describes them. Changing a node here changes no program.
//
//   addSystem({ node, rel, has, all })   node(id, labels, props), rel(from, type, to, props), has(id), all(): every node so far as { id, labels, p }
//
// Every node carries the label SystemPart. None is a Place, so no tool that walks the universe meets one. A permission SCW has an id that
// starts with "scw:", because the universe's own spaces use SCW1 and SCW2 for other things.
const fs = require('fs'), path = require('path'), Module = require('module');
const file = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8'), slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const unquote = (s) => s.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, ' '), tidy = (s) => String(s).replace(/\s+/g, ' ').trim();

// ---------- the programs ----------
// starts_at: the file the program starts from. Its version is read there.
const PROGRAMS = {
  'program:mcp-server': { name: 'Space-at-Scale MCP server', starts_at: 'server.js', runs_in: 'scw:SCW2', says: 'The tools Claude calls about the universe, trips and missions. It keeps nothing for good: a comet or a universe you add is gone when it restarts.', version: () => /name:'scw-universe',version:'([^']+)'/.exec(file('server.js'))[1] },
  'program:app': { name: 'Space at Scale app', starts_at: 'app/app.js', runs_in: 'scw:SCW1', says: 'The 3D view of the solar system, the Local Bubble and the Milky Way, with the mission panel. The missions page is the same panel with Claude as the pilot.' },
  'program:missions': { name: 'Mission program', starts_at: 'run-missions.js', runs_in: 'scw:SCW1', says: 'Flies missions on Human0\'s own computer, one decision at a time, and saves them in Neo4j on his yes.', version: () => /VERSION = '([^']+)'/.exec(file('mission-program.js'))[1] },
  'program:outside-data': { name: 'Outside data program', starts_at: 'run-outside.js', runs_in: 'scw:SCW1', says: 'Asks a database outside the graph one question at a time, through the columns an agent\'s SCW lets it read.', version: () => /VERSION = '([^']+)'/.exec(file('outside-program.js'))[1] },
};
// The tools of the server, as the server registers them itself. zod is only a stand-in here: the names, words and hints are what is wanted.
function serverTools() {
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 'any' : any), apply: () => any }), load = Module._load, tools = [];
  Module._load = function (name, ...a) { return name === 'zod' ? { z: any } : load.call(this, name, ...a); };
  try { delete require.cache[require.resolve('./server.js')]; require('./server.js').buildServer({ appHtml: '', recorder: { registerTool: (name, m) => tools.push({ name, title: m.title, says: m.description, takes: Object.keys(m.inputSchema || {}), only_reads: !!(m.annotations && m.annotations.readOnlyHint) }), registerResource() {} } }); } finally { Module._load = load; delete require.cache[require.resolve('./server.js')]; }
  const tiers = require('./tiers.json'); return tools.map((t) => ({ ...t, needs_paid_hosting: (tiers.tools[t.name] || tiers.default) === 'paid' || undefined }));
}
// The two programs on his computer name each tool as tool('name', 'Title', 'what it does', ...), with RO or a read-only hint at the end when it only reads.
function localTools(f) {
  const s = '\'((?:[^\'\\\\]|\\\\.)*)\'', text = file(f), all = [...text.matchAll(new RegExp('\\btool\\(\'([a-z_]+)\', ' + s + ', ' + s + '([^\\n]*)', 'g'))], named = new Set([...text.matchAll(/\btool\('([a-z_]+)'/g)].map((m) => m[1]));
  const out = new Map(); all.forEach(([, name, title, says, rest]) => { if (!out.has(name)) out.set(name, { name, title: unquote(title), says: unquote(says), only_reads: /,\s*RO\);\s*$/.test(rest) || /readOnlyHint: true/.test(rest) }); });
  named.forEach((n) => { if (!out.has(n)) out.set(n, null); }); const lost = [...out].filter(([, v]) => !v).map(([n]) => n); if (lost.length) throw new Error('system-graph.js can\'t read the words of ' + lost.join(', ') + ' in ' + f); return [...out.values()];
}

// ---------- the rules ----------
// The words for each rule the code can refuse with. in: the file that refuses. bounds: the SCWs it holds in. Kinds:
//   list   a mission's SCW: its lists and dates          runtime  an agent walking between stars
//   flight what a craft may do in flight                 gate     what must be settled before a mission starts
//   plan   a plan for a universe where something never happened
const MISSION = 'scw:mission', TEAMS = ['scw:team-mission', 'scw:team-craft'], MINING = 'scw:mining-mission', WHATIF = 'scw:what-if-plan', CHANGED = 'scw:what-if-universe', WALK = 'scw:SCW1', REGION = 'scw:domain-region', ROUTE = 'scw:route-agent', OUTSIDE = ['scw:star-watch', 'scw:asteroid-scouting', 'scw:flight-review'];
const RULES = {
  'scw-read': ['list', 'mission-scw.js', 'The agent may look only at what is on its SCW\'s read list.'],
  'scw-write': ['list', 'mission-scw.js', 'The agent may change only what is on its SCW\'s write list. No list ever holds a skill of the Context Server.'],
  'scw-enter': ['list', 'mission-scw.js', 'The craft may go only into places on its SCW\'s enter list.'],
  'scw-action': ['list', 'mission-scw.js', 'The agent may take only the moves its SCW allows.'],
  'scw-dates': ['list', 'mission-scw.js', 'Nothing may run past the last date the mission is cleared for. Only a mining mission can be given one today. A first date is checked too, and no program sets one yet.'],
  'scw-closed': ['list', 'mission-scw.js', 'Once an SCW, or one above it, is closed or halted, nothing in it changes any more. Its record stays readable.'],
  'scw-amend': ['list', 'mission-scw.js', 'Only Human0 can change what a mission\'s SCW allows. Today that means one thing: his yes to a topic adds its skills to what the craft may read.'],
  'scw-narrow': ['list', 'mission-scw.js', 'A child SCW may hold only what its parent holds: lists, moves, region, fuel and dates.'],
  'scw-what-if': ['list', 'mission-scw.js', 'In a universe where something never happened, every step must say that it follows from that.'],
  'parent-exists': ['runtime', 'agent-runtime.js', 'An SCW needs a parent that is there.'],
  'unique-id': ['runtime', 'agent-runtime.js', 'Two SCWs can\'t have one name.'],
  capability: ['runtime', 'agent-runtime.js', 'An agent may do only what its SCW grants, servers included.'],
  anchor: ['runtime', 'agent-runtime.js', 'Agents move only between real stars of the catalog.'],
  radius: ['runtime', 'agent-runtime.js', 'An SCW needs a size.'],
  'bounds-narrow': ['runtime', 'agent-runtime.js', 'A child SCW sits whole inside its parent.'],
  'dims-narrow': ['runtime', 'agent-runtime.js', 'A child SCW has no more dimensions than its parent.'],
  'capabilities-narrow': ['runtime', 'agent-runtime.js', 'A child SCW can do only what its parent can.'],
  horizon: ['runtime', 'agent-runtime.js', 'The inside of a black hole is outside every SCW. Nothing crosses in.'],
  'max-step': ['runtime', 'agent-runtime.js', 'One step may be no longer than the SCW allows.'],
  script: ['runtime', 'agent-runtime.js', 'A scripted agent goes only to its next waypoint, like a Voyager probe.'],
  'scw-boundary': ['flight', 'live-mission.js', 'A craft stays inside the region its mission is cleared for, and inside the solar system. An agent walking between stars stays inside its SCW.', ['agent-runtime.js', 'mission-agent.js', 'life-mission.js']],
  'fuel-reserve': ['flight', 'live-mission.js', 'No move the remaining fuel can\'t pay for. A mining craft also keeps the fuel to come home.', ['mission-agent.js', 'life-mission.js']],
  'planetary-protection': ['flight', 'live-mission.js', 'Only a sterilized craft may land on a moon with an ocean.', ['life-mission.js']],
  'shadow-law': ['flight', 'live-mission.js', 'An eclipse can be filmed only where the planet stands above the horizon.'],
  evidence: ['flight', 'live-mission.js', 'A report may not claim more than the data on board supports.'],
  law: ['flight', 'mission-tables.js', 'A move is refused where a law of physics it rests on does not hold, with the reason the graph gives.'],
  'law-R3': ['flight', 'live-mission.js', 'In a changed universe, no route may need the speed of light or more.'],
  tether: ['flight', 'life-mission.js', 'A melt probe can\'t go deeper than its tether is long.'],
  sensor: ['flight', 'mission-agent.js', 'No mining without an assay, and no assay without a near-infrared spectrometer.'],
  unmapped: ['flight', 'mission-agent.js', 'A mission may plan only over a region the builder agent has mapped.'],
  'human-halt': ['flight', 'live-mission.js', 'Human0 can stop any SCW at any time, and everything below it stops too.', ['agent-runtime.js', 'mission-agent.js', 'life-mission.js']],
  region: ['flight', 'space-graph.js', 'A craft passes through a region, such as the Local Bubble. A region is nobody\'s parent.'],
  'no-link': ['flight', 'space-graph.js', 'A craft goes from a place only to its parent or its child on the graph, one link at a time.'],
  'unmapped-mission-type': ['gate', 'mission-loop.js', 'A goal of an unknown kind has to be broken into steps before anything is planned.'],
  'environment-gate': ['gate', 'mission-loop.js', 'A mission starts only when the place it goes to is on the space graph.'],
  'coverage-gate': ['gate', 'mission-loop.js', 'A mission starts only when every step has a skill, on the Context Server or in a topic Human0 approved. He can drop the rule for one mission, and the record says so.'],
  'craft-gate': ['gate', 'mission-loop.js', 'A step the craft has no move for has to be dropped by Human0 before the mission starts.'],
  order: ['plan', 'what-if-program.js', 'A plan is made in order: each step after the ones it needs.'],
  'what-if-facts': ['plan', 'what-if-program.js', 'A step must name the facts of the changed universe it rests on.'],
  words: ['plan', 'what-if-program.js', 'A step says in plain words what is done and why it is so in that universe.'],
  'own-numbers': ['plan', 'what-if-program.js', 'A step brings no numbers or dates of its own. The program works them out from the facts, and gives none where a fact is unknown.'],
  'second-reader': ['plan', 'what-if-program.js', 'A plan counts only after an agent that did not make it has read it.'],
};
const RULE_FILES = ['agent-runtime.js', 'mission-scw.js', 'mission-agent.js', 'life-mission.js', 'live-mission.js', 'mission-loop.js', 'mission-tables.js', 'what-if-program.js', 'space-graph.js'];
// Rules that a program keeps without giving them a name. shows: words that must stand in the file, so a rule that is taken out of the code can't stay here.
const UNNAMED = {
  'team-clock': { in: 'team-program.js', shows: 'A teammate is still earlier in time', by: 'program:missions', bounds: ['scw:team-mission', 'scw:team-craft'], kind: 'craft in a team', says: 'A craft makes no move while a teammate it listens to is earlier in time. One that makes no move for ten minutes is left behind, and nothing it sends from then on arrives.' },
  'team-ground': { in: 'mission-team.js', shows: 'Only one craft may change a landing site', by: 'program:missions', bounds: ['scw:team-mission', 'scw:team-craft'], kind: 'craft in a team', says: 'No two craft of a team may change the same landing site. A craft that was given none is a scout and lands nowhere.' },
  'team-size': { in: 'mission-team.js', shows: 'A team has 2 to ', by: 'program:missions', bounds: ['scw:team-mission'], kind: 'craft in a team', says: 'A team has 2 to ' + require('./mission-team.js').MAX_CRAFT + ' craft.' },
  'outside-columns': { in: 'outside-program.js', shows: 'has no permission to read ', by: 'program:outside-data', bounds: OUTSIDE, kind: 'what an SCW lists', says: 'An agent may read only the columns of the outside database that its SCW permits. It is asked again right before every query.' },
  'outside-edge': { in: 'outside-program.js', shows: 'lies outside that SCW\\\'s edge', by: 'program:outside-data', bounds: OUTSIDE, kind: 'what an SCW lists', says: 'An agent may ask only about things that lie inside its SCW\'s edge.' },
};
// Every rule a file can refuse with, found in its text.
function rulesIn(f) {
  const out = new Set(); for (const m of file(f).matchAll(/(?:\brule: |\b(?:deny|refuse|no)\()'([a-z][A-Za-z0-9-]*)'/g)) { if (m[1] === 'scw-') ['read', 'write', 'enter'].forEach((w) => out.add('scw-' + w)); else out.add(m[1]); }
  if (['live-mission.js', 'mission-agent.js', 'life-mission.js'].includes(f)) if (/human-halt/.test(file(f))) out.add('human-halt'); return out;
}
function checkRules() {
  const found = new Map(); RULE_FILES.forEach((f) => rulesIn(f).forEach((r) => found.set(r, (found.get(r) || new Set()).add(f)))); const bad = [];
  for (const [r, fs_] of found) { if (!RULES[r]) bad.push('the rule ' + r + ' in ' + [...fs_].join(', ') + ' has no words here'); else { const known = [RULES[r][1], ...(RULES[r][3] || [])]; [...fs_].filter((f) => !known.includes(f)).forEach((f) => bad.push('the rule ' + r + ' is also in ' + f)); known.filter((f) => !fs_.has(f)).forEach((f) => bad.push('the rule ' + r + ' is no longer in ' + f)); } }
  for (const r in UNNAMED) if (!file(UNNAMED[r].in).includes(UNNAMED[r].shows)) bad.push(UNNAMED[r].in + ' no longer says "' + UNNAMED[r].shows + '", so the rule ' + r + ' may be gone');
  for (const r in RULES) if (!found.has(r)) bad.push('no code refuses with the rule ' + r + ' any more'); if (bad.length) throw new Error('system-graph.js and the code disagree: ' + bad.join('; ') + '.');
}
// Which program refuses with which file. The mission program never flies a mining mission or the fixed-rules life mission, so those files are not its rules.
const REFUSES_IN = { 'agent-runtime.js': ['program:mcp-server'], 'mission-agent.js': ['program:mcp-server', 'program:app'], 'life-mission.js': ['program:mcp-server', 'program:app'], 'what-if-program.js': ['program:missions'], 'mission-scw.js': ['program:mcp-server', 'program:app', 'program:missions'], 'live-mission.js': ['program:mcp-server', 'program:app', 'program:missions'], 'mission-loop.js': ['program:mcp-server', 'program:app', 'program:missions'], 'mission-tables.js': ['program:mcp-server', 'program:app', 'program:missions'], 'space-graph.js': ['program:mcp-server', 'program:app', 'program:missions'] };
const ONLY = { 'scw-what-if': ['program:missions'], 'law-R3': ['program:missions'] }; // only the mission program ever flies or plans in a changed universe

// ---------- the agents: what each one is for, and where the code says so ----------
const ROLES = {
  'role:pilot': { name: 'Pilot', kind: 'autonomous', in: 'live-mission.js', works_in: [MISSION], tools: ['mission_fly', 'mission_start', 'mission_coverage', 'mission_approve', 'mission_look_up', 'mission_film', 'mission_save', 'mission_log'], says: 'Claude, one call per decision. It sees only the craft\'s sensors and picks one open move at a time. The simulator checks the move before it happens.' },
  'role:team-lead': { name: 'Team lead', kind: 'autonomous', in: 'mission-team.js', works_in: ['scw:team-mission'], tools: /^team_/, of: 'program:missions', says: 'Splits the goal, gives each craft its own goal and landing sites, writes to the craft and asks for the save. It never flies.' },
  'role:craft-pilot': { name: 'Craft pilot', kind: 'autonomous', in: 'run-missions.js', works_in: ['scw:team-craft'], of: 'program:missions', says: null },
  'role:builder': { name: 'Builder', kind: 'code', in: 'mission-agent.js', works_in: [MINING], tools: ['region_build'], says: 'Maps a region before anyone flies in: every body inside it with its catalog estimate, the planets and the balance points.' },
  'role:mining-agent': { name: 'Mining agent', kind: 'code', in: 'mission-agent.js', works_in: [MINING], tools: ['mission_run', 'mission_loop'], says: 'Takes a goal such as an amount of platinum, picks targets, flies, assays, mines, plans again when a target delivers less, and comes home. Its choices are fixed rules, not a model.' },
  'role:scripted-craft': { name: 'Scripted craft', kind: 'code', in: 'mission-agent.js', works_in: [MINING], tools: ['mission_run'], says: 'Flies a list of waypoints in order, like a Voyager probe. It never plans again.' },
  'role:life-agent': { name: 'Life search by fixed rules', kind: 'code', in: 'life-mission.js', works_in: [MISSION], tools: ['mission_loop'], says: 'Flies a search for life from launch to report by fixed rules, in one go. The app flies it too, when Fixed rules is picked. No choice in it is a model\'s.' },
  'role:route-walker': { name: 'Route walker', kind: 'code', in: 'agent-runtime.js', works_in: [ROUTE], tools: ['agent_route_trace', 'agent_scw_spawn'], says: 'Walks one path of the Context Server, from domain to skill, between real stars. Each step is checked before it happens.' },
  'role:topic-drafter': { name: 'Topic drafter', kind: 'autonomous', in: 'mission-replan.js', works_in: [MISSION], tools: ['mission_draft'], says: 'Drafts the smallest topic that covers a step the Context Server has no skill for. It may name only servers already verified.' },
  'role:topic-checker': { name: 'Topic checker', kind: 'autonomous', in: 'mission-replan.js', works_in: [MISSION], tools: ['mission_draft'], says: 'Reads a drafted topic without knowing who wrote it or why, and looks for what is wrong with it.' },
  'role:history-writer': { name: 'History writer', kind: 'autonomous', in: 'history-prompts.js', works_in: [WHATIF], tools: ['what_if_history', 'what_if_paper'], says: 'Drafts the history a what-if needs, with a paper and a quote behind each claim.' },
  'role:star-watcher': { name: 'Star watcher', kind: 'autonomous', in: 'outside-map.js', works_in: [OUTSIDE[0]], tools: /^outside_/, of: 'program:outside-data', live: 'agent:star-watcher', says: 'Asks how much a real star dims when a planet crosses in front of it.' },
  'role:asteroid-scout': { name: 'Asteroid scout', kind: 'autonomous', in: 'outside-map.js', works_in: [OUTSIDE[1]], tools: /^outside_/, of: 'program:outside-data', live: 'agent:asteroid-scout', says: 'Has no permission to read any column of the outside database, so every question of its own is refused.' },
  'role:flight-analyst': { name: 'Flight analyst', kind: 'autonomous', in: 'outside-map.js', works_in: [OUTSIDE[2]], tools: /^outside_/, of: 'program:outside-data', live: 'agent:flight-analyst', says: 'Asks about the rows of a saved flight, such as how fast a probe went down.' },
  'role:plan-reader': { name: 'Second reader', kind: 'autonomous', in: 'history-prompts.js', works_in: [WHATIF], tools: ['what_if_history', 'what_if_plan'], says: 'Reads a drafted history or a finished plan that it did not make, before it counts.' },
};
// The three agents of the plugin, in their own files, and the two that run inside Neo4j Aura.
const pluginAgents = () => fs.readdirSync(path.join(__dirname, '../agents')).filter((f) => f.endsWith('.md')).sort().map((f) => { const t = fs.readFileSync(path.join(__dirname, '../agents', f), 'utf8'), g = (k) => tidy(new RegExp('^' + k + ': (.*)$', 'm').exec(t)[1]); return { key: g('name'), says: g('description'), text: t, f: 'agents/' + f }; });
const pilotFile = () => { const t = /const PILOT = `([\s\S]*?)`;/.exec(file('run-missions.js'))[1], g = (k) => tidy(new RegExp('^' + k + ': (.*)$', 'm').exec(t)[1]); return { says: g('description'), tools: g('tools').split(', ').map((x) => x.split('__').pop()) }; };

// ---------- moves, by flying ----------
// Flies every kind of live mission many times with a pilot that picks at random, to see which moves each kind really opens and which rule really
// refuses which move. The same numbers every time, so the same answer.
const random = (n) => { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function parts() {
  const core = require('./physics-core.js'), life = require('./life-mission.js'), scw = require('./mission-scw.js'), G = require('./mission-graph.js').createMissionGraph({ core, life, agent: require('./mission-agent.js'), scw, spaceGraph: require('./space-graph.js'), universe: require('./universe.js'), positions: require('./mission-flight.js').SITE_POSITIONS, runner: () => ({ off: true }) });
  return { core, life, scw, G };
}
function fly(k, SCW, { kind, moon, seed, tight, team }) {
  const LIVE = require('./live-mission.js'), R = random(seed * 7919 + kind.length), y = k.life.eclipse_systems[moon], eclipse = kind === 'search-for-life' ? null : { sky: k.life.sky(y.planet), core: require('./eclipse-core.js') }, world = { core: k.core, life: kind === 'search-for-life' ? k.life : { ...k.life, SYSTEMS: k.life.eclipse_systems }, pos: k.life.pos };
  const sites = y.sites.map((s) => s[0]), lists = SCW.missionLists({ id: 'try', planet: y.planet, target: moon, sites, ...(team ? { board: 'board:try' } : {}) }), lim = { radius_au: tight === 'region' ? 4 : 40, dv_budget_kms: tight === 'fuel' ? 9 + seed % 9 : 60 }, own = { ...lists }; if (tight === 'site') own.write = lists.write.filter((n) => !n.includes('#')); if (tight === 'dates') lim.not_after_jd = 2461771.5 + 1400;
  const box = SCW.createMissionScw({ id: 'mission:try', ...own, ...lim, ...(team ? { actions: SCW.ACTIONS.concat(SCW.TEAM_ACTIONS) } : {}) }), finds = { says: (f) => 'found ' + f.kind, replan: (f) => ({ ...f, objective: 'Look at it', status: 'covered', skills: [] }), records: [], covered: () => true };
  const sim = LIVE.createLiveMission(world, { kind, target: moon, goal: kind, seed, scw: box, eclipse, team: !!team, sterilized: tight !== 'dirty', replanner: finds }), pick = (a) => a[Math.floor(R() * a.length)], opened = new Set(), refused = new Set();
  const args = (o) => { const a = { ...o.args }; if ('window' in a) { a.window = pick([1, 2, 3]); a.route = pick(['efficient', 'fast']); } if ('site' in a && /site name/.test(a.site)) a.site = pick(sites); if ('passes' in a) a.passes = 1; if ('days' in a) a.days = o.action === 'melt' ? 120 : 30; if ('power' in a) a.power = pick(['normal', 'high']); if ('eclipse' in a) Object.assign(a, { eclipse: 1, start_minutes_before: 30, stop_minutes_after: 30 }); if ('claim' in a) a.claim = pick(['total', 'partial', 'none']); if ('evidence' in a) a.evidence = pick(LIVE.EVIDENCE); return a; };
  for (let i = 0; i < 60 && !sim.over; i++) { const o = sim.options(); o.forEach((x) => opened.add(x.action)); const go = o.filter((x) => x.action !== 'finish' || R() < 0.05), x = pick(go.length ? go : o), r = sim.act(x.action, args(x)); if (r.refused) refused.add(r.rule + '|' + x.action); }
  return { opened, refused };
}
function flights(P) {
  const open = {}, refused = new Set(); let n = 0;
  return P.G.open('memory').then((o) => P.G.use(o, (k) => {
    const films = Object.keys(k.life.eclipse_systems).filter((m) => k.life.eclipse_systems[m].sites.some((s) => (k.life.eclipse_systems[m].positions || {})[s[0]])), HARSH = require('./live-mission.js').HARSH;
    for (const kind of ['search-for-life', 'film-eclipse', 'custom']) { open[kind] = new Set(); const moons = (kind === 'film-eclipse' ? films : Object.keys(k.life.SYSTEMS)).filter((m) => HARSH[m]);
      for (const tight of [null, null, null, 'fuel', 'region', 'site', 'dates', 'dirty']) moons.forEach((moon) => { for (let seed = 1; seed <= 3; seed++) { n++; const r = fly(k, P.scw, { kind, moon, seed: seed + (tight ? tight.length * 10 : 0), tight }); r.opened.forEach((a) => open[kind].add(a)); r.refused.forEach((x) => refused.add(x)); } }); }
    const t = fly(k, P.scw, { kind: 'search-for-life', moon: 'Europa', seed: 1, team: true }); open.team = t.opened;
    return { open, refused, n, films, lands: Object.keys(k.life.SYSTEMS), k, systems: k.life.eclipse_systems };
  }));
}

async function addSystem({ node, rel, has, all }) {
  checkRules(); const add = (id, label, p) => { node(id, ['SystemPart', label], p); return id; }, P = parts(), F = await flights(P), SCW = P.scw, out = {};
  const star = new Map(); for (const n of all()) if (n.labels.has('Star') && n.p.name && !star.has(n.p.hyg_name || n.p.name)) star.set(n.p.hyg_name || n.p.name, n.id);
  const place = (x) => { const m = /^SCW6#(s[a-z]l\d)$/.exec(x), id = m ? m[1].toUpperCase() : x; return has(id) ? id : null; };

  // ---- the SCWs an agent works in ----
  const APART = 'The universe has spaces with the ids SCW1 and SCW2 too. Those are places. This is a permission.', scw = (id, p) => add(id, 'PermissionScw', p), bound = (a, b, p) => rel(a, 'BOUNDED_BY', b, p);
  scw('scw:SCW0', { name: 'SCW0', scw_id: 'SCW0', holds: 'everything Human0 runs', says: 'The outermost bounded space. Everything else is inside it.', not_the_same_as: 'The universe\'s SCW0 is the multiverse. That is a place. This is a permission.' });
  const AR = require('./agent-runtime.js'), RT = AR.createRuntime({ stars: require('./stars.json') }), root = RT.scws.get(AR.ROOT_ID);
  scw(WALK, { name: root.name, scw_id: 'SCW1', radius_ly: root.radius_ly, dims: root.dims, may: root.capabilities, longest_step_ly: root.laws.max_step_ly, says: 'The app and its agents. No mission and no agent of Space at Scale may do more than this SCW allows.', not_the_same_as: APART }); rel(WALK, 'CENTERED_ON', 'SUN');
  scw('scw:SCW2', { name: 'Space-at-Scale MCP Server', scw_id: 'SCW2', says: 'The server that answers questions about the universe.', not_the_same_as: APART });
  scw('scw:SCW3', { name: 'Maxey0 Context Plane', scw_id: 'SCW3', says: 'How things are done: domains, topics, concepts and skills. It is the master for every skill. Nothing here copies it.' });
  ['scw:SCW1', 'scw:SCW2', 'scw:SCW3'].forEach((x) => bound(x, 'scw:SCW0', { by: 'Human0\'s own definition: SCW0 is the outermost space' }));
  const few = Object.keys(AR.DOMAIN_ANCHORS).length; let sample = null;
  // one region of 25 light years around a star for each Context Server domain the runtime has a star for
  for (const d in AR.DOMAIN_ANCHORS) { RT.traceRoutes({ paths: [{ domain: d, topic: 't', concept: 'c', skill: 's', agents: [] }] }); const s = RT.scws.get('SCW1:' + d), its = [...RT.scws.values()].find((x) => x.parent === s.id); if (!sample) { sample = { s, its }; scw(REGION, { name: 'The region of a domain', radius_ly: s.radius_ly, dims: s.dims, may: s.capabilities, longest_step_ly: s.laws.max_step_ly, says: 'One for each of the ' + few + ' Context Server domains that has a star here. A path of any other domain is refused, because no star stands for it yet.' }); bound(REGION, WALK); scw(ROUTE, { name: 'A route walker\'s SCW', radius_ly: s.radius_ly, dims: its.dims, may: its.capabilities.filter((c) => !/mcp/.test(c)), also_may: 'use the servers that its own path names, and no other', longest_step_ly: its.laws.max_step_ly, says: 'The smallest sphere around the domain\'s star that holds the path, never larger than the region.' }); bound(ROUTE, REGION); } const at = star.get(s.center_star); if (!at) throw new Error('No star on the graph for the region of ' + d + ': ' + s.center_star);
    scw('scw:region:' + d, { name: s.name, scw_id: s.id, domain: d, radius_ly: s.radius_ly, dims: s.dims, may: s.capabilities, longest_step_ly: s.laws.max_step_ly, says: 'Where an agent walks a path of the domain ' + d + '.' }); bound('scw:region:' + d, REGION); rel('scw:region:' + d, 'CENTERED_ON', at); }
  // a mission's own SCW, one for each moon a craft can go to, exactly as the program makes it before Human0 takes anything away
  const OWN = ['its own craft', 'its own log', 'the queue of drafted topics'], WAY = { read: 'LETS_READ', write: 'LETS_CHANGE', enter: 'LETS_ENTER' }, moves = (id, list) => list.forEach((a) => rel(id, 'PERMITS', 'move:' + a));
  const lists = (id, l) => { const lost = []; for (const w in WAY) l[w].forEach((x) => { const at = place(x); if (at) rel(id, WAY[w], at); else if (!/^(craft|log|queue|board|skill):/.test(x)) lost.push(w + ' ' + x); }); if (lost.length) throw new Error(id + ' lists what is not on the graph: ' + lost.join(', ')); };
  scw(MISSION, { name: 'A mission\'s SCW', region_au: 6, fuel_kms: 40, may_be_set: 'region, fuel, and places to keep off or out of, before launch', also_reads: ['its own craft and log', 'the skills that cover its plan'], also_changes: OWN, says: 'Every mission gets one of its own, for the moon it goes to. Places can be taken away before launch, and none is ever added. In flight, only Human0\'s yes to a topic changes it: the skills of that topic join what the craft may read.' }); bound(MISSION, WALK); moves(MISSION, SCW.ACTIONS);
  for (const moon in F.systems) { const y = F.systems[moon], id = 'scw:mission-to-' + slug(moon), l = SCW.missionLists({ id: 'x', planet: y.planet, target: moon, sites: y.sites.map((s) => s[0]) }); scw(id, { name: 'A mission\'s SCW at ' + moon, says: 'What a mission to ' + moon + ' may look at, change and enter before Human0 takes anything away.' }); bound(id, MISSION); lists(id, l); }
  // mining: the default region of mission_run
  const mining = P.G.use(await P.G.open('memory'), (k) => { const region = k.mining.buildRegion({}), g = SCW.createMiningScw({ goal: 'x', bodies: region.bodies.map((b) => b.name), stops: region.planets.concat(region.anchors.map((a) => a.id)), radius_au: region.scw.radius_au, dv_budget_kms: 40 }); return { v: g.scw.view(), region }; });
  scw(MINING, { name: 'A mining mission\'s SCW', may_be_set: 'region, fuel, last date, and places to keep off or out of, before launch', region_au: mining.v.limits.radius_au, fuel_kms: mining.v.limits.dv_budget_kms, mapped_on_jd: mining.region.jd, also_reads: ['its own craft and log', 'the skills it uses'], also_changes: OWN.slice(0, 2), says: 'What a mining mission may look at, change and enter in the usual region, on the usual start date. Another region or date gives other lists. It never changes a planet.' }); bound(MINING, WALK); lists(MINING, mining.v); moves(MINING, SCW.MINING_ACTIONS);
  scw(TEAMS[0], { name: 'A team\'s SCW', most_craft: require('./mission-team.js').MAX_CRAFT, says: 'Holds what all craft of a team may do together, and nothing one of them was told to keep off.' }); bound(TEAMS[0], WALK); moves(TEAMS[0], SCW.ACTIONS.concat(SCW.TEAM_ACTIONS));
  scw(TEAMS[1], { name: 'A team craft\'s SCW', also_reads: ['the team\'s message board'], says: 'One for each craft of a team. No two craft may change the same landing site.' }); bound(TEAMS[1], TEAMS[0]); moves(TEAMS[1], SCW.ACTIONS.concat(SCW.TEAM_ACTIONS));
  const KINDS = Object.keys(require('./history-plan.js').STEPS), PLANS = { may: KINDS, also_reads: ['the facts of that universe'], also_changes: ['the plan\'s own log'] }; scw(CHANGED, { name: 'A changed universe', ...PLANS, says: 'One for each universe where something never happened. It holds the facts of that universe and nothing of Human0\'s own.' }); bound(CHANGED, 'scw:SCW0', { by: 'Human0\'s own definition: SCW0 is the outermost space' });
  scw(WHATIF, { name: 'A what-if plan\'s SCW', ...PLANS, says: 'Reads only the facts of one changed universe and writes only the plan\'s log. Its parent is that universe, so nothing of Human0\'s own universe gets in.' }); bound(WHATIF, CHANGED);
  // the outside data program's agents: which columns each may read, and the place that is its edge
  require('./outside-map.js').AGENTS.forEach((a) => { const id = 'scw:' + a.scw.split(':')[1], cols = Object.entries(a.reads).flatMap(([t, c]) => c.map((x) => t + '.' + x)); if (!OUTSIDE.includes(id) || !has(a.within)) throw new Error('An outside agent works in an SCW that system-graph.js does not know: ' + a.scw); scw(id, { name: a.scw_name, may_read_columns: cols.length ? cols : ['none'], asks_only_about: 'things inside its edge', live_copy: a.scw, says: 'As the setup of the outside data program makes it. Its live copy on the graph, ' + a.scw + ', is what the program goes by, and Human0 can change that one.' }); bound(id, WALK); rel(id, 'CENTERED_ON', a.within, { edge: true }); });

  // ---- the moves ----
  const LIVE = require('./live-mission.js'), T = require('./mission-tables.js'), PLAN = require('./history-plan.js').STEPS, MINES = { consult: 'Look up the skill for this phase', sense: 'Look around', fly: 'Fly to a body or a balance point', survey: 'Assay a body on arrival', mine: 'Take material from a body', return: 'Fly home to Earth' }, MESSAGE = 'Write to the team';
  const probe = SCW.createMissionScw({ id: 'x', ids: { craft: 'its own craft', log: 'its own log', planet: 'the planet', target: 'THE MOON', home: 'Earth', drafts: 'the queue of drafted topics', board: 'the team\'s message board' }, read: [], write: [], enter: [], radius_au: 1, dv_budget_kms: 1 }), word = (x) => x.filter(Boolean).map((n) => (n === 'SCW6' ? 'the solar system' : n.startsWith('THE MOON#') ? 'the landing site' : n.toLowerCase().startsWith('the moon') ? 'the moon' : n));
  const some = { window: 'N', route: 'chosen', choice: 'one of two ways', mode: 'tour', site: 'a site', passes: 1, days: 'some', power: 'normal', instrument: 'instrument', evidence: 'a grade' }, SAYS = { launch: 'Leave Earth in a launch window, on the efficient or the fast route', respond: 'Handle a fault', capture: 'Go into orbit, by gravity assists or straight', scan: 'Scan a landing site from orbit', land: 'Land at a site, or hop to another', melt: 'Melt down through the ice', sample: 'Test the ocean', study: 'Study something the craft found', film: 'Film an eclipse', report: 'Send the results home, with a grade of evidence', wait: 'Let time pass', message: MESSAGE };
  SCW.ACTIONS.concat(SCW.TEAM_ACTIONS).forEach((a, i) => { const t = probe.touches(a, { site: 'x' }, 'x'); add('move:' + a, 'Move', { name: a, says: SAYS[a] || LIVE.describe(a, some), looks_at: word(t.read).concat(a === 'study' ? ['the skills of the new plan'] : []), changes: word(t.write), enters: word(t.enter), only_in_a_team: SCW.TEAM_ACTIONS.includes(a) || undefined, idx: i }); });
  const mineScw = SCW.createMiningScw({ goal: 'x', bodies: ['Ceres'], stops: [], radius_au: 1, dv_budget_kms: 1 }).scw, plain = { 'craft:m1': 'its own craft', 'log:m1': 'its own log', 'skill:x': 'the skill of this phase', 'SCW7:ceres': 'the body', 'SCW7:earth': 'Earth', SCW6: 'the solar system' }, say = (l) => l.map((x) => { if (!plain[x]) throw new Error('A mining move touches ' + x + ', which has no words'); return plain[x]; });
  SCW.MINING_ACTIONS.forEach((a, i) => { const t = mineScw.touches(a, { target: 'Ceres', skill: 'x' }); add('move:' + a, 'Move', { name: a, says: MINES[a], looks_at: say(t.read), changes: say(t.write), enters: say(t.enter), only_when_mining: true, idx: 100 + i }); });
  const AT = { sun: 'in the solar system', planet: 'at the planet', moon: 'at the moon' }; for (const m in T.MOVES) T.MOVES[m].laws.forEach((c) => rel('move:' + m, 'NEEDS', 'law:' + c, { where: AT[T.MOVES[m].at] })); // the move is refused where the law does not hold

  // ---- the kinds of mission, their steps, and the question each step puts to the Context Server ----
  const ML = require('./mission-loop.js'), step = (id, of, label, n, p, before) => { add(id, label, { ...p, idx: n }); rel(id, 'IS_STEP_OF', of, { n }); if (before) rel(id, 'COMES_AFTER', before); return id; };
  const KIND = { 'film-eclipse': F.films, 'search-for-life': F.lands };
  for (const k in ML.MISSION_TYPES) { const M = ML.MISSION_TYPES[k], id = 'mission-kind:' + k; let last = null; add(id, 'MissionKind', { name: M.label, key: k, topics_that_count: M.scope, saved_by: k === 'mining' ? 'nothing yet: a mining flight is not saved' : 'the mission program, after Human0\'s yes', flown_by: k === 'mining' ? 'fixed rules' : k === 'search-for-life' ? 'Claude, one decision at a time, or fixed rules when picked in the app' : 'Claude, one decision at a time' });
    M.steps('the moon').forEach(([s, task], i) => { last = step('mission-step:' + k + ':' + s, id, 'MissionStep', i + 1, { name: s, task }, last); rel(last, 'ASKS', 'question:how', { ask: 'How do we do this: ' + task + '?' }); });
    (KIND[k] || []).forEach((m) => rel(id, 'FLIES_TO', 'SCW8:' + slug(F.systems[m].planet) + '/' + slug(m))); rel(id, 'RUNS_IN', k === 'mining' ? MINING : MISSION); (k === 'mining' ? SCW.MINING_ACTIONS : [...F.open[k]].sort()).forEach((a) => rel(id, 'HAS_MOVE', 'move:' + a)); }
  if (KIND['film-eclipse'].length < 1) throw new Error('No moon to film an eclipse from');
  add('mission-kind:custom', 'MissionKind', { name: 'A kind nobody has a recipe for', key: 'custom', says: 'Claude breaks the goal into 3 to 10 steps. Each step is checked like any other.', saved_by: 'the mission program, after Human0\'s yes', flown_by: 'Claude, one decision at a time' }); rel('mission-kind:custom', 'RUNS_IN', MISSION); [...F.open.custom].sort().forEach((a) => rel('mission-kind:custom', 'HAS_MOVE', 'move:' + a)); F.lands.forEach((m) => rel('mission-kind:custom', 'FLIES_TO', 'SCW8:' + slug(F.systems[m].planet) + '/' + slug(m)));
  add('mission-kind:what-if-flyby', 'MissionKind', { name: 'A flyby in a changed history', key: 'what-if-flyby', says: 'A plan, not a flight: past a body as it would be if something had never happened.', saved_by: 'the mission program, after Human0\'s yes', flown_by: 'nobody: it is only planned' }); rel('mission-kind:what-if-flyby', 'RUNS_IN', WHATIF);
  Object.keys(PLAN).forEach((s, i) => { const id = 'mission-step:what-if-flyby:' + s; add(id, 'MissionStep', { name: s, says: PLAN[s].says, task: PLAN[s].task, idx: i + 1 }); rel(id, 'IS_STEP_OF', 'mission-kind:what-if-flyby', { n: i + 1 }); rel(id, 'ASKS', 'question:how', { ask: 'How do we do this: ' + PLAN[s].task + '?' }); }); Object.keys(PLAN).forEach((s) => { (PLAN[s].after || []).forEach((b) => rel('mission-step:what-if-flyby:' + s, 'COMES_AFTER', 'mission-step:what-if-flyby:' + b)); PLAN[s].laws.forEach((c) => rel('mission-step:what-if-flyby:' + s, 'NEEDS', 'law:' + c, { where: 'in the solar system' })); });

  // ---- what can happen on the way ----
  const FINDS = require('./mission-replan.js').FINDS, TASK = /const FAULT_TASK = (\{[^}]*\})/.exec(file('mission-program.js'))[1], fault = Object.fromEntries([...TASK.matchAll(/(\w+): '([^']*)'/g)].map((m) => [m[1], m[2]]));
  for (const k in FINDS) { const f = FINDS[k], id = 'find:' + k; add(id, 'Find', { name: f.label, says: tidy(f.says('a landing site')), objective: f.objective, task: f.steps[0][1], topics_that_count: f.scope, value: 'a game value: nobody knows whether it is there' }); rel(id, 'CALLS_FOR', 'move:replan'); rel(id, 'ASKS', 'question:how', { ask: 'How do we do this: ' + f.steps[0][1] + '?' }); }
  for (const k in LIVE.FAULTS) { const f = LIVE.FAULTS[k], id = 'fault:' + k; add(id, 'Fault', { name: k, says: f.says, choices: Object.entries(f.options).map(([a, b]) => a + ': ' + b), task: fault[k], value: 'a game value' }); rel(id, 'CALLS_FOR', 'move:respond'); if (fault[k]) rel(id, 'ASKS', 'question:how', { ask: 'How do we do this: ' + fault[k] + '?' }); }

  // ---- who answers which question ----
  const MARKS = require('./mission-ask.js').MARKS, head = file('mission-ask.js').split('\n').filter((l) => /^\/\/ {3}\w+ {2,}/.test(l)).map((l) => /^\/\/ {3}(\w+)\s{2,}(.*\?)\s+(.*)$/.exec(l)), ASKED = Object.fromEntries(head.filter(Boolean).map(([, m, q, who]) => [m, { q, who }])), KEY = { how: 'context-server', space: 'neo4j', app: 'app', rows: 'outside-database', human: 'human0' };
  if (JSON.stringify(Object.keys(MARKS)) !== JSON.stringify(Object.keys(ASKED)) || Object.keys(MARKS).some((m) => !KEY[m])) throw new Error('The marks of mission-ask.js and the words above them disagree: ' + Object.keys(MARKS) + ' and ' + Object.keys(ASKED));
  const RULE = add('routing-rule:who-answers-what', 'RoutingRule', { name: 'Who answers what', says: 'Every question gets its mark before anything is looked up, and the mark alone decides who is asked. A source refuses a question with another mark. One that has nothing leaves a gap, and one that can\'t be reached stops the run. Neither is ever answered from another source.', in_code: 'mission-ask.js', read_by_the_program: false, note: 'This node describes the rule. The programs carry it in their own code, so changing it here changes nothing they do.' });
  const SAY = { how: 'The master for every skill.', space: 'The space graph, this database.', app: 'The program or the app that flies the craft.', rows: 'Tables of readings kept outside the graph.', human: 'The mission and outside data programs take his yes only from himself, in a question box or his own window. The public tool mission_fly stores nothing, and takes his yes as Claude passes it on.' };
  for (const m in MARKS) { const q = 'question:' + m, s = 'source:' + KEY[m]; add(q, 'QuestionKind', { name: m, mark: m, asks: ASKED[m].q }); add(s, 'Source', { name: MARKS[m], says: SAY[m] }); rel(q, 'ANSWERED_BY', s, { only: true }); rel(RULE, 'SORTS', q); }
  rel('source:context-server', 'RUNS_IN', 'scw:SCW3'); rel('source:human0', 'HALTS', WALK, { says: 'Halting an SCW stops everything below it. Any one below can be halted by itself' }); node('source:human0', [], { may: ['approve a topic', 'approve a save', 'close places to a craft or a team', 'halt any SCW'] });

  // ---- the programs, their tools and the rules they enforce ----
  for (const id in PROGRAMS) { const p = PROGRAMS[id]; if (!fs.existsSync(path.join(__dirname, p.starts_at))) throw new Error(p.name + ' has no ' + p.starts_at); add(id, 'Program', { name: p.name, says: p.says, version: p.version ? p.version() : undefined, starts_at: p.starts_at }); rel(id, 'RUNS_IN', p.runs_in); }
  const CONSULTS = { 'program:mcp-server': ['how', 'space', 'app'], 'program:app': ['how', 'space', 'app', 'human'], 'program:missions': ['how', 'space', 'app', 'human'], 'program:outside-data': ['how', 'space', 'app', 'rows', 'human'] }; for (const p in CONSULTS) CONSULTS[p].forEach((m) => rel(p, 'CONSULTS', 'source:' + KEY[m], p === 'program:app' && ['how', 'space'].includes(m) ? { through: 'the tools of the MCP server, on the missions page' } : {}));
  ['program:missions', 'program:outside-data'].forEach((p) => rel(RULE, 'ENFORCED_BY', p));
  const toolId = new Map(), tools = { 'program:mcp-server': serverTools(), 'program:missions': localTools('run-missions.js'), 'program:outside-data': localTools('run-outside.js') };
  for (const p in tools) tools[p].forEach((t, i) => { const id = 'tool:' + t.name; if (toolId.has(p + t.name)) throw new Error('Two tools called ' + t.name + ' in ' + p); const full = [...toolId.values()].includes(id) ? id + '@' + p.slice(8) : id; toolId.set(p + t.name, full); add(full, 'Tool', { ...t, idx: i }); rel(full, 'OFFERED_BY', p); if (t.name === 'mission_start' && p === 'program:missions' || /asks? Human0 (once|in a question box|himself)|Shows Human0/i.test(t.says)) rel(full, 'ASKS', 'question:human', { ask: 'Do you approve this?' }); });
  const MEANS = Object.fromEntries([.../const EVIDENCE_MEANS = \{(.*?)\};/.exec(file('live-mission.js'))[1].matchAll(/(\w+): '([^']*)'/g)].map((m) => [m[1], m[2]])); if (LIVE.EVIDENCE.some((e) => !MEANS[e])) throw new Error('The grades of evidence in live-mission.js can\'t be read');
  for (const r in RULES) { const [kind, f, says, also] = RULES[r], id = 'scw-rule:' + r.toLowerCase(), files = [f, ...(also || [])]; add(id, 'ScwRule', { name: r, says, kind: { list: 'what an SCW lists', runtime: 'agents walking between stars', flight: 'a craft in flight', gate: 'before a mission starts', plan: 'a plan in a changed universe' }[kind], in_code: files, ...(r === 'evidence' ? { grades: LIVE.EVIDENCE.map((e) => e + ': ' + MEANS[e]) } : {}) }); new Set(ONLY[r] || files.flatMap((x) => REFUSES_IN[x])).forEach((p) => rel(id, 'ENFORCED_BY', p));
    const live = files.includes('live-mission.js') || files.includes('mission-tables.js'), mines = files.includes('mission-agent.js') || files.includes('mission-tables.js'), where = kind === 'plan' ? [WHATIF] : r === 'scw-what-if' ? [WHATIF] : kind === 'list' ? [MISSION, MINING, ...TEAMS, ...(['scw-read', 'scw-action', 'scw-closed'].includes(r) ? [WHATIF] : [])] : kind === 'gate' ? [MISSION, ...(r === 'craft-gate' ? [] : [MINING]), ...TEAMS] : [...(live || files.includes('life-mission.js') ? [MISSION, ...(live ? TEAMS : [])] : []), ...(mines ? [MINING] : []), ...(files.includes('agent-runtime.js') ? [WALK, REGION, ROUTE] : []), ...(files.includes('space-graph.js') ? [MISSION, ...TEAMS] : []), ...(r === 'human-halt' ? [CHANGED, WHATIF] : [])]; new Set(where).forEach((s) => rel(id, 'BOUNDS', s)); }
  for (const r in UNNAMED) { const u = UNNAMED[r], id = 'scw-rule:' + r; add(id, 'ScwRule', { name: r, says: u.says, kind: u.kind, in_code: [u.in], no_name_in_code: true }); rel(id, 'ENFORCED_BY', u.by); u.bounds.forEach((b) => rel(id, 'BOUNDS', b)); }
  const met = new Set(F.refused), NOTE = 'A rule can refuse more moves than these: only the ones seen or written out are linked.', also = (r, m, seen) => { if (!met.has(r + '|' + m)) rel('scw-rule:' + r.toLowerCase(), 'REFUSES', 'move:' + m, { seen, note: NOTE }); }; Object.keys(T.MOVES).forEach((m) => also('law', m, 'mission-tables.js')); also('shadow-law', 'film', 'live-mission.js'); also('law-R3', 'launch', 'live-mission.js'); also('tether', 'melt', 'life-mission.js');
  F.refused.forEach((x) => { const [r, a] = x.split('|'); if (!RULES[r]) throw new Error('A flight was refused by a rule without words: ' + r); rel('scw-rule:' + r.toLowerCase(), 'REFUSES', 'move:' + a, { seen: 'in ' + F.n + ' test flights with a pilot that picks at random', note: NOTE }); });
  rel('scw-rule:dims-narrow', 'BASED_ON', 'law:S0'); rel('scw-rule:shadow-law', 'BASED_ON', 'law:L9'); rel('scw-rule:law-r3', 'BASED_ON', 'law:R3'); rel('scw-rule:law', 'BASED_ON', 'law:E1', { note: 'and on every law a move needs' });

  // ---- the agents ----
  const uses = (role, p, list) => list.forEach((t) => { const id = toolId.get(p + t); if (!id) throw new Error(role + ' uses the tool ' + t + ', which ' + p + ' does not have'); rel(role, 'USES_TOOL', id); }), pilot = pilotFile(), homeOf = (t) => Object.keys(tools).filter((p) => toolId.has(p + t));
  for (const id in ROLES) { const r = ROLES[id]; if (!fs.existsSync(path.join(__dirname, r.in))) throw new Error(r.name + ': no ' + r.in); add(id, 'AgentRole', { name: r.name, kind: r.kind === 'code' ? 'fixed rules' : 'a Claude agent', says: r.says || pilot.says, in_code: r.in, live_copy: r.live }); r.works_in.forEach((s) => rel(id, 'ACTS_IN', s));
    if (id === 'role:craft-pilot') uses(id, r.of, pilot.tools); else if (r.tools instanceof RegExp) uses(id, r.of, tools[r.of].map((t) => t.name).filter((n) => r.tools.test(n))); else r.tools.forEach((t) => { const h = homeOf(t); if (!h.length) throw new Error(r.name + ' uses the tool ' + t + ', which no program has'); h.forEach((p) => rel(id, 'USES_TOOL', toolId.get(p + t))); }); }
  pluginAgents().forEach((a) => { const id = 'role:' + a.key, named = tools['program:mcp-server'].map((t) => t.name).filter((n) => a.text.includes('`' + n + '`')); add(id, 'AgentRole', { name: a.key.split('-').map((w) => (w === 'scw' ? 'SCW' : w[0].toUpperCase() + w.slice(1))).join(' '), kind: 'a Claude agent', says: a.says, in_code: a.f }); rel(id, 'ACTS_IN', WALK); uses(id, 'program:mcp-server', named); });
  require('./system-aura-agents.json').agents.forEach((a) => { add('role:' + slug(a.name), 'AgentRole', { name: a.name, kind: 'an agent inside Neo4j Aura', says: a.says, own_tools: a.tools, in_code: a.file }); rel('role:' + slug(a.name), 'CONSULTS', 'source:neo4j'); });

  // ---- the loop every mission goes through, and the checks, from the tables in the docs that the tests hold to the code ----
  const doc = (f) => fs.readFileSync(path.join(__dirname, '../docs/agents', f), 'utf8'), LOOP = 'process:mission-loop', CHECKS = 'process:mission-checks'; let last = null;
  add(LOOP, 'Process', { name: 'The mission loop', says: 'From Human0\'s words to a scored flight.', in_code: 'mission-loop.js, docs/agents/MISSION-LOOP.md' }); rel(LOOP, 'RUNS_IN', WALK);
  const rows = doc('MISSION-LOOP.md').split('\n').map((l) => /^\| (\d+) \| ([^|]+) \| (.+) \| ([^|]+) \|$/.exec(l)).filter(Boolean); if (rows.length !== 14) throw new Error('The mission loop has ' + rows.length + ' steps in its table, not 14'); rows.forEach(([, n, name, says, built]) => { last = step('loop-step:' + slug(name), LOOP, 'LoopStep', +n, { name: tidy(name), says: tidy(says.replace(/[*`]/g, '')), built: tidy(built.replace(/[*`]/g, '')) }, last); });
  add(CHECKS, 'Process', { name: 'The checks of any mission', says: 'Ten checks from the goal to the save, each settled by one source.', in_code: 'mission-program.js, docs/agents/MISSION-PROGRAM.md' }); rel(CHECKS, 'RUNS_IN', MISSION);
  const para = tidy(/## The 10 checks of any mission\n+([\s\S]*?)\n\n/.exec(doc('MISSION-PROGRAM.md'))[1]).replace(/\.$/, '').split(' · '); if (para.length !== 10) throw new Error('Found ' + para.length + ' checks, not 10'); const BY = [[/context server/i, 'how'], [/neo4j/i, 'space'], [/human0/i, 'human'], [/program|sensors/i, 'app']]; last = null;
  para.forEach((t) => { const m = /^(\d+) (.*?) \((.*?)\)(.*)$/.exec(t); if (!m) throw new Error('A check that can\'t be read: ' + t); last = step('check:' + m[1] + '-' + slug(m[2]).slice(0, 40), CHECKS, 'MissionCheck', +m[1], { name: tidy(m[2]), says: tidy(m[2] + ' (' + m[3] + ')' + m[4]) }, last); BY.filter(([re]) => re.test(m[3] + (+m[1] === 10 ? m[4] : ''))).forEach(([, k]) => rel(last, 'ANSWERED_BY', 'source:' + KEY[k])); });
  out.test_flights = F.n; out.tools = Object.fromEntries(Object.entries(tools).map(([p, t]) => [p, t.length])); return out;
}
// Link types that the outside data program writes itself, as saved records. The map leaves them out: that program's setup would meet a second node of
// the same name and stop.
const NOT_IN_THE_MAP = require('./outside-map.js').NEW;
module.exports = { addSystem, NOT_IN_THE_MAP, RULES, rulesIn, checkRules, serverTools, localTools, PROGRAMS, ROLES };
