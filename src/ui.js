// In-game interface: selection, orders, command card, minimap, messages. Talks to the sim only through its commands.
import { DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, UPGRADES, STEAM, TICK, trains, buildable, upCost, MAX_SUPPLY } from './data.js';
import { play } from './audio.js';
import { voice } from './voice.js';
import { LV } from './map.js';

export const ZOOM = [12, 58, 36]; // closest, farthest, start
const $ = id => document.getElementById(id), hyp = Math.hypot;
export const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'];
// Keys are bound by position; the labels follow the user's keyboard layout (Z and Y swap on German keyboards)
const CAP = KEYS.map(k => k[3]); navigator.keyboard?.getLayoutMap?.().then(m => KEYS.forEach((k, i) => (CAP[i] = (m.get(k) || CAP[i]).toUpperCase()))).catch(() => {});
const P = { // command glyphs, drawn on a 24 grid
  attack: 'M4 20 16 8M13 5h6v6M6 14l4 4M4 20l2-2', stop: 'M6 6h12v12H6z', hold: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', patrol: 'M4 9h14l-4-4M20 15H6l4 4', build: 'M5 19 14 10M12 6l6 6 2-2-6-6zM4 20l2-2', repair: 'M14 6a4 4 0 0 0-5 5L4 16l4 4 5-5a4 4 0 0 0 5-5l-3 3-3-3z', back: 'M10 6 4 12l6 6M4 12h16', cancel: 'M6 6l12 12M18 6 6 18',
  stim: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 1-2 0-4 0-7z', siege: 'M3 20h4M17 20h4M5 20l3-5M19 20l-3-5M7 15h10v-3H7zM11 12l8-9', unsiege: 'M4 13h16l-2 5H6zM8 13V9h6v4M14 11h7M8 18v0M12 18v0M16 18v0', bombs: 'M12 9a6 6 0 1 0 .1 0M15 8l3-4M18 4l2 1', spores: 'M7 14a3 3 0 1 0 .1 0M15 11a4 4 0 1 0 .1 0M9 5a2 2 0 1 0 .1 0', brood: 'M12 8a5 4 0 1 0 .1 0M7 11 3 8M7 14H3M17 11l4-3M17 14h4M9 8 7 4M15 8l2-4', dash: 'M3 12h10M3 7h7M3 17h7M13 6l7 6-7 6z', blink: 'M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z', storm: 'M13 2 6 13h5l-2 9 9-13h-6z', stasis: 'M7 3h10M7 21h10M8 3c0 6 8 6 8 12v6M16 3c0 6-8 6-8 12v6', surge: 'M12 21V7M6 12l6-7 6 7M4 21h16',
  vent: 'M12 20v-6M7 18c-3-3-3-6 0-9M17 18c3-3 3-6 0-9M9 8c0-2 3-2 3-5M14 9c0-2 3-2 3-5', snare: 'M4 4l16 16M20 4 4 20M12 2v20M2 12h20', leap: 'M3 19c2-12 12-14 17-7M20 5v7h-7', pool: 'M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9zM3 20h18', detonate: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4', stampede: 'M3 7h8M3 12h6M3 17h8M12 5l9 7-9 7z', focus: 'M12 5a7 7 0 1 0 .1 0M12 2v6M12 16v6M2 12h6M16 12h6', gravity: 'M12 12a2 2 0 1 0 .1 0M12 6a7 7 0 0 1 7 7M12 20a7 7 0 0 1-7-7M12 2a11 11 0 0 1 10 10M12 23A11 11 0 0 1 2 13',
  fuse: 'M6 5a3 3 0 1 0 .1 0M18 5a3 3 0 1 0 .1 0M7 11l3 3M17 11l-3 3M12 13a4 4 0 1 0 .1 0', rewind: 'M4 5v6h6M4.5 11a8 8 0 1 1 1 7M12 8v5l3 2', lock: 'M12 3a7 7 0 1 0 .1 0M12 6v4l3 2M4 21h16M6 18h12',
  atk: 'M4 20 18 6M14 4h6v6M5 13l6 6', arm: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 7v10',
};
export const glyph = k => `<svg viewBox="0 0 24 24"><path d="${P[k]}"/></svg>`;
export const cost = c => `<i class="ore">${c[0]}</i>${c[1] ? `<i class="gas">${c[1]}</i>` : ''}`;
export const fxName = w => `${w.dmg} damage${w.bonus ? Object.entries(w.bonus).map(([t, v]) => ` (+${v} vs ${{ light: 'light', armored: 'armoured', building: 'buildings', massive: 'massive', shield: 'shielded' }[t]})`).join('') : ''} · range ${w.rg < 1 ? 'melee' : w.rg} · ${w.vs === 'ga' ? 'ground & air' : w.vs === 'g' ? 'ground only' : 'air only'}`;

