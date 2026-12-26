// The 2D grid view: an architect's plan with true top-down sprites of every piece.
import { ROOMS, onWall, WALLROT } from './rooms.js';
import { ITEMS } from './catalog-decor.js';
import { planSprite } from './models.js';
import { swatch, material } from './materials.js';
import { sizeOf, inside } from './placement.js';
import { T } from './textures.js';
import { deg, lerp } from './util.js';

const INK = '#26352c', LAYER = { rug: 0, floor: 2, wall: 2, surface: 3, window: 4, mount: 5, ceiling: 6 };
export const order = items => [...items].sort((a, b) => LAYER[ITEMS[a.id].place] - LAYER[ITEMS[b.id].place] || (a.y || 0) - (b.y || 0));
const pats = new Map();
function floorPattern(c, f) { const k = f.t + f.c; if (!pats.has(k)) { const m = material(f.t, f.c), s = m.map.image, q = document.createElement('canvas'); q.width = q.height = 256; const x = q.getContext('2d'); x.drawImage(s, 0, 0, 256, 256); if (T[f.t].tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = f.c; x.fillRect(0, 0, 256, 256); } pats.set(k, q); } return [c.createPattern(pats.get(k), 'repeat'), T[f.t].m / 256]; }

export function drawRoom(c, st, s, ox, oy, o = {}) { // s: pixels per metre, (ox,oy): room centre
  const R = ROOMS[st.id], W = R.W, D = R.D, pos = o.pos || (it => [it.x, it.z, deg(it.rot)]); c.save(); c.translate(ox, oy); c.scale(s, s);
  c.save(); c.shadowColor = 'rgba(30,45,36,.25)'; c.shadowBlur = o.mini ? 6 : 34; c.shadowOffsetY = o.mini ? 2 : 12; c.fillStyle = INK; c.fillRect(-W / 2 - .16, -D / 2 - .16, W + .32, D + .32); c.restore();
  const [p, ps] = floorPattern(c, st.fin.floor); c.save(); c.beginPath(); c.rect(-W / 2, -D / 2, W, D); c.clip(); c.scale(ps, ps); c.fillStyle = p; c.fillRect(-W / 2 / ps, -D / 2 / ps, W / ps, D / ps); c.restore(); c.fillStyle = 'rgba(244,246,239,.48)'; c.fillRect(-W / 2, -D / 2, W, D);
  if (!o.mini) { c.lineWidth = 1 / s; for (let i = 0; i <= W * 4; i++) { c.strokeStyle = i % 2 ? 'rgba(38,53,44,.07)' : 'rgba(38,53,44,.2)'; c.beginPath(); c.moveTo(-W / 2 + i / 4, -D / 2); c.lineTo(-W / 2 + i / 4, D / 2); c.stroke(); } for (let i = 0; i <= D * 4; i++) { c.strokeStyle = i % 2 ? 'rgba(38,53,44,.07)' : 'rgba(38,53,44,.2)'; c.beginPath(); c.moveTo(-W / 2, -D / 2 + i / 4); c.lineTo(W / 2, -D / 2 + i / 4); c.stroke(); } }
  for (const q of R.open) { const [x, z] = onWall(R, q.wall, q.c); c.save(); c.translate(x, z); c.rotate(-deg(WALLROT[q.wall])); const w = q.w; // inward is +y
    if (q.type === 'door') { c.fillStyle = '#eef0e8'; c.fillRect(-w / 2, -.17, w, .18); c.strokeStyle = 'rgba(38,53,44,.55)'; c.lineWidth = .018; const n = w > 1.2 ? 2 : 1, r = w / n; for (let i = 0; i < n; i++) { c.save(); if (i) c.scale(-1, 1); c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, r); c.stroke(); c.setLineDash([.05, .05]); c.beginPath(); c.arc(-w / 2, 0, r, 0, Math.PI / 2); c.stroke(); c.restore(); } }
    else { c.fillStyle = '#eef0e8'; c.fillRect(-w / 2, -.17, w, .18); c.fillStyle = '#a9c6cf'; c.fillRect(-w / 2, -.11, w, .06); c.strokeStyle = INK; c.lineWidth = .012; c.strokeRect(-w / 2, -.16, w, .16); } c.restore(); }
  for (const it of order(st.items)) { const D0 = ITEMS[it.id], [w, d] = sizeOf(R, it), sp = planSprite(it.id, it.s, D0.size[0] > w ? D0.size[0] : w, D0.place === 'window' ? .3 : d, D0.place === 'window' ? R.open[it.win] : null), [x, z, a] = pos(it); c.save(); c.translate(x, z); c.rotate(-a);
    if (D0.place === 'window') { const o1 = R.open[it.win], col = it.s[0].c; c.lineJoin = c.lineCap = 'round'; const wave = (x0, x1) => { c.beginPath(); const n = Math.round((x1 - x0) / .02); for (let i = 0; i <= n; i++) c.lineTo(x0 + (x1 - x0) * i / n, -.01 + Math.sin(i * .95) * .032); c.lineWidth = .05; c.strokeStyle = 'rgba(38,53,44,.55)'; c.stroke(); c.lineWidth = .032; c.strokeStyle = col; c.stroke(); };
      if (D0.layer === 'blind' && it.id !== 'cafe') { c.fillStyle = col; c.strokeStyle = 'rgba(38,53,44,.55)'; c.lineWidth = .012; c.fillRect(-o1.w / 2, -.08, o1.w, .06); c.strokeRect(-o1.w / 2, -.08, o1.w, .06); } else { const cw = it.id === 'cafe' ? o1.w / 2 - .02 : o1.w * .34; c.strokeStyle = it.s[1]?.c || '#c39b53'; c.lineWidth = .025; c.beginPath(); c.moveTo(-o1.w / 2 - .2, -.01); c.lineTo(o1.w / 2 + .2, -.01); c.stroke(); wave(-o1.w / 2 - .16, -o1.w / 2 - .16 + cw); wave(o1.w / 2 + .16 - cw, o1.w / 2 + .16); } c.restore(); continue; } if (D0.place === 'ceiling') c.globalAlpha = .5; if (!o.mini && D0.place !== 'rug') { c.shadowColor = 'rgba(25,35,28,.38)'; c.shadowBlur = D0.place === 'surface' ? 4 : 10; c.shadowOffsetY = 3; } c.drawImage(sp, -sp.mw / 2, -sp.mh / 2, sp.mw, sp.mh); c.restore(); }
  c.restore();
}
export class Plan {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.at = new Map(); this.ins = [0, 0, 0, 0]; }
  resize() { const q = Math.min(devicePixelRatio || 1, 2); this.q = q; this.cv.width = innerWidth * q; this.cv.height = innerHeight * q; this.cv.style.width = innerWidth + 'px'; this.cv.style.height = innerHeight + 'px'; this.fit(); }
  fit() { if (!this.st) return; const R = ROOMS[this.st.id], [l, r, t, b] = this.ins, w = innerWidth - l - r, h = innerHeight - t - b; this.s = Math.min((w - 40) / (R.W + 1), (h - 40) / (R.D + 1)); this.ox = l + w / 2; this.oy = t + h / 2; this.dirty = 2; }
  open(st) { this.st = st; this.at.clear(); this.fit(); }
  room(px, py) { return [(px - this.ox) / this.s, (py - this.oy) / this.s]; }
  screen(x, z) { return [this.ox + x * this.s, this.oy + z * this.s]; }
  pick(px, py) { const R = ROOMS[this.st.id], [x, z] = this.room(px, py), L = order(this.st.items).reverse(); for (const it of L) if (ITEMS[it.id].place !== 'ceiling' && inside(R, it, x, z, ITEMS[it.id].place === 'mount' || ITEMS[it.id].place === 'window' ? .1 : .02)) return it; return L.find(it => inside(R, it, x, z)) || null; }
  frame(dt, sel, bad, hover) {
    const R = ROOMS[this.st.id]; let busy = false; const k = 1 - Math.exp(-dt * 18); const live = new Set();
    for (const it of this.st.items) { live.add(it.uid); const a = deg(it.rot); let p = this.at.get(it.uid); if (!p) { this.at.set(it.uid, p = [it.x, it.z, a]); busy = true; } const da = Math.atan2(Math.sin(a - p[2]), Math.cos(a - p[2])); if (Math.abs(p[0] - it.x) + Math.abs(p[1] - it.z) + Math.abs(da) > .001) { p[0] = lerp(p[0], it.x, k); p[1] = lerp(p[1], it.z, k); p[2] += da * k; busy = true; } } for (const u of this.at.keys()) if (!live.has(u)) this.at.delete(u);
    if (!busy && !(this.dirty > 0)) return; this.dirty--; const { c, q, s } = this, g = it => this.at.get(it.uid) || [it.x, it.z, deg(it.rot)]; c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = '#dfe5dc'; c.fillRect(0, 0, innerWidth, innerHeight); drawRoom(c, this.st, s, this.ox, this.oy, { pos: g });
    // rulers in space units
    c.fillStyle = INK; c.font = '500 12px Cabin, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = this.ox - R.W / 2 * s, TT = this.oy - R.D / 2 * s, off = .16 * s + 13; for (let i = 0; i <= R.W * 2; i++) { c.globalAlpha = i % 2 ? .35 : .8; if (i % 2 === 0) c.fillText(i, L + i * s / 2, TT - off); else c.fillRect(L + i * s / 2 - .5, TT - off - 2, 1, 4); } for (let i = 0; i <= R.D * 2; i++) { c.globalAlpha = i % 2 ? .35 : .8; if (i % 2 === 0) c.fillText(i, L - off, TT + i * s / 2); else c.fillRect(L - off - 2, TT + i * s / 2 - .5, 4, 1); } c.globalAlpha = 1;
    for (const [it, on] of [[hover, 0], [sel, 1]]) { if (!it || (it === sel && !on) || !this.st.items.includes(it)) continue; const [w, d] = sizeOf(R, it), [x, z, a] = g(it); c.save(); c.translate(this.ox + x * s, this.oy + z * s); c.rotate(-a); c.strokeStyle = bad && on ? '#c4552d' : '#a9577c'; c.lineWidth = on ? 2.5 : 1.5; if (on) { c.fillStyle = bad ? 'rgba(196,85,45,.18)' : 'rgba(169,87,124,.12)'; c.fillRect(-w / 2 * s - 2, -d / 2 * s - 2, w * s + 4, d * s + 4); } c.strokeRect(-w / 2 * s - 2, -d / 2 * s - 2, w * s + 4, d * s + 4); if (on) { c.fillStyle = c.strokeStyle; c.beginPath(); c.moveTo(-6, d / 2 * s + 5); c.lineTo(6, d / 2 * s + 5); c.lineTo(0, d / 2 * s + 12); c.fill(); } c.restore(); }
  }
}
