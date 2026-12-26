// In-game interface: selection, orders, minimap, messages. Talks to the sim only through its commands.
import { DEF, UNITS, drivable, trains, BUILDINGS, FACTIONS, UPGRADES, ABILITIES, GRID, TICK, ROMAN, HIGH, POST, specials } from './data.js';
import { play } from './audio.js';
import { voice } from './voice.js';
import { LV } from './map.js';
import { room } from './range.js';
import { card } from './ui/card.js';
import { KEYS, $, hyp } from './ui/shared.js';
import { Lab } from './ui/range.js';
import { glyph } from './ui/glyphs.js';

export const ZOOM = [12, 58, 36]; // closest, farthest, start

export class UI {
  constructor(game, view, ses, pl) {
    Object.assign(this, {
      game, view, ses, sim: ses.sim, pl, sel: [], groups: {}, mode: null, keys: {},
      mouse: { x: innerWidth / 2, y: innerHeight / 2, in: false }, page: '', lastAlert: -99, html: {}, sub: 0, pings: [], tap: {},
      follow: !!ses.mis.arena,
    });
    this.ov = $('overlay');
    this.og = this.ov.getContext('2d');
    this.mm = $('minimap');
    this.mg = this.mm.getContext('2d');
    this.ac = new AbortController();
    this.bare(!!ses.mis.arena);
    this.chart(!ses.mis.arena || localStorage.cfChart === '1');
    $('score').hidden = !ses.mis.arena;
    const o = { signal: this.ac.signal }, c = view.canvas;
    c.addEventListener('pointerdown', e => this.down(e), o);
    addEventListener('pointermove', e => this.move(e), o);
    addEventListener('pointerup', e => this.up(e), o);
    c.addEventListener('contextmenu', e => e.preventDefault(), o);
    $('hud').addEventListener('contextmenu', e => e.preventDefault(), o);
    addEventListener(
      'wheel',
      e => {
        if (!game.paused) view.zoomT = localStorage.cfZoom = Math.max(ZOOM[0], Math.min(ZOOM[1], view.zoomT * 1.09 ** Math.sign(e.deltaY)));
      },
      { ...o, passive: true }
    );
    addEventListener('keydown', e => this.key(e), o);
    addEventListener('keyup', e => (this.keys[e.code] = false), o);
    addEventListener('blur', () => { this.keys = {}; this.mouse.in = false; }, o);
    document.addEventListener('pointerleave', () => (this.mouse.in = false), o);
    this.mm.addEventListener('pointerdown', e => { this.mmDrag = e.button === 0 && !this.mode; this.miniClick(e); }, o);
    this.mm.addEventListener('contextmenu', e => e.preventDefault(), o);
    $('card').addEventListener(
      'pointerdown',
      e => {
        const b = e.target.closest('[data-i]');
        if (b) this.press(+b.dataset.i, e.shiftKey);
      },
      o
    );
    $('card').addEventListener(
      'pointerover', e => { const b = e.target.closest('[data-i]'); this.tip(b ? this.cards[+b.dataset.i] : null); }, o
    );
    $('card').addEventListener('pointerleave', () => this.tip(null), o);
    const fav = e => { const b = e.target.closest('[data-f]'); return b && specials(this.p.f)[+b.dataset.f]; };
    $('favours').addEventListener(
      'pointerdown',
      e => {
        const A = fav(e);
        if (A) this.favour(A);
      },
      o
    );
    $('favours').addEventListener('pointerover', e => { const A = fav(e); this.tip(A ? this.favourTip(A) : null); }, o);
    $('favours').addEventListener('pointerleave', () => this.tip(null), o);
    $('info').addEventListener(
      'pointerdown',
      e => {
        const b = e.target.closest('[data-u]'), q = e.target.closest('[data-q]');
        if (b) {
          const id = +b.dataset.u, u = this.sim.get(id);
          if (e.shiftKey) this.select(this.sel.filter(i => i !== id));
          else if (e.ctrlKey && u) this.select(this.sel.filter(i => this.sim.get(i)?.def === u.def)); else this.select([id]);
        }
        if (q) { this.sim.cancel(this.sel[0], +q.dataset.q); play('click'); }
      },
      o
    );
    $('pic').addEventListener(
      'pointerdown',
      () => {
        const e = this.pic?.e;
        if (e) this.center(e.x, e.y);
      },
      o
    );
    $('idle').addEventListener('click', () => this.idle(), o);
    this.lab = ses.mis.range ? new Lab(this) : null;
    this.baseMap();
    this.resize();
    addEventListener('resize', () => this.resize(), o);
  }

  // Spectators see the fight and nothing else, unless they ask for the panels
  bare(on = !$('hud').classList.contains('bare')) { $('hud').classList.toggle('bare', on); }

  // The small map can be put away while watching
  chart(on = $('hud').classList.contains('nochart')) {
    $('hud').classList.toggle('nochart', !on);
    $('mapBtn').innerHTML = glyph('map');
    $('mapBtn').classList.toggle('on', on);
    if (this.ses.mis.arena) localStorage.cfChart = on ? '1' : '0';
  }

  destroy() {
    voice.hush();
    this.ac.abort();
    this.tip(null);
    this.lab?.destroy();
    this.og.clearRect(0, 0, innerWidth, innerHeight);
  }

  resize() {
    const d = Math.min(2, devicePixelRatio || 1);
    $('pic').width = $('pic').height = Math.round(132 * Math.max(1.5, d));
    this.ov.width = innerWidth * d;
    this.ov.height = innerHeight * d;
    this.og.setTransform(d, 0, 0, d, 0, 0);
  }

  get p() { return this.sim.players[this.pl]; }
  own(id) { const e = this.sim.get(id); return e && e.pl === this.pl ? e : null; }
  ents() { return this.sel.map(i => this.sim.get(i)).filter(Boolean); }

  // ---------- selection ----------
  select(ids, add) {
    for (const e of this.ents()) e.sel = false;
    let l = add ? [...new Set([...this.sel, ...ids])] : [...new Set(ids)];
    const boss = this.lab && this.sim.get(ids[0]);
    if (boss?.pl >= 0 && boss.pl !== this.pl) this.lab.be(boss.pl); // on the proving ground everybody obeys
    const es = l.map(i => this.sim.get(i)).filter(Boolean);
    if (es.length > 1) {
      let k = es.filter(e => e.pl === this.pl && e.kind === 'u');
      if (!k.length) k = es.filter(e => e.pl === this.pl);
      l = (k.length ? k : es.slice(0, 1)).map(e => e.id);
    }
    this.sel = l.slice(0, 120);
    for (const e of this.ents()) e.sel = true;
    this.sub = 0;
    this.page = '';
    this.mode = null;
    const f = this.ents()[0];
    if (f && f.pl === this.pl) {
      play('sel_' + f.def.f);
      if (f.kind === 'u') this.speak('select');
    }
  }

