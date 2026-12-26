// Where things may go: wall snapping, window fitting, stacking, settling to the half-unit grid.
import { ITEMS } from './catalog-decor.js';
import { FAM } from './materials.js';
import { ROOMS, WALLROT, onWall, wallLen, wallC } from './rooms.js';
import { clamp, deg } from './util.js';

let uid = Date.now() % 1e9;
export const newUid = () => 'i' + (uid++).toString(36);
export function defaults(id) { return Object.values(ITEMS[id].slots).map(([, t, c]) => ({ t, c })); }
export function make(id, o = {}) { const D = ITEMS[id]; return { uid: newUid(), id, x: 0, z: 0, y: D.place === 'mount' ? D.y : 0, rot: 0, s: defaults(id), ...o }; }
export function sizeOf(R, it) { const D = ITEMS[it.id]; if (D.place === 'window') { const w = R.open[it.win ?? 0]; return [w.w + .4, .2, w.sill + w.h + .15]; } return D.size; }
export function extent(R, it, rot = it.rot) { const [w, d] = sizeOf(R, it), c = Math.abs(Math.cos(deg(rot))), s = Math.abs(Math.sin(deg(rot))); return [(w * c + d * s) / 2, (w * s + d * c) / 2]; }
const toLocal = (o, x, z) => { const a = deg(o.rot), dx = x - o.x, dz = z - o.z; return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)]; };
export const fromLocal = (o, u, v) => { const a = deg(o.rot); return [o.x + u * Math.cos(a) + v * Math.sin(a), o.z - u * Math.sin(a) + v * Math.cos(a)]; };
export const inside = (R, it, x, z, pad = 0) => { const [u, v] = toLocal(it, x, z), [w, d] = sizeOf(R, it); return Math.abs(u) <= w / 2 + pad && Math.abs(v) <= d / 2 + pad; };

// every surface under a point, highest first
export function surfacesAt(items, x, z, skip = new Set()) {
  const r = [];
  for (const o of items) { if (skip.has(o.uid)) continue; for (const s of ITEMS[o.id].surf || []) { const [u, v] = toLocal(o, x, z); if (Math.abs(u - (s.x || 0)) <= s.w / 2 && Math.abs(v - (s.z || 0)) <= s.d / 2) r.push({ o, s, y: (o.y || 0) + s.h, room: s.max || 9 }); } }
  return r.sort((a, b) => b.y - a.y);
}
// things resting on an item travel with it
export function riders(items, it) { const out = []; const go = p => { for (const o of items) { if (o === it || out.includes(o) || ITEMS[o.id].place !== 'surface' || o.y < .05) continue; const s = surfacesAt([p], o.x, o.z)[0] && surfacesAt([p], o.x, o.z).find(q => Math.abs(q.y - o.y) < .04); if (s) { out.push(o); go(o); } } }; go(it); return out; }

// slide along a wall clear of the doors (and, for wall-hung pieces, the windows)
function clearRun(R, wall, c, hw, y0, y1, windowsToo) {
  const L = wallLen(R, wall) / 2, blocks = R.open.filter(o => o.wall === wall && (o.type === 'door' || (windowsToo && y0 < o.sill + o.h && y1 > o.sill))).map(o => [o.c - o.w / 2 - .08, o.c + o.w / 2 + .08]).sort((a, b) => a[0] - b[0]);
  let best = null, a = -L; for (const b of [...blocks, [L, L]]) { if (b[0] - a >= hw * 2 - .001) { const q = clamp(c, a + hw, b[0] - hw); if (best === null || Math.abs(q - c) < Math.abs(best - c)) best = q; } a = Math.max(a, b[1]); }
  return best ?? clamp(c, -L + hw, L - hw);
}
const G = .25, snapEdge = (v, h) => Math.round((v - h) / G) * G + h;
export function nearestWall(R, x, z, cur) { let b, bd = 1e9; for (const w of ['N', 'W', 'S', 'E']) { let d = w === 'N' ? z + R.D / 2 : w === 'S' ? R.D / 2 - z : w === 'W' ? x + R.W / 2 : R.W / 2 - x; if (w === cur) d -= .3; if (d < bd) { bd = d; b = w; } } return [b, bd]; }

