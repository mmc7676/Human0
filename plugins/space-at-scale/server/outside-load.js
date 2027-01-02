'use strict';
// Setup's part: puts rows in the outside database, the same way for DuckDB and Snowflake. loader is what outside-duckdb.js or outside-snowflake.js gives.
// What is there and whole is left alone, so a second setup loads nothing. A flight's line in the table flight goes in last: it says that the rest is there.
const T = require('./outside-tables.js'), R = require('./flight-rows.js'), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const sum = (rows, i) => rows.reduce((q, r) => q + (r[i] === null ? 0 : r[i]), 0);

async function loadStar(db, rows) {
  const t = db.name('tess_light_curve'), look = async () => (await db.query('SELECT COUNT(*) AS "n", COUNT(DISTINCT "CADENCENO") AS "d", COALESCE(SUM("CADENCENO"), 0) AS "s", COALESCE(SUM("PDCSAP_FLUX"), 0) AS "f", COALESCE(MAX("TIME"), 0) AS "last" FROM ' + t))[0];
  const last = rows.reduce((m, r) => (r[1] === null ? m : Math.max(m, r[1])), 0), whole = (x) => x.n === rows.length && x.d === rows.length && Number(x.s) === sum(rows, 2) && Math.abs(x.f / sum(rows, 3) - 1) < 1e-6 && near(x.last, last); // the light is kept in fewer digits, so its sum is only compared to one part in a million
  if (whole(await look())) return { rows: rows.length, loaded: 0 }; await db.query('DELETE FROM ' + t); await db.insert('tess_light_curve', rows); const got = await look(); if (!whole(got)) throw new Error('The outside database holds ' + got.n + ' of ' + rows.length + ' star readings, or other values. Run setup again.'); return { rows: rows.length, loaded: rows.length };
}
async function loadFlight(db, f) {
  const p = db.param('flight'), one = { flight: f.id }, parts = T.FLIGHTS.filter((t) => t !== 'flight'), count = async (t) => (await db.query('SELECT COUNT(*) AS "n"' + (t === 'flight_telemetry' ? ', COALESCE(SUM("T_JD"), 0) AS "t", COALESCE(SUM("LIFE_DAYS"), 0) AS "l", COALESCE(SUM("FUEL_KMS"), 0) AS "f"' : '') + ' FROM ' + db.name(t) + ' WHERE "FLIGHT" = ' + p, one))[0];
  const whole = async () => { for (const t of parts) { const c = await count(t), r = f[t]; if (c.n !== r.length) return false; if (t === 'flight_telemetry' && !(near(c.t, r.reduce((q, x) => q + x.T_JD, 0)) && near(c.l, r.reduce((q, x) => q + x.LIFE_DAYS, 0)) && near(c.f, r.reduce((q, x) => q + x.FUEL_KMS, 0)))) return false; } return true; };
  const there = await db.query('SELECT "LOADED_FROM" AS "print" FROM ' + db.name('flight') + ' WHERE "FLIGHT" = ' + p, one); if (there.length === 1 && there[0].print === f.flight.LOADED_FROM && await whole()) return 0;
  for (const t of ['flight', ...parts]) await db.query('DELETE FROM ' + db.name(t) + ' WHERE "FLIGHT" = ' + p, one); // the line that says it is whole goes first
  let n = 0; for (const t of parts) if (f[t].length) n += await db.insert(t, R.values(t, f[t])); if (!await whole()) throw new Error('The outside database does not hold ' + f.id + ' whole. Run setup again.'); await db.insert('flight', R.values('flight', [f.flight])); return n + 1;
}
// What the database holds now: the flights that are there whole, and how many lines each table has.
async function holds(db) { const flights = await db.query('SELECT "FLIGHT" AS "id", "PROBE_KW" AS "kw" FROM ' + db.name('flight') + ' ORDER BY "FLIGHT"'), rows = {}; for (const t of T.TABLES) rows[t.name] = (await db.query('SELECT COUNT(*) AS "n" FROM ' + db.name(t.name)))[0].n; return { flights, rows }; }
module.exports = { loadStar, loadFlight, holds };
