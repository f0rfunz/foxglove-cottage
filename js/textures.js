// Every surface in the cottage is painted here on small canvases, so the game ships no image files.
// A texture is { name, m: tile size in metres, tint: multiply by colour, draw(ctx, w, h, rand, colour) , ...PBR hints }.
import { rng, tone, hsl, toHsl, TAU, clamp, lerp } from './util.js';

/* ---------- periodic noise ---------- */
const perm = (() => { const r = rng(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; })();
const h2 = (x, y) => perm[(perm[x & 255] + y) & 255] / 255;
function noise(x, y, px, py) { // tiles every px,py
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = (a, n) => ((a % n) + n) % n, x0 = w(xi, px), x1 = w(xi + 1, px), y0 = w(yi, py), y1 = w(yi + 1, py);
  return lerp(lerp(h2(x0, y0), h2(x1, y0), fx), lerp(h2(x0, y1), h2(x1, y1), fx), fy);
}
function fbm(u, v, px, py, o = 4) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(u * px, v * py, px, py); n += a; a /= 2; px *= 2; py *= 2; } return s / n; }
function pixels(c, w, h, fn) {
  const im = c.createImageData(w, h), d = im.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const g = fn(x / w, y / h, x, y) * 255; d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255; }
  c.putImageData(im, 0, 0);
}
const fill = (c, w, h, s) => { c.fillStyle = s; c.fillRect(0, 0, w, h); };
// draw something so it wraps round all edges
function wrap(c, w, h, x, y, r, fn) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue;
    c.save(); c.translate(x + dx, y + dy); fn(c); c.restore();
  }
}
function weaveOver(c, w, h, a = 0.05) { // a fine woven veil over printed cloth
  c.save(); c.lineWidth = 1;
  for (let i = 0; i < w; i += 3) { c.strokeStyle = `rgba(0,0,0,${a})`; c.beginPath(); c.moveTo(i + .5, 0); c.lineTo(i + .5, h); c.stroke(); }
  for (let i = 0; i < h; i += 3) { c.strokeStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.moveTo(0, i + .5); c.lineTo(w, i + .5); c.stroke(); }
  c.restore();
}

/* ---------- motifs ---------- */
function leaf(c, x, y, len, ang, col, wid = 0.36) {
  c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(len * .5, -len * wid, len, 0); c.quadraticCurveTo(len * .5, len * wid, 0, 0); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = Math.max(.6, len * .03); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * .85, 0); c.stroke(); c.restore();
}
function bloom(c, x, y, r, cols, rand, petals = 7) {
  c.save(); c.translate(x, y);
  for (let k = 0; k < 3; k++) {
    const rr = r * (1 - k * .28); c.fillStyle = cols[k % cols.length];
    for (let i = 0; i < petals; i++) { const a = (i / petals) * TAU + k * .5 + rand() * .15; c.beginPath(); c.ellipse(Math.cos(a) * rr * .5, Math.sin(a) * rr * .5, rr * .52, rr * .36, a, 0, TAU); c.fill(); }
  }
  c.fillStyle = cols[cols.length - 1]; c.beginPath(); c.arc(0, 0, r * .17, 0, TAU); c.fill(); c.restore();
}
function spray(c, r, rand, stem, leafCol, cols, S) { // a trailing garden stem
  c.strokeStyle = stem; c.lineWidth = S * .006; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(-r * .7, r * .3, r * .6, -r * .2, 0, -r); c.stroke();
  for (let i = 0; i < 7; i++) { const t = i / 7, y = lerp(r, -r, t), x = Math.sin(t * TAU) * -r * .28; leaf(c, x, y, r * .36, (i % 2 ? -.5 : Math.PI + .5) + rand() * .3, leafCol); }
  bloom(c, 0, -r * .75, r * .36, cols, rand); bloom(c, -r * .3, r * .2, r * .25, cols, rand, 6); bloom(c, r * .34, -r * .1, r * .17, cols, rand, 5);
}
const pal = col => { // companion colours for printed cloth and paper
  const [h, s, l] = toHsl(col), dark = l < .45;
  return { dark, line: tone(col, dark ? .22 : -.2, .02), soft: tone(col, dark ? .1 : -.08), leaf: dark ? hsl(110, .18, .5) : hsl(105, .2, .42), leaf2: dark ? hsl(95, .2, .6) : hsl(90, .22, .55),
    flower: [hsl(h + 180 > 360 ? 345 : 350, .38, dark ? .7 : .62), hsl(352, .45, dark ? .8 : .74), hsl(38, .55, .72)] };
};

/* ---------- wood ---------- */
function grainAt(u, v, seed = 0) { // grain runs along u
  const w = v + (fbm(u, v, 2, 4, 2) - .5) * .06;
  const ring = noise(u * 2 + seed, w * 38, 256, 38), fine = noise(u * 10, w * 170, 10, 170);
  return .8 + ring * .16 + fine * .07 - (fine > .8 ? .05 : 0);
}
function boards(c, w, h, rand, rows, perRow, gap = 1.4) {
  const src = document.createElement('canvas'); src.width = w; src.height = h; pixels(src.getContext('2d'), w, h, (u, v) => grainAt(u, v));
  const bh = h / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r * .37 % 1) * w, bw = w / perRow;
    for (let k = -1; k <= perRow; k++) {
      const seed = rng(r * 31 + ((k + perRow) % perRow) * 7), x = k * bw + off % bw, sy = seed() * (h - bh), sx = seed() * (w - bw);
      c.drawImage(src, sx, sy, bw, bh, x, r * bh, bw, bh); c.fillStyle = `rgba(${seed() > .5 ? '255,240,215' : '40,20,5'},${seed() * .16})`; c.fillRect(x, r * bh, bw, bh);
      c.fillStyle = 'rgba(25,14,6,.6)'; c.fillRect(x, r * bh, gap, bh);
    }
    c.fillStyle = 'rgba(25,14,6,.6)'; c.fillRect(0, r * bh, w, gap);
  }
}

