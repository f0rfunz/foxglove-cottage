// The home fly-through: a slow drone path from the lane, through the front door and round every room.
import { ROOMS, onWall } from './rooms.js';
import { lerp, clamp, smooth } from './util.js';
import * as THREE from 'three';

const EYE = 1.62;
function track() {
  const K = []; let last;
  const go = (p, look, speed, tag) => { const dx = look[0] - p[0], dy = look[1] - p[1], dz = look[2] - p[2]; let yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz)), t = 0; if (last) { yaw = last.v[3] + Math.atan2(Math.sin(yaw - last.v[3]), Math.cos(yaw - last.v[3])); const d = Math.hypot(...[0, 1, 2].map(i => p[i] - last.v[i])); t = last.t + Math.max(d / speed, Math.abs(yaw - last.v[3]) / .52, .5); } last = { t, v: [...p, yaw, pitch], tag }; K.push(last); };
  go([9, 8.5, 47], [0, 3.6, 0], 5, 'outside'); go([5.5, 6.2, 37], [0, 3.6, 0], 4.6); go([1.8, 3.8, 27], [0, 3, 0], 3.8); go([.2, 2.4, 19], [0, 2.4, 0], 2.8); go([0, 1.85, 12.5], [0, 1.9, 0], 2.1); go([0, 1.66, 8.4], [0, 1.65, 0], 1.5); go([0, EYE, 5.6], [0, 1.5, 0], 1.1);
  const tour = id => { // enter, sweep the whole room, leave
    const R = ROOMS[id], d = R.open.find(o => o.type === 'door'), n = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[d.wall], sg = d.c > 0 ? -1 : 1, t = n[0] ? [0, sg] : [sg, 0], [dx, dz] = onWall(R, d.wall, d.c), dep = n[0] ? R.W : R.D, y = R.y + EYE, at = (a, b, h = y) => [R.cx + dx + n[0] * a + t[0] * b, h, R.cz + dz + n[1] * a + t[1] * b], ly = R.y + 1.12, wide = (n[0] ? R.D : R.W);
    const V = .8; go(at(-.1, 0), at(dep, .2, ly + .2), 1, id); go(at(.95, 0), at(dep, -.9, ly), V); go(at(dep * .36, .15), at(dep, .3, ly), V * .8); go(at(dep * .42, .45, y + .1), at(dep, wide * .55, ly), V * .8); go(at(dep * .36, .5, y + .1), at(dep * .45, wide, ly - .1), V * .8); go(at(dep * .24, .3), at(-.4, wide * .55, ly), V); go(at(.75, .05), at(-2, 0, y - .1), V); go(at(-.35, 0), at(-3, 0, y - .1), 1, 'hall'); };
  go([-.1, EYE, 4.35], [-3, 1.5, 3.4], 1); tour('living'); tour('family');
  go([-.2, EYE, 3.3], [-.6, 1.5, -4], 1); go([-.5, EYE, .5], [-.4, 1.5, -6], 1.1); go([-.35, EYE, -2.6], [-3, 1.5, -3.9], 1); tour('study'); tour('kitchen'); go([0, EYE, -3.9], [0, 1.4, -9], 1); tour('sunroom');
  go([-.35, EYE, -3.6], [-.5, 1.6, 3], 1); go([-.52, EYE, .4], [-.2, 1.7, 5], 1.2); go([.1, EYE, 3.2], [3, 1.6, 2.6], 1); go([.98, 1.75, 2.9], [.98, 2.3, -2], 1); go([.98, 3.1, .5], [.98, 3.9, -4], .95); go([.95, 4.6, -1.6], [.6, 4.7, -6], .95); go([.35, 4.72, -3.1], [-3, 4.7, -3.2], 1); go([-.5, 4.72, -2.4], [-.6, 4.6, 5], 1); go([-.55, 4.72, 1.2], [-.6, 4.6, 5], 1.2); go([-.4, 4.72, 3], [-3, 4.6, 3.5], 1); tour('bedroom'); tour('bathroom'); go([0, 4.72, 3.4], [0, 4.7, 8], 1, 'end'); go([0, 4.72, 3.9], [0, 4.8, 9], .4);
  return K;
}
export class Fly {
  constructor(world) { this.w = world; this.K = track(); this.len = this.K[this.K.length - 1].t; this.stops = this.K.filter(k => k.tag && k.tag !== 'hall' && k.tag !== 'end').map(k => ({ id: k.tag, t: k.t - (k.tag === 'outside' ? 0 : 1.2) })); this.t = 0; this.rate = 1; this.playing = false; this.tick = this.tick.bind(this); }
  start(cb) { this.cb = cb; const w = this.w; w.show('house'); w.cam.fov = innerWidth < innerHeight ? 74 : 58; w.cam.clearViewOffset(); w.cam.updateProjectionMatrix(); w.light([-.55, .72, .72], new THREE.Vector3(0, 3, 0), 13); this.t = 0; this.playing = true; this.area = null; w.ticks.add(this.tick); }
  stop() { this.w.ticks.delete(this.tick); this.playing = false; this.w.house.hall.frontDoor.rotation.y = 0; for (const id in this.w.house.rooms) this.w.house.rooms[id].items.visible = true; }
  at(t) { const K = this.K; let i = 0; while (i < K.length - 2 && K[i + 1].t < t) i++; const a = K[i], b = K[i + 1], h = b.t - a.t, u = clamp((t - a.t) / h, 0, 1), P = K[i - 1] || a, N = K[i + 2] || b, u2 = u * u, u3 = u2 * u; return a.v.map((v, k) => { const lim = (m, d1, d2) => d1 * d2 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 2.6 * Math.abs(d1), 2.6 * Math.abs(d2)); const s = (b.v[k] - v) / h, s0 = P === a ? s : (v - P.v[k]) / (a.t - P.t), s1 = N === b ? s : (N.v[k] - b.v[k]) / (N.t - b.t), m0 = P === a ? s : lim((s0 + s) / 2, s0, s), m1 = N === b ? 0 : lim((s + s1) / 2, s, s1); return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * b.v[k] + (u3 - u2) * h * m1; }); }
  tick(dt) {
    if (this.playing) this.t += dt * this.rate; if (this.t >= this.len) { this.t = this.len; if (this.playing) { this.playing = false; this.cb('end'); } } const w = this.w, [x, y, z, yaw, pit] = this.at(this.t); w.cam.position.set(x, y, z); w.cam.rotation.set(pit, yaw, 0, 'YXZ'); w.dirty = 2;
    const H = w.house, out = clamp((z - 5) / 4.5, 0, 1); H.hall.frontDoor.rotation.y = Math.PI * .56 * smooth((11.5 - z) / 4.5); if (z < 12 && z > 6) w.shadow();
    // light the room the camera is in
    const areas = [{ id: 'hall', cx: 0, cz: 1, y: y > 3.4 ? 3.1 : 0, W: 3, D: 8.4, H: 2.6 }, ...Object.values(ROOMS)]; let best, bw = -1; for (const R of areas) { const dx = Math.max(0, Math.abs(x - R.cx) - R.W / 2), dz = Math.max(0, Math.abs(z - R.cz) - R.D / 2), dy = Math.abs(y - R.y - 1.6) > 1.7 ? 3 : 0, q = 1 - Math.min(1, Math.hypot(dx, dz, dy) / .5); if (q > bw) { bw = q; best = R; } } w.levels(1 - out * .0 - smooth(out), 0);
    this.kw = lerp(this.kw || 0, best === this.area ? clamp(bw, 0, 1) : 0, 1 - Math.exp(-dt * 4)); if (best !== this.area && this.kw < .06) { this.area = best; w.keyAt(best.cx, best.y + best.H - .06, best.cz, 0); } w.key.intensity = 24 * this.kw * (1 - smooth(out));
    for (const id in H.rooms) { const R = ROOMS[id], v = z > 7 || (Math.abs(R.y + 1.4 - y) < 2.1 && Math.hypot(x - R.cx, z - R.cz) < 9.5); if (H.rooms[id].items.visible !== v) H.rooms[id].items.visible = v; }
    let cur = null; for (const s of this.stops) if (this.t >= s.t) cur = s.id; let hallNow = null; for (const k of this.K) if (k.tag && k.t <= this.t) hallNow = k.tag; this.cb('at', hallNow === 'hall' ? null : cur, cur, this.t / this.len);
  }
  seek(id) { const s = this.stops.find(q => q.id === id); if (s) { this.t = Math.max(0, s.t + (id === 'outside' ? 0 : 1.2)); this.playing = true; } }
}
