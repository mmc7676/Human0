'use strict';
// Reads the light curve table of one TESS file (FITS, the format NASA publishes in) as it is: no reading is changed, dropped or added.
const fs = require('fs'), crypto = require('crypto');
const BLOCK = 2880, SIZE = { D: 8, E: 4, J: 4 };
function header(buf, at) {
  const h = {}; for (let o = at; o < buf.length; o += BLOCK) for (let i = 0; i < BLOCK; i += 80) {
    const c = buf.toString('latin1', o + i, o + i + 80), key = c.slice(0, 8).trim(); if (key === 'END') return { h, next: o + BLOCK };
    if (c.slice(8, 10) === '= ') { const v = c.slice(10).trim(); h[key] = v[0] === "'" ? v.slice(1, v.indexOf("'", 1)).trim() : v.split('/')[0].trim(); }
  }
  throw new Error('This is not a whole FITS file.');
}
function lightCurve(file, wanted) {
  const buf = fs.readFileSync(file), sha256 = crypto.createHash('sha256').update(buf).digest('hex'), top = header(buf, 0), t = header(buf, top.next), h = t.h;
  if (h.EXTNAME !== 'LIGHTCURVE') throw new Error('The first table in this file is not a light curve.');
  const cols = {}; let at = 0; for (let i = 1; i <= +h.TFIELDS; i++) { const f = h['TFORM' + i]; if (!SIZE[f]) throw new Error('A column format this reader does not know: ' + f); cols[h['TTYPE' + i]] = { at, f, unit: h['TUNIT' + i] || null }; at += SIZE[f]; }
  const width = +h.NAXIS1, n = +h.NAXIS2; if (at !== width || t.next + width * n > buf.length) throw new Error('The table is cut short.');
  const get = (o, c) => { const v = c.f === 'D' ? buf.readDoubleBE(o + c.at) : c.f === 'E' ? buf.readFloatBE(o + c.at) : buf.readInt32BE(o + c.at); return Number.isNaN(v) ? null : v; }; // FITS writes "no value" as NaN
  const rows = []; for (let r = 0; r < n; r++) rows.push(wanted.map((w) => get(t.next + r * width, cols[w])));
  return { sha256, star: Number(top.h.TICID), ra_deg: +top.h.RA_OBJ, dec_deg: +top.h.DEC_OBJ, sector: +top.h.SECTOR, units: Object.fromEntries(wanted.map((w) => [w, cols[w].unit])), rows };
}
module.exports = { lightCurve };
