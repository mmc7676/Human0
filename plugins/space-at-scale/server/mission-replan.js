'use strict';
// Space-at-Scale: what happens when the craft finds something it didn't expect, and how a gap in the Context Plane gets filled.
//
//   find       a sensor shows something the plan never asked for (truth held by the simulator until the sensor sees it)
//   replan     the pilot may send it back to planning: it becomes new steps, and each step goes through the same coverage
//              check as the first plan. Covered: the new action opens. Not covered: a request for a new topic pack.
//   generate   one model call drafts the pack, code checks it, a second call that never saw the drafter's reasoning
//              reviews it. Nothing joins the graph until Human0 approves. The craft keeps flying its first plan meanwhile.
//
// Code checks everything a check can settle: ids, roles, sizes, whether the pack covers the step it was asked for, and that
// every MCP server is one already verified. A drafter that names any other server is refused.
//
// No network code: the caller passes in ask(prompt, {signal}).

const FINDS = {
  metal: { says: (site) => 'The radar shows a dense metallic body buried in the ice at ' + site + '. Nothing in the mission plan covers it.', objective: 'Assay the metallic body',
    steps: [['assay', 'assay a dense metallic body buried in an ice shell with radar and gravity remote sensing']], topic: 'planetary-prospecting', scope: ['space-mission-operations', 'planetary-prospecting'], label: 'Planetary prospecting' },
  heat: { says: (site) => 'The ice at ' + site + ' is warmer than the ice around it. Nothing in the mission plan covers it.', objective: 'Measure the warm patch',
    steps: [['heat-map', 'measure heat flow and map a warm vent in the ice shell of an ocean moon']], topic: 'planetary-heat-flow', scope: ['search-for-life', 'planetary-heat-flow'], label: 'Planetary heat flow' },
  cracks: { says: (site) => 'The cracks at ' + site + ' are opening and closing. Nothing in the mission plan covers it.', objective: 'Time the moving cracks',
    steps: [['crack-timing', 'time how cracks open and close with the tide and locate icequakes along them from orbit']], topic: 'planetary-tidal-cracks', scope: ['search-for-life', 'planetary-tidal-cracks'], label: 'Planetary tidal cracks' },
};

// A find the list above has no line for is sent on all the same: its own words become the question.
const findOf = (find) => FINDS[find.kind] || { says: (site) => find.says || 'The sensors show something at ' + site + ' that no plan has a name for: ' + find.kind + '.', objective: find.objective || 'Examine the ' + find.kind, steps: [['examine', find.task || 'examine an unknown ' + find.kind + ' on the surface of a moon with cameras and spectrometers, and tell what it is']], topic: 'planetary-' + String(find.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-'), scope: ['space-mission-operations', 'planetary-' + String(find.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-')], label: 'Unknown find: ' + find.kind };

function createReplanner({ loop, approved = [], thresholds }) {
  const records = [], overlay = approved.slice();
  function evaluate(rec) {
    const F = findOf(rec), plan = { type: rec.kind, topic: F.topic, scope: F.scope, steps: rec.steps }, th = loop.thresholds(thresholds), cov = loop.coverage(plan, overlay, th), open = cov.filter((c) => !c.covered);
    rec.coverage = cov; rec.status = open.length ? 'waiting' : 'covered'; rec.skills = cov.filter((c) => c.covered).map((c) => loop.skillOf(c, overlay));
    rec.requests = open.length ? loop.gapRequests(plan, cov, rec.objective, overlay.map((p) => p.id), th) : []; return rec;
  }
  // Back to step 2 of the loop: the find becomes an objective, the objective becomes steps, the steps get checked.
  function replan(find) { const F = findOf(find), old = records.find((r) => r.kind === find.kind && r.site === find.site); if (old) return evaluate(old); const rec = { ...find, n: records.length + 1, kind: find.kind, site: find.site, jd: find.jd, objective: F.objective + ' at ' + find.site, steps: F.steps.map(([id, task]) => ({ id, task })) }; records.push(rec); return evaluate(rec); }
  // Human0 approves a pack, during a flight or before it. Every waiting plan is checked again.
  function approve(pack, by) { if (by !== 'Human0') return { ok: false, reason: 'Only Human0 approves a topic pack.' }; if (!overlay.some((p) => p.id === pack.id)) overlay.push(pack); return { ok: true, pack: pack.id, now_covered: records.filter((r) => r.status === 'waiting' && evaluate(r).status === 'covered').map((r) => r.objective) }; }
  return { says: (find) => findOf(find).says(find.site), replan, approve, records, overlay, covered: (find) => records.some((r) => r.kind === find.kind && r.site === find.site && r.status === 'covered') };
}

