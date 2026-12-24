// The panel of the proving ground: put anything anywhere, for either side, and read off what it does.
import { UNITS, FACTIONS, DEF, TICK, buildable } from '../data.js';
import { SIDES, owner, room, lineUp, targets } from '../range.js';
import { play } from '../audio.js';
import { voice } from '../voice.js';
import { fxName } from './glyphs.js';
import { $ } from './shared.js';

const LAST = 10; // seconds the meter looks back
const SWITCH = {
  still: ['Enemy stands still', 'They neither move nor shoot.'],
  undying: ['Enemy cannot die', 'Whoever is shot down is whole again at once.'],
  fresh: ['No cooldowns', 'Abilities and favours are always ready.'],
  fast: ['Build at once', 'Houses and troops you order are ready immediately.'],
};

export class Lab {
  constructor(ui) {
    Object.assign(this, {
      ui, s: ui.sim, f: ui.game.fac, side: 0, shut: innerWidth < 760, on: { still: true, undying: false, fresh: false, fast: true },
      hits: new Map(),
    });
    this.el = document.createElement('div');
    this.el.id = 'lab';
    this.el.className = 'panel';
    $('hud').append(this.el);
    this.el.onpointerdown = e => {
      const b = e.target.closest('[data-l]');
      if (!b) return;
      const [k, v] = b.dataset.l.split(':');
      play('click');
      this[k](v);
      this.draw();
    };
    this.el.onpointerover = e => {
      const b = e.target.closest('[data-l^="pick:"]'), d = b && DEF[b.dataset.l.slice(5)];
      ui.tip(d ? { n: d.n, cost: d.cost, sup: d.sup, d: d.d + (d.w ? '<br>' + fxName(d.w[0]) : '') } : null);
    };
    this.el.onpointerleave = () => ui.tip(null);
    this.el.oncontextmenu = e => e.preventDefault();
    this.s.log = (src, pl, d) => {
      const h = this.hits.get(src) || this.hits.set(src, { sum: 0, l: [] }).get(src);
      h.sum += d;
      h.l.push([this.s.tick, d]);
    };
    this.apply();
    this.be(owner(this.f, 0));
    this.draw();
  }

  destroy() { this.el.remove(); }
  // Whose units obey: whatever was clicked last
  be(pl) { this.ui.pl = this.ui.view.pl = pl; this.ui.game.theme(this.s.players[pl].f); }

  apply() {
    for (const p of this.s.players) {
      if (p.ally) { p.still = this.on.still; p.undying = this.on.undying; }
      p.dev = this.on.fast;
    }
    this.ui.ses.m.fresh = this.on.fresh;
  }

  // ---------- buttons ----------
  tab(f) {
    this.f = f;
    voice.load(f);
    this.be(owner(f, this.side));
  }

  of(v) {
    this.side = +v;
    this.be(owner(this.f, this.side));
    if (this.ui.mode?.t === 'place') this.pick(this.ui.mode.def);
  }

  pick(id) {
    this.ui.select([]);
    this.be(owner(DEF[id].f, this.side));
    this.ui.mode = { t: 'place', def: id };
    if (innerWidth < 760) this.shut = true; // no room for the field and the panel
  }

  fold() { this.shut = !this.shut; }

  flip(k) { this.on[k] = !this.on[k]; this.apply(); }
  speed(v) { this.ui.game.speed = +v; }
  row() { this.show(lineUp(this.s, this.f, this.side)); }
  foe() { this.show(targets(this.s, owner('s', 1))); }
  show(l) {
    const u = l.filter(e => e.kind === 'u'), e = u[u.length >> 1];
    if (e) this.ui.center(e.x + (e.x < 44 ? 6 : -10), e.y);
  }

  drop() { this.away(this.ui.ents()); }
  clear() { this.away(this.s.list); this.zero(); }
  zero() { this.hits.clear(); }
  away(l) { for (const e of [...l]) if (e.kind !== 'n') this.s.kill(e, null, true); }

