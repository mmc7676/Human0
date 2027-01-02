'use strict';
// The connection to the outside database, and the only file that knows which one it is. outside-snowflake.js is the other one.
// Another database takes this file's place when it gives the same four things:
//   engine   its name, which must match the name on the graph
//   quote    how it writes a table or column name       DuckDB "name"     Snowflake "name"    BigQuery and Databricks `name`
//   param    how it writes a value filled in later      DuckDB $name      Snowflake :name    BigQuery @name    Databricks :name
//   query    runs one SELECT and gives back plain rows
// It opens the file read-only, for one question at a time, and shuts it again.
const fs = require('fs'), { DuckDBInstance, DuckDBTimestampValue } = require('@duckdb/node-api'), T = require('./outside-tables.js');
const plain = (v) => (typeof v === 'bigint' ? Number(v) : v), whole = (e) => String((e && e.message) || e).split('\n')[0];
function createOutside({ file }) {
  return {
    engine: 'DuckDB', quote: (id) => '"' + id + '"', param: (name) => '$' + name,
    async query(sql, params) {
      if (!fs.existsSync(file)) throw new Error('The outside database is not there yet. Run setup first.');
      const db = await DuckDBInstance.create(file, { access_mode: 'READ_ONLY', enable_external_access: 'false' }); try { const c = await db.connect(); try { return (await c.runAndReadAll(sql, params)).getRowObjectsJS().map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, plain(v)]))); } finally { c.closeSync(); } } finally { db.closeSync(); }
    },
  };
}
// Setup only: the connection that writes. In a customer's database the rows are there already.
//   ready    makes sure the tables are there
//   insert   adds rows to one table and gives back how many
//   query    runs one statement
function createLoader({ file }) {
  const PUT = { BIGINT: (a, v) => a.appendBigInt(BigInt(v)), INTEGER: (a, v) => a.appendInteger(v), DOUBLE: (a, v) => a.appendDouble(v), FLOAT: (a, v) => a.appendFloat(v), VARCHAR: (a, v) => a.appendVarchar(v), BOOLEAN: (a, v) => a.appendBoolean(v), TIMESTAMP: (a, v) => a.appendTimestamp(new DuckDBTimestampValue(BigInt(Date.parse(v)) * 1000n)) };
  async function on(work) { let db; try { db = await DuckDBInstance.create(file); } catch (e) { throw new Error('The database file ' + file + ' is in use or can\'t be opened. Close Claude Code and run setup again. (' + whole(e) + ')'); } try { const c = await db.connect(); try { return await work(c); } finally { c.closeSync(); } } finally { db.closeSync(); } }
  return {
    engine: 'DuckDB', name: (t) => '"' + t + '"', param: (n) => '$' + n,
    ready: () => on(async (c) => { for (const t of T.TABLES) await c.run(T.create(t, '"' + t.name + '"')); }),
    query: (sql, params = {}) => on(async (c) => (await c.runAndReadAll(sql, params)).getRowObjectsJS().map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, plain(v)])))),
    insert: (table, rows) => on(async (c) => { const cols = T.table(table).columns, a = await c.createAppender(table); for (const r of rows) { r.forEach((v, i) => (v === null || v === undefined ? a.appendNull() : PUT[cols[i].type](a, v))); a.endRow(); } a.closeSync(); await c.run('CHECKPOINT'); return rows.length; }),
  };
}
module.exports = { createOutside, createLoader };
