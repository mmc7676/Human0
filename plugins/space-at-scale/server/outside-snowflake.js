'use strict';
// The connection to Snowflake, and the only file that knows how to talk to it. It offers what outside-duckdb.js offers, so the rest of the program
// does not know which one it has. It uses Snowflake's own web address for statements (the SQL API) with nothing to install.
//
// Two logins, neither of them Human0's own. The loader may add and remove rows, and only setup uses it. The reader may only read, and every
// question uses it. Each signs in with a key pair: this computer makes the pair, keeps the private half in one file and signs with it. Snowflake
// gets the public half. The private half is never printed, sent, or written into the program's folder. No password exists for either login.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), T = require('./outside-tables.js');
const NAMES = { database: 'SPACE_AT_SCALE', schema: 'READINGS', warehouse: 'SPACE_AT_SCALE_WH', limit: 'SPACE_AT_SCALE_LIMIT', loader: 'SPACE_AT_SCALE_LOADER', reader: 'SPACE_AT_SCALE_READER' };
const FOLDER = () => path.join(os.homedir(), '.space-at-scale', 'snowflake'), ACCOUNT = /^[A-Za-z][A-Za-z0-9]*-[A-Za-z0-9_-]+$/, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
class SnowflakeError extends Error { constructor(code, m, more = {}) { super(m); this.name = 'SnowflakeError'; this.code = code; Object.assign(this, more); } }
const full = (t) => [NAMES.database, NAMES.schema, t.toUpperCase()].map((x) => '"' + x + '"').join('.');

// ---- the keys ----
const keyFile = (who, folder = FOLDER()) => path.join(folder, who + '-key.p8');
function makeKeys(folder = FOLDER()) { // makes what is missing and never replaces a key that is there
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 }); const made = []; for (const who of ['loader', 'reader']) if (!fs.existsSync(keyFile(who, folder))) { const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }); fs.writeFileSync(keyFile(who, folder), privateKey, { mode: 0o600, flag: 'wx' }); made.push(who); } return made;
}
function openKey(who, folder) { let k; const f = keyFile(who, folder); try { k = crypto.createPrivateKey(fs.readFileSync(f, 'utf8')); } catch (e) { throw new SnowflakeError('key', fs.existsSync(f) ? 'The Snowflake key in ' + f + ' is damaged. Delete that one file, then run: node run-outside.js snowflake-sql, and paste the new SQL in Snowflake' : 'There is no Snowflake key for the ' + who + ' yet. Run: node run-outside.js snowflake-sql'); } const der = crypto.createPublicKey(k).export({ type: 'spki', format: 'der' }); return { key: k, public_line: der.toString('base64'), fingerprint: 'SHA256:' + crypto.createHash('sha256').update(der).digest('base64') }; }

