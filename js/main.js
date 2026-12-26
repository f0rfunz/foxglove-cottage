// Screens, panels, input. Everything the player touches starts here.
import { World } from './world.js';
import { Plan, drawRoom } from './plan.js';
import { Fly } from './fly.js';
import { Store } from './store.js';
import { ITEMS, CATS } from './catalog-decor.js';
import { ROOMS, ORDER, UNIT, units } from './rooms.js';
import { FAM, FLOORS, WALLS, COLS, swatch, colourName, material } from './materials.js';
import { T } from './textures.js';
import { thumb } from './models.js';
import { make, place, findSpot, rotate, riders, problem, floorUse, wallArea, fromLocal, sizeOf } from './placement.js';
import { generate } from './presets.js';
import { el, gbp, deg, lerp, clamp, smooth } from './util.js';
import * as THREE from 'three';

const $ = s => document.querySelector(s), app = $('#app'), planCv = $('#plan'), gl = $('#gl');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IC = { back: 'M15 5l-7 7 7 7', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', rl: 'M4 5v5h5M4.6 10A8 8 0 1112 20', rr: 'M20 5v5h-5M19.4 10A8 8 0 1012 20', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2', moon: 'M20 14A8 8 0 1110 4a6.5 6.5 0 0010 10z', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', dice: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', tick: 'M5 12.5l4.5 4.5L19 7', fly: 'M3 12l18-8-7 17-3-7z', pause: 'M8 5v14M16 5v14', play: 'M7 4l13 8-13 8z', chev: 'M9 5l7 7-7 7', list: 'M5 6h14M5 12h14M5 18h9' };
const icon = n => el('span', { class: 'ic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[n]}"/></svg>` });
const btn = (label, fn, o = {}) => el('button', { type: 'button', class: o.class || 'btn', onclick: fn, title: o.title, 'aria-label': o.aria || (o.icon && !label ? o.title : null), 'aria-pressed': o.pressed, disabled: o.disabled }, o.icon && icon(o.icon), label && el('span', {}, label));
const fmtU = v => String(v).replace(/\.0$/, '');

let world, plan, fly, store, S = { screen: 'title', room: null, view: '2d', sel: null, cat: 'Seating', q: '', slot: 0, tab: 'items', surf: 'floor', all: false, sheet: null };
const stNow = () => store.rooms[S.room];

/* ---------- boot ---------- */
async function boot() {
  store = new Store();
  try { await document.fonts.load('40px "Libre Caslon Display"'); } catch { /* fallback serif is fine */ }
  await new Promise(r => setTimeout(r, 30));
  try { world = new World(gl); } catch (e) { console.error(e); $('#veil').innerHTML = '<p>Foxglove Cottage</p><span>This browser could not start 3D graphics. Please turn on WebGL or try another browser.</span>'; return; }
  world.store = store; plan = new Plan(planCv); fly = new Fly(world); plan.resize(); addEventListener('resize', () => { plan.resize(); insets(); if (S.screen === 'room' && S.view === '3d' && !world.inside) world.orbitTo(world.az, .95, 0); if (S.screen === 'house' || S.screen === 'title') outTo(oc.name, 0); });
  for (const id of ORDER) world.sync(store.rooms[id], true); dressHall(); world.show('house'); store.cbs.add(id => { world.sync(store.rooms[id]); plan.dirty = 3; if (S.screen === 'room') refresh(); });
  let lastT = performance.now(); const loop = t => { const dt = Math.min((t - lastT) / 1000, .1); lastT = t; if (S.screen === 'room' && S.view === '2d') plan.frame(dt, S.sel, S.bad, S.hover); else world.frame(); toolbarPos(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  world.ticks.add(outsideCam); title(); setTimeout(() => $('#veil').classList.add('gone'), 350);
}
function dressHall() { // the hall is ours to furnish
  const H = world.house.hall, R = { W: 3, D: 10.2, H: 5.7, open: [] }; import('./models.js').then(({ build }) => { const put = (id, x, y, z, r, tw = {}) => { const s = Object.values(ITEMS[id].slots).map(([, t, c], i) => ({ t, c, ...(tw[i] || {}) })), g = build(id, s); g.position.set(x, y, z); g.rotation.y = deg(r); H.g.add(g); }; put('console', -1.3, 0, .1, 90); put('mirrorround', -1.45, 1.25, .1, 90); put('foxgloves', -1.3, .8, -.25, 90); put('tablelamp', -1.3, .8, .5, 90); put('umbrella', 1.25, 0, 4.7, 0); put('grandfather', 1.32, 0, -4.6, 270); put('runner', -.45, .004, .6, 90, [{ t: 'persian', c: '#7b2f37' }]); put('paintmed', -1.45, 1.35, 2.2, 90); put('printsmall', -1.45, 1.4, -1.3, 90); put('lantern', -.4, 3.1 - .3, 4, 0); put('paintlarge', -1.45, 4.3, -1.5, 90); put('lantern', .5, 5.7, 0, 0); put('sidetable', -1.2, 3.1, -4.7, 0); put('peonies', -1.2, 3.695, -4.7, 0); world.shadow(); }); }

/* ---------- outside: arrival and the house map ---------- */
const POSE = { far: [[8, 9, 66], [0, 5.5, 0], 34], title: [[0, 3.1, 35], [0, 1.9, 0], 38], map: [[-8.5, 4.6, 24], [.2, 3, 0], 42] };
const oc = { from: null, to: null, t: 1, ms: 1, p: null, l: null, f: 40, age: 0 };
function poseFor(n) { let [p, l, f] = POSE[n]; const a = innerWidth / innerHeight; if (a < 1.35) { const k = Math.min(2.1, 1.35 / a) * .92; p = p.map((v, i) => l[i] + (v - l[i]) * k); p[1] = Math.max(p[1], 2.4); } return { p, l, f }; }
function outTo(n, ms) { const g = poseFor(n); oc.name = n; if (!oc.p || !ms || calm) { oc.p = g.p; oc.l = g.l; oc.f = g.f; oc.t = 1; oc.from = null; } oc.from = { p: [...oc.p], l: [...oc.l], f: oc.f }; oc.to = g; oc.t = calm || !ms ? 1 : 0; oc.ms = ms || 1; }
function outsideCam(dt) {
  if (world.mode !== 'house' || S.screen === 'fly' || !oc.to) return; oc.age += dt; oc.t = Math.min(1, oc.t + dt * 1000 / oc.ms); const x = oc.t, k = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; oc.p = oc.from.p.map((v, i) => lerp(v, oc.to.p[i], k)); oc.l = oc.from.l.map((v, i) => lerp(v, oc.to.l[i], k)); oc.f = lerp(oc.from.f, oc.to.f, k);
  const d = calm ? 0 : Math.sin(oc.age * .12), c = world.cam; c.position.set(oc.p[0] + d * 1.1, oc.p[1] + Math.sin(oc.age * .17) * (calm ? 0 : .12), oc.p[2]); c.lookAt(...oc.l); if (Math.abs(c.fov - oc.f) > .01) { c.fov = oc.f; c.updateProjectionMatrix(); } world.dirty = 2;
}
function screen(name, ...kids) { S.screen = name; document.body.dataset.screen = name; app.replaceChildren(...kids); }
function title() {
  outTo('far', 0); outTo('title', 9000); const started = ORDER.some(id => store.rooms[id].items.length);
  screen('title', el('div', { class: 'titlecard' }, el('h1', {}, 'Foxglove Cottage'), el('p', {}, 'Seven empty rooms in the English countryside. Make each one yours.'), el('div', { class: 'row' }, btn(started ? 'Carry on decorating' : 'Come inside', () => house(), { class: 'btn big primary' }), started && btn('Fly through', () => flyStart(), { class: 'btn big glass', icon: 'fly' }))));
}
function pips(id) { const n = store.score(id), b = ROOMS[id].brief.length; return el('span', { class: 'pips', role: 'img', 'aria-label': `${n} of ${b} touches complete` }, ...Array.from({ length: b }, (_, i) => el('i', { class: i < n ? 'on' : '' }))); }
function house() {
  exitRoom(); outTo('map', S.screen === 'title' ? 3800 : 0); const done = ORDER.filter(id => store.score(id) === ROOMS[id].brief.length).length;
  const cards = ORDER.map(id => { const st = store.rooms[id], cv = el('canvas', { width: 380, height: 300, 'aria-hidden': 'true' }), R = ROOMS[id]; setTimeout(() => { const c = cv.getContext('2d'); drawRoom(c, st, Math.min(330 / (R.W + .4), 270 / (R.D + .4)), 190, 150, { mini: true }); }, 40 + ORDER.indexOf(id) * 60); return el('button', { type: 'button', class: 'roomcard', onclick: () => enter(id) }, cv, el('span', { class: 'rc-name' }, R.name), el('span', { class: 'rc-meta' }, pips(id), el('span', {}, st.items.length ? gbp(store.cost(id)) : 'Empty'))); });
  screen('house', el('header', { class: 'mapbar' }, el('div', {}, el('h1', {}, 'Foxglove Cottage'), el('p', {}, done === 7 ? 'Every room is finished. Take the tour.' : 'Choose a room to decorate, in any order.')), el('div', { class: 'maptotals' }, el('div', { class: 'stat' }, el('b', {}, `${done} of 7`), el('span', {}, 'rooms finished')), el('div', { class: 'stat' }, el('b', {}, gbp(store.total())), el('span', {}, 'spent so far')), btn('Fly through the house', () => flyStart(), { class: 'btn primary', icon: 'fly' }))), el('nav', { class: 'rooms', 'aria-label': 'Rooms' }, ...cards));
}

/* ---------- into a room ---------- */
async function fade(fn) { const v = $('#veil'); v.classList.add('quiet'); v.classList.remove('gone'); await new Promise(r => setTimeout(r, calm ? 0 : 420)); fn(); await new Promise(r => setTimeout(r, 60)); v.classList.add('gone'); }
function enter(id, view = '2d') { fade(() => { const st = store.rooms[id]; S.room = id; S.sel = null; S.bad = null; S.eve = false; S.inside = false; S.sheet = null; if (!FITS(S.cat, id)) S.cat = 'Seating'; S.cat = { kitchen: 'Kitchen', bathroom: 'Bathroom', bedroom: 'Beds', sunroom: 'Seating' }[id] || 'Seating'; S.tab = 'items'; plan.open(st); world.show('room', id); editor(); setView(view, true); st.seen = true; store.save(); }); }
function exitRoom() { if (world.mode !== 'house') { world.show('house'); planCv.hidden = true; } S.room = null; S.sel = null; }
const wide = () => innerWidth > 900;
function insets() { if (S.screen !== 'room') return; const v = wide() ? [344, 316, 76, 24] : [0, 0, 112, S.sheet ? innerHeight * .5 : 84]; plan.ins = v; plan.fit(); world.setInsets(...v); }
function setView(v, first) { S.view = v; S.hover = null; planCv.hidden = v !== '2d'; insets(); if (v === '3d') { world.sync(stNow(), true); world.select(stNow(), S.sel, S.bad); world.enterRoom3D(!calm); if (!first) sayOnce('3d', 'Drag a piece to move it. Drag the background to look around.'); } else { S.inside = false; world.ctl.enabled = false; plan.dirty = 3; } topbar(); viewtools(); }

let E = {};
function editor() {
  E = { top: el('header', { class: 'topbar' }), left: el('aside', { class: 'panel left', 'aria-label': 'Inventory' }), right: el('aside', { class: 'panel right', 'aria-label': 'Details' }), tools: el('div', { class: 'viewtools' }), float: el('div', { class: 'float', role: 'toolbar', 'aria-label': 'Selected piece', hidden: true }), dock: el('nav', { class: 'dock' }), toast: el('div', { class: 'toast', role: 'status' }) };
  screen('room', E.top, E.left, E.right, E.tools, E.float, E.dock, E.toast); topbar(); inventory(); right(); viewtools(); dock(); floatbar();
}
function topbar() {
  if (!E.top) return; const id = S.room, i = ORDER.indexOf(id), [u, r] = store.can(id);
  E.top.replaceChildren(btn('', () => fade(house), { class: 'btn icon', icon: 'back', title: 'Back to the house' }), el('div', { class: 'where' }, el('h1', {}, ROOMS[id].name), el('p', { class: 'spend' }, el('b', {}, gbp(store.cost(id))), ` of ${gbp(store.total())} for the house`)),
    el('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, btn('Grid plan', () => S.view !== '2d' && setView('2d'), { class: 'segb', pressed: String(S.view === '2d') }), btn('3D room', () => S.view !== '3d' && setView('3d'), { class: 'segb', pressed: String(S.view === '3d') })),
    el('div', { class: 'acts' }, btn('', () => step(true), { class: 'btn icon', icon: 'undo', title: 'Undo', disabled: !u }), btn('', () => step(false), { class: 'btn icon', icon: 'redo', title: 'Redo', disabled: !r }), btn('Random generate', randomise, { class: 'btn gen', icon: 'dice', title: 'Fill the room with a tasteful set of pieces' }), btn('Next room', () => enter(ORDER[(i + 1) % 7]), { class: 'btn next', icon: 'chev' })));
}
function step(back) { if (store.step(S.room, back)) { S.sel = S.sel && stNow().items.find(i => i.uid === S.sel.uid) || null; judge(); refresh(true); } }
function randomise() { const st = stNow(); store.before(S.room); const g = generate(S.room, st.scheme); st.items = g.items; st.fin = g.fin; st.scheme = g.scheme; select(null); store.after(S.room); say(`Dressed in ${g.scheme}. Try again for another look, or undo.`); }
function viewtools() {
  if (!E.tools) return; if (S.view === '2d') { E.tools.replaceChildren(el('span', { class: 'key' }, '1 square = 1 space unit = 50 cm')); return; }
  E.tools.replaceChildren(btn('', () => world.turn(-1), { class: 'btn icon', icon: 'rl', title: 'Turn the room left', disabled: world.inside }), btn('', () => world.turn(1), { class: 'btn icon', icon: 'rr', title: 'Turn the room right', disabled: world.inside }), btn(world.inside ? 'Step outside' : 'Step inside', () => { world.stepInside(!world.inside); if (world.inside) sayOnce('in', 'You are standing in the doorway. Drag to look around.'); viewtools(); }, { icon: 'eye', pressed: String(world.inside) }), btn(world.eveT ? 'Daylight' : 'Lamplight', () => { world.eveT = world.eveT ? 0 : 1; world.dirty = 3; viewtools(); }, { icon: world.eveT ? 'sun' : 'moon', pressed: String(!!world.eveT) }));
}
function dock() { E.dock.replaceChildren(...[['left', 'Furnish', 'plus'], ['right', 'Details', 'list']].map(([k, n, ic]) => btn(n, () => { S.sheet = S.sheet === k ? null : k; sheet(); }, { class: 'btn', icon: ic, pressed: String(S.sheet === k) })), btn('Generate', randomise, { class: 'btn', icon: 'dice' })); }
function sheet() { if (S.view === '3d' && !world.inside) setTimeout(() => S.screen === 'room' && world.orbitTo(world.az, .95, 400), 0); E.left.classList.toggle('up', S.sheet === 'left'); E.right.classList.toggle('up', S.sheet === 'right'); dock(); insets(); }

/* ---------- inventory ---------- */
const FITS = (c, id) => Object.values(ITEMS).some(d => d.cat === c && okRoom(d, id)), okRoom = (d, id) => d.rooms.includes('*') || d.rooms.includes(ROOMS[id].code);
const later = []; let pumping = false;
const watch = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !e.target.dataset.done) { e.target.dataset.done = 1; later.push(e.target); pump(); } }, { rootMargin: '250px' });
function pump() { if (pumping) return; pumping = true; const go = () => { const t0 = performance.now(); while (later.length && performance.now() - t0 < 10) { const cv = later.shift(); if (!cv.isConnected) { delete cv.dataset.done; continue; } const D = ITEMS[cv.dataset.id]; cv.getContext('2d').drawImage(thumb(D.id, Object.values(D.slots).map(([, t, c]) => ({ t, c }))), 0, 0); cv.classList.add('in'); } if (later.length) requestAnimationFrame(go); else pumping = false; }; requestAnimationFrame(go); }
function inventory() {
  const L = E.left, tabs = el('div', { class: 'tabs', role: 'tablist' }, ...[['items', 'Furnish'], ['fin', 'Walls & floors']].map(([k, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(S.tab === k), onclick: () => { S.tab = k; inventory(); } }, n)));
  if (S.tab === 'fin') { L.replaceChildren(tabs, finishes()); return; }
  const cats = CATS.filter(c => S.all || FITS(c, S.room)); if (!cats.includes(S.cat)) S.cat = cats[0]; const grid = el('div', { class: 'grid' }), search = el('input', { type: 'search', id: 'search', placeholder: 'Search the shop', value: S.q, 'aria-label': 'Search the shop', oninput: e => { S.q = e.target.value; fill(); } });
  const catbar = el('div', { class: 'cats' }, ...cats.map(c => el('button', { type: 'button', 'aria-pressed': String(!S.q && c === S.cat), onclick: () => { S.cat = c; S.q = ''; inventory(); } }, c)));
  const fill = () => { const q = S.q.trim().toLowerCase(), list = Object.values(ITEMS).filter(d => d.name && (q ? (d.name + d.cat).toLowerCase().includes(q) : d.cat === S.cat) && (S.all || q || okRoom(d, S.room))); grid.replaceChildren(...list.map(d => { const cv = el('canvas', { width: 176, height: 176, 'data-id': d.id, 'aria-hidden': 'true' }); watch.observe(cv); const [w, dp] = d.size; return el('button', { type: 'button', class: 'item', 'data-add': d.id, onclick: () => add(d.id) }, cv, el('span', { class: 'nm' }, d.name), el('span', { class: 'mt' }, el('span', {}, d.place === 'window' ? 'Fits any window' : `${fmtU(units(w))} × ${fmtU(units(dp))} units`), el('b', {}, gbp(d.price)))); })); if (!list.length) grid.append(el('p', { class: 'none' }, 'Nothing by that name. Try “chair”, “lamp” or “rug”.')); };
  L.replaceChildren(tabs, search, catbar, grid, el('label', { class: 'allbox' }, el('input', { type: 'checkbox', id: 'allrooms', checked: S.all, onchange: e => { S.all = e.target.checked; inventory(); } }), 'Show pieces for every room')); fill();
}
const swrow = (list, cur, fn) => el('div', { class: 'swatches' }, ...list.map(([n, h]) => el('button', { type: 'button', class: 'sw', style: `--c:${h}`, title: n, 'aria-label': n, 'aria-pressed': String(h === cur), onclick: () => fn(h) })), el('label', { class: 'sw custom', title: 'Mix your own colour' }, el('input', { type: 'color', value: cur, 'aria-label': 'Mix your own colour', onchange: e => fn(e.target.value) })));
const texrow = (list, cur, col, fn, extra) => el('div', { class: 'texs' }, ...list.map(t => { const c = swatch(t, col, 96), q = el('canvas', { width: 96, height: 96 }); q.getContext('2d').drawImage(c, 0, 0); return el('button', { type: 'button', class: 'tx', 'aria-pressed': String(t === cur), onclick: () => fn(t) }, q, el('span', {}, T[t].name), extra && el('small', {}, extra(t))); }));
function finishes() {
  const st = stNow(), f = st.fin, R = ROOMS[S.room], set = fn => { const y = E.left.querySelector('.scroll')?.scrollTop; store.before(S.room); fn(); store.after(S.room); inventory(); const s = E.left.querySelector('.scroll'); if (s) s.scrollTop = y; };
  const sub = el('div', { class: 'cats' }, ...[['floor', 'Floor & carpet'], ['wall', 'Walls'], ['lower', 'Panelling'], ...(R.glazed ? [] : [['ceil', 'Ceiling']])].map(([k, n]) => el('button', { type: 'button', 'aria-pressed': String(S.surf === k), onclick: () => { S.surf = k; inventory(); } }, n))), body = el('div', { class: 'scroll' });
  if (S.surf === 'ceil' && R.glazed) S.surf = 'wall'; const area = R.W * R.D;
  if (S.surf === 'floor') { const hard = FLOORS.filter(t => !T[t].carpet), soft = FLOORS.filter(t => T[t].carpet), pr = t => gbp(T[t].price * area), go = t => set(() => { f.floor.t = t; }); body.append(el('h3', {}, 'Colour'), swrow(COLS.FLOOR, f.floor.c, h => set(() => { f.floor.c = h; })), el('h3', {}, 'Fitted carpets'), texrow(soft, f.floor.t, f.floor.c, go, pr), el('h3', {}, 'Boards, stone and tile'), texrow(hard, f.floor.t, f.floor.c, go, pr)); }
  if (S.surf === 'wall') body.append(el('h3', {}, 'Colour'), swrow(COLS.PAINT, f.wall.c, h => set(() => { f.wall.c = h; })), el('h3', {}, 'Paint, paper and tile'), texrow(WALLS, f.wall.t, f.wall.c, t => set(() => { f.wall.t = t; }), t => gbp(T[t].price * wallArea(R))));
  if (S.surf === 'lower') body.append(el('h3', {}, 'Lower wall'), el('div', { class: 'opts' }, ...[['none', 'Plain wall'], ['panel', 'Raised panels'], ['tongue', 'Tongue & groove']].map(([k, n]) => btn(n, () => set(() => { f.lower.t = k; }), { pressed: String(f.lower.t === k) }))), f.lower.t !== 'none' && el('h3', {}, 'Colour'), f.lower.t !== 'none' ? swrow(COLS.PAINT, f.lower.c, h => set(() => { f.lower.c = h; })) : el('p', { class: 'none' }, 'Panelling to dado height costs ' + gbp(2 * (R.W + R.D) * 42) + ' for this room.'));
  if (S.surf === 'ceil') body.append(el('h3', {}, 'Ceiling'), el('div', { class: 'opts' }, btn('Plain plaster', () => set(() => { f.beams = false; }), { pressed: String(!f.beams) }), btn('Oak beams', () => set(() => { f.beams = true; }), { pressed: String(!!f.beams) })), el('p', { class: 'none' }, 'Beams cost £1,100. Step inside the 3D room to see them.'));
  const w = el('div', { class: 'finwrap' }, sub, body); return w;
}

/* ---------- details: brief, bill, inspector ---------- */
function right() {
  const st = stNow(), it = S.sel; if (it) return inspector(it); const br = store.brief(S.room), n = br.filter(b => b.ok).length, [a, b] = floorUse(st), lines = store.lines(S.room);
  E.right.replaceChildren(el('div', { class: 'scroll' }, el('h2', {}, n === br.length ? 'Beautifully done' : 'The brief'), el('p', { class: 'lead' }, ROOMS[S.room].blurb), el('ul', { class: 'brief' }, ...br.map(b => el('li', { class: b.ok ? 'ok' : '' }, icon('tick'), el('span', {}, el('b', {}, b.n), b.d)))), el('div', { class: 'space' }, el('span', {}, 'Floor space used'), el('b', {}, `${Math.round(a)} of ${b} square units`), el('i', { style: `--p:${Math.min(100, a / b * 100)}%` })),
    el('h2', {}, 'The bill'), lines.length ? el('table', {}, el('tbody', {}, ...lines.map(l => el('tr', {}, el('td', {}, l.n, l.c > 1 && el('em', {}, ' × ' + l.c)), el('td', {}, gbp(l.p))))), el('tfoot', {}, el('tr', {}, el('td', {}, 'Room total'), el('td', {}, gbp(store.cost(S.room)))))) : el('p', { class: 'none' }, 'Nothing bought yet. Pick a piece from the shop, or let Random generate start you off.'), st.items.length > 0 && btn('Empty this room', () => { store.before(S.room); st.items = []; st.fin = JSON.parse(JSON.stringify(ROOMS[S.room].base)); store.after(S.room); say('The room is empty again. Undo brings it all back.'); }, { class: 'btn quiet', icon: 'bin' })));
}
function inspector(it) {
  const D = ITEMS[it.id], names = Object.keys(D.slots), i = Math.min(S.slot, names.length - 1), fam = FAM[D.slots[names[i]][0]], s = it.s[i], [w, d, h] = sizeOf(ROOMS[S.room], it), set = fn => { const y = E.right.querySelector('.scroll')?.scrollTop; store.before(S.room); fn(); store.after(S.room); const q = E.right.querySelector('.scroll'); if (q) q.scrollTop = y; }; const same = stNow().items.filter(q => q.id === it.id && q !== it);
  E.right.replaceChildren(el('div', { class: 'scroll' }, el('div', { class: 'insh' }, el('h2', {}, D.name), btn('', () => select(null), { class: 'btn icon', icon: 'close', title: 'Close details' })), el('p', { class: 'lead' }, el('b', {}, gbp(D.price)), `  ${fmtU(units(w))} × ${fmtU(units(d))} units, ${fmtU(units(h))} high`), S.bad && el('p', { class: 'warn' }, S.bad),
    names.length > 1 && el('div', { class: 'cats' }, ...names.map((n, k) => el('button', { type: 'button', 'aria-pressed': String(k === i), onclick: () => { S.slot = k; right(); } }, n))),
    el('h3', {}, 'Colour', el('span', {}, colourName(s.c))), swrow(fam.cols, s.c, c => set(() => { s.c = c; })), el('h3', {}, names.length > 1 ? fam.label : fam.label + ' and texture'), texrow(fam.tex, s.t, s.c, t => set(() => { s.t = t; })),
    D.place === 'mount' && el('label', { class: 'range' }, el('span', {}, 'Hanging height'), el('input', { type: 'range', id: 'hang', min: 0, max: ROOMS[S.room].H - h - .02, step: .05, value: it.y, onpointerdown: () => store.before(S.room), oninput: e => { it.y = +e.target.value; world.sync(stNow()); world.dirty = 3; }, onchange: () => store.after(S.room) })),
    el('div', { class: 'opts' }, same.length > 0 && btn(D.place === 'window' ? 'Match every window' : 'Match all of these', () => { set(() => same.forEach(q => { q.s = JSON.parse(JSON.stringify(it.s)); })); say('Matched.'); }, { icon: 'copy' }), D.place === 'window' && same.length + 1 < ROOMS[S.room].windows.length && btn('Hang at every window', () => { set(() => { while (stNow().items.filter(q => q.id === it.id).length < ROOMS[S.room].windows.length) { const n = make(it.id, { s: JSON.parse(JSON.stringify(it.s)) }), b = stNow().items.length; findSpot(S.room, stNow().items, n); if (stNow().items.some(q => q.id === it.id && q.win === n.win)) break; stNow().items.push(n); } }); }, { icon: 'plus' }))));
}
function floatbar() { const D = S.sel && ITEMS[S.sel.id], turn = D && !['mount', 'window'].includes(D.place); E.float.replaceChildren(...(turn ? [btn('', () => spin(45), { class: 'btn icon', icon: 'rl', title: D.place === 'wall' ? 'Move to the next wall' : 'Rotate 45° left' }), btn('', () => spin(-45), { class: 'btn icon', icon: 'rr', title: D.place === 'wall' ? 'Move to the next wall' : 'Rotate 45° right' })] : []), btn('', dup, { class: 'btn icon', icon: 'copy', title: 'Duplicate' }), btn('', del, { class: 'btn icon', icon: 'bin', title: 'Remove' })); }
function toolbarPos() { const f = E.float; if (!f || S.screen !== 'room') return; const it = S.sel; let p = null; if (it && !drag?.moved) { if (S.view === '3d') p = world.tw ? null : world.screenOf(it); else { const [w, d] = sizeOf(ROOMS[S.room], it), [x, y] = plan.screen(it.x, it.z), a = deg(it.rot); p = [x, y - (Math.abs(w * Math.sin(a)) + Math.abs(d * Math.cos(a))) / 2 * plan.s, true]; } } f.hidden = !p || !p[2]; if (f.hidden) return; const w = f.offsetWidth, l = wide() ? 352 : 8, r = wide() ? 324 : 8; f.style.transform = `translate(${clamp(p[0] - w / 2, l, innerWidth - w - r)}px,${clamp(p[1] - 62, wide() ? 80 : 116, innerHeight - (S.sheet && !wide() ? innerHeight * .5 : 80) - 56)}px)`; }

/* ---------- actions on pieces ---------- */
function judge() { S.bad = S.sel ? problem(S.room, stNow().items, S.sel) : null; world.select(stNow(), S.sel, S.bad); plan.dirty = 2; }
function select(it) { if (S.sel !== it) S.slot = 0; S.sel = it; judge(); right(); floatbar(); }
let wasDone = {};
function refresh(all) { topbar(); right(); judge(); if (all) { floatbar(); if (S.tab === 'fin') inventory(); } const id = S.room, full = store.score(id) === ROOMS[id].brief.length, st = stNow(); if (full && !st.done) { st.done = true; store.save(); if (!S.genning) setTimeout(() => S.room === id && party(id), 700); } else if (!full) st.done = false; }
function party(id) { const left = ORDER.filter(k => store.score(k) < ROOMS[k].brief.length); say(left.length ? `${ROOMS[id].name} finished. ${left.length} room${left.length > 1 ? 's' : ''} to go.` : 'The whole cottage is finished.', left.length ? ['Next: ' + ROOMS[left[0]].name, () => enter(left[0])] : ['Fly through the house', flyStart], true); }
const reveal = it => { if (S.view === '3d' && !world.tw) world.face(it.wall); }; // turn the room if the piece landed on a hidden wall
function add(id) {
  const D = ITEMS[id], items = stNow().items; if (D.place === 'window') { const taken = items.filter(q => ITEMS[q.id].place === 'window' && ITEMS[q.id].layer === D.layer); if (taken.length >= ROOMS[S.room].windows.length) { store.before(S.room); const gone = taken[0]; stNow().items = items.filter(q => q !== gone); const it = make(id); findSpot(S.room, stNow().items, it); stNow().items.push(it); S.sel = it; store.after(S.room); select(it); reveal(it); return; } }
  store.before(S.room); const it = make(id); findSpot(S.room, items, it); items.push(it); S.sel = it; S.slot = 0; store.after(S.room); select(it); reveal(it); if (!wide()) { S.sheet = null; sheet(); } sayOnce('add', S.view === '2d' ? 'Drag to move. Use the arrows above a piece to turn it 45°.' : 'Drag to move. Colours and textures are on the right.');
}
function spin(by) { if (!S.sel) return; store.before(S.room); rotate(S.room, stNow().items, S.sel, by); store.after(S.room); }
function dup() { if (!S.sel) return; store.before(S.room); const n = make(S.sel.id, { s: JSON.parse(JSON.stringify(S.sel.s)), rot: S.sel.rot, y: S.sel.y }); findSpot(S.room, stNow().items, n); stNow().items.push(n); store.after(S.room); select(n); reveal(n); }
function del() { if (!S.sel) return; const st = stNow(), it = S.sel; store.before(S.room); const rs = riders(st.items, it); st.items = st.items.filter(q => q !== it); for (const r of rs) place(S.room, st.items, r, r.x, r.z); S.sel = null; store.after(S.room); select(null); }
let toastT; function say(msg, act, long) { const t = E.toast; if (!t) return; t.replaceChildren(el('span', {}, msg), act ? btn(act[0], () => { t.classList.remove('on'); act[1](); }, { class: 'btn primary' }) : ''); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), long ? 9000 : 4200); }
const said = new Set(); function sayOnce(k, m) { if (said.has(k)) return; said.add(k); say(m); }