// Move an item towards (x,z[,y]). settle = snap to the grid (on release).
export function place(roomId, items, it, x, z, o = {}) {
  const R = ROOMS[roomId], D = ITEMS[it.id], [w, d, h] = sizeOf(R, it), skip = o.skip || new Set([it.uid]);
  if (D.place === 'window') {
    let b = R.windows[0], bd = 1e9; const taken = new Set(items.filter(q => q !== it && ITEMS[q.id].place === 'window' && ITEMS[q.id].layer === D.layer).map(q => q.win));
    for (const v of R.windows) { const [vx, vz] = onWall(R, v.wall, v.c); const q = Math.hypot(vx - x, vz - z) + (taken.has(v.i) ? 50 : 0); if (q < bd) { bd = q; b = v; } }
    it.win = b.i; it.wall = b.wall; it.rot = WALLROT[b.wall];[it.x, it.z] = onWall(R, b.wall, b.c, .1); it.y = 0; return it;
  }
  if (D.place === 'mount') {
    const wall = o.wall || nearestWall(R, x, z, it.wall)[0]; it.wall = wall; it.rot = WALLROT[wall]; if (o.y != null) it.y = clamp(o.y, 0, R.H - h - .02); it.y = Math.min(it.y, R.H - h - .02);
    let c = wallC(wall, x, z); if (o.settle) { c = Math.round(c / .125) * .125; it.y = Math.round(it.y / .05) * .05; } c = clearRun(R, wall, c, w / 2, it.y, it.y + h, true);[it.x, it.z] = onWall(R, wall, c, d / 2); return it;
  }
  if (D.place === 'wall') {
    const wall = nearestWall(R, x, z, it.wall)[0]; it.wall = wall; it.rot = WALLROT[wall]; let c = wallC(wall, x, z); if (o.settle) c = snapEdge(c, w / 2);
    const L = wallLen(R, wall) / 2; if (D.corner) c = c < 0 ? -L + w / 2 : L - w / 2; else c = clearRun(R, wall, c, w / 2, 0, h, false); if (L - w / 2 - Math.abs(c) < .16) c = Math.sign(c) * (L - w / 2);
    if (D.corner) { it.rot = { N: c < 0 ? 0 : 270, S: c < 0 ? 90 : 180, W: c < 0 ? 0 : 90, E: c < 0 ? 270 : 180 }[wall]; }
    [it.x, it.z] = onWall(R, wall, c, d / 2); it.y = 0; return it;
  }
  let [ex, ez] = extent(R, it); const X = R.W / 2, Z = R.D / 2;
  if (D.place === 'surface') {
    x = clamp(x, -X + .08, X - .08); z = clamp(z, -Z + .08, Z - .08); const s = surfacesAt(items, x, z, skip).filter(q => q.room >= h - .06); const pick = o.y != null ? s.find(q => Math.abs(q.y - o.y) < .02) || s[0] : s[0]; it.x = x; it.z = z; it.y = pick && !o.floor ? pick.y : 0; const q = pick ? .8 : 1; it.x = clamp(x, -X + ex * q, X - ex * q); it.z = clamp(z, -Z + ez * q, Z - ez * q); return it;
  }
  if (D.snap && !o.free) { // furniture that likes a wall turns its back to one when brought close
    const [wall, dist] = nearestWall(R, x, z, it.wall), t = d / 2 + (it.wall ? .32 : .2); if (dist < t) { it.wall = wall; it.rot = WALLROT[wall];[ex, ez] = extent(R, it); const q = onWall(R, wall, wallC(wall, x, z), d / 2); if (wall === 'N' || wall === 'S') z = q[1]; else x = q[0]; } else it.wall = null;
  }
  const bx = Math.max(0, X - ex), bz = Math.max(0, Z - ez);
  if (o.settle && D.place !== 'rug') { if (it.wall !== 'E' && it.wall !== 'W') x = snapEdge(x + X, ex) - X; if (it.wall !== 'N' && it.wall !== 'S') z = snapEdge(z + Z, ez) - Z; }
  it.x = clamp(x, -bx, bx); it.z = clamp(z, -bz, bz); it.y = 0; return it;
}

/* ---------- overlaps ---------- */
const solid = D => D.place === 'floor' || D.place === 'wall';
export function overlap(R, a, b, pad = .04) {
  const box = o => { const [w, d] = sizeOf(R, o), a = deg(o.rot); return { c: [o.x, o.z], u: [Math.cos(a), -Math.sin(a)], v: [Math.sin(a), Math.cos(a)], h: [w / 2 - pad, d / 2 - pad] }; }, A = box(a), B = box(b), dx = B.c[0] - A.c[0], dz = B.c[1] - A.c[1];
  for (const n of [A.u, A.v, B.u, B.v]) { const p = o => Math.abs(o.u[0] * n[0] + o.u[1] * n[1]) * o.h[0] + Math.abs(o.v[0] * n[0] + o.v[1] * n[1]) * o.h[1]; if (Math.abs(dx * n[0] + dz * n[1]) >= p(A) + p(B)) return false; } return true;
}
export function problem(roomId, items, it) {
  const R = ROOMS[roomId], D = ITEMS[it.id]; if (!solid(D)) return null;
  for (const o of R.open) if (o.type === 'door') { const [x, z] = onWall(R, o.wall, o.c, .35), q = { id: it.id, x, z, rot: WALLROT[o.wall] }; const dz = { ...q, _s: [o.w, .7] }; if (overlapS(R, it, dz)) return 'Blocking the doorway'; }
  for (const o of items) { const E = ITEMS[o.id]; if (o === it || !solid(E) || (D.tuck && E.table) || (E.tuck && D.table)) continue; if (overlap(R, it, o)) return 'Overlapping the ' + E.name.toLowerCase(); }
  return null;
}
function overlapS(R, a, z) { const T = ITEMS; const id = '_zone'; T[id] ||= { size: [1, 1, 1], place: 'floor', slots: {} }; T[id].size = z._s; const r = overlap(R, a, { ...z, id }); return r; }

