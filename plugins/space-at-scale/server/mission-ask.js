'use strict';
// Which source answers which question. Every question carries its mark before anything is looked up, and the mark alone decides
// who is asked. Human0's rule (December 28, 2026):
//
//   how     How do I do this?                                         the Maxey0 Context Server, and nothing else
//   space   What is there, where, when, which law holds, who did it?  the Neo4j graph, and nothing else
//   app     What is happening to the craft right now? Is this run whole? the app, and nothing else
//   rows    What do the readings in an outside table come to?         the outside database that keeps them, and nothing else
//   human   Do you approve this?                                      Human0
//
// A source that has nothing leaves a gap, and a source that can't be reached leaves the question open. Neither is ever answered from
// another source. A missing skill goes to draft, validator, Human0, and is asked again. A missing place stops the run.
const MARKS = { how: 'Context Server', space: 'Neo4j', app: 'app', rows: 'outside database', human: 'Human0' };
class WrongSource extends Error { constructor(m) { super(m); this.name = 'WrongSource'; } }

// A source answers only questions that carry its own mark, whoever hands them over.
function source(mark, answer) { if (!MARKS[mark]) throw new Error('No mark called ' + mark); return Object.freeze({ mark, name: MARKS[mark], async answer(q) { if (!q || q.mark !== mark) throw new WrongSource('A question marked "' + (q && q.mark) + '" was handed to the ' + MARKS[mark] + '. ' + MARKS[q && q.mark] + ' answers those.'); return answer(q); } }); }

// log(row) keeps the record: the question, its mark, who was asked, what came back.
function createAsker(sources, { log = () => {}, first = 0, clock = () => new Date().toISOString() } = {}) {
  const by = {}; sources.forEach((s) => { if (by[s.mark]) throw new Error('Two sources for ' + s.mark); by[s.mark] = s; }); let n = first;
  // q: { mark, ask, ...whatever the source needs }. says(answer) puts the answer in a few words for the record.
  async function ask(q, says = brief) {
    if (!q || !MARKS[q.mark]) throw new Error('A question needs its mark before anything is looked up: ' + Object.keys(MARKS).join(', ') + '.'); if (!q.ask) throw new Error('A question needs its words.');
    const s = by[q.mark], row = { n: ++n, at: clock(), step: q.step || null, question: q.ask, mark: q.mark, asked: MARKS[q.mark] }; let out;
    if (!s) out = { status: 'unreachable', why: 'The ' + MARKS[q.mark] + ' is not connected.' };
    else try { const a = await s.answer(q); out = a === null || a === undefined || (a && a.gap) ? { status: 'gap', why: (a && a.gap) || 'The ' + s.name + ' has nothing on this.', answer: a && a.near } : { status: 'answered', answer: a }; } catch (e) { if (e instanceof WrongSource) throw e; out = { status: 'unreachable', why: String(e.message || e) }; }
    row.status = out.status; row.answer = out.status === 'answered' ? says(out.answer) : out.why; log(row); return { ...out, n: row.n, asked: row.asked };
  }
  return { ask, count: () => n };
}
const brief = (a) => { const s = typeof a === 'string' ? a : JSON.stringify(a); return s.length > 220 ? s.slice(0, 217) + '...' : s; };
// Every row in a log that went to the wrong place. Empty means none did.
const misplaced = (rows) => rows.filter((r) => MARKS[r.mark] !== r.asked);
module.exports = { MARKS, source, createAsker, misplaced, WrongSource };