/* ---------- pointer: one set of rules for plan and 3D ---------- */
let drag = null; const pts = new Set();
function hit(x, y) { return S.view === '2d' ? plan.pick(x, y) : world.pick(x, y)?.it; }
function down(e) {
  if (S.screen !== 'room' || world.tw) return; pts.add(e.pointerId); if (pts.size > 1) { if (drag) endDrag(); return; } if (e.button) return; let it, h = 0; if (S.view === '2d') it = plan.pick(e.clientX, e.clientY); else { const p = world.pick(e.clientX, e.clientY); if (p) { it = p.it; h = p.point.y - ROOMS[S.room].y; } }
  if (it && ITEMS[it.id].place === 'rug' && S.sel !== it && S.view === '3d') { S.maybe = { it, x: e.clientX, y: e.clientY }; return; } // a tap picks up a rug, a drag looks around
  if (!it) { S.maybe = { it: null, x: e.clientX, y: e.clientY }; return; }
  e.stopImmediatePropagation(); e.target.setPointerCapture?.(e.pointerId); if (S.sel !== it) select(it); const D = ITEMS[it.id], items = stNow().items, rs = riders(items, it), a = deg(it.rot); drag = { it, id: e.pointerId, x: e.clientX, y: e.clientY, h, moved: false, start: JSON.stringify([it, ...rs].map(q => [q.x, q.z, q.rot])), rs: rs.map(r => { const dx = r.x - it.x, dz = r.z - it.z; return { r, u: dx * Math.cos(a) - dz * Math.sin(a), v: dx * Math.sin(a) + dz * Math.cos(a), dr: r.rot - it.rot }; }) }; world.ctl.enabled = false;
  const g = where(e.clientX, e.clientY, D); drag.ox = g ? it.x - g.x : 0; drag.oz = g ? it.z - g.z : 0; drag.oy = g && g.y != null ? it.y - g.y : 0; if (D.place === 'surface' && S.view === '3d') { const q = world.onPlane(e.clientX, e.clientY, it.y); if (q) { drag.ox = it.x - q[0]; drag.oz = it.z - q[1]; } }
}
function where(x, y, D) { if (S.view === '2d') { const [a, b] = plan.room(x, y); return { x: a, z: b }; } if (D.place === 'mount' || D.place === 'window') { const w = world.onWalls(x, y); return w && { x: w.x, z: w.z, y: w.y, wall: w.w }; } const p = world.onPlane(x, y, clamp(drag?.h || 0, 0, 2.7)); return p && { x: p[0], z: p[1] }; }
function move(e) {
  if (S.screen !== 'room') return; if (!drag) { if (S.view === '2d' && e.pointerType === 'mouse') { const it = plan.pick(e.clientX, e.clientY); if (it !== S.hover) { S.hover = it; plan.dirty = 2; planCv.style.cursor = it ? 'grab' : ''; } } else if (S.view === '3d' && e.pointerType === 'mouse' && !e.buttons && !world.tw) { const n = performance.now(); if (n - (S.ht || 0) > 60) { S.ht = n; gl.style.cursor = world.pick(e.clientX, e.clientY) ? 'grab' : ''; } } return; } if (e.pointerId !== drag.id) return;
  if (!drag.moved) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return; drag.moved = true; store.before(S.room); e.target.style.cursor = 'grabbing'; }
  const { it } = drag, D = ITEMS[it.id], items = stNow().items, skip = new Set([it.uid, ...drag.rs.map(q => q.r.uid)]), g = where(e.clientX, e.clientY, D); if (!g) return;
  if (D.place === 'surface' && S.view === '3d') { const s = world.onSurface(e.clientX, e.clientY, stNow(), skip), f = world.onPlane(e.clientX, e.clientY, 0); if (s) place(S.room, items, it, s.x, s.z, { y: s.y, skip }); else if (f) place(S.room, items, it, f[0], f[1], { skip }); }
  else if (D.place === 'mount' && S.view === '3d') place(S.room, items, it, g.wall === it.wall ? g.x + drag.ox : g.x, g.wall === it.wall ? g.z + drag.oz : g.z, { wall: g.wall, y: g.y + drag.oy });
  else place(S.room, items, it, g.x + drag.ox, g.z + drag.oz, { skip });
  carry(); world.sync(stNow()); judge(); plan.dirty = 3;
}
function carry() { for (const q of drag.rs) { [q.r.x, q.r.z] = fromLocal(drag.it, q.u, q.v); q.r.rot = (drag.it.rot + q.dr + 720) % 360; } }
function endDrag() { const d = drag; if (!d) return; if (d.moved) { const D = ITEMS[d.it.id]; if (D.place !== 'surface') place(S.room, stNow().items, d.it, d.it.x, d.it.z, { settle: true, wall: d.it.wall, y: d.it.y, skip: new Set([d.it.uid, ...d.rs.map(q => q.r.uid)]) }); carry(); drag = null; store.after(S.room); judge(); right(); } drag = null; planCv.style.cursor = gl.style.cursor = ''; if (S.view === '3d') world.ctl.enabled = true; }
function up(e) { pts.delete(e.pointerId); if (drag && e.pointerId === drag.id) { endDrag(); return; } if (S.maybe && Math.hypot(e.clientX - S.maybe.x, e.clientY - S.maybe.y) < 6 && S.screen === 'room') { select(S.maybe.it); } S.maybe = null; }
for (const c of [planCv, gl]) { c.addEventListener('pointerdown', down, true); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => e.preventDefault()); }
addEventListener('keydown', e => {
  if (S.screen === 'fly') { if (e.key === 'Escape') flyEnd(); if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggleFly(); } return; }
  if (S.screen !== 'room' || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(); if (m && k === 'z') { e.preventDefault(); step(!e.shiftKey); return; } if (m && k === 'y') { e.preventDefault(); step(false); return; } if (m) { if (k === 'd' && S.sel) { e.preventDefault(); dup(); } return; } if (k === 'tab' || !S.sel) { return; }
  const mv = { arrowleft: [-.25, 0], arrowright: [.25, 0], arrowup: [0, -.25], arrowdown: [0, .25] }[k]; if (k === 'r') spin(e.shiftKey ? 45 : -45); else if (k === 'delete' || k === 'backspace') { e.preventDefault(); del(); } else if (k === 'escape') select(null); else if (mv) { e.preventDefault(); store.before(S.room); const it = S.sel, rs = riders(stNow().items, it), o = [it.x, it.z]; place(S.room, stNow().items, it, it.x + mv[0], it.z + mv[1], { free: true }); rs.forEach(r => { r.x += it.x - o[0]; r.z += it.z - o[1]; }); store.after(S.room); }
});

