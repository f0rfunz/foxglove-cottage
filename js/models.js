// Turns catalogue entries into meshes, and renders their thumbnails and plan sprites.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Kit } from './kit.js';
import { ITEMS } from './catalog-decor.js';
import { material, FIX } from './materials.js';
import { hash } from './util.js';

const geos = new Map();
export function geometry(id, win) { // win: the opening a curtain is cut for
  const key = id + (win ? '|' + [win.w, win.h, win.sill] : ''); let g = geos.get(key); if (g) return g;
  const D = ITEMS[id], k = new Kit(hash(id), Object.fromEntries(Object.entries(D.slots).map(([n, s]) => [n, s[0]]))); D.build(k, win); g = k.build(); geos.set(key, g); return g;
}
const sheer = new Map();
export function matFor(D, i, s) { // finish for slot i of an item
  const name = Object.keys(D.slots)[i], ar = D.slots[name][3] || 1, dbl = !!D.dbl?.includes(name); let m = material(s.t, s.c, ar, dbl);
  if (D.sheer && name === 'Fabric') { const k = s.t + s.c; if (!sheer.has(k)) { const q = m.clone(); q.transparent = true; q.opacity = .55; q.depthWrite = false; sheer.set(k, q); } m = sheer.get(k); } return m;
}
export function build(id, s, win) {
  const D = ITEMS[id], g = new THREE.Group(), geo = geometry(id, win), names = Object.keys(D.slots);
  for (const n in geo) { const i = names.indexOf(n), m = new THREE.Mesh(geo[n], i >= 0 ? matFor(D, i, s[i]) : FIX[n]); m.userData.slot = i; m.castShadow = !(n === 'glass' || m.material.transparent || D.place === 'rug' || D.place === 'ceiling'); m.receiveShadow = true; g.add(m); }
  return g;
}
export function recolour(g, id, s) { const D = ITEMS[id]; for (const m of g.children) if (m.userData.slot >= 0) m.material = matFor(D, m.userData.slot, s[m.userData.slot]); }

/* ---------- pictures of things ---------- */
const WINDEF = { w: 1.5, h: 1.6, sill: .5 };
let R, scene, cam, top;
function studio() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; scene = new THREE.Scene(); const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .75;
  const d = new THREE.DirectionalLight('#fff3e0', 2); d.position.set(-2, 4, 3); scene.add(d); cam = new THREE.PerspectiveCamera(24, 1, .05, 50); top = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 20);
}
const cache = new Map();
const key = (id, s, x) => id + x + s.map(q => q.t + q.c).join();
export function thumb(id, s, px = 176) {
  const k = key(id, s, 't' + px); if (cache.has(k)) return cache.get(k); if (!R) studio();
  const g = build(id, s, WINDEF); scene.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), sp = b.getBoundingSphere(new THREE.Sphere()), D = ITEMS[id], flat = D.place === 'mount' || D.place === 'window', rug = D.place === 'rug';
  const dir = flat ? new THREE.Vector3(.35, .12, 1) : rug ? new THREE.Vector3(.3, 1.3, 1) : D.place === 'ceiling' ? new THREE.Vector3(.5, .05, 1) : new THREE.Vector3(.62, .5, 1); cam.position.copy(c).addScaledVector(dir.normalize(), sp.radius / Math.sin(cam.fov * Math.PI / 360) * .9); cam.lookAt(c); R.setSize(px, px, false); R.setClearColor(0, 0); R.render(scene, cam); scene.remove(g);
  const cv = document.createElement('canvas'); cv.width = cv.height = px; cv.getContext('2d').drawImage(R.domElement, 0, 0); cache.set(k, cv); return cv;
}
export function planSprite(id, s, w, d, win) { // straight-down view, w by d metres
  const k = key(id, s, 'p' + (win ? win.w : '')); if (cache.has(k)) return cache.get(k); if (!R) studio(); const g = build(id, s, win || WINDEF), D = ITEMS[id]; scene.add(g); const pad = .12, W = w + pad * 2, H = d + pad * 2, q = Math.min(150, 900 / Math.max(W, H));
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); top.left = -W / 2; top.right = W / 2; top.top = H / 2; top.bottom = -H / 2; top.position.set(0, b.max.y + 1, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0); top.updateProjectionMatrix(); const pw = Math.max(8, Math.round(W * q)), ph = Math.max(8, Math.round(H * q)); R.setSize(pw, ph, false); R.render(scene, top); scene.remove(g);
  const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; cv.getContext('2d').drawImage(R.domElement, 0, 0); cv.mw = W; cv.mh = H; cache.set(k, cv); if (cache.size > 900) cache.delete(cache.keys().next().value); return cv;
}
