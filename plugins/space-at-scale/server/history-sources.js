'use strict';
// Reads papers for the history slices, so that a quote is checked against the paper and not against whoever wrote it down.
// It reads, and nothing else. Addresses are built here from a DOI or an arXiv number; no caller can hand over an address of its own.
//
//   exists   Crossref (every DOI), arXiv (every arXiv number)
//   words    Europe PMC (abstract, and the whole text where the paper is open), Crossref (abstract), arXiv (abstract), ar5iv (whole text)
//
// read(ref) -> { found: true, title, year, authors, text, part }   part: 'whole text' or 'abstract', or 'title only' when no words can be read
//           -> { found: false }                                     the register answered, and it has no such paper
// and it throws SourceError when nobody could be asked. "No such paper" and "nobody answered" are never the same thing.
class SourceError extends Error { constructor(m) { super(m); this.name = 'SourceError'; } }
const DOI = /^10\.\d{4,9}\/[^\s?#%"'<>\\]{1,120}$/, ARXIV = /^(?:\d{4}\.\d{4,5}|[a-z-]{2,12}(?:\.[A-Z]{2})?\/\d{7})(?:v\d{1,2})?$/, MOST = 6e6;
const HOSTS = { crossref: 'https://api.crossref.org', epmc: 'https://www.ebi.ac.uk', arxiv: 'https://export.arxiv.org', ar5iv: 'https://ar5iv.labs.arxiv.org' };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', minus: '-', sim: '~', times: 'x', thinsp: ' ' };
const code = (n) => { try { return String.fromCodePoint(n); } catch (e) { return ' '; } };
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (m, h) => code(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => code(+d)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] || ' ');
// Tags out, text in. A formula in ar5iv keeps only its written form (alttext), or every number would come out twice.
const words = (x) => decode(String(x || '').replace(/<(script|style|head|nav|header|footer)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<math\b[^>]*?alttext="([^"]*)"[\s\S]*?<\/math>/gi, ' $1 ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// How two texts are compared: letters and digits only, small letters, no accents, a decimal point kept between digits. "~3.9 Ga" and "∼3.9 Ga" are the same words.
const LATEX = /\\(?:times|sim|simeq|approx|cdot|mathrm|rm|text|pm|leq?|geq?|,)(?![a-z])/g;
const plain = (s) => decode(String(s || '').replace(LATEX, ' ')).normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/(\d)[.,](\d)/g, '$1\u0001$2').replace(/[^a-z0-9\u0001]+/g, ' ').replace(/\u0001/g, '.').trim();
const holds = (text, quote) => { const q = plain(quote); return q.split(' ').length >= 4 && (' ' + plain(text) + ' ').includes(' ' + q + ' '); };
// The sentences around a quote, for the second reader: from the paper itself, not from the one who wrote the quote down.
function around(text, quote, room = 260) {
  const at = [], q = plain(quote).split(' '); const w = /[\p{L}\p{M}\p{N}]+(?:[.,]\p{N}+)*/gu; let m; const toks = []; const even = String(text).replace(LATEX, (x) => ' '.repeat(x.length)); while ((m = w.exec(even))) { const p = plain(m[0]); if (p) p.split(' ').forEach((x) => toks.push([x, m.index, m.index + m[0].length])); }
  for (let i = 0; i + q.length <= toks.length; i++) { let k = 0; while (k < q.length && toks[i + k][0] === q[k]) k++; if (k === q.length) { at.push(toks[i][1], toks[i + k - 1][2]); break; } } if (!at.length) return null;
  return (at[0] > room ? '... ' : '') + text.slice(Math.max(0, at[0] - room), Math.min(text.length, at[1] + room)).toWellFormed().trim() + (at[1] + room < text.length ? ' ...' : '');
}
function refOf(s) { const d = s && typeof s.doi === 'string' ? s.doi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '') : null, a = s && typeof s.arxiv === 'string' ? s.arxiv.trim().replace(/^arxiv:/i, '') : null; if (d && !DOI.test(d)) return { bad: 'That is not a DOI: ' + d.slice(0, 80) }; if (a && !ARXIV.test(a)) return { bad: 'That is not an arXiv number: ' + a.slice(0, 40) }; if (!d && !a) return { bad: 'A source needs a DOI or an arXiv number.' }; return { doi: d, arxiv: a, key: d ? 'doi:' + d.toLowerCase() : 'arxiv:' + a.replace(/v\d+$/, ''), url: d ? 'https://doi.org/' + d : 'https://arxiv.org/abs/' + a }; }