export class UI {
  constructor(game, view, ses, pl) {
    Object.assign(this, { game, view, ses, sim: ses.sim, pl, sel: [], groups: {}, mode: null, keys: {}, mouse: { x: innerWidth / 2, y: innerHeight / 2, in: false }, page: '', lastAlert: -99, html: {}, sub: 0, pings: [], tap: {} });
    this.ov = $('overlay'); this.og = this.ov.getContext('2d'); this.mm = $('minimap'); this.mg = this.mm.getContext('2d'); this.ac = new AbortController(); const o = { signal: this.ac.signal }, c = view.canvas;
    c.addEventListener('pointerdown', e => this.down(e), o); addEventListener('pointermove', e => this.move(e), o); addEventListener('pointerup', e => this.up(e), o); c.addEventListener('contextmenu', e => e.preventDefault(), o); $('hud').addEventListener('contextmenu', e => e.preventDefault(), o);
    addEventListener('wheel', e => { if (!game.paused) view.zoomT = localStorage.cfZoom = Math.max(ZOOM[0], Math.min(ZOOM[1], view.zoomT * 1.09 ** Math.sign(e.deltaY))); }, { ...o, passive: true });
    addEventListener('keydown', e => this.key(e), o); addEventListener('keyup', e => (this.keys[e.code] = false), o); addEventListener('blur', () => { this.keys = {}; this.mouse.in = false; }, o); document.addEventListener('pointerleave', () => (this.mouse.in = false), o);
    this.mm.addEventListener('pointerdown', e => { this.mmDrag = e.button === 0 && !this.mode; this.miniClick(e); }, o); this.mm.addEventListener('contextmenu', e => e.preventDefault(), o);
    $('card').addEventListener('pointerdown', e => { const b = e.target.closest('[data-i]'); if (b) this.press(+b.dataset.i, e.shiftKey); }, o); $('card').addEventListener('pointerover', e => { const b = e.target.closest('[data-i]'); this.tip(b ? this.cards[+b.dataset.i] : null); }, o); $('card').addEventListener('pointerleave', () => this.tip(null), o);
    $('info').addEventListener('pointerdown', e => { const b = e.target.closest('[data-u]'), q = e.target.closest('[data-q]'); if (b) { const id = +b.dataset.u, u = this.sim.get(id); if (e.shiftKey) this.select(this.sel.filter(i => i !== id)); else if (e.ctrlKey && u) this.select(this.sel.filter(i => this.sim.get(i)?.def === u.def)); else this.select([id]); } if (q) { this.sim.cancel(this.sel[0], +q.dataset.q); play('click'); } }, o);
    $('pic').addEventListener('pointerdown', () => { const e = this.pic?.e; if (e) this.center(e.x, e.y); }, o); $('idle').addEventListener('click', () => this.idle(), o); this.baseMap(); this.resize(); addEventListener('resize', () => this.resize(), o);
  }
  destroy() { voice.hush(); this.ac.abort(); this.tip(null); }
  resize() { const d = Math.min(2, devicePixelRatio || 1); $('pic').width = $('pic').height = Math.round(132 * Math.max(1.5, d)); this.ov.width = innerWidth * d; this.ov.height = innerHeight * d; this.og.setTransform(d, 0, 0, d, 0, 0); }
  get p() { return this.sim.players[this.pl]; }
  own(id) { const e = this.sim.get(id); return e && e.pl === this.pl ? e : null; }
  ents() { return this.sel.map(i => this.sim.get(i)).filter(Boolean); }