// find a clear spot for something new
export function findSpot(roomId, items, it) {
  const R = ROOMS[roomId], D = ITEMS[it.id];
  if (D.place === 'window') return place(roomId, items, it, 0, 0);
  if (D.place === 'rug' || D.place === 'ceiling') return place(roomId, items, it, 0, 0, { settle: true });
  if (D.place === 'surface') { // the emptiest suitable surface
    let best, bs = -1; for (const o of items) for (const s of ITEMS[o.id].surf || []) { if ((s.max || 9) < D.size[2] - .06) continue; const seat = ITEMS[o.id].cat === 'Seating' || ITEMS[o.id].cat === 'Beds', soft = /cushion|throw/.test(it.id); if (seat !== soft) continue; const n = Math.max(1, Math.floor(s.w / (D.size[0] + .08))); for (let k = 0; k < n; k++) { const u = (s.x || 0) - s.w / 2 + (k + .5) * s.w / n, [x, z] = fromLocal(o, u, s.z || 0); let near = 9; for (const q of items) if (ITEMS[q.id].place === 'surface') near = Math.min(near, Math.hypot(q.x - x, q.z - z)); const sc = Math.min(near, 1) - ((o.y || 0) + s.h > 1.5 ? .5 : 0); if (sc > bs && near > .2) { bs = sc; best = [x, z, (o.y || 0) + s.h, soft ? o.rot : it.rot]; } } }
    if (best) { it.rot = best[3]; return place(roomId, items, it, best[0], best[1], { y: best[2] }); } return place(roomId, items, it, 0, R.D / 4);
  }
  if (D.place === 'mount' || D.place === 'wall' || D.snap) {
    let best, bs = 1e9; for (const w of ['N', 'W', 'E', 'S']) { const L = wallLen(R, w) / 2; for (let c = -L; c <= L; c += .25) { const t = { ...it, wall: w }; const [x, z] = onWall(R, w, c, .1); place(roomId, items, t, x, z, { settle: true }); if (t.wall !== w) continue; let bad = problem(roomId, items, t) ? 10 : 0; const [tw, , th] = sizeOf(R, t); for (const q of items) { const Q = ITEMS[q.id]; if (Q.place === 'mount' && q.wall === w && D.place === 'mount' && Math.abs(wallC(w, q.x, q.z) - wallC(w, t.x, t.z)) < (Q.size[0] + tw) / 2 && q.y < t.y + th && q.y + Q.size[2] > t.y) bad += 10; if (D.place === 'mount' && Q.size[2] > t.y + .1 && solid(Q) && overlap(R, q, { ...t }, -.02)) bad += 8; if (D.place !== 'mount' && Q.place === 'mount' && q.wall === w && q.y < th - .02 && Math.abs(wallC(w, q.x, q.z) - wallC(w, t.x, t.z)) < (Q.size[0] + tw) / 2) bad += 6; } if (th > 1 && D.place !== 'mount') for (const o of R.windows) if (o.wall === w && o.sill < th - .1 && Math.abs(wallC(w, t.x, t.z) - o.c) < (o.w + tw) / 2) bad += D.id === 'belfast' ? -1 : 4; if (D.id === 'belfast') bad += R.windows.some(o => o.wall === w && Math.abs(o.c - wallC(w, t.x, t.z)) < .4) ? 0 : 2; if (D.run) { const nb = items.some(q => ITEMS[q.id].run && Math.abs(Math.hypot(q.x - t.x, q.z - t.z) - (ITEMS[q.id].size[0] + tw) / 2) < .06); bad += nb ? 0 : 1; } bad += Math.abs(wallC(w, t.x, t.z)) * .1; if (bad < bs) { bs = bad; best = t; } } }
    Object.assign(it, { x: best.x, z: best.z, y: best.y, rot: best.rot, wall: best.wall }); return it;
  }
  let best, bs = 1e9; for (let x = -R.W / 2; x <= R.W / 2; x += .25) for (let z = -R.D / 2; z <= R.D / 2; z += .25) { const t = { ...it }; place(roomId, items, t, x, z, { settle: true, free: true }); const sc = (problem(roomId, items, t) ? 10 : 0) + Math.hypot(t.x, t.z); if (sc < bs) { bs = sc; best = t; } } Object.assign(it, best); return it;
}
export function rotate(roomId, items, it, by = 45) {
  const R = ROOMS[roomId], D = ITEMS[it.id]; if (D.place === 'mount' || D.place === 'window') return false;
  if (D.place === 'wall') { const next = { N: 'E', E: 'S', S: 'W', W: 'N' }, prev = { N: 'W', W: 'S', S: 'E', E: 'N' }, w = (by > 0 ? prev : next)[it.wall], c = wallC(it.wall, it.x, it.z); it.wall = w; const [x, z] = onWall(R, w, clamp(c, -wallLen(R, w) / 2, wallLen(R, w) / 2), .05); place(roomId, items, it, x, z, { settle: true }); return true; }
  const rs = riders(items, it), old = { x: it.x, z: it.z, rot: it.rot }, loc = rs.map(r => toLocal(old, r.x, r.z)); it.rot = (it.rot + by + 360) % 360; it.wall = null; const [ex, ez] = extent(R, it), bx = Math.max(0, R.W / 2 - ex), bz = Math.max(0, R.D / 2 - ez); if (D.place !== 'surface') { it.x = clamp(it.x, -bx, bx); it.z = clamp(it.z, -bz, bz); }
  rs.forEach((r, i) => { [r.x, r.z] = fromLocal(it, ...loc[i]); r.rot = (r.rot + by + 360) % 360; }); return true;
}

