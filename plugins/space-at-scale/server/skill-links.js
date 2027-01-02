'use strict';
// Puts the skills that saved missions used on the space graph, as copies, and links them. The Context Server stays the master.
//
//   (step:Event)-[:GUIDED_BY]->(skill:Skill)          the agent named this skill as the one it used for the step
//   (step:Event)-[:CHECKED_BY]->(check:Evaluation)    the law checks that were made for that step, by the number they share
//   (skill:Skill)-[:RESTS_ON]->(law:Law)              the skill's own words state what the law says; the words are on the link
//
// A place gets no link from a skill: the step HAPPENS_AT it, and the check is APPLIED_TO it. A skill holds anywhere, whatever place its text gives as an example.
//
// What is written has to be on record. A link to a skill needs the agent's own word on that step, and a step at which the skill was not open
// to the agent gets none. Whether it was open is read from the record (skills_open, from version 1.5.0), from the page's own rule, or from the
// flight's file, flown again. When nothing shows it, the link says "not recorded". Whatever can't be linked is listed with the reason.
//
// A Skill node is one wording of one skill: its id holds a fingerprint of the label and the description. When the master changes, the old copy
// stays, because old decisions were made on it, and it is marked out of date. A saved record is never touched: this only adds nodes and links
// next to it, and a second run adds nothing. None of the mission tools shows an agent a Skill node: how a step is done is still asked of the Context Server.
const crypto = require('crypto'), { assertLink, asNodes } = require('./link-tenses.js'), { GraphError } = require('./graph-http.js');
const LINK_NAMES = ['GUIDED_BY', 'CHECKED_BY', 'RESTS_ON'], MASTER = 'Maxey0 Context Server';