  // Left click while something is waiting to be put down; with Shift five at once, or one house after the other
  place(id, g, many) {
    const d = DEF[id], s = this.s, pl = owner(d.f, this.side);
    if (d.kind === 'b') {
      if (!room(s, id, g.x, g.y)) { s.err(this.ui.pl, d.gas ? 'Must be on a free aether well' : 'Space is blocked'); return false; }
      s.build(id, pl, g.x, g.y);
    } else for (let i = 0, n = many ? 5 : 1; i < n; i++) {
      const a = i * 2.4, r = i ? d.r * 2.2 + .2 : 0;
      s.spawn(id, pl, g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, { ang: this.side ? Math.PI : 0 });
    }
    play('order');
    return true;
  }

  // ---------- drawing ----------
  draw() {
    const ic = this.ui.game.icons, m = this.ui.mode?.t === 'place' && this.ui.mode.def,
      sp = this.ui.game.speed,
      knob = (l, on, n, more = '') => `<button data-l="${l}" class="${more}${on ? ' on' : ''}" aria-pressed="${!!on}">${n}</button>`,
      seg = (l, cur, k) => `<div class="seg">${l.map(([v, n]) => knob(`${k}:${v}`, v === cur, n)).join('')}</div>`,
      pics = l => l.map(
        d => `<button data-l="pick:${d.id}" class="${d.id === m ? 'on' : ''}" aria-label="${d.n}"><img src="${ic[d.id]}" alt=""></button>`
      ).join('');
    this.at = m;
    this.el.className = 'panel' + (this.shut ? ' shut' : '');
    this.el.innerHTML = `<button data-l="fold" class="head" aria-expanded="${!this.shut}">Proving ground</button>`
      + seg([[0, 'Mine'], [1, 'Enemy']], this.side, 'of') + seg(SIDES.map(f => [f, FACTIONS[f].name.slice(4)]), this.f, 'tab')
      + `<div class="pics">${pics(Object.values(UNITS).filter(u => u.f === this.f))}</div><div class="pics">${pics(buildable(this.f))}</div>`
      + '<div class="acts"><button data-l="row" title="One of each, in neat rows">All of them</button>'
      + '<button data-l="foe" title="A crowd, a tank, an aircraft and a house">Targets</button>'
      + '<button data-l="drop" title="Delete">Remove</button><button data-l="clear">Clear field</button></div>' + '<div class="sws">'
      + Object.entries(SWITCH)
        .map(
          ([k, [n, t]]) => `<span title="${t}">${knob('flip:' + k, this.on[k], `<i></i>${n}`, 'sw')}</span>`
        )
        .join('') + '</div>' + seg([[.25, '¼'], [.5, '½'], [1, '1×'], [2, '2×']], sp, 'speed') + '<div id="meter"></div>';
    this.read();
  }

  // Damage of the selection, or of each side if nothing is selected
  read() {
    const s = this.s, T = s.tick, from = T - LAST * TICK, now = this.ui.mode?.t === 'place' && this.ui.mode.def;
    if ((now || false) !== (this.at || false)) { this.draw(); return; }
    let sum = 0, n = 0;
    for (const [id, h] of this.hits) {
      while (h.l.length && h.l[0][0] < from) h.l.shift();
      if (!this.ui.sel.includes(id)) continue;
      sum += h.sum;
      n += h.l.reduce((k, [, d]) => k + d, 0);
    }
    const html = this.ui.sel.length
        ? `<b>${(n / LAST).toFixed(1)}</b> damage per second <small>(last ${LAST} s)</small><br><b>${Math.round(sum)}</b> damage in all `
          + '<button data-l="zero">Reset</button>'
        : '<small>Pick something and click on the ground, Shift puts down five. Click any unit, of either side, to command it and to see '
          + 'its damage.</small>',
      m = this.el.querySelector('#meter');
    if (m.dataset.h !== html) { m.innerHTML = html; m.dataset.h = html; }
  }
}
