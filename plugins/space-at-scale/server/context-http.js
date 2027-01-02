'use strict';
// Asks the Maxey0 Context Server live, over MCP (one HTTP request per question). It can only ask: the server has no tool that
// writes, and only the four names below may be called from here. No answer is kept from one run to the next, and nothing stands in for the server when
// it doesn't answer: the question stays open and the caller is told why.
const ADDRESS = 'https://app.maxey0.com/mcp', MAY_CALL = new Set(['route_task', 'get_skill', 'validate_topic_pack', 'list_domains']);
class ContextError extends Error { constructor(code, message) { super(message); this.name = 'ContextError'; this.code = code; } }
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
function address(env = {}) { const v = typeof env.CONTEXT_SERVER_URL === 'string' ? env.CONTEXT_SERVER_URL.trim() : ''; let u; try { u = new URL(v || ADDRESS); } catch (e) { throw new ContextError('settings', 'CONTEXT_SERVER_URL is not an address.'); } if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOCAL.test(u.hostname))) throw new ContextError('settings', 'CONTEXT_SERVER_URL must use https.'); return u.href; }

function createContextClient({ env = () => ({}), fetch: f = (...a) => fetch(...a), timeoutMs = 15000 } = {}) {
  let n = 0;
  async function rpc(method, params) {
    const url = address(env() || {}), id = ++n; let res, body;
    try { res = await f(url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) }); body = await res.text(); }
    catch (e) { throw e && e.name === 'TimeoutError' ? new ContextError('timeout', 'The Context Server did not answer in ' + timeoutMs / 1000 + ' seconds.') : new ContextError('unreachable', 'The Context Server could not be reached.'); }
    let o; try { o = JSON.parse(/^\s*(event|data):/.test(body) ? body.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).join('') : body); } catch (e) { o = null; }
    if (!o || o.id !== id) throw new ContextError(res.ok ? 'malformed' : 'unreachable', 'The Context Server sent an answer nobody can read (HTTP ' + res.status + ').'); if (o.error) throw new ContextError('refused', 'The Context Server refused the question: ' + String(o.error.message).slice(0, 200)); return o.result;
  }
  async function call(name, args) {
    if (!MAY_CALL.has(name)) throw new ContextError('settings', 'Missions may not call ' + name + ' on the Context Server.');
    const r = await rpc('tools/call', { name, arguments: args }), t = r && r.content && r.content[0] && r.content[0].text; if (r && r.isError) throw new ContextError('refused', 'The Context Server refused the question: ' + String(t).slice(0, 200)); let o; try { o = r.structuredContent || JSON.parse(t); } catch (e) { throw new ContextError('malformed', 'The Context Server sent an answer nobody can read.'); } return o;
  }
  return {
    async version() { const r = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'space-at-scale', version: '1.2.0' } }), s = r.serverInfo || {}; return { name: s.name || 'unknown', version: s.version || 'unknown', address: address(env() || {}) }; },
    // The best path for a step: domain > topic > concept > skill, with its score. null when the server knows nothing that fits.
    async route(task) { let o; try { o = await call('route_task', { task, limit: 1 }); } catch (e) { if (e.code === 'refused' && /no indexed words/.test(e.message)) return { matched: false, paths: [], dense: false }; throw e; } if (typeof o.matched !== 'boolean' || !Array.isArray(o.paths)) throw new ContextError('malformed', 'The Context Server sent an answer without paths.'); const p = o.paths[0]; return { matched: !!p, paths: p ? [{ domain: p.domain, topic: p.topic, concept: p.concept, skill: p.skill, label: p.label, score: p.score }] : [], dense: !!(o.dense_status && o.dense_status.available) }; },
    async skill(id) { const o = await call('get_skill', { skill_id: id }), s = (o && o.skill) || {}; if (typeof s.label !== 'string' || !s.label) throw new ContextError('malformed', 'The Context Server sent an answer without a skill in it.'); const who = (r) => ((s.agents || []).find((a) => a.role === r) || {}).name || null; return { label: s.label, desc: s.desc || null, primary: who('primary'), checker: who('checker'), domain: o.domain, topic: o.topic, concept: o.concept };  },
    async validate(pack) { let o; try { o = await call('validate_topic_pack', { pack }); } catch (e) { if (e.code === 'refused') return { ok: false, problems: [e.message.replace(/^.*refused the question: /, '')], warnings: [], nearest: [] }; throw e; } if (typeof o.ok !== 'boolean') throw new ContextError('malformed', 'The validator sent an answer nobody can read.'); return { ok: o.ok, problems: (o.problems || []).map(String), warnings: (o.warnings || []).map(String), nearest: o.nearest_existing || [] }; },
  };
}
module.exports = { createContextClient, ContextError, address, ADDRESS, MAY_CALL };