// ---- which law a skill rests on: words in its own label or description that state what the law states ----
// [law, words, why these words mean that law]. The words found are kept on the link, so anyone can judge them. A skill with none of them gets no link.
const WORDS = [
  ['P5', /\blight[- ]delay(ed)?\b|\bsend and receive times\b/i, 'a signal arrives only after the light time'],
  ['C5', /\bdownlink (budget|rate)\b|\blink budget\b/i, 'distance and noise set how fast a radio link can talk'],
  ['L9', /\bplanet covers the Sun\b|\bshadow of the planet\b|\bthe planet hides (the )?Earth\b/i, 'a body in the way cuts light and radio'],
  ['L11', /\bbent by the air\b/i, 'air bends light'],
  ['C3', /\bprice the fuel\b/i, 'a change of speed costs fuel'],
  ['O13', /\bleg between two orbits\b|\bHohmann\b|\bvis-viva\b/i, 'half an ellipse is the cheap way between two orbits'],
  ['E2', /\bKepler's laws\b/i, 'the law is named'],
  ['O6', /\bgravity assist\b/i, 'the law is named'],
  ['O7', /\bL1-L5 of a\b|\bLagrange (points?|anchors?)\b/i, 'five points move with a pair of bodies'],
  ['F5', /\baerocapture\b|\baerobraking\b/i, 'air slows a craft'],
  ['M9', /\bP and S arrival times\b/i, 'shakes cross rock and ice at a speed set by stiffness'],
  ['T1', /\btidal (stress|force)\b|\bopen and close with the tide\b/i, 'a pull that is stronger on the near side stretches a body'],
];
// A law whose own name, two words or more, stands in the skill's text is stated by it too. Words that are denied ("no gravity assist") state nothing,
// and neither does a skill from a field where the same words mean something else.
const FIELDS = new Set(['engineering', 'math-physical-sciences']), BEFORE = /\b(no|not|cannot|\w+n['’]t|without|never|nor|neither|none|zero|ignor\w+|exclud\w+|except|avoid\w*|skip\w*|lack\w*|neglect\w*|omit\w*|disregard\w*|free of|instead of|rather than|unlike)\b|\bnon-$/i, AFTER = /^\s*:?\s*((is|are|was|were|be|being|stays?|can|may|should|must)\s+){0,2}(\w+\s+)?(not|never|cannot|\w+n['’]t|negligible|ignored|neglected|disregarded|forbidden|skipped|unused|omitted|excluded|left out)\b/i;
// A denial anywhere before the words in their sentence, or right after them, counts. That can leave out a law that belongs there; a law that doesn't belong there is the worse fault.
const denied = (text, m) => BEFORE.test(text.slice(0, m.index).split(/[.;](?=\s)/).pop().replace(/\bnot only\b/gi, '')) || AFTER.test(text.slice(m.index + m[0].length));
const nameOf = (l) => String(l.name || '').split(/[:(]/)[0].trim(), esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function lawsOf(skill, laws) {
  if (skill.domain && !FIELDS.has(skill.domain)) return [];
  const text = skill.name + '. ' + (skill.how || ''), out = new Map(), said = (re) => { for (const m of text.matchAll(new RegExp(re.source, 'gi'))) if (!denied(text, m)) return m[0]; return null; };
  for (const [code, re, because] of WORDS) { const l = laws.find((x) => x.code === code), m = l && said(re); if (m) out.set(l.id, { evidence: m, because }); }
  for (const l of laws) { const n = nameOf(l); if (out.has(l.id) || !/\S \S/.test(n) || n.length > 60) continue; const m = said(new RegExp('\\b' + esc(n) + '\\b')); if (m) out.set(l.id, { evidence: m, because: 'the law is named' }); }
  return [...out].map(([id, p]) => ({ id, ...p }));
}

// ---- a skill's text, from the file of the flight that used it ----
const print = (name, how) => crypto.createHash('sha256').update(JSON.stringify([name, how || null])).digest('hex');
const node = (t) => { const text_sha256 = print(t.name, t.how), n = { id: 'skill:' + t.skill_id + '@' + text_sha256.slice(0, 8), text_sha256, out_of_date: false, ...t }; for (const k in n) if (n[k] === null || n[k] === undefined) delete n[k]; return n; };
// Every skill this flight had, by its id. packs: the topics that come with the program. server: what the Context Server was called at the time.
function textsOf({ live = {}, skills = {}, approved = [], server, at }, packs = []) {
  const out = new Map(), paths = new Map(); for (const t in live) for (const p of (live[t].paths || [])) if (!paths.has(p.skill)) paths.set(p.skill, { ...p, at: live[t].asked_at });
  for (const id in skills) { const k = skills[id], p = paths.get(id); if (!k || !k.label || !p) continue; out.set(id, node({ skill_id: id, copy_of: MASTER, on_context_server: true, name: k.label, how: k.desc, domain: p.domain, topic: p.topic, concept: p.concept, primary_agent: k.primary, checker_agent: k.checker, copied_from: MASTER + (versionOf(server) ? ' ' + versionOf(server) : ''), copied_at: p.at || at })); }
  for (const p of approved.concat(packs)) for (const s of p.skills) { if (out.has(s[0])) continue; const who = (r) => p.agents[(s[5].find((a) => a[1] === r) || [])[0]]; out.set(s[0], node({ skill_id: s[0], copy_of: 'topic ' + p.id + ', written for the ' + MASTER, name: s[2], how: s[3], topic: p.topic.id, concept: s[1], primary_agent: who('primary'), checker_agent: who('checker'), copied_from: 'the topic ' + p.id + (approved.includes(p) ? ', approved by Human0 for this flight' : ', which comes with the mission program'), copied_at: at })); }
  return out;
}
const textsOfRun = (run, packs) => textsOf({ live: run.live, skills: run.skills, approved: run.packs, server: run.context_server, at: run.created_at }, packs);

// ---- what the graph holds now ----
const MISSIONS = `MATCH (m:SavedRecord:Mission) WHERE coalesce(m.kind, '') <> 'team' AND ($ids IS NULL OR m.id IN $ids)
RETURN m.id AS id, m.goal AS goal, m.context_server AS server, m.finished_at AS finished_at, m.skills_used AS used, [(a:Agent)-[:FLEW]->(m) | {id: a.id, by: a.decided_by}] AS pilots,
 [(m)-[:GUIDED_BY]->(k:Skill) | [k.skill_id, k.name]] AS mission_has,
 COLLECT { MATCH (e:SavedRecord:Event)-[:IS_IN_MISSION_SCW]->(m) WHERE e.id CONTAINS ':step-' RETURN {id: e.id, skill: e.skill, open: e.skills_open, has: [(e)-[:GUIDED_BY]->(k:Skill) | k.skill_id], checked: [(e)-[:CHECKED_BY]->(v) | v.id]} ORDER BY e.seq } AS steps,
 COLLECT { MATCH (v:SavedRecord:Evaluation)-[:IS_IN_MISSION_SCW]->(m) RETURN {id: v.id, n: v.seq} } AS checks ORDER BY m.finished_at, m.id`;
const HELD = 'MATCH (k:SavedRecord:Skill) RETURN k{.*} AS k, [(k)-[:RESTS_ON]->(l:Law) | l.id] AS laws';
const STATE = `RETURN EXISTS { (:LinkType {name: 'FILMED', load_finished: true}) } AS finished, COLLECT { MATCH (t:LinkType) WHERE t.name IN $names RETURN t.name } AS types`;
const LAWS = 'MATCH (l:Law) RETURN l.id AS id, l.code AS code, coalesce(l.name, l.law) AS name ORDER BY l.id';

// Setting SCW0's id to itself changes nothing and makes a second window's write wait for this one, so a step never gets two wordings.
// ---- the one write. Nodes and links are added, never changed, but for the mark on a copy: whether the master still says the same. ----
const WRITE = `MATCH (top:Place {id: 'SCW0'}) SET top.id = top.id WITH top
CALL (top) { UNWIND $types AS t WITH top, t WHERE NOT EXISTS { MATCH (x:LinkType {name: t.name}) WHERE NOT x:SavedRecord } MERGE (n:SavedRecord {id: t.id}) ON CREATE SET n:LinkType, n += t MERGE (n)-[:SCOPED_TO]->(top) RETURN count(*) AS types }
CALL () { UNWIND $guided AS l MATCH (f:SavedRecord {id: l.from}) WHERE (f:Mission OR NOT EXISTS { MATCH (f)-[:GUIDED_BY]->(o:Skill) WHERE o.id <> l.to }) AND ($skills[l.to] IS NOT NULL OR EXISTS { (:SavedRecord:Skill {id: l.to}) }) MERGE (t:SavedRecord {id: l.to}) ON CREATE SET t:Skill, t += $skills[l.to] MERGE (f)-[x:GUIDED_BY]->(t) ON CREATE SET x = l.props RETURN count(*) AS guided }
CALL () { UNWIND $checked AS l MATCH (f:SavedRecord:Event {id: l.from}) MATCH (t:SavedRecord:Evaluation {id: l.to}) MERGE (f)-[x:CHECKED_BY]->(t) ON CREATE SET x = l.props RETURN count(*) AS checked }
CALL () { UNWIND $rests AS l MATCH (f:SavedRecord:Skill {id: l.from}) MATCH (t:Law {id: l.to}) MERGE (f)-[x:RESTS_ON]->(t) ON CREATE SET x = l.props RETURN count(*) AS rests }
CALL () { UNWIND $lists AS l MATCH (k:SavedRecord:Skill {id: l.id}) WHERE k.links_json <> l.links_json SET k.links_json = l.links_json RETURN count(*) AS lists }
CALL () { UNWIND $marks AS m MATCH (k:SavedRecord:Skill {id: m.id}) SET k += m.set RETURN count(*) AS marks }
RETURN guided, checked, rests`;

const versionOf = (s) => (/\d+(\.\d+)+\S*/.exec(String(s || '').replace(/,.*/, '')) || [])[0]; // '1.4.1', 'maxey0-context-plane 1.4.1' and 'maxey0-context-plane 1.4.1, asked live' are one version
// One line for the question box, before the save. decisions: from one flight or several.
function saysSkills(decisions, checks) {
  const d = decisions.filter((x) => x.skill && (!x.skills_open || x.skills_open.includes(x.skill))), n = new Set(d.map((x) => x.skill)).size, many = (k, one, more) => k + ' ' + (k === 1 ? one : more), laws = many(checks, 'law check to its step', 'law checks to their steps'), first = ' The first time, ' + LINK_NAMES.length + ' nodes that say what these links mean come with it.';
  return n ? 'It also links ' + many(d.length, 'step', 'steps') + ' to the ' + many(n, 'skill', 'skills') + ' Claude named, and ' + laws + '. A skill that is not on the graph yet is copied there, and linked to a law when its own words state that law.' + first : 'It also links ' + laws + '. Claude named no skill on this flight.' + first;
}
const step = (id) => { const m = /^event:(.+):step-(\d+)$/.exec(id); return m && { run: m[1], n: +m[2] }; };
// cfg: from graph-http.js settings(). read: the reader, which cannot write. context: the Context Server's client.
function createSkillLinker({ cfg, read, context, timeoutMs = 30000, fetch: f = (...a) => fetch(...a), clock = () => new Date().toISOString() }) {
  // flights: Map of mission id -> { texts: Map, open: async () => Map(step number -> ids) or null }, for the flights whose file is on this computer.
  // ask: also ask the Context Server, for texts no file holds and to compare every copy with its master.
  async function look({ ids = null, flights = new Map(), packs = [], ask = false } = {}) {
    const [rows, held, laws, [state]] = await Promise.all([read(MISSIONS, { ids }), read(HELD), read(LAWS), read(STATE, { names: LINK_NAMES })]), have = new Map(held.map((r) => [r.k.id, r.k])), rested = new Map(held.map((r) => [r.k.id, r.laws])), now = clock();
    if (!state.finished) throw new GraphError('half', 'The map in this database is only partly loaded, so no skill is linked. Load it again with node load.js --replace, then run this once more.');
    rows.sort((a, b) => (flights.has(b.id) ? 1 : 0) - (flights.has(a.id) ? 1 : 0)); // the flights whose words are on file come first, so the others can use the same copy
    const plan = { missions: rows.length, mission_ids: rows.map((m) => m.id), missions_with_file: rows.filter((m) => flights.has(m.id)).length, skills: [], guided: [], checked: [], rests: [], lists: [], marks: [], left_out: [], unlawed: [], newer: [], gone: [], not_there: [], from_topic: [], unsure: [], no_file: [], new_types: LINK_NAMES.filter((n) => !state.types.includes(n)), not_asked: null }, fresh = new Map(), asked = new Map(), own = textsOf({ approved: [], at: undefined }, packs); let server = null;
    const live = async (id) => { if (!ask) return null; if (!asked.has(id) && plan.not_asked) return null; if (!asked.has(id)) { try { if (!server) { const v = await context.version(); server = MASTER + ' ' + v.version; } const a = await context.skill(id); asked.set(id, a); } catch (e) { if (e.code === 'refused' && /unknown skill/i.test(e.message)) asked.set(id, null); else { plan.not_asked = e.message; return null; } } } return asked.get(id); };
    for (const m of rows) {
      const flight = flights.get(m.id), pilot = m.pilots.length === 1 ? m.pilots[0] : null, texts = (flight && flight.texts) || new Map(), out = (n, skill, why) => plan.left_out.push({ mission: m.id, step: n, skill, why }); const page = !!pilot && /on the missions page$/.test(pilot.by || ''); let shown, why = null; // the flight is flown again only when a step needs it
      if (!flight) plan.no_file.push({ mission: m.id, page, damaged: (flights.damaged || []).includes(m.id) });
      const text = async (name) => { // the skill the agent named, by its id or its exact label
        const by = (map) => map.get(name) || [...map.values()].find((t) => t.name.toLowerCase() === name.toLowerCase()), mine = by(texts); if (mine) return { t: mine, from: 'the flight\'s own file' };
        // without a file: a copy from the version this flight used, else what the Context Server says now, and the link says which
        const v = versionOf(m.server), kept = v && [...have.values(), ...fresh.values()].find((k) => (k.skill_id === name || k.name.toLowerCase() === name.toLowerCase()) && k.copy_of === MASTER && versionOf(k.copied_from) === v); if (kept) return { t: kept, from: 'a copy from the same version of the Context Server as the flight used' };
        const a = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) ? await live(name) : null; if (a) return { newer: v !== versionOf(server), t: node({ skill_id: name, copy_of: MASTER, on_context_server: true, name: a.label, how: a.desc, domain: a.domain, topic: a.topic, concept: a.concept, primary_agent: a.primary, checker_agent: a.checker, copied_from: server, copied_at: now }), from: versionOf(server) && versionOf(server) === versionOf(m.server) ? 'the Context Server, read after the flight, in the same version as during it' : 'the Context Server ' + versionOf(server) + ', read after the flight, which used ' + (v || 'a version nobody recorded') + '. The words may be newer than the decision' };
        const p = by(own); return p ? { topic: true, t: { ...p, copied_at: now }, from: p.copied_from + ', read after the flight. The words may be newer than the decision' } : null;
      };
      const link = async (from, n, name, props) => { const got = await text(name); if (!got) { out(n, name, plan.not_asked ? 'its text is on the Context Server, which did not answer. A later run can still add it' : ask ? 'no source has a skill with this name' : 'its text is not in the flight\'s file'); return false; } const t = got.t; if (!fresh.has(t.id)) fresh.set(t.id, t); if (from === m.id && plan.guided.some((l) => l.from === from && l.to === t.id)) return true; if (got.newer) plan.newer.push({ mission: m.id, step: n, skill: t.skill_id }); if (got.topic) plan.from_topic.push({ mission: m.id, step: n, skill: t.skill_id }); plan.guided.push({ from, to: t.id, props: { ...props, text_from: got.from, linked_at: now } }); return true; };
      const found = new Set();
      for (const e of m.steps) {
        const s = step(e.id); if (!s || 'mission:' + s.run !== m.id) continue; const checks = m.checks.filter((v) => v.n === s.n && v.id.startsWith('evaluation:' + s.run + ':' + s.n + '-')); checks.forEach((v) => { if (!e.checked.includes(v.id)) plan.checked.push({ from: e.id, to: v.id, props: { linked_at: now } }); });
        const name = String(e.skill || '').trim(); if (!name) continue; found.add(name); if (e.has.includes(name) || e.has.some((x) => { const k = [...have.values()].find((q) => q.skill_id === x); return k && k.name.toLowerCase() === name.toLowerCase(); })) continue;
        const got = await text(name), id = got && got.t.skill_id; let open = Array.isArray(e.open) ? e.open : null, from = 'the record'; if (!open && page) { open = [id]; from = 'the save from the missions page, which takes no skill that Claude was not shown'; }
        if (!open && flight) { if (shown === undefined) shown = await flight.open().catch((x) => { why = 'its file could not be flown again: ' + x.message; return null; }); if (shown && shown.has(s.n)) { open = shown.get(s.n); from = 'the flight\'s own file, flown again'; } }
        if (got && open && !open.includes(id)) { out(s.n, name, 'the agent named it, and it was not open to the agent at this step'); continue; }
        if (!open && got) plan.unsure.push({ mission: m.id, step: s.n, skill: id, why: flight ? why || 'its file does not show this step' : (flights.damaged || []).includes(m.id) ? 'its file on this computer can\'t be read' : 'its file is not on this computer' });
        await link(e.id, s.n, name, { named_by: pilot ? pilot.id : 'not recorded', was_open: open ? 'yes' : 'not recorded', ...(open ? { was_open_from: from } : {}) });
      }
      // a name the record holds for the whole mission and for no step: linked at that level, and the link says so
      for (const name of new Set((m.used || []).map((x) => String(x).trim()).filter(Boolean))) if (!found.has(name) && !m.mission_has.flat().some((x) => x.toLowerCase() === name.toLowerCase())) await link(m.id, null, name, { named_by: pilot ? pilot.id : 'not recorded', was_open: 'not recorded', level: 'the whole mission: the record does not say at which step' });
    }
    const all = new Map([...have, ...fresh].map(([id, k]) => [id, have.get(id) || k]));
    for (const [id, k] of all) {
      const links = lawsOf(k, laws).map((l) => ({ from: id, type: 'RESTS_ON', to: l.id, props: { evidence: l.evidence, because: l.because } })), before = have.has(id) ? JSON.parse(have.get(id).links_json || '[]') : [], known = new Set(before.map((l) => l.to)), add = links.filter((l) => !known.has(l.to)), whole = before.concat(add), list = JSON.stringify(whole), there = rested.get(id) || []; plan.rests.push(...whole.filter((l) => !there.includes(l.to) && laws.some((x) => x.id === l.to))); // against the links themselves: an older load.js takes them off
      if (!have.has(id)) plan.skills.push({ ...k, links_json: list }); else if (add.length) plan.lists.push({ id, links_json: list }); if (!whole.length) plan.unlawed.push(k.skill_id);
      if (ask) { const a = await live(k.skill_id); if (!plan.not_asked) { const set = a ? { on_context_server: true, out_of_date: print(a.label, a.desc) !== k.text_sha256 } : { on_context_server: false, out_of_date: k.copy_of === MASTER }; if (!a) (k.copy_of === MASTER ? plan.gone : plan.not_there).push(k.skill_id); if (k.on_context_server !== set.on_context_server || k.out_of_date !== set.out_of_date) plan.marks.push({ id, set: { ...set, compared_with: server, compared_at: now } }); } }
    }
    if (plan.not_asked) { plan.marks = []; plan.gone = []; plan.not_there = []; } // a server that stopped answering partway: a copy is compared with it for all, or for none
    plan.out_of_date = [...all].filter(([id, k]) => { const m = plan.marks.find((x) => x.id === id); return m ? m.set.out_of_date : k.out_of_date; }).map(([, k]) => k.skill_id); plan.out_of_date = plan.out_of_date.filter((x) => !plan.gone.includes(x)); plan.adds = { skills: plan.skills.length, links: plan.guided.length + plan.checked.length + plan.rests.length, marks: plan.marks.length }; plan.nothing = !plan.adds.skills && !plan.adds.links && !plan.adds.marks; return plan;
  }
  // Only what look() found, and only on Human0's yes, which the caller has asked him for.
  async function write(plan) {
    if (plan.nothing) return { linked: true, skills: 0, links: 0, marks: 0 }; const S = ['SavedRecord', 'Skill']; for (const l of plan.guided) assertLink('GUIDED_BY', { id: l.from, labels: l.from.startsWith('mission:') ? ['Mission'] : ['Event'] }, { id: l.to, labels: S }, l.props); for (const l of plan.checked) assertLink('CHECKED_BY', { id: l.from, labels: ['Event'] }, { id: l.to, labels: ['Evaluation'] }, l.props); for (const l of plan.rests) assertLink('RESTS_ON', { id: l.from, labels: S }, { id: l.to, labels: ['Law'] }, l.props);
    const types = asNodes().filter((t) => LINK_NAMES.includes(t.name)).map((t) => Object.fromEntries(Object.entries({ ...t, for_skills: true }).filter(([, v]) => v !== undefined))); let body;
    try { const res = await f(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: cfg.auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ statement: WRITE, parameters: { types, skills: Object.fromEntries(plan.skills.map((k) => [k.id, k])), guided: plan.guided, checked: plan.checked, rests: plan.rests, lists: plan.lists, marks: plan.marks }, accessMode: 'WRITE', includeCounters: true }) }); body = JSON.parse(await res.text()); } catch (e) { throw new GraphError('unreachable', 'The line to Neo4j broke while the skills were being linked, so the links may be there already or not at all. Run node run-missions.js link-skills once more: it adds only what is missing, and nothing twice. Your saved missions are not touched.'); }
    if (body.errors && body.errors[0]) throw new GraphError('query', 'Neo4j did not take the skill links (' + body.errors[0].code + '). Nothing was linked.'); const r = body.data && body.data.values && body.data.values[0]; if (!r) throw new Error('This database does not hold the Space at Scale map, so nothing was linked.');
    // what Neo4j itself counted: less than the plan when another window linked the same missions between the list and the yes
    const c = body.counters || {}, made = { nodes: c.nodesCreated, links: c.relationshipsCreated }, want = { nodes: plan.skills.length + plan.new_types.length, links: plan.adds.links + plan.new_types.length }, as_listed = made.nodes === want.nodes && made.links === want.links;
    return { linked: true, skills: plan.skills.length, links: plan.adds.links, marks: plan.marks.length, as_listed, made };
  }
  // Right after a save, on the same yes: the skills of the flights just saved. A save that worked is never undone or reported as failed for this.
  async function after(ids, flights) { try { const plan = await look({ ids, flights }), w = await write(plan); if (w.as_listed === false && !(await look({ ids, flights })).nothing) throw new Error('Neo4j linked only part of the skills.'); delete w.as_listed; delete w.made; return { ...w, ...(plan.left_out.length ? { not_linked: plan.left_out.map((x) => 'step ' + x.step + ', ' + x.skill + ': ' + x.why) } : {}) }; } catch (e) { return { linked: false, why: e.message, next: 'The mission is saved. Human0 links its skills later, in PowerShell, in the missions folder: node run-missions.js link-skills' }; } }
  return { look, write, after };
}
module.exports = { createSkillLinker, saysSkills, textsOf, textsOfRun, lawsOf, print, WRITE, WORDS, LINK_NAMES };
