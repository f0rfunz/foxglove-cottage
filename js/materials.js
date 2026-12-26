// Finish families, colour cards and the material cache.
import * as THREE from 'three';
import { T } from './textures.js';
import { rng } from './util.js';

const PAINT = [['Chalk', '#f2efe6'], ['Clotted Cream', '#ebdfc3'], ['Oatmeal', '#d6c9ae'], ['Mushroom', '#b7a894'], ['Dovecote', '#a9a9a1'], ['Slate Roof', '#646c70'], ['Soot', '#2f3233'],
  ['Primrose', '#e8d48a'], ['Mustard Pot', '#c69a3c'], ['Marmalade', '#c0703a'], ['Terracotta', '#b0614a'], ['Plaster Pink', '#dcb6a3'], ['Foxglove', '#a9577c'], ['Old Rose', '#c48d8c'], ['Damson', '#5b3346'], ['Claret', '#7b2f37'],
  ['Duck Egg', '#b4c9c3'], ['Larkspur', '#7f97b2'], ['Harbour', '#456078'], ['Inkwell', '#27374a'], ['Celadon', '#c3cdb0'], ['Sage', '#97a386'], ['Orchard', '#66774f'], ['Library Green', '#33473b']];
const WOOD = [['Pale Ash', '#dcc6a0'], ['Natural Oak', '#c69c66'], ['Honey Pine', '#c98d4b'], ['Cherry', '#9c5a35'], ['Walnut', '#7a5133'], ['Mahogany', '#6b3322'], ['Ebonised', '#2f2622']];
const METAL = [['Aged Brass', '#c39b53'], ['Copper', '#c47a55'], ['Nickel', '#c9c6bf'], ['Pewter', '#8d8c88'], ['Bronze', '#6d5239'], ['Blackened Iron', '#33312f']];
const LEAF = [['Fern', '#5f7f45'], ['Olive', '#7d8659'], ['Laurel', '#36553a'], ['Eucalyptus', '#8aa394'], ['Copper Beech', '#7a4238'], ['Wheat', '#c6a865']];
const STONE = [['Carrara', '#f3f1ec'], ['Bath Stone', '#dcc8a0'], ['Portland', '#cfcabc'], ['Welsh Slate', '#565f66'], ['Verde', '#5d7566'], ['Rosso', '#a86a5a'], ['Nero', '#2c2d2e'], ['Oak End-grain', '#bd8a50']];
const CERAMIC = [['Porcelain', '#f6f4ee'], ...PAINT.filter(p => p[0] !== 'Chalk')];

export const FAM = {
  fabric: { label: 'Fabric', tex: ['linen', 'velvet', 'boucle', 'leather', 'tweed', 'ticking', 'gingham', 'tartan', 'chintz', 'sprig'], cols: PAINT },
  wood: { label: 'Wood', tex: ['grain', 'waxed', 'painted', 'limed', 'distressed'], cols: [...WOOD, ...PAINT] },
  metal: { label: 'Metal', tex: ['polished', 'brushed', 'aged', 'enamel'], cols: [...METAL, ...PAINT] },
  ceramic: { label: 'Glaze', tex: ['gloss', 'matte', 'speckle', 'crackle', 'willow'], cols: CERAMIC },
  stone: { label: 'Stone', tex: ['marble', 'granite', 'slate', 'terrazzo', 'butcher'], cols: [...STONE, ...PAINT] },
  weave: { label: 'Weave', tex: ['wicker', 'cane', 'jute'], cols: [...WOOD, ...PAINT] },
  rug: { label: 'Pattern', tex: ['persian', 'kilim', 'border', 'ruggarden', 'rugstripe', 'braid', 'plain'], cols: PAINT },
  art: { label: 'Picture', tex: ['landscape', 'seascape', 'botanical', 'stilllife', 'hound', 'abstract'], cols: PAINT },
  leaf: { label: 'Leaf', tex: ['leaf', 'variegated', 'dried'], cols: LEAF },
  flower: { label: 'Petal', tex: ['petal', 'dried'], cols: PAINT },
  shade: { label: 'Shade', tex: ['shadeplain', 'shadepleat', 'shadesprig', 'shadecheck'], cols: PAINT },
  books: { label: 'Bindings', tex: ['bookmix', 'booktone'], cols: PAINT },
  glass: { label: 'Glass', tex: ['clear', 'frosted'], cols: [['Clear', '#eef4f2'], ...PAINT.slice(7)] },
  mirror: { label: 'Glass', tex: ['mirror', 'antique'], cols: [['Silver', '#f2f4f3'], ['Champagne', '#e6d3ac'], ['Smoke', '#8f9394'], ['Rose', '#dcb4a8']] },
  wax: { label: 'Wax', tex: ['wax'], cols: PAINT },
};
export const FLOORS = ['oakplank', 'herringbone', 'basket', 'flagstone', 'limestone', 'chequer', 'encaustic', 'terracotta', 'carpetplush', 'carpetloop', 'carpetsisal', 'carpetstripe', 'carpettartan', 'carpettrellis'];
export const WALLS = ['paint', 'limewash', 'wpstripe', 'wprose', 'wpwillow', 'wpdamask', 'wpsprig', 'wptoile', 'tongue', 'metro', 'zellige', 'brick', 'rubble'];
export const COLS = { PAINT, WOOD, METAL, STONE, FLOOR: [...WOOD, ...STONE.slice(1, 6), ...PAINT] };
const NAMES = new Map(); for (const l of [PAINT, WOOD, METAL, LEAF, STONE, CERAMIC]) for (const [n, h] of l) if (!NAMES.has(h)) NAMES.set(h, n);
export const colourName = h => NAMES.get(h) || 'Custom ' + h;