  // The most important unit of the selection answers, unless a story dialogue is running
  speak(what, x) {
    const id = this.active();
    if (id && DEF[id].kind === 'u' && !this.game.talking) voice[what](id, x);
  }

  types() {
    const m = new Map();
    for (const e of this.ents()) if (e.pl === this.pl && e.kind !== 'n') m.set(e.def.id, (m.get(e.def.id) || 0) + 1);
    return [...m.keys()].sort((a, b) => (DEF[b].ab ? 1 : 0) - (DEF[a].ab ? 1 : 0) || (DEF[b].sup || 0) - (DEF[a].sup || 0));
  }

  active() { const t = this.types(); return t[this.sub % (t.length || 1)]; }
  pick(px, py, only) {
    let best = null, bs = 1.15;
    const v = this.view, sc = v.scale;
    for (const e of this.sim.list) {
      if (e.dead || !v.shows(e) || e.cover || (only && !only(e))) continue;
      const [x, y, z] = v.posOf(e),
        h = e.kind === 'b' ? .8 : e.t === 'post' ? .9 : e.kind === 'n' ? .4 : .6 * e.scale,
        [sx, sy, sz] = v.screen(x, y + h, z);
      if (sz > 1) continue;
      const r = (e.kind === 'b' ? e.def.size * .52 : Math.max(.55, e.r * 1.25)) * sc,
        d = hyp(sx - px, sy - py) / r + (e.kind === 'u' ? 0 : e.kind === 'b' ? .15 : .1);
      if (d < bs) { bs = d; best = e; }
    }
    return best;
  }

  box(x0, y0, x1, y1) {
    const [a, b, c, d] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
    const all = this.sim.list.filter(e => {
      if (e.dead || e.pl < 0 || (e.pl !== this.pl && !this.lab)) return false;
      const [x, y, z] = this.view.posOf(e), [sx, sy, sz] = this.view.screen(x, y + .5, z);
      return sz < 1 && sx > a && sx < c && sy > b && sy < d;
    });
    if (!this.lab) return all.map(e => e.id);
    // the largest group in the box
    const n = {};
    for (const e of all) if (e.kind === 'u') n[e.pl] = (n[e.pl] || 0) + 1;
    const pl = +Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    return all.filter(e => (pl >= 0 ? e.pl === pl : true)).map(e => e.id);
  }

  sameType(def) {
    const lab = this.lab;
    this.lab = null; // only of the same owner
    const l = this.box(0, 0, innerWidth, innerHeight).filter(i => this.sim.get(i).def === def);
    this.lab = lab;
    return l;
  }

  // ---------- mouse ----------
  down(e) {
    if (this.game.paused) return;
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    const g = this.view.ground(e.clientX, e.clientY);
    if (e.button === 1) {
      e.preventDefault();
      this.pan = [e.clientX, e.clientY];
      return;
    }
    if (e.button === 2) {
      if (this.mode) { this.mode = null; return; }
      const t = this.pick(e.clientX, e.clientY),
        mine = this.ents().filter(o => o.pl === this.pl),
        res = mine.some(o => o.def.worker || o.def.hq) && !(t && this.sim.hostile(this.pl, t.pl)) && this.resourceAt(e.clientX, e.clientY),
        wreck = !res && !(t && t.kind !== 'n') && this.wreckAt(g);
      if (wreck) this.salvage(wreck, null, e.shiftKey); else this.smart(g, res || t, e.shiftKey);
      return;
    }
    if (e.button) return;
    if (this.mode) { this.target(g, this.pick(e.clientX, e.clientY), e.shiftKey); return; }
    this.drag = [e.clientX, e.clientY];
  }

  move(e) {
    this.mouse = { x: e.clientX, y: e.clientY, in: true };
    if (this.pan) {
      const k = 1 / this.view.scale;
      this.view.look.x -= (e.clientX - this.pan[0]) * k;
      this.view.look.z -= (e.clientY - this.pan[1]) * k * 1.3;
      this.pan = [e.clientX, e.clientY];
    }
    if (this.mmDrag) this.miniClick(e);
  }

  up(e) {
    if (e.button === 1) this.pan = null;
    this.mmDrag = false;
    if (!this.drag || e.button) return;
    const [x, y] = this.drag;
    this.drag = null;
    if (hyp(e.clientX - x, e.clientY - y) > 7) {
      const l = this.box(x, y, e.clientX, e.clientY);
      if (l.length || !e.shiftKey) this.select(l, e.shiftKey);
      return;
    }
    const t = this.pick(e.clientX, e.clientY);
    if (!t) {
      if (!e.shiftKey) this.select([]);
      return;
    }
    const now = performance.now(), dbl = this.lastPick === t.id && now - this.lastPickT < 350;
    this.lastPick = t.id;
    this.lastPickT = now;
    if (t.pl === this.pl && (dbl || e.ctrlKey)) this.select(this.sameType(t.def), e.shiftKey);
    else if (e.shiftKey && this.sel.includes(t.id)) this.select(this.sel.filter(i => i !== t.id));
    else this.select([t.id], e.shiftKey);
  }

  // Right click with workers or a main building: a resource wins over whoever stands in front of it
  resourceAt(px, py) { return this.pick(px, py, e => e.kind === 'n' && e.t !== 'post' || (e.def?.gas && e.pl === this.pl && e.prog >= 1)); }
  // Survivor workers can do something with a wreck: drive it again if that is possible and paid for, otherwise strip it
  wreckAt(g) {
    if (this.p.f !== 's' || !this.ents().some(e => e.pl === this.pl && e.def.worker)) return null;
    return this.sim.remains.filter(r =>
      r.mech && r.v > .01 && (this.view.lit(r.x, r.y) || r.seen) && hyp(r.x - g.x, r.y - g.y) < DEF[r.def].r + .7).sort(
      (a, b) => hyp(a.x - g.x, a.y - g.y) - hyp(b.x - g.x, b.y - g.y)
    )[0];
  }

  salvage(r, how, q) {
    const s = this.sim, d = DEF[r.def], c = s.fixCost(d),
      w = this.ents().filter(e => e.pl === this.pl && e.def.worker),
      pays = this.p.res[0] >= c[0] && this.p.res[1] >= c[1];
    if (!w.length) return;
    if (how === 'fix' && !drivable(d)) { s.err(this.pl, 'Too far gone: this one can only be stripped'); return; }
    if (how === 'fix' && !this.afford(c)) return;
    how ||= drivable(d) && pays ? 'fix' : 'strip';
    s.order((how === 'fix' ? w.slice(0, 1) : w).map(u => u.id), { t: 'salvage', id: r.id, how }, q);
    this.view.mark(r.x, r.y, 0xffd84a);
    play('order');
    this.speak('order');
  }