// ---- one login ----
function connect({ account, who, folder, url, fetch: f = (...a) => fetch(...a), waitMs = 120000, pollMs = 700, clock = Date.now }) {
  if (!ACCOUNT.test(account || '')) throw new SnowflakeError('settings', 'Snowflake needs your account\'s name in the form ORGANIZATION-ACCOUNT, such as MYORG-ACCOUNT123. The last line of the SQL shows it.'); if (url && !LOCAL.test(url)) throw new SnowflakeError('settings', 'Another address than Snowflake\'s own may only be on this computer.');
  const base = url || 'https://' + account.toLowerCase().replace(/_/g, '-') + '.snowflakecomputing.com', user = NAMES[who]; let pass = null;
  function token() { // signed here, good for under an hour, sent only to this account's address
    const now = Math.floor(clock() / 1000); if (pass && now < pass.until) return pass.jwt; const k = openKey(who, folder), me = account.toUpperCase() + '.' + user, part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), body = part({ alg: 'RS256', typ: 'JWT' }) + '.' + part({ iss: me + '.' + k.fingerprint, sub: me, iat: now, exp: now + 3300 });
    pass = { until: now + 3000, jwt: body + '.' + crypto.sign('RSA-SHA256', Buffer.from(body), k.key).toString('base64url') }; return pass.jwt;
  }
  async function call(method, where, body) {
    let res, o; try { res = await f(base + where, { method, redirect: 'manual', signal: AbortSignal.timeout(60000), headers: { authorization: 'Bearer ' + token(), 'x-snowflake-authorization-token-type': 'KEYPAIR_JWT', accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'space-at-scale/1.1' }, ...(body ? { body: JSON.stringify(body) } : {}) }); } catch (e) { if (e instanceof SnowflakeError) throw e; throw new SnowflakeError('unreachable', 'Snowflake could not be reached at ' + base + '. Check the account\'s name and the internet connection.'); }
    try { o = JSON.parse(await res.text()); } catch (e) { o = null; } if (res.status === 401 || res.status === 403 && !(o && o.sqlState)) throw new SnowflakeError('login', 'Snowflake turned the ' + who + '\'s login down' + (o && o.message ? ' (' + String(o.message).slice(0, 160) + ')' : '') + '. Either the account\'s name is wrong, or the SQL was not run with the keys now on this computer. Run snowflake-sql, paste it in Snowflake again, and try once more.');
    if (res.status === 404 || res.status >= 300 && res.status < 400) throw new SnowflakeError('unreachable', 'There is no Snowflake account at ' + base + '. Check its name.'); if (!o) throw new SnowflakeError('malformed', 'Snowflake sent an answer nobody can read (HTTP ' + res.status + ').'); return { status: res.status, o };
  }
  // One statement. bindings: [value]. A statement that takes long, or a busy account, answers later: then it is asked again until waitMs is over.
  async function run(statement, bindings = []) {
    const id = crypto.randomUUID(), t0 = clock(), send = (again) => call('POST', '/api/v2/statements?requestId=' + id + (again ? '&retry=true' : ''), { statement, timeout: 60, database: NAMES.database, schema: NAMES.schema, warehouse: NAMES.warehouse, role: user, parameters: { query_tag: 'space-at-scale' }, ...(bindings.length ? { bindings: Object.fromEntries(bindings.map((v, i) => [i + 1, bind(v)])) } : {}) });
    let r = await send(), handle = r.o.statementHandle; while (r.status === 202 || r.status === 429) { if (clock() - t0 > waitMs) { if (handle) await call('POST', '/api/v2/statements/' + encodeURIComponent(handle) + '/cancel').catch(() => {}); throw new SnowflakeError('timeout', 'Snowflake did not finish in ' + waitMs / 1000 + ' seconds, so the statement was cancelled.'); } await sleep(pollMs); r = handle ? await call('GET', '/api/v2/statements/' + encodeURIComponent(handle)) : await send(true); handle = r.o.statementHandle || handle; }
    if (r.status !== 200) throw new SnowflakeError('query', 'Snowflake refused the statement: ' + String(r.o.message || 'HTTP ' + r.status).replace(/\s+/g, ' ').slice(0, 300), { sqlState: r.o.sqlState }); const meta = r.o.resultSetMetaData || { rowType: [], partitionInfo: [] }, data = (r.o.data || []).slice(); for (let i = 1; i < (meta.partitionInfo || []).length; i++) { const p = await call('GET', '/api/v2/statements/' + encodeURIComponent(handle) + '?partition=' + i); if (p.status !== 200) throw new SnowflakeError('query', 'Snowflake did not hand over the whole answer.'); data.push(...p.o.data); }
    if (meta.numRows !== undefined && meta.numRows !== data.length) throw new SnowflakeError('malformed', 'Snowflake said ' + meta.numRows + ' lines and sent ' + data.length + '.'); return data.map((line) => Object.fromEntries(meta.rowType.map((c, i) => [c.name, value(line[i], c.type)])));
  }
  return { user, run };
}
const bind = (v) => (typeof v === 'boolean' ? { type: 'BOOLEAN', value: String(v) } : typeof v === 'number' ? { type: Number.isInteger(v) ? 'FIXED' : 'REAL', value: String(v) } : { type: 'TEXT', value: String(v) });
const value = (v, type) => (v === null || v === undefined ? null : ['fixed', 'real', 'decfloat'].includes(String(type).toLowerCase()) ? Number(v) : String(type).toLowerCase() === 'boolean' ? v === 'true' || v === '1' : v);
// The program writes a value to be filled in as :name. Snowflake's address takes them as ? in order.
function inOrder(sql, params) { const list = []; return { sql: sql.replace(/(?<!:):([a-z][a-z0-9_]*)\b/g, (m, n) => { if (!Object.hasOwn(params, n)) throw new SnowflakeError('query', 'The query needs a value for ' + n + '.'); list.push(params[n]); return '?'; }), list }; }