/* ---------- caches ---------- */
const canv = new Map(), texs = new Map(), mats = new Map();
function canvasFor(id, col, ar = 1) {
  const t = T[id], key = t.tint ? id : id + col + (t.fit ? ar.toFixed(2) : '');
  let c = canv.get(key); if (c) return [c, key];
  const s = t.size || 512; c = document.createElement('canvas'); c.width = ar >= 1 ? s : Math.round(s * ar); c.height = ar >= 1 ? Math.round(s / ar) : s;
  t.draw(c.getContext('2d', { willReadFrequently: true }), c.width, c.height, rng(id), col); canv.set(key, c); return [c, key];
}
function texture(id, col, ar) {
  if (!T[id].draw) return null;
  const [c, key] = canvasFor(id, col, ar); let t = texs.get(key);
  if (!t) { t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (!T[id].fit) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / T[id].m, 1 / T[id].m); } texs.set(key, t); }
  return t;
}
export const glowMats = new Set(); // lampshades, brightened at dusk
export let glowLevel = 0;
export function setGlow(v) { glowLevel = v; for (const m of glowMats) m.emissiveIntensity = m.userData.g * (.12 + v); }
export function material(id, col, ar = 1, doubled = false) {
  const t = T[id], key = id + col + (t.fit ? ar.toFixed(2) : '') + doubled; let m = mats.get(key); if (m) return m;
  const o = { color: t.tint ? col : '#ffffff', roughness: t.rough ?? .8, metalness: t.metal || 0, map: texture(id, col, ar), side: t.two || doubled ? THREE.DoubleSide : THREE.FrontSide };
  if (t.bump) { o.bumpMap = o.map; o.bumpScale = t.bump; }
  if (t.vertex) o.vertexColors = true;
  if (t.sheen || t.coat) { m = new THREE.MeshPhysicalMaterial(o); if (t.sheen) { m.sheen = 1; m.sheenRoughness = .45; m.sheenColor.set(col).lerp(new THREE.Color('#fff'), .35); } if (t.coat) { m.clearcoat = t.coat; m.clearcoatRoughness = .15; } }
  else m = new THREE.MeshStandardMaterial(o);
  if (t.glass) { m.transparent = true; m.opacity = t.glass; m.depthWrite = false; }
  if (t.glow) { m.emissive = new THREE.Color('#ffc983'); m.emissiveMap = m.map; m.userData.g = 1; m.emissiveIntensity = .12 + glowLevel; glowMats.add(m); }
  if (id === 'rubble') m.bumpScale = 2;
  mats.set(key, m); return m;
}
const std = o => new THREE.MeshStandardMaterial(o);
export const FIX = { // parts the player never recolours
  glass: std({ color: '#dfeeed', transparent: true, opacity: .16, roughness: .04, metalness: .1, depthWrite: false, side: THREE.DoubleSide }),
  black: std({ color: '#262524', roughness: .6 }), dark: std({ color: '#151413', roughness: .9 }), paper: std({ color: '#f3ecdc', roughness: .95 }),
  soil: std({ color: '#3d2c20', roughness: 1 }), screen: std({ color: '#121517', roughness: .12, metalness: .3 }), chrome: std({ color: '#d9d8d3', roughness: .15, metalness: 1 }),
  brass: std({ color: '#c39b53', roughness: .25, metalness: 1 }), white: std({ color: '#f6f3ea', roughness: .5 }), water: std({ color: '#cfe4e4', roughness: .05, transparent: true, opacity: .55 }),
  bark: std({ color: '#6b5440', roughness: 1 }), mix: std({ vertexColors: true, roughness: .8 }), stem: std({ color: '#5d7446', roughness: .8, side: THREE.DoubleSide }),
  flame: std({ color: '#ffd9a0', emissive: '#ffb14d', emissiveIntensity: 1.6 }), bulb: std({ color: '#fff3d8', emissive: '#ffd08a', emissiveIntensity: .5 }), ember: std({ color: '#5b1d0d', emissive: '#ff5a1a', emissiveIntensity: .9 }),
};
FIX.bulb.userData.g = 2.6; FIX.flame.userData.g = 2; glowMats.add(FIX.bulb); glowMats.add(FIX.flame);
const sw = new Map();
export function swatch(id, col, px = 64) { // small preview for the finish picker
  const k = id + col + px; let c = sw.get(k); if (c) return c; const t = T[id];
  c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d');
  if (t.draw) { const [src] = canvasFor(id, col, 1); const crop = t.fit ? src.width : Math.min(src.width, src.width * Math.max(.45, Math.min(1, .5 / t.m))); x.drawImage(src, 0, 0, crop, crop, 0, 0, px, px); } else { x.fillStyle = '#fff'; x.fillRect(0, 0, px, px); }
  if (t.tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, px, px); x.globalCompositeOperation = 'source-over'; }
  if (t.vertex) { ['#7b2f37', '#33473b', '#c69a3c', '#27374a', '#d6c9ae', '#5b3346'].forEach((q, i) => { x.fillStyle = q; x.fillRect(i * px / 6, 0, px / 6 - 1, px); }); }
  if (t.metal || t.coat || t.glass) { const g = x.createLinearGradient(0, 0, px, px); g.addColorStop(.2, 'rgba(255,255,255,0)'); g.addColorStop(.42, `rgba(255,255,255,${t.rough < .3 ? .75 : .3})`); g.addColorStop(.62, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = g; x.fillRect(0, 0, px, px); }
  sw.set(k, c); return c;
}