export const T = {
  /* fabrics */
  linen: { name: 'Linen', m: .22, tint: true, rough: .95, bump: .5, draw: (c, w, h) => pixels(c, w, h, (u, v, x, y) => .82 + .1 * Math.sin(x * Math.PI / 2.5 + noise(u * 24, v * 24, 24, 24) * 2) * Math.sin(y * Math.PI / 2.5) + noise(u * 100, v * 9, 100, 9) * .1 + noise(u * 9, v * 100, 9, 100) * .08 - .04) },
  velvet: { name: 'Velvet', m: .6, tint: true, rough: .65, sheen: 1, draw: (c, w, h) => pixels(c, w, h, (u, v) => .78 + fbm(u, v, 4, 4, 5) * .24) },
  boucle: { name: 'Bouclé', m: .24, tint: true, rough: 1, bump: 1.6, draw: (c, w, h, r) => { fill(c, w, h, '#c9c9c9'); for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, s = 3 + r() * 5, g = 205 + r() * 50 | 0; wrap(c, w, h, x, y, s * 2, c => { c.strokeStyle = `rgb(${g},${g},${g})`; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, s, r() * 6, r() * 6 + 3.6); c.stroke(); }); } } },
  leather: { name: 'Leather', m: .5, tint: true, rough: .42, bump: .6, coat: .25, draw: (c, w, h, r) => { pixels(c, w, h, (u, v) => .74 + fbm(u, v, 3, 3, 3) * .2 + fbm(u, v, 40, 40, 2) * .13); for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(0,0,0,.07)'; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.quadraticCurveTo(x + r() * 40, y + r() * 20, x + r() * 80 - 40, y + r() * 60); c.stroke(); } } },
  tweed: { name: 'Herringbone tweed', m: .2, tint: true, rough: 1, bump: .7, draw: (c, w, h) => pixels(c, w, h, (u, v, x, y) => { const col = Math.floor(u * 8), s = col % 2 ? 1 : -1; return (((x * s + y + 1024) % 16) < 8 ? .94 : .66) + noise(u * 90, v * 90, 90, 90) * .1 - .05; }) },
  ticking: { name: 'Ticking stripe', m: .2, rough: .95, draw: (c, w, h, r, col) => { fill(c, w, h, '#f3eee2'); c.fillStyle = col; for (let i = 0; i < 4; i++) { const x = i * w / 4; c.fillRect(x + w * .05, 0, w * .055, h); c.fillRect(x + w * .125, 0, w * .012, h); c.fillRect(x + w * .02, 0, w * .012, h); } weaveOver(c, w, h); } },
  gingham: { name: 'Gingham', m: .12, rough: .95, draw: (c, w, h, r, col) => { fill(c, w, h, '#f6f2e8'); c.fillStyle = col; c.globalAlpha = .55; for (let i = 0; i < 4; i++) { c.fillRect(i * w / 4, 0, w / 8, h); c.fillRect(0, i * h / 4, w, h / 8); } c.globalAlpha = 1; weaveOver(c, w, h); } },
  tartan: { name: 'Tartan', m: .32, rough: .95, draw: (c, w, h, r, col) => {
    fill(c, w, h, col); const P = pal(col), sett = [[.0, .2, tone(col, P.dark ? .1 : -.24), .55], [.3, .05, '#1f2a2b', .5], [.42, .05, '#1f2a2b', .5], [.6, .22, tone(col, P.dark ? -.08 : -.36, 0, 40), .42], [.7, .018, '#e8dcb8', .8], [.1, .014, '#a8423a', .85]];
    for (const [a, b, s, o] of sett) { c.globalAlpha = o; c.fillStyle = s; c.fillRect(a * w, 0, b * w, h); c.fillRect(0, a * h, w, b * h); } c.globalAlpha = 1;
    c.strokeStyle = 'rgba(255,255,255,.06)'; for (let i = -h; i < w; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); } } },
  chintz: { name: 'Rose chintz', m: .55, rough: .9, draw: (c, w, h, r, col) => { fill(c, w, h, col); const P = pal(col); for (const [x, y, a] of [[.25, .25, 0], [.75, .72, .4]]) wrap(c, w, h, x * w, y * h, w * .4, c => { c.rotate(a); spray(c, w * .26, rng(x * 99), P.leaf, P.leaf, P.flower, w); }); for (const [x, y] of [[.74, .2], [.24, .74]]) wrap(c, w, h, x * w, y * h, w * .15, c => { leaf(c, 0, 0, w * .1, .6, P.leaf2); leaf(c, 0, 0, w * .1, 2.6, P.leaf); bloom(c, 0, 0, w * .07, P.flower, rng(3), 6); }); weaveOver(c, w, h); } },
  sprig: { name: 'Block-print sprig', m: .24, rough: .95, draw: (c, w, h, r, col) => { fill(c, w, h, '#f1ebdc'); for (const [x, y] of [[.25, .25], [.75, .75]]) wrap(c, w, h, x * w, y * h, w * .25, c => { c.strokeStyle = col; c.lineWidth = w * .012; c.beginPath(); c.moveTo(0, h * .16); c.quadraticCurveTo(w * .03, 0, 0, -h * .1); c.stroke(); for (let i = 0; i < 4; i++) leaf(c, 0, h * (.1 - i * .055), w * .1, i % 2 ? -.5 : Math.PI + .5, col, .3); c.fillStyle = col; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(Math.cos(i * TAU / 5) * w * .035, -h * .14 + Math.sin(i * TAU / 5) * w * .035, w * .024, 0, TAU); c.fill(); } }); weaveOver(c, w, h); } },
  /* wood */
  grain: { name: 'Oiled grain', m: 1.1, tint: true, rough: .55, bump: .25, draw: (c, w, h) => pixels(c, w, h, (u, v) => grainAt(u, v)) },
  waxed: { name: 'French polish', m: 1.3, tint: true, rough: .24, coat: .5, draw: (c, w, h) => pixels(c, w, h, (u, v) => .7 + noise(u * 2, (v + fbm(u, v, 2, 3, 2) * .12) * 16, 2, 256) * .22 + noise(u * 8, v * 120, 8, 120) * .08) },
  painted: { name: 'Eggshell paint', m: .9, tint: true, rough: .5, draw: (c, w, h) => pixels(c, w, h, (u, v) => .94 + noise(u * 4, v * 130, 4, 130) * .05) },
  limed: { name: 'Limed', m: 1, tint: true, rough: .85, bump: .4, draw: (c, w, h) => pixels(c, w, h, (u, v) => { const g = grainAt(u, v); return g < .9 ? .98 : .8; }) },
  distressed: { name: 'Time-worn paint', m: .8, rough: .8, draw: (c, w, h, r, col) => { fill(c, w, h, col); for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, l = 5 + r() * r() * 60; wrap(c, w, h, x, y, l, c => { c.fillStyle = r() > .5 ? 'rgba(122,88,56,.5)' : 'rgba(255,255,250,.22)'; c.beginPath(); c.ellipse(0, 0, l / 2, .8 + r() * 1.8, 0, 0, TAU); c.fill(); }); } } },
  /* metals */
  polished: { name: 'Polished', m: 1, tint: true, rough: .16, metal: 1 },
  brushed: { name: 'Brushed', m: .4, tint: true, rough: .42, metal: 1, draw: (c, w, h) => pixels(c, w, h, (u, v) => .82 + noise(u * 3, v * 180, 3, 180) * .18) },
  aged: { name: 'Aged', m: .5, tint: true, rough: .5, metal: .85, draw: (c, w, h) => pixels(c, w, h, (u, v) => .5 + fbm(u, v, 5, 5, 5) * .5) },
  enamel: { name: 'Enamelled', m: 1, tint: true, rough: .22, coat: .6 },
  /* ceramics */
  gloss: { name: 'Gloss glaze', m: 1, tint: true, rough: .12, coat: .8 },
  matte: { name: 'Matte', m: .5, tint: true, rough: .8, bump: .2, draw: (c, w, h) => pixels(c, w, h, (u, v) => .92 + fbm(u, v, 12, 12, 3) * .1 - .02) },
  speckle: { name: 'Speckled stoneware', m: .3, tint: true, rough: .45, draw: (c, w, h, r) => { fill(c, w, h, '#f4f4f4'); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(70,50,35,${.3 + r() * .5})`; c.beginPath(); c.arc(r() * w, r() * h, .6 + r() * 1.8, 0, TAU); c.fill(); } } },
  crackle: { name: 'Crackle glaze', m: .3, tint: true, rough: .15, coat: .8, draw: (c, w, h, r) => { fill(c, w, h, '#fafafa'); c.strokeStyle = 'rgba(80,60,40,.35)'; c.lineWidth = 1; for (let i = 0; i < 170; i++) { let x = r() * w, y = r() * h, a = r() * 6; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { a += r() - .5; x += Math.cos(a) * 14; y += Math.sin(a) * 14; c.lineTo(x, y); } c.stroke(); } } },
  willow: { name: 'Hand-painted', m: .34, rough: .14, coat: .8, draw: (c, w, h, r, col) => { fill(c, w, h, '#f7f6f0'); for (const [x, y] of [[.25, .3], [.75, .8]]) wrap(c, w, h, x * w, y * h, w * .3, c => spray(c, w * .19, rng(5), col, tone(col, .1), [col, tone(col, .25), tone(col, .4)], w)); c.fillStyle = col; c.fillRect(0, h * .02, w, h * .012); c.fillRect(0, h * .045, w, h * .025); } },
  /* stone and tops */
  marble: { name: 'Marble', m: 1.4, tint: true, rough: .16, coat: .3, draw: (c, w, h, r) => { pixels(c, w, h, (u, v) => { const n = fbm(u, v, 3, 3, 6), k = Math.abs(Math.sin((u + v + n * 2.2) * Math.PI)); return .99 - Math.pow(1 - k, 7) * .42 - fbm(u, v, 5, 5, 3) * .08; }); } },
  granite: { name: 'Granite', m: .5, tint: true, rough: .22, draw: (c, w, h, r) => pixels(c, w, h, (u, v) => { const n = noise(u * 80, v * 80, 80, 80) * .6 + noise(u * 160, v * 160, 160, 160) * .4; return n > .66 ? .55 : n < .3 ? 1 : .82; }) },
  slate: { name: 'Honed slate', m: 1, tint: true, rough: .7, bump: .4, draw: (c, w, h) => pixels(c, w, h, (u, v) => .7 + fbm(u, v, 3, 9, 6) * .32) },
  terrazzo: { name: 'Terrazzo', m: .6, tint: true, rough: .25, draw: (c, w, h, r) => { fill(c, w, h, '#f2f2f0'); const cs = ['#b98f77', '#8f9a90', '#d9c3a0', '#6e6a66', '#fff', '#c8b6ae']; for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, s = 3 + r() * 11; wrap(c, w, h, x, y, s, c => { c.rotate(r() * 6); c.fillStyle = cs[r() * 6 | 0]; c.beginPath(); c.moveTo(-s * .5, -s * .3); c.lineTo(s * .4, -s * .45); c.lineTo(s * .5, s * .25); c.lineTo(-s * .2, s * .5); c.fill(); }); } } },
  butcher: { name: 'Butcher block', m: .8, tint: true, rough: .5, draw: (c, w, h, r) => boards(c, w, h, r, 10, 3, .7) },
  /* woven */
  wicker: { name: 'Wicker', m: .16, tint: true, rough: .8, bump: 2, draw: (c, w, h) => pixels(c, w, h, (u, v) => { const a = Math.floor(u * 8), b = Math.floor(v * 16), fu = u * 8 % 1, fv = v * 16 % 1; return (a + b) % 2 ? .55 + .45 * Math.sin(fv * Math.PI) : .3 + .35 * Math.sin(fu * Math.PI); }) },
  cane: { name: 'Open cane', m: .1, tint: true, rough: .7, bump: 1, draw: (c, w, h) => { fill(c, w, h, '#4a4036'); c.strokeStyle = '#f4e8cf'; c.lineWidth = w * .035; for (let i = 0; i < 4; i++) { const p = (i + .5) * w / 4; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.moveTo(0, p); c.lineTo(w, p); c.stroke(); } c.lineWidth = w * .028; for (let i = -4; i < 8; i++) { const p = i * w / 4; c.beginPath(); c.moveTo(p, 0); c.lineTo(p + h, h); c.moveTo(p + h, 0); c.lineTo(p, h); c.stroke(); } } },
  jute: { name: 'Braided jute', m: .2, tint: true, rough: 1, bump: 1.5, draw: (c, w, h) => pixels(c, w, h, (u, v) => { const row = Math.floor(v * 10), f = v * 10 % 1; return .55 + .4 * Math.sin(f * Math.PI) * (.6 + .4 * Math.abs(Math.sin((u * 10 + (row % 2) * .5) * Math.PI))); }) },
  /* planting */
  leaf: { name: 'Natural leaf', m: .3, tint: true, rough: .6, two: true, draw: (c, w, h) => pixels(c, w, h, (u, v) => .75 + fbm(u, v, 6, 6, 4) * .3) },
  variegated: { name: 'Variegated', m: .2, rough: .6, two: true, draw: (c, w, h, r, col) => { fill(c, w, h, col); for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; wrap(c, w, h, x, y, 50, c => leaf(c, 0, 0, 20 + r() * 40, r() * 6, 'rgba(240,238,205,.8)', .2)); } } },
  petal: { name: 'Fresh petal', m: .1, tint: true, rough: .8, two: true, draw: (c, w, h) => pixels(c, w, h, (u, v) => .82 + fbm(u, v, 5, 5, 4) * .25) },
  dried: { name: 'Dried', m: .1, tint: true, rough: 1, two: true, draw: (c, w, h) => pixels(c, w, h, (u, v) => .5 + fbm(u, v, 9, 9, 4) * .5) },
  /* oddments */
  bookmix: { name: 'Assorted cloth', m: 1, rough: .8, vertex: true },
  booktone: { name: 'Matching bindings', m: .5, tint: true, rough: .7, draw: (c, w, h) => pixels(c, w, h, (u, v) => .5 + .5 * noise(u * 24, 0, 24, 1) + noise(u * 90, v * 90, 90, 90) * .08 - .04) },
  mirror: { name: 'Clear silvering', m: 1, tint: true, rough: .03, metal: 1 },
  antique: { name: 'Foxed antique', m: .9, tint: true, rough: .1, metal: 1, draw: (c, w, h, r) => { pixels(c, w, h, (u, v) => .8 + fbm(u, v, 4, 4, 4) * .22); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(60,45,30,${r() * .4})`; c.beginPath(); c.arc(r() * w, r() * h, r() * 5, 0, TAU); c.fill(); } } },
  clear: { name: 'Clear glass', m: 1, tint: true, rough: .05, glass: .22 },
  frosted: { name: 'Reeded glass', m: .1, tint: true, rough: .5, glass: .5, bump: 1, draw: (c, w, h) => pixels(c, w, h, u => .7 + .3 * Math.sin(u * TAU * 6)) },
  wax: { name: 'Beeswax', m: 1, tint: true, rough: .6 },
  // lampshades glow in the evening
  shadeplain: { name: 'Parchment', m: .6, tint: true, rough: .9, two: true, glow: true, draw: (c, w, h) => pixels(c, w, h, (u, v) => .88 + fbm(u, v, 8, 8, 4) * .14) },
  shadepleat: { name: 'Knife pleat', m: .12, tint: true, rough: .9, two: true, glow: true, bump: 1, draw: (c, w, h) => pixels(c, w, h, u => .7 + .3 * ((u * 8) % 1)) },
  shadesprig: { name: 'Block-print sprig', m: .24, rough: .95, two: true, glow: true, draw: (c, w, h, r, col) => T.sprig.draw(c, w, h, r, col) },
  shadecheck: { name: 'Gingham', m: .12, rough: .95, two: true, glow: true, draw: (c, w, h, r, col) => T.gingham.draw(c, w, h, r, col) },

  /* floors */
  oakplank: { name: 'Wide oak boards', m: 2, tint: true, rough: .55, size: 1024, price: 62, draw: (c, w, h, r) => boards(c, w, h, r, 10, 2) },
  herringbone: { name: 'Herringbone parquet', m: 1.2, tint: true, rough: .45, size: 1024, price: 88, draw: (c, w, h, r) => {
    // blocks one unit wide and four long; the pattern repeats every eight units
    const g = document.createElement('canvas'); g.width = g.height = 512; pixels(g.getContext('2d'), 512, 512, (u, v) => grainAt(u, v)); const U = w / 8;
    const put = (x, y, vert, k) => { const s = rng(k * 13 + 5); wrap(c, w, h, x, y, U * 4.2, c => { const s2 = rng(k * 13 + 5); if (vert) { c.translate(U, 0); c.rotate(Math.PI / 2); } c.drawImage(g, s2() * 200, s2() * 440, 300, 70, 0, 0, U * 4, U); c.fillStyle = `rgba(${s2() > .5 ? '255,236,205' : '35,18,5'},${s2() * .22})`; c.fillRect(0, 0, U * 4, U); c.strokeStyle = 'rgba(20,10,4,.55)'; c.lineWidth = 1.6; c.strokeRect(0, 0, U * 4, U); }); };
    for (let i = 0; i < 8; i++) { put(i * U, i * U, false, i); put((i + 7) % 8 * U, i * U, true, i + 20); } } },
  basket: { name: 'Versailles parquet', m: 1.4, tint: true, rough: .4, size: 1024, price: 110, draw: (c, w, h, r) => {
    const g = document.createElement('canvas'); g.width = g.height = 512; pixels(g.getContext('2d'), 512, 512, (u, v) => grainAt(u, v)); const N = 2, P = w / N;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { c.save(); c.translate(a * P, b * P); c.beginPath(); c.rect(0, 0, P, P); c.clip(); c.save(); c.translate(P / 2, P / 2); c.rotate(Math.PI / 4); const s = P / 6;
      for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) { c.save(); c.translate(i * s, j * s); if ((i + j) & 1) { c.translate(s, 0); c.rotate(Math.PI / 2); } c.drawImage(g, r() * 300, r() * 380, 130, 130, 0, 0, s, s); c.strokeStyle = 'rgba(20,10,4,.5)'; c.strokeRect(0, 0, s, s); c.restore(); } c.restore();
      const f = P * .09; for (let k = 0; k < 4; k++) { c.save(); c.translate(P / 2, P / 2); c.rotate(k * Math.PI / 2); c.drawImage(g, 0, k * 90, 512, 60, -P / 2, -P / 2, P, f); c.strokeStyle = 'rgba(20,10,4,.6)'; c.strokeRect(-P / 2, -P / 2, P, f); c.restore(); } c.restore(); } } },
  flagstone: { name: 'Worn flagstones', m: 2.4, tint: true, rough: .75, bump: .6, size: 1024, price: 95, draw: (c, w, h, r) => { fill(c, w, h, '#8f8a80'); const rows = [.22, .18, .25, .17, .18]; let y = 0; rows.forEach((rh, i) => { let x = -r() * .2; const st = x; const ws = [.3, .22, .28, .2]; for (const q of ws) { const g = 205 + r() * 45 | 0; wrap(c, w, h, x * w, y * h, w * .4, c => { c.fillStyle = `rgb(${g},${g - 3},${g - 9})`; c.beginPath(); c.roundRect(3, 3, q * w - 6, rh * h - 6, 9); c.fill(); }); x += q; } y += rh; }); const im = c.getImageData(0, 0, w, h), d = im.data; for (let i = 0, p = 0; i < d.length; i += 4, p++) { const n = .84 + fbm((p % w) / w, Math.floor(p / w) / h, 8, 8, 4) * .26; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } c.putImageData(im, 0, 0); } },
  chequer: { name: 'Chequerboard marble', m: 1.2, rough: .2, coat: .3, size: 1024, price: 120, draw: (c, w, h, r, col) => { pixels(c, w, h, (u, v) => { const n = fbm(u, v, 4, 4, 5), k = Math.abs(Math.sin((u + v + n * 2) * Math.PI)); return .98 - Math.pow(1 - k, 7) * .2; }); c.globalCompositeOperation = 'multiply'; const s = w / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? col : '#f4efe3'; c.fillRect(i * s, j * s, s, s); } c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(90,80,70,.5)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, h); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke(); } } },
  encaustic: { name: 'Victorian encaustic', m: .8, rough: .5, size: 1024, price: 105, draw: (c, w, h, r, col) => { const N = 4, s = w / N, cr = '#ece2cd', dk = '#3a3b3c'; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { c.save(); c.translate(i * s + s / 2, j * s + s / 2); c.fillStyle = cr; c.fillRect(-s / 2, -s / 2, s, s); if ((i + j) % 2) { c.fillStyle = col; c.beginPath(); for (let k = 0; k < 16; k++) { const a = k * TAU / 16 + TAU / 32 * 0, q = k % 2 ? s * .22 : s * .46; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.fillStyle = cr; c.beginPath(); c.arc(0, 0, s * .12, 0, TAU); c.fill(); } else { c.fillStyle = dk; for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(-s / 2, -s / 2); c.lineTo(-s * .12, -s / 2); c.lineTo(-s / 2, -s * .12); c.fill(); } c.fillStyle = col; c.rotate(Math.PI / 4); c.fillRect(-s * .17, -s * .17, s * .34, s * .34); } c.strokeStyle = 'rgba(70,60,50,.35)'; c.restore(); c.strokeStyle = 'rgba(70,60,50,.3)'; c.lineWidth = 1.5; c.strokeRect(i * s, j * s, s, s); } } },
  terracotta: { name: 'Terracotta hexagons', m: 1, tint: true, rough: .7, bump: .3, size: 1024, price: 72, draw: (c, w, h, r) => { fill(c, w, h, '#d8d2c8'); const cols = 6, rows = 7, sx = w / cols, sy = h / 8 * 1; const n = 8, dy = h / n, R = sx / Math.sqrt(3) * .985; for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) { const x = (i + (j % 2) * .5) * sx, y = j * dy, g = 175 + rng(i * 7 + j * 77)() * 70 | 0; wrap(c, w, h, x, y, sx, c => { c.fillStyle = `rgb(${g},${g - 6},${g - 12})`; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(Math.sin(k * TAU / 6) * (R - 3), Math.cos(k * TAU / 6) * (R * .86 * dy / (sx * .866) * 1.16 - 3)); c.fill(); }); } } },
  limestone: { name: 'Limestone slabs', m: 1.8, tint: true, rough: .5, size: 1024, price: 98, draw: (c, w, h) => { pixels(c, w, h, (u, v) => .88 + fbm(u, v, 6, 6, 5) * .15); c.strokeStyle = 'rgba(110,100,85,.6)'; c.lineWidth = 3; for (let j = 0; j < 4; j++) { const y = j * h / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let i = 0; i < 2; i++) { const x = (i + (j % 2) * .5) * w / 2 + 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h / 4); c.stroke(); } } } },
  carpetplush: { name: 'Wool plush carpet', m: .7, tint: true, rough: 1, bump: 1, carpet: true, price: 58, draw: (c, w, h, r) => pixels(c, w, h, (u, v) => .72 + noise(u * 128, v * 128, 128, 128) * .22 + fbm(u, v, 4, 4, 3) * .12) },
  carpetloop: { name: 'Loop-pile carpet', m: .3, tint: true, rough: 1, bump: 1.6, carpet: true, price: 46, draw: (c, w, h) => pixels(c, w, h, (u, v) => { const row = Math.floor(v * 20); return .55 + .4 * Math.sin((v * 20 % 1) * Math.PI) * Math.abs(Math.sin((u * 20 + row * .5) * Math.PI)) + noise(u * 60, v * 60, 60, 60) * .1; }) },
  carpetsisal: { name: 'Sisal matting', m: .24, tint: true, rough: 1, bump: 1.4, carpet: true, price: 42, draw: (c, w, h) => T.tweed.draw(c, w, h) },
  carpetstripe: { name: 'Stair-stripe carpet', m: .9, rough: 1, carpet: true, price: 64, draw: (c, w, h, r, col) => { fill(c, w, h, col); const cs = ['#efe6d2', tone(col, .16), tone(col, -.13), '#efe6d2', tone(col, .1, 0, 40)]; let x = 0; for (const [q, i] of [[.12, -1], [.03, 0], [.1, 1], [.05, 2], [.14, -1], [.04, 3], [.12, 4], [.03, 2], [.2, -1], [.05, 1], [.03, 0], [.09, 2]]) { if (i >= 0) { c.fillStyle = cs[i]; c.fillRect(x * w, 0, q * w, h); } x += q; } weaveOver(c, w, h, .09); } },
  carpettartan: { name: 'Tartan carpet', m: .8, rough: 1, carpet: true, price: 72, draw: (c, w, h, r, col) => { T.tartan.draw(c, w, h, r, col); weaveOver(c, w, h, .09); } },
  carpettrellis: { name: 'Trellis Axminster', m: .5, rough: 1, carpet: true, price: 78, draw: (c, w, h, r, col) => { fill(c, w, h, col); const P = pal(col); c.strokeStyle = P.line; c.lineWidth = w * .02; for (const s of [-1, 1]) for (let i = -2; i < 4; i++) { c.beginPath(); for (let t = 0; t <= 1.001; t += .02) { const x = (i * .5 + t * s + .06 * Math.sin(t * TAU * 2) * s) * w; c.lineTo(x, t * h); } c.stroke(); } for (const [x, y] of [[.25, .5], [.75, .5], [.5, .25], [0, .25], [.25, 0], [.75, 0], [0, .75], [.5, .75]]) wrap(c, w, h, x * w, y * h, w * .1, c => bloom(c, 0, 0, w * .055, [P.flower[1], P.flower[0], P.flower[2]], rng(4), 5)); weaveOver(c, w, h, .08); } },

  /* walls */
  paint: { name: 'Matt emulsion', m: 2, tint: true, rough: .95, price: 9, draw: (c, w, h) => pixels(c, w, h, (u, v) => .965 + fbm(u, v, 6, 6, 3) * .04) },
  limewash: { name: 'Limewash', m: 2.4, tint: true, rough: 1, price: 16, draw: (c, w, h) => pixels(c, w, h, (u, v) => .8 + fbm(u, v, 3, 3, 6) * .28) },
  wpstripe: { name: 'Regency stripe', m: .5, rough: .85, price: 28, draw: (c, w, h, r, col) => { fill(c, w, h, col); c.fillStyle = tone(col, toHsl(col)[2] < .4 ? .06 : -.055); for (let i = 0; i < 4; i++) c.fillRect(i * w / 4, 0, w / 8, h); } },
  wprose: { name: 'Climbing rose', m: .9, rough: .85, size: 1024, price: 46, draw: (c, w, h, r, col) => { fill(c, w, h, col); const P = pal(col); for (const [x, y, a] of [[.25, .28, 0], [.75, .78, .25]]) wrap(c, w, h, x * w, y * h, w * .42, c => { c.rotate(a); spray(c, w * .27, rng(x * 9), P.leaf, P.leaf, P.flower, w); }); for (const [x, y, a] of [[.75, .28, 1], [.25, .78, -1]]) wrap(c, w, h, x * w, y * h, w * .3, c => { c.strokeStyle = P.leaf2; c.lineWidth = w * .004; c.beginPath(); c.moveTo(0, w * .16); c.quadraticCurveTo(a * w * .1, 0, 0, -w * .16); c.stroke(); for (let i = 0; i < 6; i++) leaf(c, a * w * .04, w * (.13 - i * .05), w * .07, i % 2 ? -.6 : 3.7, P.leaf2); bloom(c, 0, -w * .17, w * .05, P.flower, rng(2), 5); }); } },
  wpwillow: { name: 'Willow bough', m: .7, rough: .85, size: 1024, price: 48, draw: (c, w, h, r, col) => { fill(c, w, h, col); const P = pal(col), A = P.line, B = P.soft; for (let k = 0; k < 4; k++) { const x0 = (k + .5) * w / 4; for (const [cl, off] of [[B, .08], [A, 0]]) { c.strokeStyle = cl; c.lineWidth = w * .005; const X = t => x0 + off * w + Math.sin(t * TAU + k * 1.7) * w * .05; c.beginPath(); for (let t = 0; t <= 1.01; t += .02) c.lineTo(X(t), t * h); c.stroke(); for (let i = 0; i < 18; i++) { const t = i / 18; wrap(c, w, h, X(t), t * h, w * .12, c => leaf(c, 0, 0, w * .1, (i % 2 ? 1.0 : 2.1) + Math.sin(i * 5) * .2, cl, .16)); } } } } },
  wpdamask: { name: 'Damask', m: .6, rough: .7, price: 44, draw: (c, w, h, r, col) => { fill(c, w, h, col); const d = tone(col, toHsl(col)[2] < .4 ? .085 : -.075); for (const [x, y] of [[.5, .5], [0, 0]]) wrap(c, w, h, x * w, y * h, w * .5, c => { for (const s of [-1, 1]) { c.save(); c.scale(s, 1); for (let i = 0; i < 5; i++) leaf(c, 0, w * (.2 - i * .075), w * (.2 - Math.abs(i - 2) * .03), -.9 + i * .12, d, .3); c.strokeStyle = d; c.lineWidth = w * .013; c.beginPath(); c.moveTo(0, w * .33); c.bezierCurveTo(w * .3, w * .2, w * .22, -w * .18, 0, -w * .34); c.stroke(); c.restore(); } leaf(c, 0, -w * .12, w * .2, -Math.PI / 2, d, .4); c.fillStyle = col; c.beginPath(); c.arc(0, -w * .19, w * .022, 0, TAU); c.fill(); }); } },
  wpsprig: { name: 'Meadow sprig', m: .36, rough: .85, price: 34, draw: (c, w, h, r, col) => { fill(c, w, h, col); const P = pal(col); for (const [x, y, f] of [[.25, .25, 0], [.75, .75, 1]]) wrap(c, w, h, x * w, y * h, w * .3, c => { for (const a of [-.5, 0, .5]) { c.save(); c.rotate(a); c.strokeStyle = P.leaf; c.lineWidth = w * .008; c.beginPath(); c.moveTo(0, w * .14); c.lineTo(0, -w * .07); c.stroke(); leaf(c, 0, w * .06, w * .07, a > 0 ? -.4 : 3.5, P.leaf); bloom(c, 0, -w * .09, w * .042, [P.flower[f], P.flower[1], P.flower[2]], rng(1), 5); c.restore(); } }); } },
  wptoile: { name: 'Toile landscape', m: 1, rough: .85, size: 1024, price: 52, draw: (c, w, h, r, col) => { fill(c, w, h, '#f5f0e4'); const sc = (x, y, f) => wrap(c, w, h, x * w, y * h, w * .4, c => { c.scale(f, 1); c.fillStyle = tone(col, .3, -.1); c.beginPath(); c.ellipse(0, w * .15, w * .23, w * .04, 0, 0, TAU); c.fill(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w * .007; c.beginPath(); c.moveTo(-w * .12, w * .14); c.quadraticCurveTo(-w * .1, 0, -w * .13, -w * .1); c.stroke(); const q = rng(8); for (let i = 0; i < 70; i++) { const a = q() * TAU, d = q() * w * .11; c.globalAlpha = .35 + q() * .6; leaf(c, -w * .13 + Math.cos(a) * d * 1.2, -w * .12 + Math.sin(a) * d * .8, w * .03, q() * 6, col); } c.globalAlpha = 1; c.fillStyle = tone(col, .16); c.fillRect(w * .02, w * .04, w * .13, w * .1); c.fillStyle = col; c.beginPath(); c.moveTo(0, w * .045); c.lineTo(w * .085, -w * .04); c.lineTo(w * .17, w * .045); c.fill(); c.fillRect(w * .12, -w * .05, w * .018, w * .06); c.fillStyle = '#f5f0e4'; c.fillRect(w * .04, w * .07, w * .025, w * .03); c.fillRect(w * .1, w * .07, w * .025, w * .03); }); sc(.27, .25, 1); sc(.77, .75, -1); } },
  tongue: { name: 'Tongue & groove', m: .8, tint: true, rough: .5, price: 38, draw: (c, w, h) => pixels(c, w, h, u => { const f = u * 8 % 1; return f < .05 ? .66 : f < .09 ? .82 : f > .97 ? 1 : .965; }) },
  metro: { name: 'Metro tile', m: .6, tint: true, rough: .12, coat: .7, price: 54, draw: (c, w, h, r) => { fill(c, w, h, '#cfcbc2'); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) wrap(c, w, h, (i + (j % 2) * .5) * w / 4, j * h / 8, w / 4, c => { const g = 240 + (h2(i, j) * 15 | 0); c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); c.roundRect(1.5, 1.5, w / 4 - 3, h / 8 - 3, 3); c.fill(); }); } },
  zellige: { name: 'Zellige tile', m: .8, tint: true, rough: .1, coat: .8, price: 86, draw: (c, w, h) => { fill(c, w, h, '#b9b3a8'); const N = 8, s = w / N; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const g = 190 + (h2(i * 3, j * 5) * 65 | 0), gr = c.createLinearGradient(i * s, j * s, i * s + s, j * s + s); gr.addColorStop(0, `rgb(${g},${g},${g})`); gr.addColorStop(1, `rgb(${g - 18},${g - 18},${g - 18})`); c.fillStyle = gr; c.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); } } },
  brick: { name: 'Painted brick', m: .9, tint: true, rough: .9, bump: 1.4, price: 40, draw: (c, w, h, r) => { fill(c, w, h, '#c3bfb8'); for (let j = 0; j < 12; j++) for (let i = 0; i < 4; i++) wrap(c, w, h, (i + (j % 2) * .5) * w / 4, j * h / 12, w / 4, c => { const g = 225 + (h2(i + 9, j) * 28 | 0); c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); c.roundRect(2, 2, w / 4 - 4, h / 12 - 4, 4); c.fill(); }); } },
  rubble: { name: 'Exposed Cotswold stone', m: 2, tint: true, rough: 1, bump: 1.6, size: 1024, price: 70, draw: (c, w, h, r) => stoneCourses(c, w, h, r) },
  panel: { name: 'Raised panel', m: .8, tint: true, rough: .5, draw: (c, w, h) => { fill(c, w, h, '#f6f6f6'); const p = w * .13, e = (o, a, b) => { c.lineWidth = w * .012; c.strokeStyle = a; c.beginPath(); c.moveTo(p + o, h - p - o); c.lineTo(p + o, p + o); c.lineTo(w - p - o, p + o); c.stroke(); c.strokeStyle = b; c.beginPath(); c.moveTo(w - p - o, p + o); c.lineTo(w - p - o, h - p - o); c.lineTo(p + o, h - p - o); c.stroke(); }; e(0, '#b9b9b9', '#fff'); e(w * .02, '#fff', '#c4c4c4'); e(w * .09, '#cfcfcf', '#fff'); } },
};
export function stoneCourses(c, w, h, r) { // coursed honey rubble, used inside and out
  fill(c, w, h, '#b9ae9a'); const hs = []; let t = 0; while (t < .985) { const q = Math.min(1 - t, .045 + r() * .045); hs.push([t, q]); t += q; if (1 - t < .04) { hs[hs.length - 1][1] += 1 - t; t = 1; } }
  for (const [y, q] of hs) { let x = 0; const off = r(); const parts = []; while (x < 1) { let l = .07 + r() * .14; if (1 - x - l < .06) l = 1 - x; parts.push([x, l]); x += l; }
    for (const [a, l] of parts) { const g = 188 + r() * 66 | 0, wm = r() * 14 | 0; wrap(c, w, h, ((a + off) % 1) * w, y * h, w * .3, c => { c.fillStyle = `rgb(${g},${g - wm * .5},${g - wm})`; c.beginPath(); c.roundRect(2, 2, l * w - 4, q * h - 4, 6); c.fill(); }); } }
  const im = c.getImageData(0, 0, w, h), d = im.data; for (let i = 0, p = 0; i < d.length; i += 4, p++) { const n = .78 + fbm((p % w) / w, Math.floor(p / w) / h, 20, 20, 4) * .4; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } c.putImageData(im, 0, 0);
}