  // ---------- selection ----------
  select(ids, add) {
    for (const e of this.ents()) e.sel = false; let l = add ? [...new Set([...this.sel, ...ids])] : [...new Set(ids)]; const es = l.map(i => this.sim.get(i)).filter(Boolean);
    if (es.length > 1) { let k = es.filter(e => e.pl === this.pl && e.kind === 'u'); if (!k.length) k = es.filter(e => e.pl === this.pl); l = (k.length ? k : es.slice(0, 1)).map(e => e.id); }
    this.sel = l.slice(0, 120); for (const e of this.ents()) e.sel = true; this.sub = 0; this.page = ''; this.mode = null; const f = this.ents()[0]; if (f && f.pl === this.pl) { play('sel_' + f.def.f); if (f.kind === 'u') this.speak('select'); }
  }
  // The most important unit of the selection answers, unless a story dialogue is running
  speak(what, x) { const id = this.active(); if (id && DEF[id].kind === 'u' && !this.game.talking) voice[what](id, x); }
  types() { const m = new Map(); for (const e of this.ents()) if (e.pl === this.pl && e.kind !== 'n') m.set(e.def.id, (m.get(e.def.id) || 0) + 1); return [...m.keys()].sort((a, b) => (DEF[b].ab ? 1 : 0) - (DEF[a].ab ? 1 : 0) || (DEF[b].sup || 0) - (DEF[a].sup || 0)); }
  active() { const t = this.types(); return t[this.sub % (t.length || 1)]; }
  pick(px, py, only) {
    let best = null, bs = 1.15; const v = this.view, sc = v.scale;
    for (const e of this.sim.list) {
      if (e.dead || !v.shows(e) || e.cover || (only && !only(e))) continue; const [x, y, z] = v.posOf(e), h = e.kind === 'b' ? .8 : e.kind === 'n' ? .4 : .6 * e.scale, [sx, sy, sz] = v.screen(x, y + h, z); if (sz > 1) continue;
      const r = (e.kind === 'b' ? e.def.size * .52 : Math.max(.55, e.r * 1.25)) * sc, d = hyp(sx - px, sy - py) / r + (e.kind === 'u' ? 0 : e.kind === 'b' ? .15 : .1); if (d < bs) { bs = d; best = e; }
    } return best;
  }
  box(x0, y0, x1, y1) { const [a, b, c, d] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]; return this.sim.list.filter(e => { if (e.dead || e.pl !== this.pl) return false; const [x, y, z] = this.view.posOf(e), [sx, sy, sz] = this.view.screen(x, y + .5, z); return sz < 1 && sx > a && sx < c && sy > b && sy < d; }).map(e => e.id); }
  sameType(def) { return this.box(0, 0, innerWidth, innerHeight).filter(i => this.sim.get(i).def === def); }

  // ---------- mouse ----------
  down(e) {
    if (this.game.paused) return; this.mouse.x = e.clientX; this.mouse.y = e.clientY; const g = this.view.ground(e.clientX, e.clientY);
    if (e.button === 1) { e.preventDefault(); this.pan = [e.clientX, e.clientY]; return; }
    if (e.button === 2) { if (this.mode) { this.mode = null; return; } const t = this.pick(e.clientX, e.clientY), mine = this.ents().filter(o => o.pl === this.pl), res = mine.some(o => o.def.worker || o.def.hq) && !(t && this.sim.hostile(this.pl, t.pl)) && this.resourceAt(e.clientX, e.clientY); this.smart(g, res || t, e.shiftKey); return; }
    if (e.button) return; if (this.mode) { this.target(g, this.pick(e.clientX, e.clientY), e.shiftKey); return; }
    this.drag = [e.clientX, e.clientY];
  }
  move(e) {
    this.mouse = { x: e.clientX, y: e.clientY, in: true }; if (this.pan) { const k = 1 / this.view.scale; this.view.look.x -= (e.clientX - this.pan[0]) * k; this.view.look.z -= (e.clientY - this.pan[1]) * k * 1.3; this.pan = [e.clientX, e.clientY]; }
    if (this.mmDrag) this.miniClick(e);
  }
  up(e) {
    if (e.button === 1) this.pan = null; this.mmDrag = false; if (!this.drag || e.button) return; const [x, y] = this.drag; this.drag = null;
    if (hyp(e.clientX - x, e.clientY - y) > 7) { const l = this.box(x, y, e.clientX, e.clientY); if (l.length || !e.shiftKey) this.select(l, e.shiftKey); return; }
    const t = this.pick(e.clientX, e.clientY); if (!t) { if (!e.shiftKey) this.select([]); return; }
    const now = performance.now(), dbl = this.lastPick === t.id && now - this.lastPickT < 350; this.lastPick = t.id; this.lastPickT = now;
    if (t.pl === this.pl && (dbl || e.ctrlKey)) this.select(this.sameType(t.def), e.shiftKey); else if (e.shiftKey && this.sel.includes(t.id)) this.select(this.sel.filter(i => i !== t.id)); else this.select([t.id], e.shiftKey);
  }
  // Right click with workers or a main building: a resource wins over whoever stands in front of it
  resourceAt(px, py) { return this.pick(px, py, e => e.kind === 'n' || (e.def?.gas && e.pl === this.pl && e.prog >= 1)); }
  smart(g, t, q) {
    const s = this.sim, es = this.ents().filter(e => e.pl === this.pl); if (!es.length) return; const us = es.filter(e => e.kind === 'u').map(e => e.id);
    if (!us.length) { for (const b of es) if (trains(b.def.id).length) s.setRally(b.id, t?.kind === 'n' ? t.x : g.x, t?.kind === 'n' ? t.y : g.y, t?.kind === 'n' || t?.def?.gas ? t.id : 0); this.view.mark(t?.kind === 'n' ? t.x : g.x, t?.kind === 'n' ? t.y : g.y, 0xffd84a); play('order'); return; }
    play('order');
    if (t && s.hostile(this.pl, t.pl) && !t.def.inert) { s.order(us, { t: 'attack', id: t.id }, q); this.view.mark(t.x, t.y, 0xff4030); this.speak('order', 1); return; }
    if (t?.kind === 'n' || (t?.def?.gas && t.pl === this.pl && t.prog >= 1)) { if (t.kind === 'n' && t.t === 'gas') { s.err(this.pl, `Build an ${BUILDINGS[FACTIONS[this.p.f].gas].n} first`); return; } s.order(us, { t: 'gather', id: t.id }, q); this.view.mark(t.x, t.y, 0x5dff6a); return; }
    if (t && t.pl === this.pl && this.p.f === 'k' && (t.hp < t.hpMax || t.prog < 1) && (t.kind === 'b' || t.def.tags.includes('mech'))) { const w = us.filter(i => s.get(i).def.worker && i !== t.id); if (w.length) { s.order(w, { t: 'repair', id: t.id }, q); this.view.mark(t.x, t.y, 0xffd84a); return; } }
    if (t && t.kind === 'u' && t.pl === this.pl && !us.includes(t.id)) { s.order(us, { t: 'follow', id: t.id }, q); return; }
    s.order(us, { t: 'move', x: g.x, y: g.y }, q); this.view.mark(g.x, g.y, 0x5dff6a); this.speak('order');
  }
  target(g, t, q) { // left click while a command waits for a target
    const m = this.mode, s = this.sim, us = this.ents().filter(e => e.pl === this.pl && e.kind === 'u').map(e => e.id);
    if (m.t === 'build') { const G = this.ghostAt(m.def); const w = this.ents().filter(e => e.pl === this.pl && e.def.worker).sort((a, b) => a.q.filter(o => o.t === 'build').length - b.q.filter(o => o.t === 'build').length || hyp(a.x - G.x, a.y - G.y) - hyp(b.x - G.x, b.y - G.y))[0]; if (!w) { this.mode = null; return; } if (!this.afford(BUILDINGS[m.def].cost)) return; if (s.orderBuild(w.id, m.def, G.x, G.y, q)) { play('order'); if (!q) { this.mode = null; this.page = ''; } } return; }
    if (m.t === 'ability') { const A = ABILITIES[m.ab]; s.ability(us, m.ab, g.x, g.y, q); this.view.mark(g.x, g.y, 0x66ccff); play('order'); if (!q) this.mode = null; return; }
    if (t && s.hostile(this.pl, t.pl) && m.t === 'amove') s.order(us, { t: 'attack', id: t.id }, q); else if (m.t === 'repair') { if (t && t.pl === this.pl) s.order(us, { t: 'repair', id: t.id }, q); } else s.order(us, { t: m.t, x: g.x, y: g.y }, q);
    this.view.mark(g.x, g.y, m.t === 'amove' ? 0xff4030 : 0x5dff6a); play('order'); this.speak('order', m.t === 'amove'); if (!q) this.mode = null;
  }
  afford(c) { const r = this.p.res; if (r[0] < c[0]) return this.sim.err(this.pl, 'Not enough ore'); if (r[1] < c[1]) return this.sim.err(this.pl, 'Not enough aether'); return true; }
  ghostAt(id) {
    const d = BUILDINGS[id], g = this.view.ground(this.mouse.x, this.mouse.y); if (d.gas) { const n = this.sim.list.filter(e => e.kind === 'n' && e.t === 'gas' && !e.cover).sort((a, b) => hyp(a.x - g.x, a.y - g.y) - hyp(b.x - g.x, b.y - g.y))[0]; if (n && hyp(n.x - g.x, n.y - g.y) < 3) return { x: n.x, y: n.y }; }
    const o = d.size % 2 ? .5 : 0; return { x: Math.round(g.x - o) + o, y: Math.round(g.y - o) + o };
  }
  miniClick(e) {
    const r = this.mm.getBoundingClientRect(), N = this.sim.N, x = Math.max(1, Math.min(N - 1, (e.clientX - r.left) / r.width * N)), y = Math.max(1, Math.min(N - 1, (e.clientY - r.top) / r.height * N)); if (e.type === 'pointerdown' && e.button === 2) { this.smart({ x, y }, null, e.shiftKey); return; }
    if (e.type === 'pointerdown' && this.mode && this.mode.t !== 'build') { this.target({ x, y }, null, e.shiftKey); return; } if (this.mmDrag) this.center(x, y);
  }
  center(x, y) { this.view.look.x = x; this.view.look.z = y; }

  // ---------- keyboard ----------
  key(e) {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; const g = this.game; if (e.code === 'F10' || (e.code === 'Escape' && (g.paused || (!this.mode && !this.page && !this.sel.length)))) { e.preventDefault(); g.pause(!g.paused); return; } if (g.paused) return; this.keys[e.code] = true;
    if (e.code === 'Escape') { if (this.mode) this.mode = null; else if (this.page) this.page = ''; else { const b = this.ents()[0]; if (b?.kind === 'b' && b.pl === this.pl && (b.q.length || b.prog < 1)) this.sim.cancel(b.id); else this.select([]); } return; }
    if (/^Digit[0-9]$/.test(e.code)) { const n = e.code[5]; e.preventDefault(); if (e.ctrlKey || e.altKey) this.groups[n] = [...this.sel]; else if (e.shiftKey) this.groups[n] = [...new Set([...(this.groups[n] || []), ...this.sel])]; else { const l = (this.groups[n] || []).filter(i => this.sim.get(i)); if (l.length) { this.select(l); const t = performance.now(); if (this.tap.n === n && t - this.tap.t < 350) { const u = this.sim.get(l[0]); this.center(u.x, u.y); } this.tap = { n, t }; } } return; }
    if (e.code === 'F1') { e.preventDefault(); this.idle(); return; } if (e.code === 'F2') { e.preventDefault(); this.select(this.sim.units(this.pl, u => !u.def.worker).map(u => u.id)); return; }
    if (e.code === 'Tab') { e.preventDefault(); this.sub++; return; } if (e.code === 'Space') { e.preventDefault(); if (this.lastSpot) this.center(this.lastSpot.x, this.lastSpot.y); return; }
    if (e.code === 'Backspace') { const h = this.sim.builds(this.pl, b => b.def.hq); if (h.length) { this.hqi = ((this.hqi ?? -1) + 1) % h.length; this.center(h[this.hqi].x, h[this.hqi].y); } return; }
    const i = KEYS.indexOf(e.code); if (i >= 0 && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); this.press(i, e.shiftKey); }
  }
  idle() { const w = this.sim.units(this.pl, u => u.def.worker && !u.q.length); if (!w.length) return; this.idi = ((this.idi ?? -1) + 1) % w.length; this.select([w[this.idi].id]); this.center(w[this.idi].x, w[this.idi].y); }
  press(i, shift) { this.cards = this.build(); const c = this.cards[i]; if (!c) return; play('click'); if (c.off) { if (c.why) this.sim.err(this.pl, c.why); return; } c.run(shift); this.hud(true); }

  // ---------- command card ----------
  build() {
    const C = Array(15).fill(null), id = this.active(); if (!id) return C; const s = this.sim, d = DEF[id], es = this.ents().filter(e => e.pl === this.pl), same = es.filter(e => e.def === d), us = es.filter(e => e.kind === 'u').map(e => e.id), ic = this.game.icons, p = this.p, set = (m, tip) => () => { this.mode = { t: m, ...tip }; };
    if (d.kind === 'u') {
      if (this.page === 'build') { buildable(p.f).forEach((b, i) => { const ok = s.has(this.pl, b.req); C[i] = { img: ic[b.id], n: b.n, cost: b.cost, d: b.d + (b.w ? '<br>' + fxName(b.w[0]) : ''), off: !ok, why: ok ? '' : `Requires: ${BUILDINGS[b.req].n}`, act: this.mode?.def === b.id, run: () => { if (this.afford(b.cost)) this.mode = { t: 'build', def: b.id }; } }; }); C[14] = { g: 'back', n: 'Back', d: '', run: () => { this.page = ''; this.mode = null; } }; return C; }
      C[5] = { g: 'attack', n: 'Attack move', d: 'Move and attack everything on the way. Then click a target.', act: this.mode?.t === 'amove', run: set('amove') }; C[6] = { g: 'stop', n: 'Stop', d: 'Cancel all orders.', run: () => s.order(us, { t: 'stop' }) }; C[7] = { g: 'hold', n: 'Hold position', d: 'Do not move, only fight what is in range.', run: () => s.order(us, { t: 'hold' }) }; C[8] = { g: 'patrol', n: 'Patrol', d: 'Walk back and forth between two points.', act: this.mode?.t === 'patrol', run: set('patrol') };
      if (d.worker) { C[0] = { g: 'build', n: 'Build', d: 'Opens the build menu.', run: () => { this.page = 'build'; } }; if (d.f === 'k') C[1] = { g: 'repair', n: 'Repair', d: 'Repairs buildings and machines.', act: this.mode?.t === 'repair', run: set('repair') }; }
      (d.ab || []).forEach((ab, i) => { const A = ABILITIES[ab], left = Math.min(...same.map(u => (u.ab[ab] || 0) - s.tick)); const O = ab === 'siege' && same.every(u => u.sieged) ? A.off : A; C[i] = { g: O === A ? ab : 'unsiege', ab, n: O.n, d: O.d + (A.cd > 3 ? `<br><small>Cooldown ${A.cd} s</small>` : '') + (ab === 'fuse' ? '<br><small>Shift: fuse as many as possible</small>' : ''), cd: Math.max(0, left / (A.cd * TICK)), off: left > 0, why: 'Not ready yet', act: this.mode?.ab === ab, run: sh => { if (ab === 'fuse') { for (let k = 0; k < (sh ? 15 : 1) && s.ability(us.filter(i => !s.get(i).fuse), ab); k++); play('cast', .5); } else if (A.type === 'self') { if (ab === 'siege' && !this.game.talking) voice.say(d.id, same.every(u => u.sieged) ? 'y' : 'x', 1); s.ability(ab === 'rewind' ? us : (ab === 'siege' && !same.every(u => u.sieged) ? same.filter(u => !u.sieged) : same).map(u => u.id), ab); play('cast', .5); } else this.mode = { t: 'ability', ab }; } }; });
    } else if (same[0]) {
      const b = same.sort((a, c) => a.q.length - c.q.length)[0]; if (same.every(x => x.prog < 1)) { C[14] = { g: 'cancel', n: 'Cancel construction', d: 'Refunds 75% of the cost.', run: () => s.cancel(same[0].id) }; return C; }
      const list = trains(id); list.forEach((u, i) => { const ok = s.has(this.pl, u.req), larva = same.reduce((n, x) => n + x.larva, 0); C[i] = { img: ic[u.id], n: u.n + (u.pair ? ' ×2' : ''), cost: u.cost, sup: u.sup * (u.pair || 1), d: u.d + (u.w ? '<br>' + fxName(u.w[0]) : '') + (u.ab ? `<br>Ability: ${u.ab.map(a => ABILITIES[a].n).join(', ')}` : ''), off: !ok || (d.larva && !larva), why: ok ? 'No larva ready' : `Requires: ${BUILDINGS[u.req].n}`, run: sh => { for (let k = 0; k < (sh ? 5 : 1); k++) { const t = same.filter(x => x.prog >= 1 && !x.dead).sort((a, c) => d.larva ? c.larva - a.larva : a.q.length - c.q.length)[0]; if (!t || !s.train(t.id, u.id)) break; } } }; });
      if (d.up) Object.entries(UPGRADES).forEach(([k, U], i) => { const l = p.up[k], mx = l >= U.max; C[i] = { g: k, n: `${U.n[p.f]} ${'I'.repeat(Math.min(3, l + 1))}`, cost: mx ? null : upCost(l), d: U.d, off: mx || p.busy[k], why: mx ? 'Fully upgraded' : 'Already in progress', run: () => s.research(b.id, k) }; });
      if (b.q.length) C[14] = { g: 'cancel', n: 'Cancel last', d: 'Refunds the full cost.', run: () => s.cancel(same.filter(x => x.q.length).sort((a, c) => c.q.length - a.q.length)[0].id) };
    } return C;
  }
  put(id, html) { if (this.html[id] !== html) { this.html[id] = html; $(id).innerHTML = html; } }
  tip(c) { this.hover = c?.ab; const t = $('tip'); if (!c) { t.hidden = true; return; } t.hidden = false; t.innerHTML = `<b>${c.n}</b>${c.cost ? `<span class="cost">${cost(c.cost)}${c.sup ? `<i class="sup">${c.sup}</i>` : ''}</span>` : ''}<p>${c.d || ''}</p>${c.off && c.why ? `<em>${c.why}</em>` : ''}`; }
  hud(force) {
    const s = this.sim, p = this.p; this.cards = this.build(); const low = this.resLow > performance.now();
    this.put('res', `<i class="ore">${Math.floor(p.res[0])}</i><i class="gas">${Math.floor(p.res[1])}</i><i class="sup${p.sup >= p.cap ? ' full' : ''}">${Math.ceil(p.sup)}/${p.cap}</i><i class="clock">${Math.floor(this.ses.time / 60)}:${String(Math.floor(this.ses.time % 60)).padStart(2, '0')}</i>`);
    this.put('card', this.cards.map((c, i) => c ? `<button data-i="${i}" class="${c.off ? 'off' : ''} ${c.act ? 'act' : ''}" aria-label="${c.n}">${c.img ? `<img src="${c.img}" alt="">` : glyph(c.g)}<kbd>${CAP[i]}</kbd>${c.cd ? `<s style="height:${Math.round(c.cd * 100)}%"></s>` : ''}</button>` : '<span></span>').join(''));
    const w = s.units(this.pl, u => u.def.worker && !u.q.length).length; $('idle').hidden = !w; this.put('idle', w ? `<img src="${this.game.icons[FACTIONS[p.f].worker]}" alt=""><b>${w}</b>` : '');
    this.put('groups', Object.entries(this.groups).map(([n, l]) => [n, l.filter(i => s.get(i))]).filter(([, l]) => l.length).map(([n, l]) => `<span><kbd>${n}</kbd>${l.length}</span>`).join(''));
    this.put('objs', [...this.ses.objs.values()].map(o => `<li class="${o.done ? 'done' : ''}">${o.text}</li>`).join(''));
    const es = this.ents(), e = es[0], ic = this.game.icons, face = es.length > 1 ? es.find(x => x.def.id === this.active()) || e : e; this.pic = e ? { id: e.kind === 'n' ? e.t : face.def.id, e: face } : null; $('pic').hidden = !e; if (!e) { this.put('about', `<div class="empty">${FACTIONS[p.f].motto}</div>`); return; }
    if (e.kind === 'n') { this.put('about', `<div class="one"><div><h3>${e.t === 'ore' ? 'Ore vein' : 'Aether well'}</h3><p>${Math.max(0, Math.round(e.amt))} left</p></div></div>`); return; }
    if (es.length > 1) { const act = this.active(), t = this.types(), sort = [...es].sort((a, b) => t.indexOf(a.def.id) - t.indexOf(b.def.id)); this.put('about', `<div class="many${es.length > 24 ? ' tiny' : ''}">${sort.slice(0, 60).map(x => { const k = x.hp / x.hpMax; return `<button data-u="${x.id}" class="${x.def.id === act ? 'act' : ''}" aria-label="${x.def.n}"><img src="${ic[x.def.id]}" alt=""><u style="width:${Math.ceil(k * 10) * 10}%;background:${k > .6 ? '#6fd04a' : k > .3 ? '#e8b13a' : '#e0442e'}"></u></button>`; }).join('')}</div>`); return; }
    const d = e.def, mine = e.pl === this.pl, up = s.players[e.pl]?.up, wq = d.w?.[0] && (e.sieged ? d.siege : d.w[0]);
    let x = `<div class="one"><div><h3>${d.n}${e.sieged ? ' <small>siege mode</small>' : ''}</h3><p class="hp">${Math.ceil(e.hp)} / ${e.hpMax}${e.shMax ? ` <span>◈ ${Math.ceil(e.sh)} / ${e.shMax}</span>` : ''}</p>`;
    if (mine && e.kind === 'b' && e.prog < 1) x += `<p>Under construction${d.f === 'k' && !(e.crew > s.tick - 5) ? ' <em>(no Stoker at work)</em>' : ''}</p><div class="bar"><u style="width:${Math.round(e.prog * 100)}%"></u></div>`;
    else if (mine && e.q.length && e.kind === 'b') x += `<div class="queue">${e.q.slice(0, 8).map((j, i) => `<button data-q="${i}" title="Click to cancel">${j.u ? `<img src="${ic[j.u]}" alt="">` : glyph(j.up)}<u style="width:${Math.round(j.t / j.T * 100)}%"></u></button>`).join('')}</div>`;
    else x += `<p class="d">${d.d}</p>`;
    if (wq) x += `<p class="st">⚔ ${Math.round(wq.dmg * (1 + .1 * (up?.atk || 0)))} · ◎ ${wq.rg < 1 ? 'melee' : wq.rg} · ⛨ ${d.ar + (up?.arm || 0)}</p>`; if (mine && d.larva) x += `<p class="st">Larvae: ${e.larva} / ${d.larva}</p>`; if (mine && e.press !== undefined && e.prog >= 1 && (d.steam || d.up || trains(d.id).length)) x += d.steam ? `<p class="st">Steam pressure ${Math.round(e.press * 100)}%${e.leak ? ' <em>Leaking! Repair it!</em>' : ''}</p>` : e.press ? `<p class="st">Steam ${Math.round(e.press * 100)}% · works ${Math.round(e.press * STEAM.gain * 100)}% faster</p>` : '<p class="st"><em>No steam: build a Boiler House nearby</em></p>'; if (mine && d.id === 'c_hq') x += `<p class="st">Ore from biomass: ${Math.floor(p.stats.fed)}</p>`; if (e.kind === 'b' && e.stasis > s.tick) x += `<p class="st"><em>Frozen in time: ${Math.ceil((e.stasis - s.tick) / TICK)} s</em></p>`; if (mine && e.on === false) x += '<p class="st"><em>No power field!</em></p>'; this.put('about', x + '</div></div>');
  }

  // ---------- messages ----------
  toast(msg, cls = '') { const b = $('toasts'), d = document.createElement('div'); d.className = cls; d.textContent = msg; b.append(d); while (b.children.length > 4) b.firstChild.remove(); setTimeout(() => d.remove(), cls === 'err' ? 2200 : 4200); }
  event(e) {
    if (e.t === 'fuse' && e.pl === this.pl && e.ids.some(i => this.sel.includes(i))) { this.sel = [...this.sel.filter(i => !e.ids.includes(i)), e.id]; const u = this.sim.get(e.id); if (u) u.sel = true; }
    if (e.t === 'fuse' && e.pl === this.pl) for (const g of Object.values(this.groups)) if (e.ids.some(i => g.includes(i))) g.push(e.id);
    if (e.t === 'leak' && e.pl === this.pl) { const b = this.sim.get(e.id); this.toast('A boiler is about to burst! Repair it!', 'warn'); play('alarm'); if (b) { this.lastSpot = { x: b.x, y: b.y }; this.pings.push({ x: b.x, y: b.y, t: 0, c: '#ff8a2a' }); } }
    if (e.t === 'spawn' && e.pl === this.pl && this.ses.time > 5 && !this.game.talking) voice.say(e.def, 'r');
    if (e.t === 'err' && e.pl === this.pl) { const n = performance.now(); if (this.em === e.msg && n - this.et < 900) return; this.em = e.msg; this.et = n; this.toast(e.msg, 'err'); play('err'); }
    else if (e.t === 'built' && e.pl === this.pl) { play('built'); this.toast(`${DEF[e.def].n} complete`); const b = this.sim.get(e.id); if (b) this.lastSpot = { x: b.x, y: b.y }; } else if (e.t === 'upgrade' && e.pl === this.pl) { play('built'); this.toast(`${UPGRADES[e.up].n[this.p.f]} ${'I'.repeat(e.lvl)} researched`); }
  }
  alerts() {
    const s = this.sim, v = this.view; for (const e of s.list) if (e.pl === this.pl && !e.dead && s.tick - e.hurtAt < 12) {
      if (hyp(e.x - v.look.x, e.y - v.look.z) < v.zoom * .7) continue; if (s.tick - this.lastAlert > 200) { this.lastAlert = s.tick; this.toast(e.kind === 'b' ? 'Your base is under attack!' : e.def.worker ? 'Your workers are under attack!' : 'Your troops are in combat!', 'warn'); play('alarm'); this.lastSpot = { x: e.x, y: e.y }; this.pings.push({ x: e.x, y: e.y, t: 0, c: '#ff4030' }); } break;
    }
  }

  // ---------- every frame ----------
  frame(dt) { this.dt = dt;
    const v = this.view, m = this.mouse, L = v.look, N = this.sim.N, sp = dt * v.zoom * 1.15; let dx = 0, dy = 0;
    if (this.keys.ArrowLeft) dx--; if (this.keys.ArrowRight) dx++; if (this.keys.ArrowUp) dy--; if (this.keys.ArrowDown) dy++; if (m.in && !this.drag && !this.pan && this.game.edge) { if (m.x < 8) dx--; if (m.x > innerWidth - 8) dx++; if (m.y < 8) dy--; if (m.y > innerHeight - 8) dy++; }
    this.vx = (this.vx || 0) + (dx - (this.vx || 0)) * Math.min(1, dt * 14); this.vy = (this.vy || 0) + (dy - (this.vy || 0)) * Math.min(1, dt * 14); L.x = Math.max(4, Math.min(N - 4, L.x + this.vx * sp)); L.z = Math.max(4, Math.min(N - 2, L.z + this.vy * sp));
    this.sel = this.sel.filter(i => this.sim.get(i)); if (this.mode && !this.sel.length) this.mode = null; this.ghost = null; this.aim = null;
    if (this.mode?.t === 'build') { const G = this.ghostAt(this.mode.def); this.ghost = { def: BUILDINGS[this.mode.def], ...G, bad: !!this.sim.canPlace(this.pl, this.mode.def, G.x, G.y) }; } if (this.mode?.t === 'ability') { const g = v.ground(m.x, m.y); this.aim = { ...g, r: ABILITIES[this.mode.ab].r || .8 }; }
    if (this.pic && !this.pic.e.dead) v.portrait($('pic'), this.pic.id, dt, this.pic.e, voice.talking(this.pic.id));
    v.canvas.style.cursor = this.mode ? 'crosshair' : 'default'; this.ht = (this.ht || 0) + dt; if (this.ht > .1) { this.ht = 0; this.hud(); this.alerts(); this.mini(.1); } this.draw();
  }
  // Circle on the ground, e.g. the reach of a siege tank
  reach(x, y, r, c) { const g = this.og, v = this.view; g.strokeStyle = c; g.lineWidth = 1.5; g.setLineDash([9, 7]); g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, p = v.screen(X, Math.max(0, v.groundY(X, Y)) + .1, Y); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); g.setLineDash([]); }
  draw() {
    const g = this.og, v = this.view, s = this.sim; g.clearRect(0, 0, innerWidth, innerHeight); const sc = v.scale;
    { const T = this.ents().filter(e => e.def?.siege && e.pl === this.pl && (e.sieged || this.hover === 'siege')); for (const e of T.slice(0, 6)) { const [x, , z] = v.posOf(e); this.reach(x, z, e.def.siege.rg + e.r, e.sieged ? '#ffb35acc' : '#ffb35a77'); if (T.length === 1) this.reach(x, z, e.def.siege.min + e.r, '#ff5a3a99'); } }
    { const G = this.ghost, line = (P, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach(([x, y], i) => { const p = v.screen(x, v.groundY(x, y) + .3, y); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); };
      if (G?.def.f === 'k') { const b = s.builds(this.pl, b => b.def.f === 'k' && b.prog >= 1).map(b => [s.pipeGap(b, G.x, G.y, G.def), b]).sort((a, b) => a[0] - b[0])[0]; if (b && b[0] <= STEAM.link) line([[b[1].x, b[1].y], [G.x, G.y]], '#ffb35acc', 4); if (G.def.steam) this.reach(G.x, G.y, STEAM.r, '#ff5a3a99'); } // where the pipe would go, and how far a boiler blows
      for (const e of this.ents()) if (e.def?.steam && e.pl === this.pl) this.reach(e.x, e.y, STEAM.r, '#ff5a3a99'); else if (this.hover === 'rewind' && e.past?.length && e.pl === this.pl) { const P = e.past; g.setLineDash([5, 5]); line([...P, [e.x, e.y]], '#7cc8ffaa', 2); g.setLineDash([]); this.reach(P[0][0], P[0][1], e.r, '#7cc8ff'); } }
    for (const e of s.list) {
      if (e.dead || e.kind === 'n' || !(e.sel || (e.hp < e.hpMax && v.lit(e.x, e.y)) || (e.shMax && e.sh < e.shMax && s.tick - e.hurtAt < 100)) || !v.shows(e) || e.def.inert) continue;
      const [x, y, z] = v.posOf(e), [sx, sy, sz] = v.screen(x, y + (e.kind === 'b' ? e.def.size * .55 + .8 : e.r * 1.1 + 1.05 * e.scale), z); if (sz > 1 || sx < -50 || sx > innerWidth + 50 || sy < -20 || sy > innerHeight) continue;
      const w = Math.max(18, e.r * 1.7 * sc), k = e.hp / e.hpMax, h = 4; let Y = sy; g.fillStyle = '#000a'; g.fillRect(sx - w / 2 - 1, Y - 1, w + 2, h + 2 + (e.shMax ? 4 : 0)); if (e.shMax) { g.fillStyle = '#5ab8ff'; g.fillRect(sx - w / 2, Y, w * e.sh / e.shMax, 3); Y += 4; }
      g.fillStyle = e.pl !== this.pl && s.hostile(this.pl, e.pl) ? '#e8432c' : k > .6 ? '#6fd04a' : k > .3 ? '#e8b13a' : '#e0442e'; g.fillRect(sx - w / 2, Y, w * k, h); { const st = v.st.get(e.id); if (st) { st.bar = Math.max(k, (st.bar ?? k) - this.dt * (st.bar - k > .3 ? 1.1 : .45)); if (st.bar > k + .004) { g.fillStyle = '#fff3d8'; g.fillRect(sx - w / 2 + w * k, Y, w * (st.bar - k), h); } } } if (w > 30) { g.fillStyle = '#0006'; for (let i = 1; i < w / 8; i++) g.fillRect(sx - w / 2 + i * 8, Y, 1, h); }
      if (e.kind === 'b' && e.prog < 1) { g.fillStyle = '#ffd27a'; g.fillRect(sx - w / 2, Y + 6, w * e.prog, 3); }
    }
    for (const e of this.ents()) if (e.kind === 'b' && e.pl === this.pl && e.rally) { const a = v.screen(e.x, v.groundY(e.x, e.y) + .3, e.y), b = v.screen(e.rally.x, v.groundY(e.rally.x, e.rally.y) + .1, e.rally.y); g.strokeStyle = '#ffd84aaa'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(b[0], b[1], 6, 0, 7); g.stroke(); }
    if (this.drag && hyp(this.mouse.x - this.drag[0], this.mouse.y - this.drag[1]) > 7) { const [x, y] = this.drag; g.fillStyle = '#7dff8a18'; g.strokeStyle = '#7dff8a'; g.lineWidth = 1; g.fillRect(x, y, this.mouse.x - x, this.mouse.y - y); g.strokeRect(x + .5, y + .5, this.mouse.x - x, this.mouse.y - y); }
    if (this.ghost?.bad) { const why = s.canPlace(this.pl, this.mode.def, this.ghost.x, this.ghost.y); g.font = '14px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#000b'; const w = g.measureText(why).width + 16; g.fillRect(this.mouse.x - w / 2, this.mouse.y + 26, w, 22); g.fillStyle = '#ff8a70'; g.fillText(why, this.mouse.x, this.mouse.y + 42); }
  }
  baseMap() { const { map, N } = this.sim, c = (this.base = document.createElement('canvas')); c.width = c.height = N; const g = c.getContext('2d'), I = g.createImageData(N, N), t = { ash: [96, 74, 58], rot: [72, 82, 56], aether: [72, 76, 104] }[map.theme], ab = { ash: [150, 50, 14], rot: [60, 130, 30], aether: [80, 56, 170] }[map.theme]; for (let i = 0; i < N * N; i++) { const h = map.H[Math.floor(i / N) * (N + 1) + (i % N)], k = map.cliff[i] ? .3 : .45 + h / LV * .22, a = h < -1; for (let j = 0; j < 3; j++) I.data[i * 4 + j] = a ? ab[j] : t[j] * k; I.data[i * 4 + 3] = 255; } g.putImageData(I, 0, 0); this.fc = document.createElement('canvas'); this.fc.width = this.fc.height = N; this.fi = this.fc.getContext('2d').createImageData(N, N); }
  mini(dt) {
    const g = this.mg, s = this.sim, N = s.N, W = this.mm.width, k = W / N, v = this.view, F = v.fowv, I = this.fi.data; g.imageSmoothingEnabled = true; g.drawImage(this.base, 0, 0, W, W); for (let i = 0; i < N * N; i++) { const c = s.creep[i] && F[i] > .2; I[i * 4] = c ? 90 : 0; I[i * 4 + 1] = c ? 50 : 0; I[i * 4 + 2] = c ? 60 : 0; I[i * 4 + 3] = c ? 120 : 255 * (1 - Math.min(1, F[i] * 1.15)) * .92; } this.fc.getContext('2d').putImageData(this.fi, 0, 0); g.drawImage(this.fc, 0, 0, W, W);
    for (const e of s.list) { if (e.dead || !v.shows(e) || e.cover) continue; if (e.kind === 'n') { g.fillStyle = e.t === 'ore' ? '#7fd8ea' : '#a77bff'; g.fillRect(e.x * k - 1.5, e.y * k - 1.5, 3, 3); continue; } const c = v.teamCol(e.pl); g.fillStyle = e.pl === this.pl ? (e.sel ? '#fff' : '#5dff6a') : `rgb(${c.map(x => Math.min(255, 70 + Math.sqrt(x) * 215 | 0))})`; const r = e.kind === 'b' ? e.def.size * k : Math.max(2.6, e.r * 2.2 * k); g.fillRect(e.x * k - r / 2, e.y * k - r / 2, r, r); }
    g.lineWidth = 2; for (const m of s.markers || []) { g.strokeStyle = '#ffc040'; g.beginPath(); g.arc(m.x * k, m.y * k, 5 + Math.sin(v.time * 4) * 1.5, 0, 7); g.stroke(); } for (const p of this.pings) { p.t += dt; g.strokeStyle = p.c; g.beginPath(); g.arc(p.x * k, p.y * k, Math.max(1, 20 * (1 - (p.t % 1))), 0, 7); g.stroke(); } this.pings = this.pings.filter(p => p.t < 3);
    g.strokeStyle = '#ffffffcc'; g.lineWidth = 1.5; g.beginPath(); for (const [i, [x, y]] of [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].entries()) { const p = v.ground(x, y); i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k); } g.closePath(); g.stroke();
  }
}