// ---- the topic generator ----
const strip = (s) => { const t = String(s || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; } };
// Servers a drafted pack may use: only rows already verified in the packs on hand.
function verifiedServers(packs) { const m = new Map(); packs.forEach((p) => p.mcp.forEach((r) => m.set(r[0], r))); return m; }

function draftPrompt(req, packs, problems, last) { // req.tasks: every uncovered step, when one topic must cover several. last: the draft that was sent back; a new model call remembers nothing
  const servers = [...verifiedServers(packs).values()];
  return ['You are a topic generator for the Maxey0 Context Plane, a graph of topic > concept > skill > agents > MCP servers. A mission reached a step the graph does not cover. Draft the smallest topic pack that covers it.',
    req.tasks && req.tasks.length > 1 ? 'STEPS NOT COVERED, EACH NEEDS A SKILL OF ITS OWN: ' + JSON.stringify(req.tasks) : 'STEP NOT COVERED: ' + JSON.stringify(req.task), 'WHY IT IS A GAP: ' + JSON.stringify(req.reason), 'TOPIC ID TO USE: ' + JSON.stringify(req.proposed_topic), 'TOPICS ALREADY ON THE GRAPH (do not repeat their skills): ' + JSON.stringify(packs.map((p) => ({ topic: p.topic.id, skills: p.skills.map((s) => s[2]) }))),
    'MCP SERVERS YOU MAY USE, BY EXACT NAME (use none if none fits; never name another): ' + JSON.stringify(servers.map((s) => ({ name: s[0], does: s[2] }))),
    'RULES: 3 to 5 concepts. Every concept has at least one skill. Each skill has exactly one primary agent and one different checker agent; support is optional. Every id is lowercase words joined by hyphens, unique, and starts with a short prefix of the topic. At least one skill must do the uncovered step, and its label and description must use the step\'s own words. Say what a skill does in under 30 words, by naming its method, with no claim about results. A step with two parts may be shared by two skills; no two skills may do the same work. Where a method has never been done in practice, every description that speaks of it calls it proposed. Another agent that sees only the step and the pack will try to find what is wrong.',
    problems && problems.length ? 'YOUR LAST DRAFT WAS NOT USED. FIX THESE' + (last ? ' AND KEEP THE REST OF IT' : '') + ': ' + JSON.stringify(problems) : '',
    problems && problems.length && last ? 'YOUR LAST DRAFT: ' + JSON.stringify(last) : '',
    'Answer with one JSON object and nothing else: {"id":"' + req.proposed_topic + '","topic":{"id":"' + req.proposed_topic + '","label":"...","desc":"..."},"concepts":[["concept-id","Label","' + req.proposed_topic + '","description",["keyword"]]],"skills":[["skill-id","concept-id","Label","description","procedural or semantic",[["agent-id","primary"],["agent-id-2","checker"]]]],"agents":{"agent-id":"Agent Name"},"mcp":["exact server name"],"lexicon":{"group-name":"words"}}'].filter(Boolean).join('\n\n');
}
function readDraft(text, req, packs, meta = {}) { // the drafter gives server names; code puts in the verified rows
  const j = strip(text); if (!j) return { error: 'The answer held no valid JSON object.' }; const V = verifiedServers(packs), names = Array.isArray(j.mcp) ? j.mcp.map((x) => Array.isArray(x) ? x[0] : x) : [], bad = names.filter((n) => !V.has(n));
  if (bad.length) return { error: 'These MCP servers are not verified, so they cannot be used: ' + bad.map((b) => String(b).slice(0, 60)).join(', ') + '.' };
  return { pack: { schema: 'human0.topic-pack/1', id: j.id, topic: j.topic, concepts: j.concepts, skills: j.skills, agents: j.agents, mcp: names.map((n) => V.get(n)), lexicon: j.lexicon || {},
    provenance: { levels: { topic: 'generated', concepts: 'generated', skills: 'generated', agents: 'generated', mcp: 'real' }, mcp_notes: 'Rows copied from packs whose servers were already verified; not checked again for this draft.', limitations: 'Drafted by a model inside a mission for one uncovered step. A generated hypothesis, not curated knowledge.', lineage: { step: req.task, reason: req.reason, ...meta } } } };
}
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
// Everything code can settle about a pack. Returns the list of problems; empty means it passed.
function validatePack(p, { packs = [], req, loop, thresholds } = {}) {
  const out = [], arr = (x) => Array.isArray(x), seen = new Set(), id = (x, what) => { if (typeof x !== 'string' || !ID.test(x)) out.push(what + ' id "' + String(x).slice(0, 40) + '" is not lowercase words joined by hyphens.'); else if (seen.has(x)) out.push('The id ' + x + ' is used twice.'); else seen.add(x); };
  if (!p || typeof p !== 'object') return ['There is no pack.']; if (p.schema !== 'human0.topic-pack/1') out.push('Wrong schema.'); if (!p.topic || !p.topic.label || !p.topic.desc || !arr(p.concepts) || !arr(p.skills) || !p.agents || typeof p.agents !== 'object' || arr(p.agents) || !arr(p.mcp)) return out.concat('The pack is missing its topic, concepts, skills, agents or MCP list.');
  if (!p.concepts.every(arr) || !p.skills.every((s) => arr(s) && arr(s[5]) && s[5].every(arr))) return out.concat('Concepts and skills must be lists in the asked-for order.');
  const theirs = new Set(packs.filter((q) => q.id !== p.id).flatMap((q) => [q.id, ...q.concepts.map((c) => c[0]), ...q.skills.map((s) => s[0]), ...Object.keys(q.agents)])); id(p.topic.id, 'Topic'); if (p.id !== p.topic.id) out.push('The pack id and topic id differ.'); if (req && p.topic.id !== req.proposed_topic) out.push('The topic id must be ' + req.proposed_topic + '.');
  if (p.concepts.length < 3 || p.concepts.length > 8) out.push('A topic needs 3 to 8 concepts; this has ' + p.concepts.length + '.'); p.concepts.forEach((c) => { id(c[0], 'Concept'); if (!c[1] || !c[3]) out.push('Concept ' + c[0] + ' needs a label and a description.'); if (c[2] !== p.topic.id) out.push('Concept ' + c[0] + ' does not belong to this topic.'); });
  const con = new Set(p.concepts.map((c) => c[0])), held = new Set(p.skills.map((s) => s[1])); con.forEach((c) => { if (!held.has(c)) out.push('Concept ' + c + ' has no skill.'); });
  p.skills.forEach((s) => { id(s[0], 'Skill'); if (!con.has(s[1])) out.push('Skill ' + s[0] + ' points to a concept that is not in the pack.'); if (!s[2] || !s[3]) out.push('Skill ' + s[0] + ' needs a label and a description.'); if (words(s[3]) > 45) out.push('The description of ' + s[0] + ' is over 45 words.'); if (!['procedural', 'semantic'].includes(s[4])) out.push('Skill ' + s[0] + ' must be procedural or semantic.');
    const r = (k) => s[5].filter((a) => a[1] === k).map((a) => a[0]); if (r('primary').length !== 1 || r('checker').length !== 1) out.push('Skill ' + s[0] + ' needs exactly one primary and one checker.'); else if (r('primary')[0] === r('checker')[0]) out.push('Skill ' + s[0] + ' is checked by the agent that does it.'); s[5].forEach((a) => { if (!Object.prototype.hasOwnProperty.call(p.agents, a[0])) out.push('Skill ' + s[0] + ' names an agent that is not in the pack: ' + a[0] + '.'); }); });
  Object.keys(p.agents).forEach((a) => id(a, 'Agent')); seen.forEach((x) => { if (theirs.has(x)) out.push('The id ' + x + ' is already on the graph.'); });
  const V = verifiedServers(packs); p.mcp.forEach((m) => { const v = arr(m) && V.get(m[0]); if (!v || JSON.stringify(v) !== JSON.stringify(m)) out.push('MCP server ' + String(arr(m) ? m[0] : m).slice(0, 60) + ' is not a verified row.'); });
  if (!out.length && req && loop) { const th = loop.thresholds(thresholds), hit = loop.scoreStep(req.task, p, packs); if (hit.score < th.local) out.push('No skill in the pack covers the step: the best match scored ' + hit.score + ' and needs ' + th.local + '. Use the step\'s own words in the skill that does it.'); }
  return out;
}
function reviewPrompt(req, pack) {
  return ['You are the checker for a topic pack that another agent drafted for the Maxey0 Context Plane. You did not draft it. Try to find what is wrong with it.', req.tasks && req.tasks.length > 1 ? 'THE STEPS IT MUST COVER, ALL OF THEM: ' + JSON.stringify(req.tasks) : 'THE STEP IT MUST COVER: ' + JSON.stringify(req.task), 'THE PACK: ' + JSON.stringify({ topic: pack.topic, concepts: pack.concepts, skills: pack.skills, agents: pack.agents, mcp: pack.mcp.map((m) => m[0]) }),
    'Code has already checked ids, roles and sizes. Judge only this: does a named skill really do the step, or does it just repeat its words? A step with two parts may be shared by two skills; then name the one that does most of it. Is any description false, or does any promise a result? Do two skills do the same thing? Is any MCP server unrelated to the topic?', 'Answer with one JSON object and nothing else: {"pass": true or false, "problems": ["one short sentence each"], "covers_step_with": "skill-id or none"}'].join('\n\n');
}
// Draft, check by code, repair once, then an independent review. At most `cap` model calls. Never approves anything.
async function generateTopic({ req, packs, loop, ask, signal, thresholds, cap = 4, at }) {
  const trace = []; let problems = null, last = null, calls = 0; const done = (status, extra) => ({ status, calls, trace, approved: false, ...extra }), call = async (kind, prompt) => { calls++; const text = await ask(prompt, { signal, kind }); trace.push({ call: calls, by: kind }); return text; };
  try {
    while (calls < cap - 1) {
      const said = await call('drafter', draftPrompt(req, packs, problems, last)), d = readDraft(said, req, packs, { drafted: at || null }), T = trace[trace.length - 1]; last = strip(said); problems = d.error ? [d.error] : validatePack(d.pack, { packs, req, loop, thresholds }); T.problems = problems; if (problems.length) continue;
      const v = strip(await call('checker', reviewPrompt(req, d.pack))), C = trace[trace.length - 1], ids = new Set(d.pack.skills.map((s) => s[0])); if (!v || typeof v.pass !== 'boolean') { C.problems = ['The checker\'s answer could not be read.']; return done('unreviewed', { pack: d.pack, problems: C.problems }); }
      C.problems = (Array.isArray(v.problems) ? v.problems : []).map((x) => String(x).slice(0, 600)).slice(0, 6); if (v.pass && ids.has(v.covers_step_with)) return done('waiting for Human0', { pack: d.pack, covers_step_with: v.covers_step_with, notes: C.problems }); problems = C.problems.length ? C.problems : ['The checker could not name a skill that does the step.'];
    }
    return done('rejected', { problems });
  } catch (e) { return done('stopped', { problems: ['The model could not be reached (' + String((e && (e.code || e.name)) || 'error').slice(0, 40) + ').'] }); }
}

if (typeof module !== 'undefined') module.exports = { FINDS, findOf, createReplanner, generateTopic, validatePack, draftPrompt, reviewPrompt, readDraft, verifiedServers };
