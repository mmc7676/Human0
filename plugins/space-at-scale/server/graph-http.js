'use strict';
// Reads a Neo4j database over HTTPS (Neo4j's Query API, on every Aura plan), so the same code runs in Node and on Cloudflare Workers.
// It can only read: every request is sent with accessMode READ, and the database refuses a write sent that way.
// Settings, with the names Aura uses in its credentials file: NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE.
class GraphError extends Error { constructor(code, message) { super(message); this.name = 'GraphError'; this.code = code; } }
const KEYS = ['NEO4J_URI', 'NEO4J_USERNAME', 'NEO4J_PASSWORD'], LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
function settings(env = {}) {
  const v = (k) => (typeof env[k] === 'string' ? env[k].trim() : ''), have = KEYS.filter(v);
  if (!have.length) return null; // not set up: the server runs on memory alone
  if (have.length < KEYS.length) throw new GraphError('settings', 'Neo4j is half set up: ' + KEYS.filter((k) => !v(k)).join(', ') + ' missing.');
  const m = /^(neo4j|bolt|https?)(\+s|\+ssc)?:\/\/([^/?#@]+?)(?::(\d+))?\/?$/i.exec(v('NEO4J_URI')); if (!m) throw new GraphError('settings', 'NEO4J_URI is not a Neo4j address.');
  // Plain letters only, so an address can't be spelled another way to get past the line below. That database is not Space at Scale's.
  const host = m[3].toLowerCase(); if (!/^([a-z0-9.-]+|\[[0-9a-f:]+\])$/.test(host)) throw new GraphError('settings', 'NEO4J_URI is not a Neo4j address.'); if (host.includes('46c30be4')) throw new GraphError('settings', 'That is the August 18 database. Space at Scale never touches it.');
  const local = LOCAL.has(host), http = /^http/i.test(m[1]);
  // A database on this computer answers on port 7474. Anywhere else the password travels only over HTTPS.
  if (!local && m[1].toLowerCase() === 'http') throw new GraphError('settings', 'NEO4J_URI must use https or neo4j+s, so the password is not sent in the clear.');
  const base = http ? m[1].toLowerCase() + '://' + host + (m[4] ? ':' + m[4] : '') : local ? 'http://' + host + ':7474' : 'https://' + host;
  return { url: base + '/db/' + encodeURIComponent(v('NEO4J_DATABASE') || 'neo4j') + '/query/v2', auth: 'Basic ' + btoa(String.fromCharCode(...new TextEncoder().encode(v('NEO4J_USERNAME') + ':' + v('NEO4J_PASSWORD')))) };
}
function connect(cfg, { timeoutMs = 8000, fetch: f = (...a) => fetch(...a) } = {}) {
  return async function run(statement, parameters = {}) {
    let res, body;
    try {
      res = await f(cfg.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: cfg.auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ statement, parameters, accessMode: 'READ' }) });
      body = await res.text();
    } catch (e) { throw e && e.name === 'TimeoutError' ? new GraphError('timeout', 'Neo4j did not answer in ' + timeoutMs / 1000 + ' seconds.') : new GraphError('unreachable', 'Neo4j could not be reached. A free database pauses after 3 days without a write: resume it in the Aura console.'); }
    let o; try { o = JSON.parse(body); } catch (e) { o = null; }
    if (res.status === 401 || res.status === 403) throw new GraphError('refused', 'Neo4j refused the user name or password.');
    const first = o && Array.isArray(o.errors) && o.errors[0];
    if (first) throw /DatabaseNotFound|DatabaseUnavailable/.test(first.code || '') ? new GraphError('unreachable', 'That Neo4j database is not there or not running.') : new GraphError('query', 'Neo4j could not run the query' + (/^Neo\.[\w.]{1,80}$/.test(first.code || '') ? ' (' + first.code + ')' : '') + '.');
    if (!res.ok || !o || !o.data || !Array.isArray(o.data.fields) || !Array.isArray(o.data.values)) throw new GraphError(res.ok ? 'malformed' : 'unreachable', 'Neo4j sent an answer this server does not understand (HTTP ' + res.status + ').');
    return o.data.values.map((row) => Object.fromEntries(o.data.fields.map((k, i) => [k, row[i]])));
  };
}
module.exports = { settings, connect, GraphError };