function createSourceReader({ fetch: f = (...a) => fetch(...a), timeoutMs = 20000, hosts = HOSTS, dir = null } = {}) {
  const fs = require('fs'), path = require('path'), seen = new Map();
  async function get(url) {
    let res; try { res = await f(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: '*/*', 'user-agent': 'space-at-scale-missions' } }); } catch (e) { throw new SourceError(new URL(url).host + (e && e.name === 'TimeoutError' ? ' did not answer in ' + timeoutMs / 1000 + ' seconds.' : ' could not be reached.')); }
    if (res.status === 404) return null; if (!res.ok) throw new SourceError(new URL(url).host + ' answered with HTTP ' + res.status + '.'); const t = await res.text(); return t.slice(0, MOST);
  }
  const json = (t, host) => { try { return JSON.parse(t); } catch (e) { throw new SourceError(host + ' sent an answer nobody can read.'); } };
  const quiet = async (work) => { try { return await work(); } catch (e) { if (e instanceof SourceError) return { failed: e.message }; throw e; } };
  async function byDoi(doi) {
    const t = await get(hosts.crossref + '/works/' + encodeURIComponent(doi)); if (t === null) return { found: false }; const m = json(t, 'Crossref').message; if (!m || !Array.isArray(m.title)) throw new SourceError('Crossref sent an answer nobody can read.');
    const year = ((((m.published || m.issued || {})['date-parts'] || [])[0]) || [])[0] || null, out = { found: true, title: words(m.title[0]), year, authors: (m.author || []).map((a) => a.family || a.name).filter(Boolean).slice(0, 4), text: words(m.title[0]) + '. ' + (m.abstract ? words(m.abstract) : ''), part: m.abstract ? 'abstract' : 'title only', from: ['Crossref'] };
    const p = await quiet(async () => { const r = await get(hosts.epmc + '/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=3&query=' + encodeURIComponent('DOI:"' + doi + '"')), l = r && ((json(r, 'Europe PMC').resultList || {}).result || []).find((x) => String(x.doi || '').toLowerCase() === doi.toLowerCase()); if (!l) return null; const abs = l.abstractText ? words(l.abstractText) : ''; let whole = ''; if (l.pmcid && /^PMC\d+$/.test(l.pmcid) && l.isOpenAccess === 'Y') { const x = await quiet(() => get(hosts.epmc + '/europepmc/webservices/rest/' + l.pmcid + '/fullTextXML')); if (typeof x === 'string') whole = words(x); } return { abs, whole }; });
    if (p && p.failed) out.not_asked = p.failed; else if (p) { out.from.push('Europe PMC'); if (p.whole) { out.text = [out.text, p.abs, p.whole].join(' \n '); out.part = 'whole text'; } else if (p.abs) { out.text = [out.text, p.abs].join(' \n '); out.part = 'abstract'; } } return out;
  }
  async function byArxiv(id) {
    const t = await get(hosts.arxiv + '/api/query?max_results=1&id_list=' + encodeURIComponent(id)); if (t === null) return { found: false }; const e = /<entry>([\s\S]*?)<\/entry>/.exec(t); if (!e) { if (/<feed[\s>]/.test(t)) return { found: false }; throw new SourceError('arXiv sent an answer nobody can read.'); }
    const one = (tag) => { const m = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>').exec(e[1]); return m ? words(m[1]) : ''; }; if (/api\/errors/.test(one('id')) || !one('title') || /^Error$/i.test(one('title'))) return { found: false };
    const out = { found: true, title: one('title'), year: +one('published').slice(0, 4) || null, authors: [...e[1].matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => words(m[1]).split(' ').pop()).slice(0, 4), text: one('summary'), part: 'abstract', from: ['arXiv'] };
    const w = await quiet(() => get(hosts.ar5iv + '/html/' + id.replace(/v\d+$/, ''))); if (w && w.failed) out.not_asked = w.failed; else if (typeof w === 'string' && plain(w).includes(plain(out.title).split(' ').slice(0, 5).join(' '))) { out.text += ' \n ' + words(w); out.part = 'whole text'; out.from.push('ar5iv'); } return out;
  }
  // A paper that was read stays on this computer, so a mission that goes on tomorrow rests on the same words.
  async function read(src) {
    const r = refOf(src); if (r.bad) return { found: false, why: r.bad }; if (seen.has(r.key)) return seen.get(r.key); const got = []; let failed = null;
    for (const [k, by] of [['doi', byDoi], ['arxiv', byArxiv]]) if (r[k]) { try { got.push(await by(r[k])); } catch (e) { if (!(e instanceof SourceError)) throw e; failed = e; } }
    const no = got.find((g) => !g.found); let out; if (no) out = { found: false, why: 'There is no paper with ' + (r.doi && got[0] === no ? 'the DOI ' + r.doi : 'the arXiv number ' + r.arxiv) + '.' };
    else if (!got.length) throw failed; else { if (got.length === 2 && !alike(got[0].title, got[1].title)) out = { found: false, why: 'The DOI ' + r.doi + ' and the arXiv number ' + r.arxiv + ' are two different papers.' }; else out = { ...got[0], text: got.map((g) => g.text).join(' \n '), part: got.some((g) => g.part === 'whole text') ? 'whole text' : got.some((g) => g.part === 'abstract') ? 'abstract' : 'title only', from: got.flatMap((g) => g.from), ...(failed || got.some((g) => g.not_asked) ? { not_asked: failed ? failed.message : got.find((g) => g.not_asked).not_asked } : {}) }; }
    out.url = r.url; out.key = r.key; seen.set(r.key, out); if (dir && out.found) { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, r.key.replace(/[^a-z0-9]+/gi, '-') + '.json'), JSON.stringify(out)); } catch (e) { /* only a copy */ } } return out;
  }
  return { read };
}
// Whether two titles are the same paper's: most of the longer words of one stand in the other.
function alike(a, b) { const s = (x) => new Set(plain(x).split(' ').filter((w) => w.length > 3)), A = s(a), B = s(b); if (!A.size || !B.size) return plain(a) === plain(b); const n = [...A].filter((w) => B.has(w)).length; return n / Math.min(A.size, B.size) >= 0.7 && n / Math.max(A.size, B.size) >= 0.5; }
module.exports = { createSourceReader, SourceError, refOf, holds, plain, words, around, alike, HOSTS };
