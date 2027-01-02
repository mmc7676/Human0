'use strict';
// Turns a recording made by the simulator into pictures and a page that plays it. Every frame comes from the same numbers the craft
// flew on: where the Sun stood against the planet, how much of it was covered, and when. These are drawings of a simulation, so every
// picture and the page say so. Runs in Node only (it needs zlib to write PNG files).
const zlib = require('zlib');
const D = Math.PI / 180, W = 800, H = 450, WIDE = 6; // the frame is 6 planet radii wide
const stamp = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

// ---- a 5 x 7 letter set, so pictures carry their own words ----
const F = {}; ('A01110100011000111111100011000110001B11110100011000111110100011000111110C01110100011000010000100001000101110D11110100011000110001100011000111110E11111100001000011110100001000011111F11111100001000011110100001000010000G01110100011000010111100011000101111H10001100011000111111100011000110001I01110001000010000100001000010001110J00111000100001000010000101001001100K10001100101010011000101001001010001L10000100001000010000100001000011111M10001110111010110101100011000110001N10001110011010110011100011000110001O01110100011000110001100011000101110P11110100011000111110100001000010000Q01110100011000110001101011001001101R11110100011000111110101001001010001S01111100001000001110000010000111110T11111001000010000100001000010000100U10001100011000110001100011000101110V10001100011000110001100010101000100W10001100011000110101101011010101010X10001100010101000100010101000110001Y10001100010101000100001000010000100Z11111000010001000100010001000011111').match(/[A-Z][01]{35}/g).forEach((x) => { F[x[0]] = x.slice(1); });
Object.assign(F, { 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', ':': '00000001000010000000001000010000000', '.': '00000000000000000000000000110001100', ',': '00000000000000000000001000010001000', '-': '00000000000000011111000000000000000', '%': '11000110010001000100010001001100011', '/': '00001000010001000100010001000010000', "'": '00100001000100000000000000000000000', '(': '00010001000100001000010000010000010', ')': '01000001000001000010000100010001000' });
function text(px, words, x, y, k, col) { for (const c of String(words).toUpperCase()) { const g = F[c]; if (g) for (let i = 0; i < 35; i++) if (g[i] === '1') for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) set(px, x + (i % 5) * k + a, y + Math.floor(i / 5) * k + b, col); x += 6 * k; } return x; }
function set(px, x, y, c) { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
function png(px, w = W, h = H) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(CRC(b), b.length + 4); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const note = Buffer.from('Comment\0Simulated by Space at Scale. Not a photograph.', 'latin1'); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('tEXt', note), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// The light at one point of the frame. Shared, word for word, with the page (it is sent there as text).
function shade(f, dx, dy, seed) { // dx, dy: degrees right of and above the planet's center
  const t = f.pole_tilt_deg * Math.PI / 180, along = dx * Math.sin(t) + dy * Math.cos(t), across = dx * Math.cos(t) - dy * Math.sin(t), rho = Math.hypot(across / f.planet_r_deg, along / f.planet_polar_r_deg);
  const sx = f.sun_xy_deg[0], sy = f.sun_xy_deg[1], ds = Math.hypot(dx - sx, dy - sy), free = f.in_front ? 1 - f.covered : 1; let r = 3, g = 4, b = 9;
  if (rho >= 1 || !f.in_front) { if (seed > 0.9988) { const v = 90 + 160 * ((seed - 0.9988) / 0.0012); r += v * (1 - 0.85 * free); g += v * (1 - 0.85 * free); b += v * (1 - 0.8 * free); } if (ds < f.sun_r_deg) { r = 255; g = 252; b = 240; } }
  else { const band = 0.5 + 0.5 * Math.sin(along / f.planet_polar_r_deg * 19); r = 9 + 5 * band; g = 6 + 3 * band; b = 5 + 2 * band; } // the night side, dark
  if (free > 0) { const k = Math.min(1, free) * (190 * Math.exp(-ds / (f.sun_r_deg * 4)) + 60 * Math.exp(-ds / (f.sun_r_deg * 22))); r += k; g += k * 0.94; b += k * 0.82; }
  if (f.in_front) { // the planet's air bends some sunlight round the edge: a red ring, brightest nearest the Sun
    const edge = Math.abs(rho - 1), here = Math.hypot(dx, dy) || 1, ex = dx / here * f.planet_r_deg, ey = dy / here * f.planet_polar_r_deg, off = Math.hypot(ex - sx, ey - sy) / f.planet_r_deg, near = Math.exp(-off * 1.1), glow = Math.exp(-edge * 55) * near * 255 * Math.exp(-Math.max(0, Math.hypot(sx, sy) / f.planet_r_deg - 1.05) * 12); r += glow; g += glow * 0.42; b += glow * 0.18;
  }
  return [Math.min(255, r), Math.min(255, g), Math.min(255, b)];
}
const rand = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function still(film, f, says) {
  const px = new Uint8Array(W * H * 3), s = WIDE * f.planet_r_deg / W, y0 = 26;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(px, x, y, shade(f, (x - W / 2) * s, (H / 2 - y) * s, rand(y * W + x)));
  for (let y = 0; y < y0; y++) for (let x = 0; x < W; x++) { set(px, x, y, [12, 12, 14]); set(px, x, H - 1 - y, [12, 12, 14]); }
  text(px, 'Simulated. Not a photograph.', 10, 7, 2, [255, 200, 90]); const right = stamp(f.jd); text(px, right, W - 10 - right.length * 12, 7, 2, [235, 235, 235]);
  text(px, says, 10, H - 19, 2, [235, 235, 235]); const far = Math.round(f.covered * 100) + '% covered'; text(px, far, W - 10 - far.length * 12, H - 19, 2, [235, 235, 235]);
  return png(px);
}
// The pictures that tell the story: before, the first bite, going dark, the middle, light coming back, after.
function pick(film) {
  const e = film.eclipse, at = (jd) => film.frames.reduce((a, b) => (Math.abs(b.jd - jd) < Math.abs(a.jd - jd) ? b : a)), P = film.planet, want = [['before', film.from_jd, 'Before'], ['first-bite', (e.starts_jd + (e.total_from_jd || e.mid_jd)) / 2, P + ' starts to cover the Sun'], ['dark', e.mid_jd, e.kind === 'total' ? 'The Sun is gone' : 'The most that is covered'], ['back', (e.ends_jd + (e.total_to_jd || e.mid_jd)) / 2, 'The Sun comes back'], ['after', film.to_jd, 'After']];
  const seen = new Set(); return want.map(([id, jd, says]) => ({ id, frame: at(jd), says })).filter((x) => { if (seen.has(x.frame.jd)) return false; seen.add(x.frame.jd); if (x.id === 'before' && x.frame.covered > 0) x.says = 'The recording starts here'; if (x.id === 'after' && x.frame.covered > 0) x.says = 'The recording ends here'; return true; });
}
const pictures = (film) => pick(film).map((x, i) => ({ name: (i + 1) + '-' + x.id + '.png', says: x.says, jd: x.frame.jd, covered: x.frame.covered, png: still(film, x.frame, x.says) }));

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// One file that plays the recording. logo: the Human0 logo as PNG bytes.
function page(film, { logo, goal = '', report = '', facts = [] } = {}) {
  const data = JSON.stringify({ frames: film.frames, e: film.eclipse, planet: film.planet }).replace(/</g, '\\u003c'), pics = pictures(film);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Eclipse from ${esc(film.site)}, ${esc(film.moon)}</title>
<style>:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0b0c10;color:#ececec;font:16px/1.5 system-ui,sans-serif}main{max-width:900px;margin:0 auto;padding:16px}header{display:flex;gap:12px;align-items:center}header img{width:56px;height:56px;border-radius:8px;object-fit:cover}h1{font-size:1.35rem;margin:0}.tag{color:#ffc85a;font-weight:600}canvas{width:100%;height:auto;display:block;border-radius:8px;background:#000;margin:12px 0 8px}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}button{font:inherit;padding:8px 18px;border-radius:8px;border:1px solid #555;background:#1d1f27;color:#fff;cursor:pointer;min-width:92px}button:focus-visible,input:focus-visible{outline:2px solid #ffc85a;outline-offset:2px}input[type=range]{flex:1;min-width:180px}dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px}dt{color:#b5b5b5}dd{margin:0;overflow-wrap:anywhere}.pics{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}figure{margin:0}figure img{width:100%;border-radius:6px;display:block}figcaption{font-size:.9rem;color:#c9c9c9}</style></head>
<body><main><header><img alt="Human0" src="data:image/png;base64,${logo ? logo.toString('base64') : ''}"><div><h1>Eclipse from ${esc(film.site)}, ${esc(film.moon)}</h1><div class="tag">Simulated by Space at Scale. Not a photograph.</div></div></header>
<canvas id="c" width="800" height="450" role="img" aria-label="${esc(film.planet)} covering the Sun, drawn from the simulation"></canvas>
<div class="row"><button id="p" type="button">Play</button><input id="r" type="range" min="0" max="${film.frames.length - 1}" value="0" aria-label="Moment in the recording"><span id="t" aria-live="off"></span></div>
<h2>Pictures</h2><div class="pics">${pics.map((p) => `<figure><img alt="${esc(p.says)}" src="data:image/png;base64,${p.png.toString('base64')}"><figcaption>${esc(p.says)}, ${stamp(p.jd)}</figcaption></figure>`).join('')}</div>
<h2>Report</h2>${goal ? `<p>Goal: ${esc(goal)}</p>` : ''}${report ? `<p>${esc(report)}</p>` : ''}<dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></main>
<script>const X=${data},rand=${rand.toString()},shade=${shade.toString()};
const c=document.getElementById('c'),g=c.getContext('2d'),r=document.getElementById('r'),p=document.getElementById('p'),t=document.getElementById('t'),W=c.width,H=c.height,seeds=new Float32Array(W*H);for(let i=0;i<seeds.length;i++)seeds[i]=rand(i);
const stamp=j=>new Date((j-2440587.5)*864e5).toISOString().slice(0,16).replace('T',' ')+' UTC';
function draw(i){const f=X.frames[i],s=${WIDE}*f.planet_r_deg/W,m=g.createImageData(W,H),d=m.data;for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){const q=shade(f,(x-W/2)*s,(H/2-y)*s,seeds[k]);d[k*4]=q[0];d[k*4+1]=q[1];d[k*4+2]=q[2];d[k*4+3]=255}g.putImageData(m,0,0);g.fillStyle='#ffc85a';g.font='16px system-ui,sans-serif';g.fillText('Simulated',10,24);t.textContent=stamp(f.jd)+', '+Math.round(f.covered*100)+'% of the Sun covered'}
let on=null;function stop(){clearInterval(on);on=null;p.textContent='Play'}p.onclick=()=>{if(on)return stop();if(+r.value>=X.frames.length-1)r.value=0;p.textContent='Pause';on=setInterval(()=>{if(+r.value>=X.frames.length-1)return stop();r.value=+r.value+1;draw(+r.value)},140)};r.oninput=()=>draw(+r.value);draw(0);</script></body></html>
`;
}
module.exports = { pictures, page, still, png, stamp, shade };