  smart(g, t, q) {
    const s = this.sim, es = this.ents().filter(e => e.pl === this.pl);
    if (!es.length) return;
    const us = es.filter(e => e.kind === 'u').map(e => e.id);
    if (t?.t === 'post') { // soldiers go and take it; everybody else only walks there
      g = s.beside(t, es[0].x, es[0].y);
      t = null;
      const men = us.filter(i => s.holds(s.get(i)));
      if (men.length) {
        s.order(us, { t: 'amove', ...g }, q);
        this.view.mark(g.x, g.y, 0xffc040);
        play('order');
        this.speak('order', 1);
        return;
      }
      if (us.length) s.err(this.pl, 'Only soldiers on the ground can hold an outpost');
    }
    if (!us.length) {
      for (const b of es) if (trains(b.def.id).length) s.setRally(
        b.id, t?.kind === 'n' ? t.x : g.x, t?.kind === 'n' ? t.y : g.y, t?.kind === 'n' || t?.def?.gas ? t.id : 0
      );
      this.view.mark(t?.kind === 'n' ? t.x : g.x, t?.kind === 'n' ? t.y : g.y, 0xffd84a);
      play('order');
      return;
    }
    play('order');
    if (t && s.hostile(this.pl, t.pl) && !t.def.inert) {
      s.order(us, { t: 'attack', id: t.id }, q);
      this.view.mark(t.x, t.y, 0xff4030);
      this.speak('order', 1);
      return;
    }
    if (t?.kind === 'n' || (t?.def?.gas && t.pl === this.pl && t.prog >= 1)) {
      if (t.kind === 'n' && t.t === 'gas') { s.err(this.pl, `Build this first: ${BUILDINGS[FACTIONS[this.p.f].gas].n}`); return; }
      if (t.def?.auto) { s.err(this.pl, 'The tap works on its own'); return; }
      s.order(us, { t: 'gather', id: t.id }, q);
      this.view.mark(t.x, t.y, 0x5dff6a);
      return;
    }
    if (t && t.pl === this.pl && this.p.f === 's' && (t.hp < t.hpMax || t.prog < 1) && (t.kind === 'b' || t.def.tags.includes('mech'))) {
      const w = us.filter(i => s.get(i).def.worker && i !== t.id);
      if (w.length) {
        s.order(w, { t: 'repair', id: t.id }, q);
        this.view.mark(t.x, t.y, 0xffd84a);
        return;
      }
    }
    if (t && t.kind === 'u' && t.pl === this.pl && !us.includes(t.id)) { s.order(us, { t: 'follow', id: t.id }, q); return; }
    s.order(us, { t: 'move', x: g.x, y: g.y }, q);
    this.view.mark(g.x, g.y, 0x5dff6a);
    this.speak('order');
  }

  target(g, t, q) { // left click while a command waits for a target
    const m = this.mode, s = this.sim,
      us = this.ents().filter(e => e.pl === this.pl && (e.kind === 'u' || m.t === 'ability')).map(e => e.id);
    if (m.t === 'place') {
      const b = BUILDINGS[m.def];
      if (this.lab.place(m.def, b ? this.ghostAt(m.def) : g, q) && b && !q) this.mode = null;
      return;
    }
    if (m.t === 'land') {
      const u = this.ents().find(e => e.pl === this.pl && e.def.house === m.def), G = this.ghostAt(m.def);
      if (u && s.orderLand(u.id, G.x, G.y, q)) {
        this.view.mark(G.x, G.y, 0x5dff6a);
        play('order');
        this.mode = null;
      }
      return;
    }
    if (m.t === 'build') {
      const G = this.ghostAt(m.def), why = this.unfit(m.def, G);
      if (why) { s.err(this.pl, why); return; }
      const jobs = e => e.q.filter(o => o.t === 'build').length + (e.q[0]?.t === 'repair' && s.get(e.q[0].id)?.prog < 1 ? 1 : 0),
        w = this.ents().filter(e => e.pl === this.pl && e.def.worker).sort((a, b) =>
          jobs(a) - jobs(b) || hyp(a.x - G.x, a.y - G.y) - hyp(b.x - G.x, b.y - G.y))[0];
      if (!w) { this.mode = null; return; }
      if (!this.afford(BUILDINGS[m.def].cost)) return;
      if (s.orderBuild(w.id, m.def, G.x, G.y, q)) {
        play('order');
        if (!q) { this.mode = null; this.page = ''; }
      }
      return;
    }
    if (m.t === 'strip' || m.t === 'fix') {
      const r = this.wreckAt(g);
      if (r) {
        this.salvage(r, m.t, q);
        if (!q) this.mode = null;
      } else s.err(this.pl, 'Click a wreck');
      return;
    }
    if (m.t === 'ability') {
      s.ability(us, m.ab, g.x, g.y, q);
      const line = { snipe: 'n', strike: 'k', sunfall: 'k' }[m.ab];
      if (line && !this.game.talking) voice.say(m.ab === 'sunfall' ? 'r_silo' : 'e_rail', line, 1);
      this.view.mark(g.x, g.y, 0x66ccff);
      play('order');
      if (!q) this.mode = null;
      return;
    }
    if (m.t === 'favour') {
      if (s.special(this.pl, m.ab, g.x, g.y)) {
        this.view.mark(g.x, g.y, 0x66ccff);
        play('order');
        this.mode = null;
      }
      return;
    }
    if (t?.t === 'post' && us.length) g = s.beside(t, s.get(us[0]).x, s.get(us[0]).y);
    if (t && s.hostile(this.pl, t.pl) && m.t === 'amove') s.order(us, { t: 'attack', id: t.id }, q);
    else if (m.t === 'repair') {
      if (t && t.pl === this.pl) s.order(us, { t: 'repair', id: t.id }, q);
    } else s.order(us, { t: m.t, x: g.x, y: g.y }, q);
    this.view.mark(g.x, g.y, m.t === 'amove' ? 0xff4030 : 0x5dff6a);
    play('order');
    this.speak('order', m.t === 'amove');
    if (!q) this.mode = null;
  }

  afford(c) {
    const r = this.p.res;
    if (r[0] < c[0]) return this.sim.err(this.pl, 'Not enough ore');
    if (r[1] < c[1]) return this.sim.err(this.pl, `Not enough ${FACTIONS[this.p.f].second}`);
    return true;
  }

  ghostAt(id) {
    const d = BUILDINGS[id], g = this.view.ground(this.mouse.x, this.mouse.y);
    if (d.gas) {
      const n = this.sim.list.filter(e => e.kind === 'n' && e.t === 'gas' && !e.cover).sort((a, b) =>
        hyp(a.x - g.x, a.y - g.y) - hyp(b.x - g.x, b.y - g.y))[0];
      if (n && hyp(n.x - g.x, n.y - g.y) < 3) return { x: n.x, y: n.y };
    }
    const o = d.size % 2 ? .5 : 0;
    return { x: Math.round(g.x - o) + o, y: Math.round(g.y - o) + o };
  }