/* ---------- reckoning ---------- */
export const wallArea = R => 2 * (R.W + R.D) * R.H - R.open.reduce((a, o) => a + o.w * o.h, 0);
export function finishCosts(roomId, f, T) { const R = ROOMS[roomId], b = R.base, r = []; if (f.wall.t !== b.wall.t || f.wall.c !== b.wall.c) r.push([T[f.wall.t].name + ' walls', T[f.wall.t].price * wallArea(R)]); if (f.lower.t !== 'none') r.push([f.lower.t === 'panel' ? 'Panelled wainscot' : 'Tongue & groove wainscot', 2 * (R.W + R.D) * 42]); if (f.floor.t !== b.floor.t || f.floor.c !== b.floor.c) r.push([T[f.floor.t].name, T[f.floor.t].price * R.W * R.D]); if (f.beams) r.push(['Oak ceiling beams', 1100]); return r; }
const SEATS = { sofa3: 3, sofa2: 2, chesterfield: 3, sectional: 5, rattansofa: 2, chaise: 2, hallbench: 2, bedbench: 2 };
export function tally(st, T) {
  const c = id => st.items.filter(i => i.id === id).length, cat = {}; let seats = 0, lights = 0, books = 0, deco = 0, plants = 0, unitsN = 0, table = false, mirror = false, rug = !!T[st.fin.floor.t].carpet; const wins = new Set();
  for (const i of st.items) { const D = ITEMS[i.id]; cat[D.cat] = (cat[D.cat] || 0) + 1; if (D.cat === 'Seating') seats += SEATS[i.id] || 1; if (D.light && D.cat === 'Lighting') lights++; if (D.books) books++; if (['Accessories', 'Plants', 'Art & mirrors'].includes(D.cat) && !['fireplace', 'woodstove'].includes(i.id)) deco++; if (D.cat === 'Plants' || ['tablefern', 'orchid', 'herbs', 'peonies', 'hydrangea', 'foxgloves'].includes(i.id)) plants++; if (D.run && /^unit|island|larder/.test(i.id) || i.id === 'island') unitsN++; if (D.table) table = true; if (D.mirror || ['bathcab', 'dressing'].includes(i.id)) mirror = true; if (D.place === 'rug') rug = true; if (D.place === 'window') wins.add(i.win); }
  return { cat: new Proxy(cat, { get: (t, k) => t[k] || 0 }), seats, lights, books, deco, plants, units: unitsN, table, mirror, rug, windows: ROOMS[st.id].windows.every(w => wins.has(w.i)), has: (...a) => a.some(c), count: (...a) => a.reduce((n, q) => n + c(q), 0) };
}
export function floorUse(st) { const R = ROOMS[st.id]; let a = 0; for (const i of st.items) { const D = ITEMS[i.id]; if (solid(D)) a += D.size[0] * D.size[1]; } return [a * 4, R.W * R.D * 4]; }