/* ---------- fly-through ---------- */
let FL = {};
function flyStart() { fade(() => { exitRoom(); FL = { cap: el('div', { class: 'flycap', 'aria-live': 'polite' }), stops: el('div', { class: 'stops' }), bar: el('i', { class: 'flybar' }) }; const name = id => id === 'outside' ? 'Garden' : ROOMS[id].name; FL.btns = fly.stops.map(s => el('button', { type: 'button', onclick: () => { fly.seek(s.id); FL.play.replaceChildren(icon('pause')); FL.last = ''; } }, name(s.id))); FL.stops.append(...FL.btns); FL.play = btn('', toggleFly, { class: 'btn icon glass', icon: 'pause', title: 'Pause or play' }); FL.rate = btn('1×', () => { fly.rate = fly.rate === 1 ? 2 : fly.rate === 2 ? .5 : 1; FL.rate.firstChild.textContent = { 1: '1×', 2: '2×', .5: '½×' }[fly.rate]; }, { class: 'btn glass', title: 'Speed' }); screen('fly', el('div', { class: 'flytop' }, btn('End tour', flyEnd, { class: 'btn glass', icon: 'close' })), FL.cap, el('div', { class: 'flyfoot' }, FL.play, FL.rate, FL.stops), FL.bar); world.sync(store.rooms.living, true); fly.start(flyCb); }); }
function flyCb(ev, room, cur, p) { if (ev === 'end') { setTimeout(() => S.screen === 'fly' && flyEnd(), 900); return; } FL.bar.style.setProperty('--p', p * 100 + '%'); const key = room || ''; if (key !== FL.last) { FL.last = key; if (room && room !== 'outside') { const st = store.rooms[room]; FL.cap.replaceChildren(el('h2', {}, ROOMS[room].name), el('p', {}, st.items.length ? `${st.items.length} pieces, ${gbp(store.cost(room))}` : 'Still waiting for its first chair')); FL.cap.classList.add('on'); clearTimeout(FL.ct); FL.ct = setTimeout(() => FL.cap.classList.remove('on'), 5200); } else FL.cap.classList.remove('on'); } FL.btns.forEach((b, i) => { const on = String(fly.stops[i].id === cur); if (b.getAttribute('aria-pressed') !== on) { b.setAttribute('aria-pressed', on); if (on === 'true') FL.stops.scrollTo({ left: b.offsetLeft - FL.stops.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } }); }
function toggleFly() { fly.playing = !fly.playing; FL.play.replaceChildren(icon(fly.playing ? 'pause' : 'play')); }
function flyEnd() { fade(() => { fly.stop(); world.show('house'); oc.p = null; house(); }); }

boot();
export { S }; // for tests
globalThis.__cottage = { get world() { return world; }, get store() { return store; }, get fly() { return fly; }, get plan() { return plan; }, S, enter, setView, house, flyStart, select, generate, add };
