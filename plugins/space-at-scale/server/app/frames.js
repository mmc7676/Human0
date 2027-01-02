// Frames over the 3D view: each one can be dragged, resized from any edge or corner, shrunk to its title bar and expanded
// to fill the view, by mouse, touch, pen or keyboard. Positions are remembered in this browser, separately for a phone and
// a wide screen. Used by mission-view.js; knows nothing about missions.
(function () {
  'use strict';
  const css = document.createElement('style');
  css.textContent = `
.fr{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;border-radius:12px;border:1px solid var(--border-strong);background:rgba(24,23,21,.94);color:#f4f2ec;overflow:hidden;min-width:120px;font-size:15px;line-height:1.45}
.fr[hidden]{display:none}.fr *{box-sizing:border-box}
.fr-h{flex:none;display:flex;align-items:center;gap:2px;min-height:36px;padding:0 4px 0 12px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;background:rgba(255,255,255,.05)}
.fr-h:active{cursor:grabbing}.fr-h:focus-visible{outline:2px solid #fff;outline-offset:-2px}
.fr-t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;font-size:14px}
.fr .fr-h button{flex:none;width:34px;min-width:0;height:34px;min-height:0;padding:0;border:0;background:transparent;color:#f4f2ec;display:flex;align-items:center;justify-content:center;border-radius:8px;cursor:pointer}
.fr .fr-h button:hover{background:rgba(255,255,255,.12)}.fr .fr-h button:focus-visible{outline:2px solid #fff;outline-offset:-2px}
.fr .fr-h button.w{width:auto;padding:0 10px;font-size:14px}
.fr-h svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;pointer-events:none}
.fr-b{flex:1 1 auto;min-height:0;overflow:auto;padding:8px 12px 12px;overscroll-behavior:contain}.fr-b.flush{padding:0;overflow:hidden;position:relative}.fr-b.flush canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none}
.fr.shrunk .fr-b,.fr.shrunk .rz,.fr.full .rz{display:none}.fr.full{border-radius:12px}
.rz{position:absolute;z-index:2;touch-action:none}
.rz.n,.rz.s{left:14px;right:14px;height:8px;cursor:ns-resize}.rz.e,.rz.w{top:36px;bottom:14px;width:8px;cursor:ew-resize}.rz.n{top:0;height:5px}.rz.s{bottom:0}.rz.e{right:0}.rz.w{left:0}
.rz.ne,.rz.nw,.rz.se,.rz.sw{width:16px;height:16px}.rz.ne{right:0;top:0;width:8px;height:8px;cursor:nesw-resize}.rz.nw{left:0;top:0;width:8px;height:8px;cursor:nwse-resize}.rz.sw{left:0;bottom:0;cursor:nesw-resize}
.rz.se{right:0;bottom:0;cursor:nwse-resize}.rz.se::after{content:"";position:absolute;right:4px;bottom:4px;width:8px;height:8px;border-right:2px solid rgba(255,255,255,.6);border-bottom:2px solid rgba(255,255,255,.6);border-radius:0 0 3px 0}
.phone .fr-h{min-height:44px}.phone .fr .fr-h button{width:42px;height:42px}.phone .fr .fr-h button.w{width:auto}.phone .rz.se,.phone .rz.sw{width:30px;height:30px}.phone .rz.e,.phone .rz.w{width:12px;top:44px}.phone .rz.s{height:12px}`;
  document.head.appendChild(css);
  const ICON = { shrink: '<path d="M3 11h10"/>', open: '<path d="M3 6l5 5 5-5"/>', full: '<path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"/>', back: '<path d="M6 3v3H3M13 6h-3V3M10 13v-3h3M3 10h3v3"/>', close: '<path d="M4 4l8 8M12 4l-8 8"/>' }, svg = (n) => '<svg viewBox="0 0 16 16" aria-hidden="true">' + ICON[n] + '</svg>';
  const clamp = (x, a, b) => Math.max(a, Math.min(Math.max(a, b), x)), PAD = 6;

  // host: where the frames live. area(): {W, H, phone}. key: the name under which this browser remembers positions.
  function create(host, { key, area, changed }) {
    const F = {}, list = []; let top = 10, mem = {}; try { mem = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { mem = {}; }
    const bag = () => { const k = area().phone ? 'phone' : 'wide'; return mem[k] || (mem[k] = {}); }, keep = () => { try { localStorage.setItem(key, JSON.stringify(mem)); } catch (e) { /* this browser keeps nothing */ } };
    const HEAD = () => (area().phone ? 44 : 36);
    // Where a frame goes: where the person last put it, kept inside the view; otherwise its own default.
    function arrange(f) {
      const A = area(), m = bag()[f.id] || {}, d = f.place(A), st = f.el.style; f.el.classList.toggle('shrunk', f.state === 'shrunk'); f.el.classList.toggle('full', f.state === 'full'); if (f.el.hidden) return;
      if (f.state === 'full') { Object.assign(st, { left: PAD + 'px', top: PAD + 'px', width: A.W - 2 * PAD + 'px', height: A.H - 2 * PAD + 'px', maxHeight: 'none' }); f.box = [PAD, PAD, A.W - 2 * PAD, A.H - 2 * PAD]; return; }
      const small = f.state === 'shrunk', w = clamp(m.w || d.w, f.min[0], A.W - 2 * PAD), W = small ? Math.min(w, f.tiny || 230) : w, hh = m.h || d.h; let h = small ? HEAD() : hh ? clamp(hh, f.min[1], A.H - 2 * PAD) : null;
      st.width = W + 'px'; st.height = h ? h + 'px' : 'auto'; st.maxHeight = h ? 'none' : (d.max || A.H - 2 * PAD) + 'px'; if (!h) h = Math.min(f.el.offsetHeight || f.min[1], d.max || A.H - 2 * PAD);
      let x = m.x != null ? m.x * A.W : d.right != null ? A.W - d.right - W : d.x, y = m.y != null ? m.y * A.H : d.bottom != null ? A.H - d.bottom - h : d.y; x = clamp(x, PAD, A.W - PAD - W); y = clamp(y, PAD, A.H - PAD - h); st.left = Math.round(x) + 'px'; st.top = Math.round(y) + 'px'; f.box = [x, y, W, h];
    }
    const put = (f, box) => { const A = area(), m = bag()[f.id] || (bag()[f.id] = {}); if (box.x != null) { m.x = box.x / A.W; m.y = box.y / A.H; } if (box.w != null) { m.w = Math.round(box.w); m.h = Math.round(box.h); } arrange(f); };
    const lift = (f) => { f.el.style.zIndex = ++top; };
    function look(f) { const s = f.btn, full = f.state === 'full', shr = f.state === 'shrunk'; if (s.shrink) { s.shrink.innerHTML = svg(shr ? 'open' : 'shrink'); s.shrink.setAttribute('aria-label', (shr ? 'Open ' : 'Shrink ') + f.name); s.shrink.title = shr ? 'Open' : 'Shrink'; } if (s.full) { s.full.innerHTML = svg(full ? 'back' : 'full'); s.full.setAttribute('aria-label', (full ? 'Restore ' : 'Expand ') + f.name); s.full.title = full ? 'Restore' : 'Expand'; } }
    function set(f, state, quiet) { if (f.state === state) return; f.state = state; look(f); arrange(f); if (state !== 'shrunk') lift(f); if (!quiet) { const m = bag()[f.id] || (bag()[f.id] = {}); m.s = state === 'full' ? 'open' : state; keep(); } if (f.onstate) f.onstate(state); changed(f); }
    // Follow one pointer from press to release. Works the same for a mouse, a finger and a pen.
    function follow(el, start, move) { el.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; const s = start(e); if (!s) return; e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } const x0 = e.clientX, y0 = e.clientY; let moved = false; const go = (q) => { if (q.pointerId !== e.pointerId) return; const dx = q.clientX - x0, dy = q.clientY - y0; if (!moved && Math.hypot(dx, dy) < 3) return; moved = true; move(s, dx, dy); }, end = (q) => { if (q.pointerId !== e.pointerId) return; ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => el.removeEventListener(n, i ? end : go)); if (moved) { keep(); changed(s.f); } }; el.addEventListener('pointermove', go); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }); }
    function resize(f, side, b, dx, dy) { const A = area(); let [x, y, w, h] = b; if (side.includes('e')) w = clamp(w + dx, f.min[0], A.W - PAD - x); if (side.includes('s')) h = clamp(h + dy, f.min[1], A.H - PAD - y); if (side.includes('w')) { const r = x + w; x = clamp(x + dx, PAD, r - f.min[0]); w = r - x; } if (side.includes('n')) { const r = y + h; y = clamp(y + dy, PAD, r - f.min[1]); h = r - y; } put(f, { x, y, w, h }); if (f.onsize) f.onsize(); }
    function add(o) {
      const f = { min: [200, 110], state: 'open', btn: {}, ...o }, el = (f.el = document.createElement('section')); el.className = 'fr'; el.hidden = true; el.dataset.frame = f.id; el.setAttribute('role', 'region'); el.setAttribute('aria-label', f.name);
      const h = (f.head = document.createElement('div')); h.className = 'fr-h'; h.tabIndex = 0; h.setAttribute('role', 'group'); h.setAttribute('aria-label', f.name + '. Drag to move. Arrow keys move it; Shift and arrow keys resize it.'); f.title = document.createElement('span'); f.title.className = 'fr-t'; f.title.textContent = f.name; h.appendChild(f.title);
      const button = (k, click, text) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.act = k; if (text) { b.className = 'w'; b.textContent = text; } b.onclick = click; h.appendChild(b); f.btn[k] = b; return b; }; (f.extra || []).forEach(([k, t, fn]) => button(k, fn, t));
      if (!f.bare) { button('shrink', () => set(f, f.state === 'shrunk' ? 'open' : 'shrunk')); button('full', () => set(f, f.state === 'full' ? 'open' : 'full')); } if (f.onclose) { const c = button('close', f.onclose); c.innerHTML = svg('close'); c.setAttribute('aria-label', 'Close ' + f.name); c.title = 'Close'; }
      f.body = document.createElement('div'); f.body.className = 'fr-b' + (f.flush ? ' flush' : ''); if (f.body && !f.bare) { el.append(h, f.body); } else el.append(h); if (f.content) f.body.appendChild(f.content);
      if (!f.bare) ['n', 's', 'e', 'w', 'ne', 'nw', 'sw', 'se'].forEach((s) => { const z = document.createElement('i'); z.className = 'rz ' + s; z.dataset.side = s; el.appendChild(z); follow(z, () => { lift(f); return { f, b: f.box.slice() }; }, (q, dx, dy) => resize(f, s, q.b, dx, dy)); });
      follow(h, () => { lift(f); return f.state === 'full' ? null : { f, b: f.box.slice() }; }, (q, dx, dy) => { const A = area(); put(f, { x: clamp(q.b[0] + dx, PAD, A.W - PAD - q.b[2]), y: clamp(q.b[1] + dy, PAD, A.H - PAD - q.b[3]) }); });
      h.addEventListener('dblclick', (e) => { if (!f.bare && !e.target.closest('button')) set(f, f.state === 'full' ? 'open' : 'full'); });
      h.addEventListener('keydown', (e) => { if (e.target !== h) return; if (e.key === 'Escape' && f.state === 'full') { set(f, 'open'); return; } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || f.state === 'full') return; e.preventDefault(); const s = 20, b = f.box; if (e.shiftKey) { if (!f.bare && f.state === 'open') resize(f, 'se', b, d[0] * s, d[1] * s); } else { const A = area(); put(f, { x: clamp(b[0] + d[0] * s, PAD, A.W - PAD - b[2]), y: clamp(b[1] + d[1] * s, PAD, A.H - PAD - b[3]) }); } keep(); changed(f); });
      el.addEventListener('pointerdown', () => lift(f)); host.appendChild(el); const m = bag()[f.id]; if (m && m.s && !f.forget) f.state = m.s; look(f); lift(f);
      f.show = (on) => { if (el.hidden === !on) return; el.hidden = !on; if (on) arrange(f); changed(f); }; f.set = (s, quiet) => set(f, s, quiet); f.call = (t) => { if (f.title.textContent !== t) f.title.textContent = t; }; f.shown = () => !el.hidden; f.lift = () => lift(f); F[f.id] = f; list.push(f); return f;
    }
      // A frame that fits its words grows with them, and the frames set above it make room.
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (list.some((f) => f.shown() && f.state === 'open' && f.el.style.height === 'auto' && f.box && Math.abs(f.el.offsetHeight - f.box[3]) > 1)) { list.forEach(arrange); changed(null); } }), old = add; add = (o) => { const f = old(o); ro.observe(f.el); return f; }; }
    // The largest rectangle no frame covers, as [left, top, right, bottom]: where the subject of the view goes.
    function free() {
      const A = area(), R = list.filter((f) => f.shown() && f.state !== 'full' && f.box).map((f) => f.box), xs = [...new Set([0, A.W, ...R.flatMap((b) => [b[0], b[0] + b[2]])])].sort((a, b) => a - b), ys = [...new Set([0, A.H, ...R.flatMap((b) => [b[1], b[1] + b[3]])])].sort((a, b) => a - b); let best = [0, 0, A.W, A.H], score = 0;
      for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) { const l = xs[i], r = xs[j]; if (r - l < 60) continue; const hit = R.filter((b) => b[0] < r - 1 && b[0] + b[2] > l + 1).sort((a, b) => a[1] - b[1]); let y = 0; for (const b of hit.concat([[0, A.H, 0, 0]])) { const h = b[1] - y; if (h >= 60) { const s = Math.pow(Math.min(r - l, h), 2) * 3 + (r - l) * h; if (s > score) { score = s; best = [l, y, r, b[1]]; } } y = Math.max(y, b[1] + b[3]); } } return best;
    }
    function reset() { const k = area().phone ? 'phone' : 'wide'; mem[k] = {}; keep(); list.forEach((f) => { if (f.state === 'full') f.state = 'open'; look(f); arrange(f); }); changed(null); }
    return { add, all: list, get: (id) => F[id], arrange: () => list.forEach(arrange), free, reset };
  }
  window.SAS_FRAMES = { create };
})();