/* ---------- rugs: drawn to the rug's own proportions ---------- */
const rug = (name, draw, more = {}) => ({ name, fit: true, rough: 1, size: 512, draw: (c, w, h, r, col) => { draw(c, w, h, r, col); weaveOver(c, w, h, .07); }, ...more });
function band(c, w, h, inset, wid, s) { c.fillStyle = s; c.fillRect(inset, inset, w - inset * 2, wid); c.fillRect(inset, h - inset - wid, w - inset * 2, wid); c.fillRect(inset, inset, wid, h - inset * 2); c.fillRect(w - inset - wid, inset, wid, h - inset * 2); }
Object.assign(T, {
  persian: rug('Persian garden', (c, w, h, r, col) => {
    const S = Math.min(w, h), cream = '#e9dcc0', dk = tone(col, -.17, 0), navy = '#2d3a4b', ros = '#b6705f', leafc = '#6f7b5a';
    fill(c, w, h, dk); band(c, w, h, S * .025, S * .02, cream); band(c, w, h, S * .06, S * .12, navy); band(c, w, h, S * .05, S * .012, ros); band(c, w, h, S * .185, S * .014, cream);
    c.fillStyle = col; c.fillRect(S * .2, S * .2, w - S * .4, h - S * .4);
    const b = S * .12, ring = (n, L, f) => { for (let i = 0; i < n; i++) f((i + .5) / n * L, i); };
    const mot = (x, y, i) => { bloom(c, x, y, S * .036, [i % 2 ? ros : cream, i % 2 ? cream : ros, navy], rng(i), 6); };
    const nx = Math.round(w / S * 9), ny = Math.round(h / S * 9); ring(nx, w - b * 2 + S * .1, (t, i) => { mot(b - S * .05 + t, b, i); mot(b - S * .05 + t, h - b, i); }); ring(ny, h - b * 2 + S * .1, (t, i) => { mot(b, b - S * .05 + t, i); mot(w - b, b - S * .05 + t, i); });
    c.save(); c.beginPath(); c.rect(S * .2, S * .2, w - S * .4, h - S * .4); c.clip(); c.translate(w / 2, h / 2);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.save(); c.scale(sx, sy); const q = rng(12); for (let i = 0; i < 26 * Math.max(w, h) / S; i++) { const x = q() * w * .34, y = q() * h * .34; if (i % 3) leaf(c, x, y, S * .05, q() * 6, i % 2 ? leafc : cream, .3); else bloom(c, x, y, S * .026, [ros, cream, navy], q, 5); } c.fillStyle = navy; c.beginPath(); c.ellipse(w / 2 - S * .2, h / 2 - S * .2, S * .2, S * .2, 0, 0, TAU); c.fill(); c.strokeStyle = cream; c.lineWidth = S * .01; c.stroke(); bloom(c, w / 2 - S * .28, h / 2 - S * .28, S * .05, [ros, cream, col], q, 7); c.restore(); }
    const med = (rx, ry, s, n) => { c.fillStyle = s; c.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, q = 1 + .09 * Math.cos(a * n); c.lineTo(Math.cos(a) * rx * q, Math.sin(a) * ry * q); } c.fill(); };
    const ax = w >= h ? 1.35 : 1, ay = w >= h ? 1 : 1.35; med(S * .235 * ax, S * .235 * ay, cream, 16); med(S * .22 * ax, S * .22 * ay, navy, 16); med(S * .15 * ax, S * .15 * ay, ros, 12); med(S * .1 * ax, S * .1 * ay, cream, 8); bloom(c, 0, 0, S * .075, [col, ros, cream], rng(2), 8); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; bloom(c, Math.cos(a) * S * .185 * ax, Math.sin(a) * S * .185 * ay, S * .02, [cream, ros, navy], rng(i), 5); } c.restore();
    c.globalAlpha = .1; for (let i = 0; i < 60; i++) { c.fillStyle = r() > .5 ? '#fff' : '#321'; c.fillRect(0, r() * h, w, r() * 5); } c.globalAlpha = 1;
  }),
  kilim: rug('Flat-weave kilim', (c, w, h, r, col) => { const cs = ['#ede2ca', '#b5654d', '#36454f', '#c89b52', tone(col, .15)]; fill(c, w, h, col); const n = Math.round(9 * h / w) | 1, bh = h / n; for (let j = 0; j < n; j++) { const a = cs[j % 5], b = cs[(j + 2) % 5]; if (j % 2) { c.fillStyle = a; c.fillRect(0, j * bh, w, bh); } const m = 8, s = w / m; for (let i = 0; i < m; i++) { c.save(); c.translate((i + .5) * s, (j + .5) * bh); c.fillStyle = b; c.beginPath(); const st = 5; for (let q = 0; q < 4; q++) for (let k = 0; k < st; k++) { const f = [[1, 1], [-1, 1], [-1, -1], [1, -1]][q], u = q % 2 ? 1 - k / st : k / st; c.fillRect(0, 0, f[0] * s * .46 * (1 - k / st), f[1] * bh * .44 * ((k + 1) / st)); } c.fillStyle = j % 2 ? col : a; c.fillRect(-s * .1, -bh * .1, s * .2, bh * .2); c.restore(); } } }),
  border: rug('Bordered wool', (c, w, h, r, col) => { const S = Math.min(w, h); fill(c, w, h, '#ebe3d2'); band(c, w, h, S * .06, S * .03, col); band(c, w, h, S * .115, S * .01, col); }),
  plain: rug('Plain loop', (c, w, h, r, col) => { fill(c, w, h, col); for (let y = 0; y < h; y += 5) { c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(0, y, w, 2); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, y + 2, w, 1.5); } }),
  rugstripe: rug('Deckchair stripe', (c, w, h, r, col) => { fill(c, w, h, '#efe8d8'); const n = Math.round(14 * h / Math.min(w, h)); for (let i = 0; i < n; i += 2) { c.fillStyle = i % 4 ? tone(col, .14) : col; c.fillRect(0, i * h / n, w, h / n); } }),
  ruggarden: rug('Needlepoint floral', (c, w, h, r, col) => { const S = Math.min(w, h), P = pal(col); fill(c, w, h, '#e7dcc4'); c.fillStyle = col; c.fillRect(S * .1, S * .1, w - S * .2, h - S * .2); const nx = Math.round((w - S * .2) / (S * .2)), ny = Math.round((h - S * .2) / (S * .2)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = S * .1 + (i + .5) * (w - S * .2) / nx, y = S * .1 + (j + .5) * (h - S * .2) / ny; for (let k = 0; k < 4; k++) leaf(c, x, y, S * .085, k * TAU / 4 + (i + j) % 2 * .78, P.leaf); bloom(c, x, y, S * .05, (i + j) % 2 ? P.flower : ['#f0e6d0', P.flower[1], P.flower[2]], rng(i * 9 + j), 7); } const m = Math.round(w / S * 18), k = Math.round(h / S * 18); c.fillStyle = col; for (let i = 0; i < m; i++) { c.beginPath(); c.arc((i + .5) * w / m, S * .05, S * .017, 0, TAU); c.arc((i + .5) * w / m, h - S * .05, S * .017, 0, TAU); c.fill(); } for (let i = 0; i < k; i++) { c.beginPath(); c.arc(S * .05, (i + .5) * h / k, S * .017, 0, TAU); c.arc(w - S * .05, (i + .5) * h / k, S * .017, 0, TAU); c.fill(); } }),
  braid: rug('Braided coil', (c, w, h, r, col) => { fill(c, w, h, col); const S = Math.max(w, h); for (let i = 0; i < 22; i++) { const a = 1 - i / 22; c.fillStyle = i % 5 === 2 ? tone(col, -.16) : i % 2 ? tone(col, .05) : tone(col, -.03); c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 * a, h / 2 * a, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(50,30,10,.35)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]); } }),
});

