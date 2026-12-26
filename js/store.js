// The design: what is in every room. Saved in this browser as you go.
import { ROOMS, ORDER } from './rooms.js';
import { ITEMS } from './catalog-decor.js';
import { T } from './textures.js';
import { finishCosts, tally } from './placement.js';
const KEY = 'foxglove-cottage-v1', clone = o => JSON.parse(JSON.stringify(o));
const empty = id => ({ id, fin: clone(ROOMS[id].base), items: [], seen: false, done: false });
export class Store {
  constructor() { this.rooms = {}; for (const id of ORDER) this.rooms[id] = empty(id); this.hist = {}; this.cbs = new Set(); this.load(); }
  load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) for (const id of ORDER) if (d[id]) { const s = d[id]; s.items = (s.items || []).filter(i => ITEMS[i.id] && i.s?.length === Object.keys(ITEMS[i.id].slots).length && i.s.every(q => T[q.t])); if (!T[s.fin?.wall?.t] || !T[s.fin?.floor?.t]) s.fin = clone(ROOMS[id].base); this.rooms[id] = { ...empty(id), ...s, id }; } } catch { /* storage unavailable: play on without saving */ } }
  save() { clearTimeout(this.t); this.t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(this.rooms)); } catch { /* as above */ } }, 250); }
  snap(id) { const r = this.rooms[id]; return JSON.stringify({ fin: r.fin, items: r.items }); }
  // call before() ahead of a change and after() once it is made
  before(id) { const h = this.hist[id] ||= { u: [], r: [] }; this.pre = this.snap(id); return h; }
  after(id) { const h = this.hist[id] ||= { u: [], r: [] }; if (this.pre && this.pre !== this.snap(id)) { h.u.push(this.pre); if (h.u.length > 80) h.u.shift(); h.r = []; } this.pre = null; this.changed(id); }
  changed(id) { this.save(); for (const f of this.cbs) f(id); }
  step(id, back) { const h = this.hist[id]; if (!h) return false; const [a, b] = back ? [h.u, h.r] : [h.r, h.u]; if (!a.length) return false; b.push(this.snap(id)); Object.assign(this.rooms[id], JSON.parse(a.pop())); this.changed(id); return true; }
  can(id) { const h = this.hist[id]; return [!!h?.u.length, !!h?.r.length]; }
  lines(id) { const r = this.rooms[id], m = new Map(); for (const i of r.items) { const D = ITEMS[i.id], e = m.get(i.id) || [D.name, 0, 0, D.cat]; e[1]++; e[2] += D.price; m.set(i.id, e); } return [...[...m.values()].map(([n, c, p, cat]) => ({ n, c, p, cat })), ...finishCosts(id, r.fin, T).map(([n, p]) => ({ n, c: 1, p: Math.round(p), cat: 'Decorating' }))]; }
  cost(id) { return this.lines(id).reduce((a, l) => a + l.p, 0); }
  total() { return ORDER.reduce((a, id) => a + this.cost(id), 0); }
  brief(id) { const t = tally(this.rooms[id], T); return ROOMS[id].brief.map(([n, d, f]) => ({ n, d, ok: !!f(t) })); }
  score(id) { return this.brief(id).filter(b => b.ok).length; }
}
