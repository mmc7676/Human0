'use strict';
// Every link type of the Neo4j graph: its one tense, how it reads as a sentence, and what may stand at each end.
// This table is the only list. export.js, the loader, the checks and every write-back read it, so a type that isn't here is refused.
//
//   present  true now, or true at the date written on it. No actor needed.          EUROPA ORBITS JUPITER
//   passive  where something comes from or is fixed. A participle and a preposition. MELTING IS (DERIVED_FROM) HEAT
//   past     an agent did it. Refused without the agent, the time and what it read.  THE AGENT EVALUATED
//   future   an agent plans it and has not done it.                                  THE AGENT PLANS_TO_VISIT
//
// Two times. done_at is when the agent did it, on our calendar, and it decides the tense. jd is the date inside the simulation,
// which can be years ahead: a flight flown on December 26, 2026 lands in 2030, and is still in the past.
//
// While an agent works, "evaluates" is only the call in progress and is never stored. Once accepted, it is stored as "evaluated".
// The past is only added to. A new evaluation stands beside the old one.
const SPACE = ['Space'], BESIDE = ['Space', 'WhatIfUniverse'], PLACE = ['Place'], LAW = ['Law'], EVENT = ['Event'], AGENT = ['Agent'], MISSION = ['Mission'];
const T = (tense, reads, from, to, was) => ({ tense, reads, from, to, was });
const LINKS = {
  // present
  ORBITS: T('present', 'is bound by the gravity of, and goes around', PLACE, PLACE),
  IS_INSIDE: T('present', 'is held in a place, or lies in a region', PLACE, PLACE, 'INSIDE'),
  HAS_ORBIT: T('present', 'has these orbit numbers', PLACE, ['Orbit']),
  IS_AROUND: T('present', 'is an orbit around', ['Orbit'], PLACE, 'AROUND'),
  IS_MEMBER_OF: T('present', 'is on the list of', ['Place', 'Signal'], SPACE, 'MEMBER_OF'),
  HAS_EVENT: T('present', 'has this dated event; the date on the event says whether it has happened yet', PLACE, EVENT, 'HAD_EVENT'),
  HAPPENS_AT: T('present', 'is an event at', EVENT, PLACE, 'AT_PLACE'),
  LEAVES: T('present', 'is a crossing out of', EVENT, PLACE, 'CROSSED_FROM'),
  ENTERS: T('present', 'is a crossing into', EVENT, PLACE, 'CROSSED_TO'),
  HEADS_FOR: T('present', 'is on its way to', ['Craft'], PLACE, 'GOING_TO'),
  HOLDS_IN: T('present', 'is a law that holds in', LAW, SPACE, 'EVALUATED with applies: true, turned around'),
  DOES_NOT_HOLD_IN: T('present', 'is a law that does not hold in, for the reason in why', LAW, SPACE, 'EVALUATED with applies: false, turned around'),
  GIVES: T('present', 'gives this value, at the date in jd, for', LAW, ['Place', 'Signal', 'Event', 'Orbit', 'Element']),
  USES: T('present', 'uses the constants of, or the constant', LAW, ['Law', 'Constant']),
  // present, for a universe that stands beside Human0's own with something changed (docs/WHAT-IF-UNIVERSE.md)
  CHANGES: T('present', 'holds another value, by the factor on this link, of', BESIDE, ['Constant']),
  // A saved what-if universe is no Space: tools that count or walk Human0's own spaces must not meet it.
  IS_A_UNIVERSE_IN: T('present', 'is a universe beside Human0\'s own, in', ['WhatIfUniverse'], SPACE),
  LACKS: T('present', 'is a universe that never had', BESIDE, EVENT),
  DIFFERS_IN: T('present', 'gets another value, by the numbers on this link, from', BESIDE, LAW),
  // present, for what things are made of
  CONTAINS: T('present', 'holds, by the share on this link,', ['SolarSystemBody', 'MeteoriteClass'], ['Element']),
  RESEMBLES: T('present', 'reflects light like, and is taken to be made like,', ['SolarSystemBody'], ['MeteoriteClass']),
  GOVERNS: T('present', 'says how a child space takes on', ['InheritanceRule'], LAW),
  PERTURBS: T('present', 'turns the orbit of', PLACE, PLACE),
  RAISES_TIDE_ON: T('present', 'stretches', PLACE, PLACE),
  RESONATES_WITH: T('present', 'keeps step with the orbit of', PLACE, PLACE, 'RESONANT_WITH'),
  HAS_NEXT_ORBIT_OUT: T('present', 'has as its next neighbor outward', PLACE, PLACE, 'NEXT_ORBIT_OUT'),
  IS_IN_MISSION_SCW: T('present', 'is simulated, and held in the mission space', ['Place', 'Event', 'Evaluation'], ['MissionScw'], 'IN_MISSION_SCW'),
  // present, for a team of agents
  BELONGS_TO_TEAM: T('present', 'sits inside the space of its team', ['MissionScw', 'Agent'], ['MissionScw']),
  // present, for data that stays in an outside database
  IS_STORED_IN: T('present', 'keeps its rows in', ['OutsideTable'], ['OutsideDatabase']),
  IS_COLUMN_OF: T('present', 'is a column of', ['OutsideColumn'], ['OutsideTable']),
  MEANS: T('present', 'is the column that holds', ['OutsideColumn'], ['Meaning']),
  IDENTIFIES: T('present', 'is the column that names, with the value in key,', ['OutsideColumn'], ['Star', 'Mission']),
  HOLDS_ROWS_FOR: T('present', 'holds the rows, by the flight and the dates on this link, of', ['OutsideTable'], EVENT),
  ASKS_ABOUT: T('present', 'is a question about', ['OutsideQuestion'], EVENT),
  WORKS_IN: T('present', 'acts only inside', AGENT, ['AgentScw']),
  LIES_WITHIN: T('present', 'is an SCW with its outer edge at', ['AgentScw'], SPACE),
  PERMITS_READING: T('present', 'lets its agents read', ['AgentScw'], ['OutsideColumn']),
  // passive
  NESTED_IN: T('passive', 'is nested in', SPACE, SPACE),
  ANCHORED_TO: T('passive', 'is anchored to', ['LagrangePoint'], PLACE),
  SCOPED_TO: T('passive', 'applies from this space down, and is scoped to', ['Law', 'InheritanceRule', 'RelationType', 'LinkType', 'Constant'], SPACE),
  JOINED_BY: T('passive', 'is joined to its parent by', SPACE, ['RelationType']),
  SOURCED_FROM: T('passive', 'has values sourced from', ['Place', 'Signal', 'Orbit', 'Constant', 'MeteoriteClass'], ['Dataset']),
  DERIVED_FROM: T('passive', 'is derived from', ['Law', 'Constant'], ['Law', 'Constant']),
  COPIED_FROM: T('passive', 'is copied, before its changes, from', BESIDE, SPACE),
  SENT_BY: T('passive', 'is sent by', ['Signal'], PLACE),
  LINKED_TO: T('passive', 'is linked by radio to', ['Craft'], PLACE),
  AIMED_AT: T('passive', 'is aimed at', MISSION, PLACE, 'TARGETS'),
  BASED_ON: T('passive', 'is based on', ['Evaluation', 'RelationType', 'ScwRule'], LAW),
  APPLIED_TO: T('passive', 'is applied to', ['Evaluation'], PLACE),
  ANSWERED_FROM: T('passive', 'is answered from the rows of', ['OutsideQuestion'], ['OutsideColumn']),
  CONCLUDED_FROM: T('passive', 'is concluded from the answer to', ['Evaluation'], ['OutsideQuestion']),
  // past: only what an agent did
  FLEW: T('past', 'flew', AGENT, MISSION, 'ON_MISSION'),
  DECIDED: T('past', 'decided on this step', AGENT, EVENT, 'HAD_EVENT, for the steps an agent chose'),
  FILMED: T('past', 'filmed this event', AGENT, EVENT),
  EVALUATED: T('past', 'evaluated a law for a place, with this result', AGENT, ['Evaluation']),
  ASSIGNED: T('past', 'assigned this mission to a craft of its team', AGENT, MISSION),
  SENT: T('past', 'sent this message to its team', AGENT, EVENT),
  RECEIVED: T('past', 'received this message, no sooner than light could carry it', AGENT, EVENT),
  ASKED: T('past', 'asked an outside database this question', AGENT, ['OutsideQuestion']),
  // future
  PLANS_TO_VISIT: T('future', 'plans to visit', AGENT, PLACE),
  // for the past, and a universe where part of it never happened (docs/agents/WHAT-IF-HISTORY.md)
  CAUSED_BY: T('passive', 'is said, by the claims on this link, to be caused by', ['History'], ['History']),
  SHAPED_BY: T('passive', 'is said, by the claims on this link, to be shaped in one part by', PLACE, ['History']),
  SUPPORTS: T('present', 'speaks for', ['Claim'], ['History']),
  DISPUTES: T('present', 'speaks against', ['Claim'], ['History']),
  CITED_FROM: T('passive', 'is cited, word for word in quote, from', ['Claim'], ['Paper']),
  HOLDS_ONLY_IN: T('present', 'is a fact in one universe alone, and in no other than', ['ChangedFact'], ['WhatIfUniverse']),
  IS_ABOUT: T('present', 'tells how it is, in its own universe, with', ['ChangedFact', 'Claim'], PLACE),
  BACKED_BY: T('passive', 'is backed by', ['ChangedFact'], ['Claim']),
  WORKED_OUT_BY: T('passive', 'is worked out by', ['ChangedFact', 'PlanStep'], LAW),
  FOLLOWS_FROM: T('present', 'is planned the way it is because of', ['PlanStep'], ['WhatIfUniverse']),
  READS: T('present', 'uses', ['PlanStep'], ['ChangedFact']),
  IS_STEP_OF: T('present', 'is one step of', ['PlanStep', 'MissionStep', 'LoopStep', 'MissionCheck'], ['WhatIfPlan', 'MissionKind', 'Process']),
  PLANNED_IN: T('passive', 'is planned in, and holds in no other than', ['WhatIfPlan'], ['WhatIfUniverse']),
  // for how Space at Scale works: its programs, tools, agents, SCWs, rules, and the kinds of mission (system-graph.js)
  PERMITS: T('present', 'lets its agents take the move', ['PermissionScw'], ['Move']),
  LETS_READ: T('present', 'lets its agents look at', ['PermissionScw'], PLACE),
  LETS_CHANGE: T('present', 'lets its agents change', ['PermissionScw'], PLACE),
  LETS_ENTER: T('present', 'lets its craft go into', ['PermissionScw'], PLACE),
  ACTS_IN: T('present', 'does its work only inside', ['AgentRole'], ['PermissionScw']),
  BOUNDS: T('present', 'is a rule that holds in', ['ScwRule'], ['PermissionScw']),
  REFUSES: T('present', 'refuses, as test flights showed, when it is broken, the move', ['ScwRule'], ['Move']),
  NEEDS: T('present', 'stops unless this law holds there:', ['Move', 'MissionStep'], LAW),
  HAS_MOVE: T('present', 'opens to its pilot, as test flights showed, the move', ['MissionKind'], ['Move']),
  FLIES_TO: T('present', 'can go to', ['MissionKind'], PLACE),
  RUNS_IN: T('present', 'runs inside', ['Program', 'Source', 'MissionKind', 'Process'], ['PermissionScw']),
  COMES_AFTER: T('present', 'comes after', ['MissionStep', 'LoopStep', 'MissionCheck'], ['MissionStep', 'LoopStep', 'MissionCheck']),
  CALLS_FOR: T('present', 'is answered with the move', ['Find', 'Fault'], ['Move']),
  ASKS: T('present', 'asks, in the words in ask, a question of the kind', ['MissionStep', 'Find', 'Fault', 'Tool'], ['QuestionKind']),
  SORTS: T('present', 'sorts questions, one mark each, into', ['RoutingRule'], ['QuestionKind']),
  CONSULTS: T('present', 'puts questions to', ['Program', 'AgentRole'], ['Source']),
  USES_TOOL: T('present', 'works with the tool', ['AgentRole'], ['Tool']),
  HALTS: T('present', 'can stop, with everything below it,', ['Source'], ['PermissionScw']),
  ANSWERED_BY: T('passive', 'is answered by', ['QuestionKind', 'MissionCheck'], ['Source']),
  OFFERED_BY: T('passive', 'is offered by', ['Tool'], ['Program']),
  ENFORCED_BY: T('passive', 'is enforced by the code of', ['ScwRule', 'RoutingRule'], ['Program']),
  BOUNDED_BY: T('passive', 'holds no more than, and is bounded by', ['PermissionScw'], ['PermissionScw']),
  CENTERED_ON: T('passive', 'is a sphere centered on', ['PermissionScw'], PLACE),
  // for the skills that missions used, copied from the Context Server (skill-links.js)
  GUIDED_BY: T('passive', 'is guided, by the agent\'s own word, by', ['Event', 'Mission'], ['Skill']),
  CHECKED_BY: T('passive', 'is checked against a law by', EVENT, ['Evaluation']),
  RESTS_ON: T('present', 'rests, by the words in evidence, on', ['Skill'], LAW),
};
// What a link of each tense must carry. agentId is the id of the agent the link starts from; read is the list of what it read;
// done_at and planned_at are our calendar as text, '2026-12-26' or '2026-12-26T18:36:00Z'; jd is the date in the simulation.
const NEEDS = { present: [], passive: [], past: ['agentId', 'done_at', 'jd', 'read'], future: ['agentId', 'planned_at', 'jd', 'mission'] };
// The shape of a name shows its tense, so a wrong one is refused before it is used. Irregular verbs are listed, not guessed.
const IRREGULAR = ['FLEW', 'SENT', 'SAW', 'FOUND', 'TOOK', 'MADE', 'WROTE'], PREP = ['IN', 'TO', 'FROM', 'BY', 'AT', 'ON'];
const tenseOf = (name) => {
  const w = name.split('_'), ed = /ED$/.test(w[0]) || IRREGULAR.includes(w[0]);
  if (/^PLANS_TO_[A-Z]+/.test(name)) return 'future';
  if (ed) return w.length > 1 && PREP.includes(w[w.length - 1]) ? 'passive' : 'past';
  return /S$/.test(w[0]) ? 'present' : null;
};
for (const n in LINKS) if (tenseOf(n) !== LINKS[n].tense) throw new Error(n + ' is listed as ' + LINKS[n].tense + ', and its name reads as ' + (tenseOf(n) || 'no tense'));
const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
// Refuses a link that breaks the table. from and to: { id, labels }.
function assertLink(type, from, to, props = {}, now = Date.now()) {
  const l = LINKS[type], no = (why) => { throw new Error('Refused link ' + from.id + ' ' + type + ' ' + to.id + ': ' + why); };
  if (!l) no('this link type has no tense. Add it to link-tenses.js first');
  if (!l.from.some((x) => from.labels.includes(x))) no('it must start at ' + l.from.join(' or ') + (l.tense === 'past' ? ', because only an agent can have done something' : ''));
  if (!l.to.some((x) => to.labels.includes(x))) no('it must end at ' + l.to.join(' or '));
  const gone = NEEDS[l.tense].filter((k) => empty(props[k])); if (gone.length) no('a ' + l.tense + ' link needs ' + gone.join(', '));
  if (NEEDS[l.tense].includes('agentId') && props.agentId !== from.id) no('agentId names another agent');
  const when = { past: 'done_at', future: 'planned_at' }[l.tense]; if (when && !(Date.parse(props[when]) <= now)) no(when + ' is not a date that has already come: ' + props[when]);
  if (l.tense === 'past' && !Array.isArray(props.read)) no('read must be a list');
}
// The table as nodes, so the graph says what its own links mean and the checks can read it there.
const asNodes = () => Object.entries(LINKS).map(([name, l], idx) => ({ id: 'link:' + name, name, tense: l.tense, reads: l.reads, from_labels: l.from, to_labels: l.to, must_carry: NEEDS[l.tense].length ? NEEDS[l.tense] : undefined, idx }));
module.exports = { LINKS, NEEDS, tenseOf, assertLink, asNodes };