/* ---------- pictures ---------- */
const art = (name, draw) => ({ name, fit: true, rough: .8, size: 512, draw: (c, w, h, r, col) => { draw(c, w, h, r, col); c.globalAlpha = .05; for (let i = 0; i < 500; i++) { c.fillStyle = r() > .5 ? '#fff' : '#000'; c.fillRect(r() * w, r() * h, 4 + r() * 26, 1.2); } c.globalAlpha = 1; } });
const sky = (c, w, h, a, b, d = .6) => { const g = c.createLinearGradient(0, 0, 0, h * d); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const hills = (c, w, h, y, amp, s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) c.lineTo(x, y - (Math.sin(x / w * 4 + s) * .6 + Math.sin(x / w * 9 + s * 2) * .3) * amp); c.lineTo(w, h); c.fill(); };
const cloud = (c, x, y, s, a = .5) => { c.fillStyle = `rgba(255,250,240,${a})`; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(x + (i - 3) * s * .35, y - Math.sin(i / 6 * 3.14) * s * .3, s * .4, s * .2, 0, 0, TAU); c.fill(); } };
Object.assign(T, {
  landscape: art('Cotswold hills', (c, w, h, r, col) => { sky(c, w, h, '#8fa9b8', '#f1dfc0'); cloud(c, w * .3, h * .22, w * .22); cloud(c, w * .75, h * .15, w * .16); hills(c, w, h, h * .5, h * .06, 1, tone(col, .2, -.1)); hills(c, w, h, h * .6, h * .07, 3, tone(col, .1, -.05)); hills(c, w, h, h * .72, h * .06, 5, col); for (let i = 0; i < 26; i++) { const x = r() * w, y = h * (.6 + r() * .16), s = w * (.015 + r() * .02); c.fillStyle = tone(col, -.12 - r() * .1); c.beginPath(); c.ellipse(x, y, s, s * 1.2, 0, 0, TAU); c.fill(); } hills(c, w, h, h * .9, h * .04, 2, tone(col, -.08)); c.strokeStyle = 'rgba(240,220,175,.7)'; c.lineWidth = w * .03; c.beginPath(); c.moveTo(w * .4, h); c.quadraticCurveTo(w * .62, h * .84, w * .48, h * .72); c.stroke(); }),
  seascape: art('Cornish harbour', (c, w, h, r, col) => { sky(c, w, h, '#b9cad1', '#f2e4d0', .5); cloud(c, w * .65, h * .2, w * .25, .6); c.fillStyle = col; c.fillRect(0, h * .5, w, h); for (let i = 0; i < 160; i++) { const y = h * (.5 + r() * .5); c.fillStyle = `rgba(255,250,235,${r() * .3})`; c.fillRect(r() * w, y, w * .02 + r() * w * .1, 1 + (y / h - .5) * 5); } hills(c, w * .4, h * .52, h * .47, h * .05, 2, '#6f7467'); for (const [x, y, s] of [[.55, .62, .1], [.78, .56, .06], [.3, .75, .15]]) { c.fillStyle = '#f6efe0'; c.beginPath(); c.moveTo(x * w, (y - s * 1.5) * h); c.lineTo(x * w, y * h); c.lineTo((x + s * .6) * w, y * h); c.fill(); c.fillStyle = '#a5503e'; c.beginPath(); c.moveTo((x - .008) * w, (y - s * 1.3) * h); c.lineTo((x - .008) * w, y * h); c.lineTo((x - s * .45) * w, y * h); c.fill(); c.fillStyle = '#3b3430'; c.beginPath(); c.ellipse(x * w, (y + .012) * h, s * .6 * w, s * .16 * h, 0, 0, Math.PI); c.fill(); } }),
  botanical: art('Botanical study', (c, w, h, r, col) => { fill(c, w, h, '#f3ecd9'); c.strokeStyle = '#6b7a4e'; c.lineWidth = w * .012; c.beginPath(); c.moveTo(w * .5, h * .9); c.bezierCurveTo(w * .45, h * .6, w * .56, h * .4, w * .5, h * .15); c.stroke(); for (let i = 0; i < 5; i++) leaf(c, w * .5, h * (.86 - i * .055), w * (.3 - i * .035), i % 2 ? -.5 : 3.6, i % 2 ? '#6f8255' : '#879966', .3); for (let i = 0; i < 9; i++) { const y = h * (.55 - i * .048), s = w * (.1 - i * .0075), d = i % 2 ? 1 : -1; c.save(); c.translate(w * .5 + d * s * .5, y); c.rotate(-d * .5); c.fillStyle = tone(col, .02 * i); c.beginPath(); c.moveTo(-s * .3, -s * .6); c.quadraticCurveTo(-s * .5, s * .5, -s * .6, s * .8); c.lineTo(s * .6, s * .8); c.quadraticCurveTo(s * .5, s * .5, s * .3, -s * .6); c.fill(); c.fillStyle = tone(col, .25); c.beginPath(); c.ellipse(0, s * .75, s * .5, s * .22, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#8a7f68'; c.fillRect(w * .36, h * .945, w * .28, h * .006); }),
  abstract: art('Modern abstract', (c, w, h, r, col) => { fill(c, w, h, '#efe7d8'); const cs = [col, tone(col, .2), '#c98d5e', '#34403f', '#dcc9a5']; const b = (x, y, rx, ry, a, s) => { c.globalAlpha = .92; c.fillStyle = s; c.beginPath(); c.ellipse(x * w, y * h, rx * w, ry * h, a, 0, TAU); c.fill(); c.globalAlpha = 1; }; b(.35, .4, .25, .22, .4, cs[0]); b(.66, .6, .2, .27, -.3, cs[2]); b(.55, .25, .12, .1, 0, cs[3]); b(.28, .75, .15, .1, .6, cs[1]); c.strokeStyle = '#34403f'; c.lineWidth = w * .008; c.beginPath(); c.moveTo(w * .1, h * .88); c.bezierCurveTo(w * .5, h * .2, w * .6, h * 1.1, w * .9, h * .15); c.stroke(); }),
  stilllife: art('Still life', (c, w, h, r, col) => { fill(c, w, h, '#3b342c'); const g = c.createRadialGradient(w * .4, h * .35, 0, w * .4, h * .35, w * .8); g.addColorStop(0, '#75654f'); g.addColorStop(1, 'rgba(40,32,26,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#6a4b32'; c.fillRect(0, h * .75, w, h); c.fillStyle = '#dfe0d8'; c.beginPath(); c.moveTo(w * .4, h * .5); c.bezierCurveTo(w * .3, h * .7, w * .38, h * .82, w * .5, h * .82); c.bezierCurveTo(w * .62, h * .82, w * .7, h * .7, w * .6, h * .5); c.fill(); for (let i = 0; i < 16; i++) leaf(c, w * .5, h * .5, w * (.15 + r() * .15), -r() * 3.14, '#61704a'); for (let i = 0; i < 11; i++) { const a = -r() * 3.14, d = w * (.08 + r() * .2); bloom(c, w * .5 + Math.cos(a) * d, h * .46 + Math.sin(a) * d * h / w, w * (.055 + r() * .035), [col, tone(col, .16), '#f1dca4'], r, 7); } for (const [x, s] of [[.2, '#b9643c'], [.29, '#c89a45'], [.8, '#a24b38']]) { c.fillStyle = s; c.beginPath(); c.arc(w * x, h * .81, w * .055, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,240,210,.35)'; c.beginPath(); c.arc(w * (x - .015), h * .79, w * .016, 0, TAU); c.fill(); } }),
  hound: art('Portrait of a hound', (c, w, h, r, col) => { fill(c, w, h, tone(col, -.05)); const g = c.createRadialGradient(w * .4, h * .3, 0, w * .4, h * .4, w * .8); g.addColorStop(0, 'rgba(255,240,205,.35)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h); const E = (x, y, rx, ry, a, s) => { c.fillStyle = s; c.beginPath(); c.ellipse(x * w, y * h, rx * w, ry * h, a, 0, TAU); c.fill(); }; E(.5, 1.02, .34, .32, 0, '#7c4a28'); E(.5, .92, .16, .22, 0, '#efe4d0'); E(.5, .42, .19, .18, 0, '#8a5430'); E(.31, .48, .075, .17, .2, '#5d3419'); E(.69, .48, .075, .17, -.2, '#5d3419'); E(.5, .4, .05, .16, 0, '#f0e6d4'); E(.5, .55, .12, .1, 0, '#f0e6d4'); E(.5, .52, .045, .028, 0, '#26201d'); E(.42, .4, .022, .018, 0, '#231a14'); E(.58, .4, .022, .018, 0, '#231a14'); E(.426, .395, .006, .006, 0, '#fff'); E(.586, .395, .006, .006, 0, '#fff'); c.fillStyle = '#a34235'; c.fillRect(w * .36, h * .68, w * .28, h * .035); E(.5, .73, .025, .022, 0, '#d1a64e'); }),
});