// The reader: what a question gets.
function createOutside(o) { const c = connect({ ...o, who: 'reader' }); return { engine: 'Snowflake', quote: (id) => '"' + id + '"', param: (n) => ':' + n, query: (sql, params = {}) => { const q = inOrder(sql, params); return c.run(q.sql, q.list); } }; }
// The loader: what setup gets. Rows go up as one JSON text per 2,000, so 13,000 rows are 7 statements and not 13,000.
function createLoader(o) {
  const c = connect({ ...o, who: 'loader' }), query = (sql, params = {}) => { const q = inOrder(sql, params); return c.run(q.sql, q.list); }, stamp = (v) => new Date(v).toISOString().slice(0, 23).replace('T', ' ');
  return {
    engine: 'Snowflake', name: full, param: (n) => ':' + n, query,
    async ready() { const have = await query('SELECT TABLE_NAME AS "T", COLUMN_NAME AS "C" FROM "' + NAMES.database + '"."INFORMATION_SCHEMA"."COLUMNS" WHERE TABLE_SCHEMA = :schema', { schema: NAMES.schema }), set = new Set(have.map((x) => x.T + '.' + x.C)), gone = T.TABLES.flatMap((t) => t.columns.filter((x) => !set.has(t.name.toUpperCase() + '.' + x.name)).map((x) => t.name.toUpperCase() + '.' + x.name)); if (gone.length) throw new SnowflakeError('tables', 'Snowflake does not have ' + gone.slice(0, 3).join(', ') + (gone.length > 3 ? ' and ' + (gone.length - 3) + ' more columns' : '') + '. The SQL was not run whole. Run snowflake-sql and paste it in Snowflake again.'); },
    async insert(table, rows) {
      const cols = T.table(table).columns, sql = 'INSERT INTO ' + full(table) + ' (' + cols.map((x) => '"' + x.name + '"').join(', ') + ') SELECT ' + cols.map((x, i) => 'r.VALUE[' + i + ']::' + T.TYPES.snowflake[x.type]).join(', ') + ' FROM TABLE(FLATTEN(INPUT => PARSE_JSON(?))) AS r'; let n = 0;
      for (let i = 0; i < rows.length; i += 2000) { const part = rows.slice(i, i + 2000).map((r) => r.map((v, k) => (v !== null && cols[k].type === 'TIMESTAMP' ? stamp(v) : v))), back = await c.run(sql, [JSON.stringify(part)]), said = back[0] ? Object.values(back[0])[0] : null; if (said !== part.length) throw new SnowflakeError('query', 'Snowflake took ' + said + ' of ' + part.length + ' rows of ' + table + '.'); n += part.length; } return n;
    },
  };
}
// Proves both logins without loading anything: who they are, what they see, and that the reader can't write.
async function check(o) {
  const out = []; for (const who of ['loader', 'reader']) {
    const c = connect({ ...o, who }), me = (await c.run('SELECT CURRENT_USER() AS "ME", CURRENT_ROLE() AS "ROLE", CURRENT_WAREHOUSE() AS "WAREHOUSE", CURRENT_VERSION() AS "VERSION"'))[0]; if (me.ME !== NAMES[who] || me.ROLE !== NAMES[who] || me.WAREHOUSE !== NAMES.warehouse) throw new SnowflakeError('rights', 'Snowflake let the ' + who + ' in as ' + me.ME + ', role ' + me.ROLE + ', warehouse ' + me.WAREHOUSE + '. The SQL was not run whole. Paste it again.');
    const n = {}; for (const t of T.TABLES) n[t.name] = Object.values((await c.run('SELECT COUNT(*) AS "N" FROM ' + full(t.name)))[0])[0]; out.push({ who, user: me.ME, version: me.VERSION, tables: n });
  }
  const r = connect({ ...o, who: 'reader' }); let wrote = true; try { await r.run('DELETE FROM ' + full('flight') + ' WHERE 1 = 0'); } catch (e) { if (e.code !== 'query' || !(e.sqlState === '42501' || /insufficient privileges/i.test(e.message))) throw e; wrote = false; } if (wrote) throw new SnowflakeError('rights', 'The reader is allowed to delete rows, and it must not be. Paste the SQL again.'); return out;
}