  miniClick(e) {
    const r = this.mm.getBoundingClientRect(), N = this.sim.N,
      x = Math.max(1, Math.min(N - 1, (e.clientX - r.left) / r.width * N)),
      y = Math.max(1, Math.min(N - 1, (e.clientY - r.top) / r.height * N));
    if (e.type === 'pointerdown' && e.button === 2) { this.smart({ x, y }, null, e.shiftKey); return; }
    if (e.type === 'pointerdown' && this.mode && this.mode.t !== 'build' && this.mode.t !== 'land') { this.target({ x, y }, null, e.shiftKey); return; }
    if (this.mmDrag) this.center(x, y);
  }

  center(x, y) { this.view.look.x = x; this.view.look.z = y; }

  // ---------- keyboard ----------
  key(e) {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    const g = this.game;
    if (e.code === 'F10' || (e.code === 'Escape' && (g.paused || (!this.mode && !this.page && !this.sel.length)))) {
      e.preventDefault();
      g.pause(!g.paused);
      return;
    }
    if (g.paused) return;
    this.keys[e.code] = true;
    if (e.code === 'Escape') {
      if (this.mode) this.mode = null;
      else if (this.page) this.page = '';
      else {
        const b = this.ents()[0];
        if (b?.kind === 'b' && b.pl === this.pl && (b.q.length || b.prog < 1)) this.sim.cancel(b.id);
        else this.select([]);
      }
      return;
    }
    if (/^Digit[0-9]$/.test(e.code)) {
      const n = e.code[5];
      e.preventDefault();
      if (e.ctrlKey || e.altKey) this.groups[n] = [...this.sel];
      else if (e.shiftKey) this.groups[n] = [...new Set([...(this.groups[n] || []), ...this.sel])];
      else {
        const l = (this.groups[n] || []).filter(i => this.sim.get(i));
        if (l.length) {
          this.select(l);
          const t = performance.now();
          if (this.tap.n === n && t - this.tap.t < 350) { const u = this.sim.get(l[0]); this.center(u.x, u.y); }
          this.tap = { n, t };
        }
      }
      return;
    }
    if (e.code === 'F1') {
      e.preventDefault();
      this.idle();
      return;
    }
    if (e.code === 'F2') {
      e.preventDefault();
      this.select(this.sim.units(this.pl, u => !u.def.worker && !u.def.house && u.def.id !== 'r_thresh').map(u => u.id));
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      this.sub++;
      return;
    }
    if (e.code === 'Delete' && this.lab) { this.lab.drop(); return; }
    if (e.code === 'KeyH' && this.ses.mis.arena) { this.bare(); return; }
    if (e.code === 'KeyM' && this.ses.mis.arena) { this.chart(); return; }
    if (e.code === 'KeyP' && this.ses.mis.arena) { this.game.halt(); return; }
    if ((e.key === '+' || e.key === '-') && this.ses.mis.arena) { this.game.hurry(e.key === '+' ? 1 : -1); return; }
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.ses.mis.arena) this.follow = !this.follow;
      else if (this.lastSpot) this.center(this.lastSpot.x, this.lastSpot.y);
      return;
    }
    if (e.code === 'Backspace') {
      const h = this.sim.builds(this.pl, b => b.def.hq);
      if (h.length) { this.hqi = ((this.hqi ?? -1) + 1) % h.length; this.center(h[this.hqi].x, h[this.hqi].y); }
      return;
    }
    const v = ['KeyJ', 'KeyK', 'KeyL'].indexOf(e.code);
    if (v >= 0 && !e.ctrlKey && !e.altKey && !e.metaKey) { this.favour(specials(this.p.f)[v]); return; }
    const i = KEYS.indexOf(e.code);
    if (i >= 0 && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); this.press(i, e.shiftKey); }
  }

  // One of the favours was asked for: do it at once, or let the player point at a place
  favour(A) {
    const s = this.sim, p = this.p;
    if (p.watch) return;
    play('click');
    if (this.mode?.ab === A.id) { this.mode = null; return; }
    const wait = (p.ready[A.id] || 0) > s.tick, poor = A.en && p.res[1] < A.en;
    if (A.type === 'self' || p.tier < A.tier || wait || poor) {
      if (s.special(this.pl, A.id, 0, 0)) play('order');
      return;
    }
    this.mode = { t: 'favour', ab: A.id };
  }

  idle() {
    const w = this.sim.units(this.pl, u => u.def.worker && !u.q.length);
    if (!w.length) return;
    this.idi = ((this.idi ?? -1) + 1) % w.length;
    this.select([w[this.idi].id]);
    this.center(w[this.idi].x, w[this.idi].y);
  }

  press(i, shift) {
    this.cards = this.build();
    const c = this.cards[i];
    if (!c) return;
    play('click');
    if (c.off) {
      if (c.why) this.sim.err(this.pl, c.why);
      return;
    }
    c.run(shift);
    this.hud();
  }

  // ---------- messages ----------
  toast(msg, cls = '') {
    const b = $('toasts'), d = document.createElement('div');
    d.className = cls;
    d.textContent = msg;
    b.append(d);
    while (b.children.length > 4) b.firstChild.remove();
    setTimeout(() => d.remove(), cls === 'err' ? 2200 : 4200);
  }

  event(e) {
    if (e.t === 'dark' && e.pl === this.pl && !(this.darkAt > this.ses.time - 30)) {
      this.darkAt = this.ses.time;
      this.toast('Power is running out! Everything slows down.', 'warn');
      play('alarm');
    }
    if (e.t === 'headless' && e.pl === this.pl) {
      this.toast('The last core is gone. The swarm has lost its mind!', 'warn');
      play('alarm');
    }
    if (e.t === 'starved' && e.pl === this.pl && !(this.hungry > this.ses.time - 25)) {
      this.hungry = this.ses.time;
      this.toast('A Thresher has nothing left to eat');
      this.lastSpot = { x: e.x, y: e.y };
      this.pings.push({ x: e.x, y: e.y, t: 0, c: '#66d0ff' });
    }
    if (e.t === 'tame' && e.pl === this.pl) this.toast(`Tamed: ${this.sim.get(e.id)?.def.n}`);
    if (e.t === 'fixed' && e.pl === this.pl) this.toast(`${DEF[e.def].n} is running again`);
    if (e.t === 'spawn' && !this.lab && e.pl === this.pl && this.ses.time > 5 && !this.game.talking) voice.say(e.def, 'r');
    if (e.t === 'err' && e.pl === this.pl) {
      const n = performance.now();
      if (this.em === e.msg && n - this.et < 900) return;
      this.em = e.msg;
      this.et = n;
      this.toast(e.msg, 'err');
      play('err');
    } else if (e.t === 'launch') {
      this.toast(e.pl === this.pl ? 'Warhead launched' : 'Warhead in the air! Get away from the mark', e.pl === this.pl ? '' : 'warn');
      this.lastSpot = { x: e.x, y: e.y };
      this.pings.push({ x: e.x, y: e.y, t: -8, c: '#ff4030' });
    } else if (e.t === 'post' || e.t === 'raid') {
      const n = this.sim.byId.get(e.id).def.n, was = e.t === 'raid' ? e.pl : e.was,
        foe = FACTIONS[this.sim.players[e.by].f].name,
        of = i => i >= 0 && !this.sim.hostile(this.pl, i);
      if (e.own === this.pl) this.toast(`${n} taken`);
      else if (of(was)) {
        this.toast(e.t === 'raid' ? `${foe} are taking the ${n}!` : `${n} lost!`, 'warn');
        play('alarm');
        this.pings.push({ x: e.x, y: e.y, t: 0, c: '#ff4030' });
      } else if (e.own >= 0 && !of(e.own)) this.toast(`${foe} have taken ${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`); else return;
      this.lastSpot = { x: e.x, y: e.y };
    } else if (e.t === 'marked' && e.pl === this.pl) {
      if (this.view.lit(e.x, e.y) || this.sim.near(e.x, e.y, 4, o => o.pl === this.pl).length) {
        this.toast(e.ab === 'wither' ? 'Something is drinking the life out of the ground!' : 'Target laser! The fleet is about to fire');
        this.lastSpot = { x: e.x, y: e.y };
      }
    } else if (e.t === 'built' && e.pl === this.pl) {
      play('built');
      this.toast(`${DEF[e.def].n} complete`);
      const b = this.sim.get(e.id);
      if (b) this.lastSpot = { x: b.x, y: b.y };
    } else if (e.t === 'upgrade' && e.pl === this.pl) {
      play('built');
      this.toast(`${UPGRADES[e.up].n[this.p.f]} ${'I'.repeat(e.lvl)} researched`);
    } else if (e.t === 'learned' && e.pl === this.pl) {
      play('built');
      this.toast(`${ABILITIES[e.ab].n} researched`);
    } else if (e.t === 'tier' && e.pl === this.pl) {
      play('built');
      const A = specials(this.p.f).find(a => a.tier === e.lvl);
      this.toast(`${BUILDINGS[FACTIONS[this.p.f].hq].n} ${ROMAN[e.lvl]}${e.first && A ? `. New favour: ${A.n}` : ''}`);
      this.lastSpot = { x: e.x, y: e.y };
    } else if (e.t === 'trained' && UNITS[e.def].only) {
      const b = this.sim.byId.get(e.id);
      if (e.pl === this.pl) this.toast(`${UNITS[e.def].n} is ready`);
      if (b && e.pl === this.pl) this.lastSpot = { x: b.x, y: b.y };
    } else if (e.t === 'cast' && ABILITIES[e.ab].tier > 1 && this.sim.hostile(this.pl, e.pl)
        && this.sim.near(e.x, e.y, 7, o => o.pl === this.pl).length) {
      this.toast(`${FACTIONS[this.sim.players[e.pl].f].name}: ${ABILITIES[e.ab].n}!`, 'warn');
      this.lastSpot = { x: e.x, y: e.y };
      this.pings.push({ x: e.x, y: e.y, t: 0, c: '#ff4030' });
    }
  }

  alerts() {
    const s = this.sim, v = this.view;
    for (const e of s.list) if (e.pl === this.pl && !e.dead && s.tick - e.hurtAt < 12) {
      if (hyp(e.x - v.look.x, e.y - v.look.z) < v.zoom * .7) continue;
      if (s.tick - this.lastAlert > 200) {
        this.lastAlert = s.tick;
        this.toast(
          e.kind === 'b' ? 'Your base is under attack!' : e.def.worker ? 'Your workers are under attack!' : 'Your troops are in combat!',
          'warn'
        );
        play('alarm');
        this.lastSpot = { x: e.x, y: e.y };
        this.pings.push({ x: e.x, y: e.y, t: 0, c: '#ff4030' });
      }
      break;
    }
  }

  // ---------- every frame ----------
  frame(dt) {
    this.dt = dt;
    const v = this.view, m = this.mouse, L = v.look, N = this.sim.N, sp = dt * v.zoom * 1.15;
    let dx = 0, dy = 0;
    if (this.keys.ArrowLeft) dx--;
    if (this.keys.ArrowRight) dx++;
    if (this.keys.ArrowUp) dy--;
    if (this.keys.ArrowDown) dy++;
    if (m.in && !this.drag && !this.pan && this.game.edge) {
      if (m.x < 8) dx--;
      if (m.x > innerWidth - 8) dx++;
      if (m.y < 8) dy--;
      if (m.y > innerHeight - 8) dy++;
    }
    if (dx || dy || this.pan || this.mmDrag) this.follow = false;
    const to = this.follow && this.ses.m.focus;
    if (to) { // spectators: the camera goes where the blows fall
      const k = Math.hypot(to.x - L.x, to.y - L.z) > 30 ? 1 : Math.min(1, dt * .9); // to the other end of the map there is a cut
      L.x += (to.x - L.x) * k;
      L.z += (to.y + 1.5 - L.z) * k;
    }
    this.vx = (this.vx || 0) + (dx - (this.vx || 0)) * Math.min(1, dt * 14);
    this.vy = (this.vy || 0) + (dy - (this.vy || 0)) * Math.min(1, dt * 14);
    L.x = Math.max(4, Math.min(N - 4, L.x + this.vx * sp));
    L.z = Math.max(4, Math.min(N - 2, L.z + this.vy * sp));
    this.sel = this.sel.filter(i => this.sim.get(i));
    if (this.mode && !this.sel.length && this.mode.t !== 'favour' && this.mode.t !== 'place') this.mode = null;
    this.ghost = null;
    this.aim = null;
    // While Shift is held, or while another building is being placed, the plans of everybody are visible
    this.plans = this.planning || this.mode?.t === 'build' ? this.planned(this.mode?.t === 'build') : null;
    if (this.mode?.t === 'build' || this.mode?.t === 'land') {
      const G = this.ghostAt(this.mode.def);
      this.ghost = { def: BUILDINGS[this.mode.def], ...G, bad: !!this.unfit(this.mode.def, G) };
    }
    if (this.mode?.t === 'place') {
      const b = BUILDINGS[this.mode.def], g = v.ground(m.x, m.y);
      if (b) {
        const G = this.ghostAt(this.mode.def);
        this.ghost = { def: b, ...G, bad: !room(this.sim, b.id, G.x, G.y) };
      } else this.aim = { ...g, r: UNITS[this.mode.def].r };
    }
    if (this.mode?.t === 'ability' || this.mode?.t === 'favour') {
      const g = v.ground(m.x, m.y);
      this.aim = { ...g, r: ABILITIES[this.mode.ab].r || .8 };
    }
    if (this.pic && !this.pic.e.dead) v.portrait($('pic'), this.pic.id, dt, this.pic.e, voice.talking(this.pic.id));
    v.canvas.style.cursor = this.mode ? 'crosshair' : 'default';
    this.ht = (this.ht || 0) + dt;
    if (this.ht > .1) {
      this.ht = 0;
      this.hud();
      if (this.lab) this.lab.read(); else this.alerts();
      this.mini(.1);
    }
    this.draw();
  }

  // ---------- plans: orders that wait in line ----------
  get planning() { return this.keys.ShiftLeft || this.keys.ShiftRight; }
  // Buildings that workers are going to put up: all of them, or only those of the selected workers
  planned(all) {
    return (all
      ? this.sim.list.filter(e => e.kind === 'u' && e.pl === this.pl && e.def.worker && !e.dead)
      : this.ents().filter(e => e.pl === this.pl && e.kind === 'u')).flatMap(u => u.q.filter(o => o.t === 'build').map(
      o => ({ def: BUILDINGS[o.def], x: o.x, y: o.y })
    ));
  }

  // Why something cannot be built there: the rules, or another plan that is in the way
  unfit(id, G) {
    const d = BUILDINGS[id], near = p => Math.max(Math.abs(p.x - G.x), Math.abs(p.y - G.y)) < (p.def.size + d.size) / 2 - .01;
    const self = this.mode?.t === 'land' ? this.ents().find(e => e.def.house === id)?.id : 0;
    return this.sim.canPlace(this.pl, id, G.x, G.y, false, self) || (this.planned(true).some(near) ? 'Something is planned here already' : null);
  }

  // Where an order leads: [x, y, colour]
  goal(o) {
    const e = o.id && this.sim.get(o.node || o.id),
      r = o.t === 'salvage' && this.sim.remains.find(r => r.id === o.id),
      G = '#7dff8a', Y = '#ffd84a';
    if (o.t === 'attack') return e && [e.x, e.y, '#ff6a50'];
    if (o.t === 'gather') return e && [e.x, e.y, '#7fd8ea'];
    if (o.t === 'follow') return e && [e.x, e.y, G];
    if (o.t === 'repair' || o.t === 'salvage') return (e || r) && [(e || r).x, (e || r).y, Y];
    if (o.x === undefined) return null;
    const [x, y] = o.via || [o.x, o.y]; // a group shares one point
    return [x, y, o.t === 'amove' ? '#ff6a50' : o.t === 'build' || o.t === 'land' ? Y : o.t === 'cast' ? '#66ccff' : G];
  }

  // The way through all orders of the selected units, with numbers. Shared stretches are only drawn once
  drawPlans() {
    const g = this.og, v = this.view, done = new Set(), marks = new Map(),
      at = (x, y) => v.screen(x, Math.max(0, v.groundY(x, y)) + .12, y),
      line = (a, b, c, w) => {
        const k = [a, b].flat().map(n => n.toFixed(1)).join();
        if (done.has(k)) return;
        done.add(k);
        const p = at(...a), q = at(...b);
        if (p[2] > 1 || q[2] > 1) return;
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(p[0], p[1]);
        g.lineTo(q[0], q[1]);
        g.stroke();
      },
      ends = [];
    g.setLineDash([10, 6]);
    g.lineDashOffset = -v.time * 26 % 16; // the dashes run in the direction of travel
    for (const u of this.ents()) {
      if (u.kind !== 'u' || u.pl !== this.pl) continue;
      let a = [u.x, u.y], n = 0;
      for (const o of u.q) {
        const p = this.goal(o);
        if (!p) continue;
        line(a, [p[0], p[1]], p[2] + (n ? 'dd' : '77'), n ? 2.5 : 1.5);
        a = [p[0], p[1]];
        n++;
        const k = a.map(n => n.toFixed(1)).join();
        if (!marks.has(k)) marks.set(k, [...p, n]);
        if (o.t === 'patrol') line(a, [o.x0, o.y0], p[2] + '99', 2);
      }
      ends.push(a);
    }
    // the next step, while it is being chosen
    if (this.mouse.in && ends.length && this.planning) {
      const m = v.ground(this.mouse.x, this.mouse.y), G = this.ghost || m,
        c = this.mode?.t === 'amove' ? '#ff6a50' : this.mode ? '#ffd84a' : '#ffffff';
      for (const a of ends.slice(0, 12)) line(a, [G.x, G.y], c + '66', 1.5);
    }
    g.setLineDash([]);
    g.font = '700 12px "Segoe UI",sans-serif';
    g.textAlign = 'center';
    for (const [x, y, c, n] of marks.values()) {
      const p = at(x, y);
      if (p[2] > 1) continue;
      g.fillStyle = '#000b';
      g.strokeStyle = c;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p[0], p[1], 10, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = '#fff';
      g.fillText(n, p[0], p[1] + 4);
    }
  }

  // Where the bars of a building hang: above most of it, but still on the screen for tall ones
  top(e) { return Math.max(e.def.size * .55 + .8, this.view.model(e.def.id).M.h * .82); }
  // What a building of one's own is making: its picture and how far it has got
  drawWork(e, sx, sy) {
    const j = e.q[0], id = e.uid || j?.u, k = e.uid || e.prog < 1 ? e.prog : j.t / j.T, g = this.og, W = 62,
      H = 24, x = Math.round(sx - W / 2 - (id ? H / 2 : 0)), y = Math.round(sy);
    g.fillStyle = '#000c';
    g.fillRect(x - 2, y - 2, W + 4 + (id ? H : 0), H + 4);
    if (id) {
      const I = (this.im ||= {})[id] ||= Object.assign(new Image(), { src: this.game.icons[id] || '' });
      if (I.complete && I.naturalWidth) g.drawImage(I, x, y, H, H);
    }
    const X = x + (id ? H : 0);
    g.fillStyle = '#3a2c18';
    g.fillRect(X + 3, y + 7, W - 6, 10);
    g.fillStyle = j?.up || j?.ab ? '#66ccff' : '#ffb84a';
    g.fillRect(X + 3, y + 7, (W - 6) * Math.max(.02, Math.min(1, k)), 10);
    g.fillStyle = '#fff';
    for (let i = 1; i < e.q.length; i++) g.fillRect(X - 3 + i * 6, y + H - 4, 4, 3); // one dot for each that waits
  }

  // Circle on the ground, e.g. the reach of a siege tank
  reach(x, y, r, c) {
    const g = this.og, v = this.view;
    g.strokeStyle = c;
    g.lineWidth = 1.5;
    g.setLineDash([9, 7]);
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = i / 72 * 6.2832, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, p = v.screen(X, Math.max(0, v.groundY(X, Y)) + .1, Y);
      i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
    }
    g.stroke();
    g.setLineDash([]);
  }

  draw() {
    const g = this.og, v = this.view, s = this.sim;
    g.clearRect(0, 0, innerWidth, innerHeight);
    const sc = v.scale;
    {
      const T = this.ents().filter(e => e.def?.siege && e.pl === this.pl && (e.sieged || this.hover === 'siege'));
      for (const e of T.slice(0, 6)) {
        const [x, , z] = v.posOf(e);
        this.reach(x, z, e.def.siege.rg + e.r, e.sieged ? '#ffb35acc' : '#ffb35a77');
        if (T.length === 1) this.reach(x, z, e.def.siege.min + e.r, '#ff5a3a99');
      }
    }
    // how far a dynamo blows
    {
      const G = this.ghost;
      if (G?.def.boom) this.reach(G.x, G.y, GRID.blast, '#ff5a3a99');
      for (const e of this.ents()) if (e.def?.boom && e.pl === this.pl) this.reach(e.x, e.y, GRID.blast, '#ff5a3a99');
    }
    if (this.p.f === 's' && this.ents().some(e => e.pl === this.pl && e.def.worker)) { // wrecks within sight, for those who can use them
      const w = this.wreckAt(v.ground(this.mouse.x, this.mouse.y));
      for (const r of s.remains) {
        if (!r.mech || !(v.lit(r.x, r.y) || r.seen)) continue;
        const [x, y, z] = v.screen(r.x, v.groundY(r.x, r.y), r.y);
        if (z > 1 || x < -40 || y < -40 || x > innerWidth + 40 || y > innerHeight + 40) continue;
        const d = DEF[r.def];
        this.reach(r.x, r.y, d.r + .25, drivable(d) ? '#ffd27acc' : '#ffd27a55');
        if (r.fix) {
          const W = 40;
          g.fillStyle = '#000a';
          g.fillRect(x - W / 2 - 1, y - 34, W + 2, 6);
          g.fillStyle = '#ffd27a';
          g.fillRect(x - W / 2, y - 33, W * r.fix, 4);
        }
        if (r === w) {
          const c = s.fixCost(d),
            t = drivable(d) ? `${d.n}: restore for ${c[0]} ore, ${c[1]} aether` : `${d.n}: strip for ${Math.round(r.v)} ore`;
          g.font = '14px "Segoe UI",sans-serif';
          g.textAlign = 'center';
          const q = g.measureText(t).width + 16;
          g.fillStyle = '#000b';
          g.fillRect(x - q / 2, y + 16, q, 22);
          g.fillStyle = '#ffd9a0';
          g.fillText(t, x, y + 32);
        }
      }
    }
    for (const e of s.list) {
      if (e.dead || e.kind !== 'b' || e.pl !== this.pl || !(e.q.length || e.prog < 1) || e.def.inert) continue;
      const [x, y, z] = v.screen(e.x, v.groundY(e.x, e.y) + this.top(e), e.y);
      if (z < 1 && x > -60 && x < innerWidth + 60 && y > -20 && y < innerHeight) this.drawWork(
        e, x, y - (e.sel || e.hp < e.hpMax ? 32 : 16)
      );
    }
    if (this.planning) this.drawPlans();
    for (const e of s.list) {
      if (e.dead || e.kind === 'n' || !(e.sel || (e.hp < e.hpMax && v.lit(e.x, e.y))) || !v.shows(e) || e.def.inert) continue;
      const [x, y, z] = v.posOf(e), [sx, sy, sz] = v.screen(x, y + (e.kind === 'b' ? this.top(e) : e.r * 1.1 + 1.05 * e.scale), z);
      if (sz > 1 || sx < -50 || sx > innerWidth + 50 || sy < -20 || sy > innerHeight) continue;
      const w = Math.max(18, e.r * 1.7 * sc), k = e.hp / e.hpMax, h = 4;
      let Y = sy;
      g.fillStyle = '#000a';
      g.fillRect(sx - w / 2 - 1, Y - 1, w + 2, h + 2);
      g.fillStyle = e.pl !== this.pl && s.hostile(this.pl, e.pl) ? '#e8432c' : k > .6 ? '#6fd04a' : k > .3 ? '#e8b13a' : '#e0442e';
      g.fillRect(sx - w / 2, Y, w * k, h);
      {
        const st = v.st.get(e.id);
        if (st) {
          st.bar = Math.max(k, (st.bar ?? k) - this.dt * (st.bar - k > .3 ? 1.1 : .45));
          if (st.bar > k + .004) { g.fillStyle = '#fff3d8'; g.fillRect(sx - w / 2 + w * k, Y, w * (st.bar - k), h); }
        }
      }
      // standing above or below whoever it shoots at; without a target: standing on high ground
      if (e.sel && e.kind === 'u' && e.pl === this.pl && !e.def.air && e.def.w?.[0].rg > 2) {
        const hot = s.tick - e.shotAt < 60, up = hot ? e.slope > 0 : e.z - LV > HIGH.step, low = hot && e.slope < 0;
        if (up || low) {
          const q = low ? -1 : 1, X = sx - w / 2 - 8, M = Y + 2;
          g.fillStyle = low ? '#ff9a4a' : '#9fe8ff';
          g.beginPath();
          g.moveTo(X - 4.5, M + 4 * q);
          g.lineTo(X + 4.5, M + 4 * q);
          g.lineTo(X, M - 4.5 * q);
          g.fill();
        }
      }
      if (w > 30) {
        g.fillStyle = '#0006';
        for (let i = 1; i < w / 8; i++) g.fillRect(sx - w / 2 + i * 8, Y, 1, h);
      }
      if (e.kind === 'b' && e.prog < 1 && e.pl !== this.pl) { g.fillStyle = '#ffd27a'; g.fillRect(sx - w / 2, Y + 6, w * e.prog, 3); }
    }
    // outposts: the circle in which soldiers have to stand, and a dial while they are changing hands
    for (const e of s.posts) if (v.shows(e)) {
      const [x, y, z] = v.screen(e.x, v.groundY(e.x, e.y) + 3.2, e.y), c = i => this.hue(i);
      if (z > 1 || x < -200 || y < -200 || x > innerWidth + 200 || y > innerHeight + 200) continue;
      this.reach(e.x, e.y, POST.r, c(e.own) + (e.sel || e.raid ? 'ee' : '88'));
      if (!v.lit(e.x, e.y) || !(e.raid || e.cap > 0 && e.cap < 1)) continue;
      g.lineWidth = 6;
      g.strokeStyle = '#000a';
      g.beginPath();
      g.arc(x, y, 16, 0, 6.3);
      g.stroke();
      g.lineWidth = 4;
      g.strokeStyle = c(e.own >= 0 ? e.own : e.by);
      g.beginPath();
      g.arc(x, y, 16, -1.571, -1.571 + 6.283 * e.cap);
      g.stroke();
    }
    // seconds until it lands
    for (const n of s.nukes) {
      const [sx, sy, sz] = v.screen(n.x, v.groundY(n.x, n.y) + 1.4, n.y);
      if (sz < 1) {
        g.font = '700 30px Georgia,serif';
        g.textAlign = 'center';
        g.fillStyle = '#000a';
        const t = Math.max(0, Math.ceil((n.at - s.tick) / TICK));
        g.fillText(t, sx + 2, sy + 2);
        g.fillStyle = '#ff6a45';
        g.fillText(t, sx, sy);
      }
    }
    for (const e of this.ents()) if (e.kind === 'b' && e.pl === this.pl && e.rally) {
      const a = v.screen(e.x, v.groundY(e.x, e.y) + .3, e.y), b = v.screen(e.rally.x, v.groundY(e.rally.x, e.rally.y) + .1, e.rally.y);
      g.strokeStyle = '#ffd84aaa';
      g.lineWidth = 2;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.arc(b[0], b[1], 6, 0, 7);
      g.stroke();
    }
    if (this.drag && hyp(this.mouse.x - this.drag[0], this.mouse.y - this.drag[1]) > 7) {
      const [x, y] = this.drag;
      g.fillStyle = '#7dff8a18';
      g.strokeStyle = '#7dff8a';
      g.lineWidth = 1;
      g.fillRect(x, y, this.mouse.x - x, this.mouse.y - y);
      g.strokeRect(x + .5, y + .5, this.mouse.x - x, this.mouse.y - y);
    }
    if (this.ghost?.bad) {
      const why = this.unfit(this.mode.def, this.ghost);
      g.font = '14px "Segoe UI",sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#000b';
      const w = g.measureText(why).width + 16;
      g.fillRect(this.mouse.x - w / 2, this.mouse.y + 26, w, 22);
      g.fillStyle = '#ff8a70';
      g.fillText(why, this.mouse.x, this.mouse.y + 42);
    }
  }

  baseMap() {
    const { map, N } = this.sim, c = (this.base = document.createElement('canvas'));
    c.width = c.height = N;
    const g = c.getContext('2d'), I = g.createImageData(N, N),
      t = { ash: [96, 74, 58], rot: [72, 82, 56], aether: [72, 76, 104] }[map.theme],
      ab = { ash: [150, 50, 14], rot: [60, 130, 30], aether: [80, 56, 170] }[map.theme];
    for (let i = 0; i < N * N; i++) {
      const h = map.H[Math.floor(i / N) * (N + 1) + (i % N)], k = map.cliff[i] ? .3 : .45 + h / LV * .22, a = h < -1;
      for (let j = 0; j < 3; j++) I.data[i * 4 + j] = a ? ab[j] : t[j] * k;
      I.data[i * 4 + 3] = 255;
    }
    g.putImageData(I, 0, 0);
    this.fc = document.createElement('canvas');
    this.fc.width = this.fc.height = N;
    this.fi = this.fc.getContext('2d').createImageData(N, N);
  }

  // Colour of a player for lines and signs, brighter than on the models. Nobody is grey
  hue(i) {
    return i < 0
      ? '#a8a297'
      : '#' + this.view.teamCol(i).map(x => Math.min(255, 70 + Math.sqrt(x) * 215 | 0).toString(16).padStart(2, '0')).join('');
  }

  mini(dt) {
    const g = this.mg, s = this.sim, N = s.N, W = this.mm.width, k = W / N, v = this.view, F = v.fowv, I = this.fi.data;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.base, 0, 0, W, W);
    for (let i = 0; i < N * N; i++) {
      const c = s.creep[i] && F[i] > .2, f = !c && s.flora[i] && F[i] > .2, a = !c && s.ash[i] > s.tick && F[i] > .2;
      I[i * 4] = c ? 92 : f ? 70 : 0;
      I[i * 4 + 1] = c ? 150 : f ? 96 : 0;
      I[i * 4 + 2] = c ? 52 : f ? 40 : 0;
      I[i * 4 + 3] = c ? 130 : f ? 170 : a ? 170 : 255 * (1 - Math.min(1, F[i] * 1.15)) * .92;
    }
    this.fc.getContext('2d').putImageData(this.fi, 0, 0);
    g.drawImage(this.fc, 0, 0, W, W);
    if (this.p.f === 's') for (const r of s.remains) if (r.mech && (r.seen || v.lit(r.x, r.y))) {
      g.fillStyle = '#ffd27a';
      g.fillRect(r.x * k - 1.5, r.y * k - 1.5, 3, 3);
    }
    for (const e of s.posts) { // everybody knows where they are, and whose they are
      const x = e.x * k, y = e.y * k, q = 4.6 + (e.raid ? Math.sin(v.time * 9) * 1.4 : 0);
      g.beginPath();
      g.moveTo(x, y - q);
      g.lineTo(x + q, y);
      g.lineTo(x, y + q);
      g.lineTo(x - q, y);
      g.closePath();
      g.fillStyle = e.own === this.pl ? '#5dff6a' : this.hue(e.own);
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#fff';
      g.stroke();
    }
    for (const e of s.list) {
      if (e.dead || !v.shows(e) || e.cover || e.t === 'post') continue;
      if (e.kind === 'n') {
        g.fillStyle = e.t === 'ore' ? '#7fd8ea' : '#a77bff';
        g.fillRect(e.x * k - 1.5, e.y * k - 1.5, 3, 3);
        continue;
      }
      const c = v.teamCol(e.pl);
      g.fillStyle = e.pl === this.pl ? (e.sel ? '#fff' : '#5dff6a') : `rgb(${c.map(x => Math.min(255, 70 + Math.sqrt(x) * 215 | 0))})`;
      const r = e.kind === 'b' ? e.def.size * k : Math.max(2.6, e.r * 2.2 * k);
      g.fillRect(e.x * k - r / 2, e.y * k - r / 2, r, r);
    }
    g.lineWidth = 2;
    for (const n of s.nukes) {
      g.fillStyle = Math.sin(v.time * 8) > 0 ? '#ff402888' : '#ff402833';
      g.beginPath();
      g.arc(n.x * k, n.y * k, n.r * k, 0, 7);
      g.fill();
    }
    for (const m of s.markers || []) {
      g.strokeStyle = '#ffc040';
      g.beginPath();
      g.arc(m.x * k, m.y * k, 5 + Math.sin(v.time * 4) * 1.5, 0, 7);
      g.stroke();
    }
    for (const p of this.pings) {
      p.t += dt;
      g.strokeStyle = p.c;
      g.beginPath();
      g.arc(p.x * k, p.y * k, Math.max(1, 20 * (1 - (p.t % 1 + 1) % 1)), 0, 7);
      g.stroke();
    }
    this.pings = this.pings.filter(p => p.t < 3);
    g.strokeStyle = '#ffffffcc';
    g.lineWidth = 1.5;
    g.beginPath();
    for (const [i, [x, y]] of [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].entries()) {
      const p = v.ground(x, y);
      i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k);
    }
    g.closePath();
    g.stroke();
  }
}

Object.assign(UI.prototype, card);
