// Geometry kit: builders add parts to named slots; each slot is merged into one mesh.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, TAU } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();

// planar UVs in metres, chosen per triangle; grain follows the longest side
export function projectUV(g, grain) {
  g.computeBoundingBox(); const s = g.boundingBox.getSize(V(0, 0, 0)), L = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), n = V(0, 0, 0);
  const o = grain ? (s.x * 3.1 + s.y * 7.7 + s.z * 5.3) % 1 : 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.copy(b).sub(a).cross(c.sub(a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); let U, W;
    if (ay >= ax && ay >= az) [U, W] = [0, 2]; else if (ax >= az) [U, W] = [2, 1]; else [U, W] = [0, 1];
    if (grain && W === L) [U, W] = [W, U];
    for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = p.getComponent(i + k, U) + o; uv[(i + k) * 2 + 1] = p.getComponent(i + k, W) * (W === 2 ? -1 : 1) + o; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export class Kit {
  Shape = THREE.Shape; Path = THREE.Path; Matrix = THREE.Matrix4;
  mesh(s, pos, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return this.add(s, g); }
  cylOpen(r, h, a0, a1, seg = 24) { return new THREE.CylinderGeometry(r, r, h, seg, 1, true, a0, a1); }
  flat(s, w, d, y, oval) { const g = (oval ? new THREE.CircleGeometry(.5, 64).scale(w, d, 1) : new THREE.PlaneGeometry(w, d)).rotateX(-Math.PI / 2); return this.add(s, g, 0, y, 0, { keepUV: true }); }
  stackplates(s, x, y, z, n, q = 1) { for (let i = 0; i < n; i++) this.lathe(s, [[0, 0], [.07 * q, .003], [.115 * q, .014], [.115 * q, .018], [.07 * q, .008]], x, y + i * .011, z, { seg: 24 }); return this; }
  constructor(seed = 1, slots = {}) { this.parts = {}; this.r = rng(seed); this.slots = slots; this.m = null; }
  push(m, fn) { const o = this.m; this.m = o ? o.clone().multiply(m) : m; fn(); this.m = o; return this; }
  at(x, y, z, ry, fn) { return this.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), fn); }
  add(slot, g, x = 0, y = 0, z = 0, o = {}) {
    if (!o.keepUV) { g = g.index ? g.toNonIndexed() : g; const f = this.slots[slot]; projectUV(g, f === 'wood' || o.grain); } else if (g.index) g = g.toNonIndexed();
    for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), V(o.sx || 1, o.sy || 1, o.sz || 1)));
    if (this.m) g.applyMatrix4(this.m);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(o.c || '#ffffff'); for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); (this.parts[slot] ||= []).push(g); return this;
  }
  // y is always the underside for box, cyl and cushion
  box(s, w, h, d, x = 0, y = 0, z = 0, o = {}) { const r = Math.min(o.r ?? .006, w / 2.01, h / 2.01, d / 2.01); return this.add(s, r > .002 ? new RoundedBoxGeometry(w, h, d, r > .03 ? 4 : 1, r) : new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, o); }
  cyl(s, rt, rb, h, x = 0, y = 0, z = 0, o = {}) { return this.add(s, new THREE.CylinderGeometry(rt, rb, h, o.seg || 20, 1, !!o.open), x, y + h / 2, z, o); }
  // rod between two points
  rod(s, a, b, r = .01, r2 = r, seg = 8) { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const c = A.add(B).multiplyScalar(.5); return this.add(s, g, c.x, c.y, c.z); }
  lathe(s, pts, x = 0, y = 0, z = 0, o = {}) { return this.add(s, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], .0005), p[1])), o.seg || 24), x, y, z, o); }
  ball(s, r, x = 0, y = 0, z = 0, o = {}) { return this.add(s, new THREE.SphereGeometry(r, o.seg || 16, (o.seg || 16) * .7 | 0), x, y, z, o); }
  ring(s, R, r, x = 0, y = 0, z = 0, o = {}) { return this.add(s, new THREE.TorusGeometry(R, r, o.ts || 8, o.seg || 32, o.arc || TAU), x, y, z, { rx: Math.PI / 2, ...o }); }
  tube(s, pts, r = .01, o = {}) { return this.add(s, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), !!o.closed), o.n || pts.length * 5, r, o.seg || 7, !!o.closed), 0, 0, 0, o); }
  extrude(s, pts, depth, x = 0, y = 0, z = 0, o = {}) { const sh = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 2, curveSegments: o.seg || 16 }); return this.add(s, g, x, y, z, o); }
  // picture plane facing +z with 0..1 UVs
  pic(s, w, h, x, y, z, o = {}) { const g = o.round ? new THREE.CircleGeometry(.5, 48).scale(w, h, 1) : new THREE.PlaneGeometry(w, h); return this.add(s, g, x, y + h / 2, z, { ...o, keepUV: true }); }
  // plump upholstered block: rounded edges, crowned top
  cushion(s, w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const g = new RoundedBoxGeometry(w, h, d, 5, Math.min(h * .42, w * .3, d * .3, o.r || .09)); const p = g.attributes.position, pf = o.puff ?? .035;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getZ(i) / d * 2, q = p.getY(i) / h * 2, e = (1 - u * u) * (1 - v * v); p.setY(i, p.getY(i) + Math.max(0, q) * pf * e); p.setX(i, p.getX(i) * (1 + .02 * (1 - q * q))); p.setZ(i, p.getZ(i) * (1 + .03 * (1 - q * q))); }
    // finer crown needs vertices in the middle of the flat faces
    if (pf > .01) { const t = new THREE.PlaneGeometry(w * .9, d * .9, 10, 10).rotateX(-Math.PI / 2), tp = t.attributes.position; for (let i = 0; i < tp.count; i++) { const u = tp.getX(i) / w * 2, v = tp.getZ(i) / d * 2; tp.setY(i, h / 2 - .004 + pf * (1 - u * u) * (1 - v * v)); } t.computeVertexNormals(); this.add(s, t, x, y + h / 2, z, o); }
    return this.add(s, g, x, y + h / 2, z, o);
  }
  pillow(s, w, h, t, x, y, z, o = {}) { // scatter cushion, facing +z
    const mk = sgn => { const g = new THREE.PlaneGeometry(w, h, 14, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getY(i) / h * 2, e = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), .42); p.setXYZ(i, p.getX(i) * (1 - .09 * (1 - v * v)), p.getY(i) * (1 - .09 * (1 - u * u)), sgn * e * t / 2); } if (sgn < 0) g.scale(1, 1, 1), flip(g); g.computeVertexNormals(); return g; };
    this.add(s, mk(1), x, y + h / 2, z, o); return this.add(s, mk(-1), x, y + h / 2, z, o);
  }
  leg(s, x, z, h, r = .03, o = {}) { // turned leg on a brass castor
    this.lathe(s, [[r * .55, .0], [r * .6, h * .12], [r * .9, h * .2], [r * .65, h * .28], [r * 1.05, h * .7], [r * .8, h * .78], [r * 1.25, h * .84], [r * 1.25, h]], x, 0, z, { seg: 12, ...o }); return this;
  }
  taper(s, x, z, h, a = .025, b = .04, lean = 0) { const g = new THREE.CylinderGeometry(b * .707, a * .707, h, 4).rotateY(Math.PI / 4).toNonIndexed(); g.computeVertexNormals(); return this.add(s, g, x, h / 2, z, { rz: lean * Math.sign(x), rx: -lean * Math.sign(z) }); }
  legs(s, w, d, h, fn = 'taper', ...a) { for (const x of [-1, 1]) for (const z of [-1, 1]) this[fn](s, x * w / 2, z * d / 2, h, ...a); return this; }
  // framed door or drawer front, facing +z
  front(s, w, h, x, y, z, knob = 'Handles', o = {}) {
    this.box(s, w, h, .02, x, y, z, { r: .003 }); const b = Math.min(.055, w * .2, h * .2);
    if (h > .2 || o.frame) { this.box(s, w, b, .012, x, y, z + .014, { r: .002 }); this.box(s, w, b, .012, x, y + h - b, z + .014, { r: .002 }); this.box(s, b, h, .012, x - w / 2 + b / 2, y, z + .014, { r: .002 }); this.box(s, b, h, .012, x + w / 2 - b / 2, y, z + .014, { r: .002 }); }
    if (knob) { if (o.cup) { this.ring(knob, .035, .008, x, y + h * .55, z + .025, { rx: 0, arc: Math.PI, seg: 14 }); this.box(knob, .078, .01, .02, x, y + h * .55 - .004, z + .022); } else { const kx = x + (o.side || 0) * (w / 2 - .035), ky = y + (o.side ? h * (o.ky ?? .75) : h / 2 - .012); this.ball(knob, .016, kx, ky, z + .035, { seg: 10 }); this.cyl(knob, .006, .009, .02, kx, ky - .01, z + .02, { rx: Math.PI / 2, seg: 8 }); } }
    return this;
  }
  bookrow(s, w, h, d, x, y, z, o = {}) { // a shelf of books: width w, max height h
    const r = this.r, cs = ['#7b2f37', '#33473b', '#b78a3c', '#27374a', '#cfc1a4', '#5b3346', '#8a5a3a', '#667a72', '#a65a44', '#e4d9c0', '#3c3a38']; let p = -w / 2 + .01; const end = w / 2 - (o.gap ?? r() * .16);
    while (p < end) { const t = .018 + r() * .034, hh = h * (.62 + r() * .32), dd = d * (.72 + r() * .18), lean = r() > .95 ? .14 : 0; if (p + t > w / 2) break; const c = r.pick(cs); this.box(s, t - .002, hh, dd, x + p + t / 2 + lean * hh / 2, y, z, { r: .001, c, rz: -lean }); if (r() > .5) this.box('mix', t, .008, .004, x + p + t / 2 + lean * hh / 2, y + hh * .78, z + dd / 2, { r: 0, c: '#d8b465', rz: -lean }); p += t + lean * hh * .9; }
    return this;
  }
  stack(s, n, x, y, z, w = .24, d = .17) { const cs = ['#7b2f37', '#e4d9c0', '#33473b', '#b78a3c', '#27374a', '#b08d83']; let h = 0; for (let i = 0; i < n; i++) { const t = .022 + this.r() * .02, q = 1 - i * .07, a = (this.r() - .5) * .3; this.box(s, w * q, t, d * q, x, y + h, z, { c: this.r.pick(cs), ry: a, r: .003 }); this.box('paper', w * q - .006, t - .008, d * q - .004, x + .005 * Math.cos(a), y + h + .004, z + .005, { ry: a, r: 0 }); h += t; } return h; }
  leafcard(s, len, wid, x, y, z, ry, tilt, droop = .5) { // curved blade springing from a point
    const g = new THREE.PlaneGeometry(wid, len, 4, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len + .5, u = p.getX(i) / wid * 2, w = Math.pow(Math.sin(Math.min(1, t * .92 + .08) * Math.PI), .75); const a = tilt + droop * t * t, L = t * len; p.setXYZ(i, p.getX(i) * w, Math.cos(a) * L + Math.abs(u) * wid * .12 * w, Math.sin(a) * L); } g.computeVertexNormals(); return this.add(s, g, x, y, z, { ry });
  }
  flowerhead(s, r, x, y, z, kind = 'peony') {
    if (kind === 'hydrangea') { for (let i = 0; i < 46; i++) { const a = this.r() * TAU, b = Math.acos(1 - this.r() * 1.5); this.add(s, new THREE.IcosahedronGeometry(r * .22, 0), x + Math.sin(b) * Math.cos(a) * r * .86, y + Math.cos(b) * r * .8, z + Math.sin(b) * Math.sin(a) * r * .86, { sy: .7, ry: a }); } return this; }
    for (let k = 0; k < 3; k++) { const n = 7 - k; for (let i = 0; i < n; i++) { const a = i / n * TAU + k * .5; this.ball(s, r * (.6 - k * .1), x + Math.cos(a) * r * (.52 - k * .18), y + k * r * .16, z + Math.sin(a) * r * (.52 - k * .18), { sy: .72 + k * .15, sx: .85, sz: .85, seg: 7 }); } } return this;
  }
  frame(s, w, h, b = .05, t = .03, x = 0, y = 0, z = 0) { // picture frame, back at z
    this.box(s, w, b, t, x, y, z + t / 2, { r: .008 }); this.box(s, w, b, t, x, y + h - b, z + t / 2, { r: .008 }); this.box(s, b, h, t, x - w / 2 + b / 2, y, z + t / 2, { r: .008 }); return this.box(s, b, h, t, x + w / 2 - b / 2, y, z + t / 2, { r: .008 });
  }
  shade(s, rt, rb, h, x, y, z) { this.cyl(s, rt, rb, h, x, y, z, { open: true, seg: 32 }); this.ball('bulb', .035, x, y + h * .4, z, { seg: 10 }); return this; }
  // gathered cloth hanging from its top edge, centred on x
  drape(s, w, h, x, y, z, ry = 0, o = {}) {
    const n = Math.max(24, Math.round(w * 90)), g = new THREE.PlaneGeometry(w, h, n, 10), p = g.attributes.position, f = o.folds || Math.max(3, Math.round(w / .085)), a = o.amp ?? .026;
    const uv = g.attributes.uv, e = (o.tie || 0) * w / 2;
    for (let i = 0; i < p.count; i++) {
      const x0 = p.getX(i), y0 = p.getY(i), u = x0 / w + .5, v = y0 / h + .5, wv = Math.sin(u * f * TAU + Math.sin(u * 9) * .7); uv.setXY(i, x0 * 1.3, y0);
      if (o.tie) { const t = Math.max(0, 1 - Math.abs(v - .42) / .45); p.setX(i, e + (x0 - e) * (1 - .55 * t * t)); }
      p.setZ(i, wv * a * (.75 + .5 * (1 - v)) + Math.cos(u * f * TAU * 2) * a * .15);
    }
    g.computeVertexNormals(); this.add(s, g, x, y + h / 2, z, { ry, keepUV: true }); return this;
  }
  build() { const o = {}; for (const s in this.parts) { o[s] = mergeGeometries(this.parts[s]); this.parts[s].forEach(g => g.dispose()); } return o; }
}
function flip(g) { const i = g.index; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } }
export { V };