// ---- what Human0 pastes in Snowflake once ----
// Everything is made new under names of its own. It changes nothing that is there, and running it twice does no harm.
function setupSql(folder) {
  const N = NAMES, S = N.database + '.' + N.schema, key = (w) => openKey(w, folder).public_line;
  return [
    '-- Space at Scale: makes one small warehouse with a limit, one database with ' + T.TABLES.length + ' tables, and two logins for the program.',
    '-- The two long texts are public keys. They are not secret. Run all of it as ACCOUNTADMIN.', 'USE ROLE ACCOUNTADMIN;', '',
    '-- The limit: 1 credit a month. At 80 percent the warehouse stops after the running query, at 100 percent at once.', 'CREATE RESOURCE MONITOR IF NOT EXISTS ' + N.limit + ' WITH CREDIT_QUOTA = 1 FREQUENCY = MONTHLY START_TIMESTAMP = IMMEDIATELY', '  TRIGGERS ON 80 PERCENT DO SUSPEND ON 100 PERCENT DO SUSPEND_IMMEDIATE;',
    '-- The smallest warehouse. It sleeps after 60 seconds without work and wakes by itself.', "CREATE WAREHOUSE IF NOT EXISTS " + N.warehouse + " WITH WAREHOUSE_TYPE = STANDARD WAREHOUSE_SIZE = XSMALL GENERATION = '1'", '  AUTO_SUSPEND = 60 AUTO_RESUME = TRUE INITIALLY_SUSPENDED = TRUE RESOURCE_MONITOR = ' + N.limit + ' STATEMENT_TIMEOUT_IN_SECONDS = 60;', '',
    'CREATE DATABASE IF NOT EXISTS ' + N.database + ';', 'CREATE SCHEMA IF NOT EXISTS ' + S + ';', ...T.TABLES.map((t) => T.create(t, S + '.' + t.name.toUpperCase(), T.TYPES.snowflake) + ';'), '',
    '-- The loader adds and removes rows. The reader only reads.', ...['loader', 'reader'].flatMap((w) => ['CREATE ROLE IF NOT EXISTS ' + N[w] + ';', 'GRANT USAGE ON WAREHOUSE ' + N.warehouse + ' TO ROLE ' + N[w] + ';', 'GRANT USAGE ON DATABASE ' + N.database + ' TO ROLE ' + N[w] + ';', 'GRANT USAGE ON SCHEMA ' + S + ' TO ROLE ' + N[w] + ';', 'GRANT ' + (w === 'loader' ? 'SELECT, INSERT, DELETE' : 'SELECT') + ' ON ALL TABLES IN SCHEMA ' + S + ' TO ROLE ' + N[w] + ';', 'CREATE USER IF NOT EXISTS ' + N[w] + ' TYPE = SERVICE DEFAULT_ROLE = ' + N[w] + ' DEFAULT_WAREHOUSE = ' + N.warehouse + ' DEFAULT_SECONDARY_ROLES = ();', 'ALTER USER ' + N[w] + " SET RSA_PUBLIC_KEY = '" + key(w) + "';", 'GRANT ROLE ' + N[w] + ' TO USER ' + N[w] + ';']), '',
    '-- The next command to type in PowerShell, with your account\'s name in it.', "SELECT 'node run-outside.js check-snowflake --account ' || CURRENT_ORGANIZATION_NAME() || '-' || CURRENT_ACCOUNT_NAME() AS NEXT_COMMAND;",
  ].join('\n') + '\n';
}
const removeSql = () => ['USE ROLE ACCOUNTADMIN;', 'DROP USER IF EXISTS ' + NAMES.loader + ';', 'DROP USER IF EXISTS ' + NAMES.reader + ';', 'DROP DATABASE IF EXISTS ' + NAMES.database + ';', 'DROP ROLE IF EXISTS ' + NAMES.loader + ';', 'DROP ROLE IF EXISTS ' + NAMES.reader + ';', 'DROP WAREHOUSE IF EXISTS ' + NAMES.warehouse + ';', 'DROP RESOURCE MONITOR IF EXISTS ' + NAMES.limit + ';'].join('\n') + '\n';
module.exports = { createOutside, createLoader, connect, check, makeKeys, openKey, keyFile, setupSql, removeSql, inOrder, NAMES, FOLDER, SnowflakeError };
