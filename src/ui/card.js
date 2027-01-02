// UI, part: the command card
import {
  DEF, buildable, WRECK, ABILITIES, TICK, GRID, trains, UPGRADES, upCost, FACTIONS, UNITS, TIER, ROMAN, BUILDINGS, specials, lessons, STUDY,
  HIGH, POST
} from '../data.js';
import { LV } from '../map.js';
import { play } from '../audio.js';
import { voice } from '../voice.js';
import { fxName, cost, glyph } from './glyphs.js';
import { $, CAP } from './shared.js';

export const arms = d => fxName(d.w[0]) + (d.guns ? `<br>${d.guns.length} more guns, each finds its own targets` : '');

// Where an ability is learned, and what it costs
export const lesson = l => `Researched in the ${BUILDINGS[l.at].n}${l.tier > 1 ? `, tier ${ROMAN[l.tier]}` : ''}`;

export const card = {
  build() {
    const C = Array(15).fill(null), id = this.active();
    if (!id) return C;
    const s = this.sim, d = DEF[id],
      es = this.ents().filter(e => e.pl === this.pl),
      same = es.filter(e => e.def === d),
      us = es.filter(e => e.kind === 'u').map(e => e.id),
      ic = this.game.icons, p = this.p,
      gone = b => `Requires: ${s.lacks(this.pl, b)}`,
      set = (m, tip) => () => { this.mode = { t: m, ...tip }; };
    if (d.kind === 'u') {
      if (this.page === 'build') {
        buildable(p.f).forEach((b, i) => {
          const ok = s.may(this.pl, b);
          C[i] = {
            img: ic[b.id], n: b.n, cost: b.cost, d: b.d + (b.w ? '<br>' + fxName(b.w[0]) : ''),
            off: !ok || (b.only && !p.open && s.builds(this.pl, x => x.def === b).length > 0),
            why: ok ? 'You can only have one at a time' : gone(b),
            act: this.mode?.def === b.id, run: () => { if (this.afford(b.cost)) this.mode = { t: 'build', def: b.id }; },
          };
        });
        C[14] = { g: 'back', n: 'Back', d: '', run: () => { this.page = ''; this.mode = null; } };
        return C;
      }
      if (d.house) {
        C[0] = {
          g: 'land', n: `Land the ${d.n}`, d: 'Sets it down on level ground with enough room.', act: this.mode?.t === 'land',
          run: () => { this.mode = { t: 'land', def: d.house }; },
        };
        C[6] = { g: 'stop', n: 'Stop', d: 'Stays where it is, in the air.', run: () => s.order(us, { t: 'stop' }) };
        return C;
      }
      C[5] = {
        g: 'attack', n: 'Attack move', d: 'Move and attack everything on the way. Then click a target.', act: this.mode?.t === 'amove',
        run: set('amove'),
      };
      C[6] = { g: 'stop', n: 'Stop', d: 'Cancel all orders.', run: () => s.order(us, { t: 'stop' }) };
      C[7] = { g: 'hold', n: 'Hold position', d: 'Do not move, only fight what is in range.', run: () => s.order(us, { t: 'hold' }) };
      C[8] = { g: 'patrol', n: 'Patrol', d: 'Walk back and forth between two points.', act: this.mode?.t === 'patrol', run: set('patrol') };
      if (d.worker) {
        C[0] = { g: 'build', n: 'Build', d: 'Opens the build menu.', run: () => { this.page = 'build'; } };
        if (d.f === 's') {
          C[1] = { g: 'repair', n: 'Repair', d: 'Repairs buildings and machines.', act: this.mode?.t === 'repair', run: set('repair') };
          C[2] = {
            g: 'restore', n: 'Restore wreck',
            d: `Gets the wreck of a tank, walker or harvester running again for ${WRECK.fix * 100}% of its price. It then belongs to you.`,
            act: this.mode?.t === 'fix', run: set('fix'),
          };
          C[3] = {
            g: 'strip', n: 'Strip wreck', d: 'Takes a wreck apart for ore, then the next one nearby.', act: this.mode?.t === 'strip',
            run: set('strip'),
          };
        }
      }
      (d.ab || []).forEach((ab, i) => {
        const A = ABILITIES[ab], left = Math.min(...same.map(u => (u.ab[ab] || 0) - s.tick));
        const O = (ab === 'siege' && same.every(u => u.sieged)) || (ab === 'morph' && d.base) ? A.off : A;
        if (same[0] && !s.knows(same[0], ab)) {
          const l = STUDY[p.f][ab];
          C[i] = { g: ab, n: A.n, d: A.d, off: true, lock: 1, why: p.busy[ab] ? 'Is being researched' : lesson(l), run: () => {} };
          return;
        }
        C[i] = {
          g: O === A ? ab : ab === 'morph' ? 'unmorph' : 'unsiege', ab, n: O.n, d: O.d + (A.cd > 3 ? `<br><small>Cooldown ${A.cd} s</small>` : ''),
          cd: Math.max(0, left / (A.cd * TICK)), off: left > 0, why: 'Not ready yet', act: this.mode?.ab === ab,
          run: () => {
            if (A.type === 'self') {
              if (ab === 'siege' && !this.game.talking) voice.say(d.id, same.every(u => u.sieged) ? 'y' : 'x', 1);
              if (ab === 'cloak' && !this.game.talking) voice.say(d.id, 'c', 1);
              s.ability((ab === 'siege' && !same.every(u => u.sieged) ? same.filter(u => !u.sieged) : same).map(u => u.id), ab);
              play('order');
            } else this.mode = { t: 'ability', ab };
          },
        };
      });
    } else if (same[0]) {
      const b = same.sort((a, c) => a.q.length - c.q.length)[0];
      if (same.every(x => x.prog < 1)) {
        C[14] = { g: 'cancel', n: 'Cancel construction', d: 'Refunds 75% of the cost.', run: () => s.cancel(same[0].id) };
        return C;
      }
      const pods = p.f === 'm' && !d.cradle, full = pods && s.pods(this.pl).length >= s.slots(this.pl),
        card = u => {
          const ok = s.may(this.pl, u), one = u.only && s.taken(this.pl, u.id);
          return {
            img: ic[u.id], n: u.n + (u.pair ? ' ×2' : ''), cost: u.cost, sup: s.supOf(u),
            d: u.d + (u.w ? '<br>' + arms(u) : '')
              + (u.ab ? `<br>Ability: ${u.ab.map(a => ABILITIES[a].n + (p.know[a] ? '' : ' (not researched)')).join(', ')}` : '')
              + (d.line
                ? '<br><small>'
                  + (b.run?.u === u.id
                    ? `The line is running: ${Math.round(Math.min(GRID.hot, b.run.n * GRID.warm) * 100)}% faster`
                    : b.run ? `Changing over takes ${GRID.retool} s`
                    : 'Gets faster with every one of the same kind') + '</small>'
                : ''),
            off: !ok || full || one,
            why: one ? 'You can only have one at a time' : ok ? 'No room for another pod: spread the overgrowth' : gone(u),
            run: sh => {
              for (let k = 0; k < (sh ? 5 : 1); k++) {
                const t = same.filter(x => x.prog >= 1 && !x.dead).sort((a, c) => a.q.length - c.q.length)[0];
                if (!t || !s.train(t.id, u.id)) break;
              }
            },
          };
        };
      const list = trains(id), bodies = [...new Set(list.map(u => u.body).filter(Boolean))]; // Mutants: first the size, then the creature
      if (bodies.includes(this.page)) {
        list.filter(u => u.body === this.page).forEach((u, i) => (C[i] = card(u)));
        C[14] = { g: 'back', n: 'Back', d: '', run: () => { this.page = ''; } };
        return C;
      }
      list.filter(u => !u.body).forEach((u, i) => (C[i] = card(u)));
      bodies.forEach((B, i) => {
        const l = list.filter(u => u.body === B), open = l.filter(u => s.may(this.pl, u));
        C[bodies.length < 5 ? i + 1 : i] = {
          img: ic[l[0].id], n: `${B} creatures`, d: l.map(u => (open.includes(u) ? u.n : `<s>${u.n}</s>`)).join(', '), off: !open.length,
          why: gone(l[0]), run: () => { this.page = B; },
        };
      });
      (d.ab || []).forEach((ab, i) => {
        const A = ABILITIES[ab], left = Math.min(...same.map(x => (x.ab[ab] || 0) - s.tick)), on = p.mode === ab;
        C[10 + i] = {
          g: ab, ab, n: A.n, cost: A.ore ? [A.ore, A.en] : null,
          d: A.d + `<br><small>${left > 0 && A.first ? `Ready in ${Math.ceil(left / TICK)} s` : `Cooldown ${A.cd} s`}</small>`,
          act: on || this.mode?.ab === ab,
          cd: Math.max(0, left / (((A.first && same[0].arm !== null && (same[0].ab[ab] - same[0].arm) / TICK) || A.cd) * TICK)),
          off: left > 0 || on, why: on ? 'This directive is in force' : 'Not ready yet',
          run: () => {
            if (A.type === 'self') {
              s.ability(same.map(x => x.id), ab);
              play('order');
            } else if (!A.en || this.afford([A.ore || 0, A.en])) this.mode = { t: 'ability', ab };
          },
        };
      });
      const next = Math.min(4, ...same.map(x => s.nextTier(x) || 4)), rises = same.some(x => x.q[0]?.tier);
      if (d.hq && next < 4) {
        const need = TIER.req[p.f][next], ok = s.has(this.pl, need),
          A = specials(p.f).find(a => a.tier === next),
          opens = Object.values(DEF).filter(x => x.f === p.f && x.tier === next && !x.special && !x.base);
        C[9] = {
          g: 'tier' + next, n: `${d.n} ${ROMAN[next]}`, cost: TIER.cost[next],
          d: `${TIER.look[p.f][next]}. +${TIER.hp[next] - TIER.hp[next - 1]} health.`
            + (p.tier < next ? `<br>Opens: ${opens.map(x => x.n).join(', ')}.<br>Favour: <strong>${A.n}</strong>. ${A.d}` : '')
            + `<br><small>Takes ${TIER.t[next]} s, and nobody is trained here meanwhile.</small>`,
          off: !ok || rises, why: rises ? 'Already in progress' : `Requires: ${BUILDINGS[need].n}`,
          run: () => {
            const x = same.find(x => s.nextTier(x) === next && !x.q.length) || same.find(x => s.nextTier(x) === next);
            if (x) s.raise(x.id);
          },
        };
      }
      if (d.line) C[10] = {
        g: 'loop', n: 'Keep the line running', d: 'Builds the same machine again and again, as long as ore and energy last.', act: !!b.loop,
        run: () => s.keepOn(same.map(x => x.id), !b.loop),
      };
      if (d.up) Object.entries(UPGRADES).forEach(([k, U], i) => {
        const l = p.up[k], mx = l >= U.max;
        C[i] = {
          g: k, n: `${U.n[p.f]} ${'I'.repeat(Math.min(3, l + 1))}`, cost: mx ? null : upCost(l), d: U.d,
          off: mx || p.busy[k] || p.tier <= l,
          why: mx ? 'Fully upgraded' : p.busy[k] ? 'Already in progress' : `Requires: ${BUILDINGS[FACTIONS[p.f].hq].n} ${ROMAN[l + 1]}`,
          run: () => s.research(b.id, k),
        };
      });
      lessons(id).forEach((l, i) => {
        const A = ABILITIES[l.ab], done = p.know[l.ab], shut = p.tier < l.tier;
        C[(d.up || trains(id).length ? 5 : 0) + i] = {
          g: l.ab, n: A.n, cost: done ? null : l.cost, tick: done,
          d: `For: ${l.who.map(u => u.n).join(', ')}.<br>${A.d}` + (done ? '' : `<br><small>Takes ${l.t} s</small>`),
          off: done || p.busy[l.ab] || shut, lock: shut && !done,
          why: done ? 'Researched' : p.busy[l.ab] ? 'Already in progress' : `Requires: ${BUILDINGS[FACTIONS[p.f].hq].n} ${ROMAN[l.tier]}`,
          run: () => s.study(b.id, l.ab),
        };
      });
      if (d.hold && b.inside.length) C[0] = {
        g: 'out', n: 'Everybody out', d: 'The people inside climb out.',
        run: () => { for (const x of same) s.unload(x.id); play('order'); },
      };
      if (d.aloft && !same.some(x => x.q.length)) C[14] = {
        g: 'lift', n: 'Take off', d: 'The whole building flies to another place. In the air it can do nothing but move, and only those who can shoot upwards can hurt it.',
        run: () => { if (same.map(x => s.takeOff(x.id)).some(Boolean)) play('order'); },
      };
      if (b.q.length || same.some(x => x.q.length)) C[14] = {
        g: 'cancel', n: 'Cancel last', d: 'Refunds the full cost.',
        run: () => s.cancel(same.filter(x => x.q.length).sort((a, c) => c.q.length - a.q.length)[0].id),
      };
    }
    return C;
  },
  favourTip(A) {
    const s = this.sim, p = this.p, left = Math.ceil(((p.ready[A.id] || 0) - s.tick) / TICK), shut = p.tier < A.tier;
    return {
      ab: A.id, n: A.n, cost: A.en ? [0, A.en] : null,
      d: `${A.d}<br><small>Favour of tier ${ROMAN[A.tier]} · ready every ${A.cd} s</small>`, off: shut || left > 0,
      why: shut ? `Requires: ${BUILDINGS[FACTIONS[p.f].hq].n} ${ROMAN[A.tier]}` : `Ready in ${left} s`,
    };
  },
  put(id, html) { if (this.html[id] !== html) { this.html[id] = html; $(id).innerHTML = html; } },
  tip(c) {
    this.hover = c?.ab;
    const t = $('tip');
    if (!c) { t.hidden = true; return; }
    t.hidden = false;
    t.innerHTML = `<b>${c.n}</b>`
      + (c.cost ? `<span class="cost">${cost(c.cost, this.p.f)}${c.sup ? `<i class="sup">${c.sup}</i>` : ''}</span>` : '')
      + `<p>${c.d || ''}</p>${c.off && c.why ? `<em>${c.why}</em>` : ''}`;
  },
  // Arena: what both sides have, always in sight
  score(clock) {
    const s = this.sim, M = this.ses.mis, m = this.ses.m,
      side = i => {
        const p = s.players[i], has = k => (p.rich ? '∞' : Math.floor(p.res[k])), c = this.view.teamCol(i).map(v => Math.round(255 * Math.min(1, v) ** .45));
        return `<div style="--c:rgb(${c})"><b>${M.name(i)}</b><span>`
          + (M.bases
            ? `<i class="ore" title="Ore">${has(0)}</i>` + (p.f === 's' ? '' : `<i class="pow" title="Energy">${has(1)}</i>`)
              + `<i class="sup${p.sup >= p.cap ? ' full' : ''}" title="Supply">${Math.ceil(p.sup)}/${p.cap}</i>`
              + `<i class="men" title="Units">${m.sent[i]}</i><i class="house" title="Buildings">${m.left[i]}</i>`
            : `<i class="men" title="Units left">${m.left[i]}/${m.sent[i]}</i><i class="sup" title="Supply">${Math.ceil(p.sup)}</i>`
              + (p.f === 's' ? '' : `<i class="pow" title="Energy">${has(1)}</i>`))
          + '</span></div>';
      };
    this.put('score', side(0) + `<p>${clock}${this.game.halted ? '<em>Paused</em>' : M.replay ? '<em>Saved game</em>' : ''}</p>` + side(1));
  },
  hud() {
    const s = this.sim, p = this.p;
    this.cards = this.build();
    const M = this.ses.mis,
      clock = `<i class="clock">${Math.floor(this.ses.time / 60)}:${String(Math.floor(this.ses.time % 60)).padStart(2, '0')}</i>`;
    if (M.arena) this.score(clock);
    else if (M.range) this.put('res', clock);
    else this.put(
      'res',
      `<i class="ore">${Math.floor(p.res[0])}</i>`
        + (p.f !== 's'
          ? `<i class="pow${p.en.volt < .9 ? ' full' : ''}" title="Energy: stock and change per second">${Math.floor(p.res[1])}<small>`
            + (b => (b < 0 ? '−' : '+') + Math.abs(b).toFixed(1))(p.en.make + p.en.eat - p.en.need) + '</small></i>'
          : '')
        + (p.f === 'm' ? `<i class="pod" title="Pods growing / room for pods">${s.pods(this.pl).length}/${s.slots(this.pl)}</i>` : '')
        + `<i class="sup${p.sup >= p.cap ? ' full' : ''}">${Math.ceil(p.sup)}/${p.cap}</i>` + clock
        + (p.dev ? '<i class="dev" title="Developer mode: endless money, everything builds at once">DEV</i>' : '')
    );
    this.put(
      'card',
      this.cards.map(
        (c, i) =>
          c
            ? `<button data-i="${i}" class="${c.off ? 'off' : ''} ${c.act ? 'act' : ''}${c.lock ? ' lock' : ''}${c.tick ? ' done' : ''}" aria-label="${c.n}">`
              + `${c.img ? `<img src="${c.img}" alt="">` : glyph(c.g)}<kbd>${CAP[i]}</kbd>`
              + (c.cd ? `<s style="height:${Math.round(c.cd * 100)}%"></s>` : '') + '</button>'
            : '<span></span>'
      ).join('')
    );
    const home = !p.watch && !M.arena && s.list.some(e => e.kind === 'b' && e.pl === this.pl && e.def.hq && !e.dead && e.prog >= 1);
    this.put(
      'favours',
      !home
        ? ''
        : specials(p.f)
          .map(
            (A, i) => {
              const left = Math.max(0, (p.ready[A.id] || 0) - s.tick) / TICK, shut = p.tier < A.tier;
              return `<button data-f="${i}" class="${shut ? 'lock' : left ? 'wait' : 'ready'} ${this.mode?.ab === A.id ? 'act' : ''}" aria-label="${A.n}">${glyph(A.id)}<kbd>${'JK'[i]}</kbd>`
                + (shut
                  ? `<b>${ROMAN[A.tier]}</b>`
                  : left ? `<s style="height:${Math.round(Math.min(1, left / A.cd) * 100)}%"></s><b>${Math.ceil(left)}</b>`
                  : '') + '</button>';
            }
          )
          .join('')
    );
    const w = s.units(this.pl, u => u.def.worker && !u.q.length).length;
    $('idle').hidden = !w;
    this.put('idle', w ? `<img src="${this.game.icons[FACTIONS[p.f].worker]}" alt=""><b>${w}</b>` : '');
    this.put('groups', Object.entries(this.groups).map(([n, l]) => [n, l.filter(i => s.get(i))]).filter(([, l]) => l.length).map(
      ([n, l]) => `<span><kbd>${n}</kbd>${l.length}</span>`
    ).join(''));
    this.put('objs', [...this.ses.objs.values()].map(o => `<li class="${o.done ? 'done' : ''}">${o.text}</li>`).join(''));
    const es = this.ents(), e = es[0], ic = this.game.icons, face = es.length > 1 ? es.find(x => x.def.id === this.active()) || e : e;
    this.pic = e ? { id: e.kind === 'n' && e.t !== 'post' ? e.t : face.def.id, e: face } : null;
    $('pic').hidden = !e;
    if (!e) {
      this.put('about', `<div class="empty">${p.watch ? 'You are watching. Click a unit to see how it is doing.' : FACTIONS[p.f].motto}</div>`);
      return;
    }
    if (e.t === 'post') {
      const who = i => FACTIONS[s.players[i].f].name;
      this.put(
        'about',
        `<div class="one"><div><h3>${e.def.n}</h3><p>${e.own === this.pl ? 'Yours' : e.own >= 0 ? `Held by ${who(e.own)}` : 'Belongs to nobody'}</p>`
          + (e.cap > 0 && e.cap < 1 ? `<div class="bar"><u style="width:${Math.round(e.cap * 100)}%"></u></div>` : '')
          + `<p class="d">${e.def.d}</p>`
          + (e.own === this.pl
            ? ''
            : `<p class="st">Keep soldiers next to it for ${POST.take + (e.own >= 0 ? POST.lose : 0)} s to take it</p>`) + '</div></div>'
      );
      return;
    }
    if (e.kind === 'n') {
      this.put(
        'about',
        `<div class="one"><div><h3>Ore crystals</h3><p>${Math.max(0, Math.round(e.amt))} left</p></div></div>`
      );
      return;
    }
    if (es.length > 1) {
      const act = this.active(), t = this.types(), sort = [...es].sort((a, b) => t.indexOf(a.def.id) - t.indexOf(b.def.id));
      this.put(
        'about',
        `<div class="many${es.length > 24 ? ' tiny' : ''}">`
          + sort.slice(0, 60)
            .map(x => {
              const k = x.hp / x.hpMax;
              return `<button data-u="${x.id}" class="${x.def.id === act ? 'act' : ''}" aria-label="${x.def.n}">`
                + `<img src="${ic[x.def.id]}" alt="">`
                + `<u style="width:${Math.ceil(k * 10) * 10}%;background:${k > .6 ? '#6fd04a' : k > .3 ? '#e8b13a' : '#e0442e'}"></u>`
                + '</button>';
            })
            .join('') + '</div>'
      );
      return;
    }
    const d = e.def, mine = e.pl === this.pl, up = s.players[e.pl]?.up, wq = d.w?.[0] && (e.sieged ? d.siege : d.w[0]);
    let x = `<div class="one"><div><h3>${d.n}${d.hq && e.tier ? `<span class="rank">${ROMAN[e.tier]}</span>` : ''}${e.sieged ? ' <small>siege mode</small>' : ''}</h3>`
      + `<p class="hp">${Math.ceil(e.hp)} / ${e.hpMax}${e.stage ? ` <span>grown ${'I'.repeat(e.stage)}</span>` : ''}</p>`;
    if (mine && e.kind === 'b' && e.prog < 1)
      x += '<p>'
        + (e.uid
          ? `Growing: ${UNITS[e.uid].n}`
          : `Under construction${d.f === 's' && !(e.crew > s.tick - 5) ? ' <em>(no Scavenger at work)</em>' : ''}`)
        + `</p><div class="bar"><u style="width:${Math.round(e.prog * 100)}%"></u></div>`;
    else if (mine && e.q.length && e.kind === 'b')
      x += '<div class="queue">'
        + e.q.slice(0, 8)
          .map(
            (j, i) =>
              `<button data-q="${i}" title="Click to cancel">${j.u ? `<img src="${ic[j.u]}" alt="">` : glyph(j.tier ? 'tier' + j.tier : j.up || j.ab)}`
                + `<u style="width:${Math.round(j.t / j.T * 100)}%"></u></button>`
          )
          .join('') + '</div>';
    else x += `<p class="d">${d.d}</p>`;
    if (wq)
      x += `<p class="st">⚔ ${wq.n ? wq.n + '×' : ''}${Math.round(wq.dmg * (1 + .1 * (up?.atk || 0)))} · ◎ `
        + `${wq.rg < 1 ? 'melee' : wq.rg} · ⛨ ${d.ar + (up?.arm || 0)}</p>`;
    if (mine && d.id === 'm_hq')
      x += `<p class="st">Overgrown: ${p.land} fields · room for ${s.slots(this.pl)} pods · ${Math.floor(p.stats.fed)} ore from the dead</p>`;
    if (mine && d.line && e.run)
      x += `<p class="st">Line speed +${Math.round(Math.min(GRID.hot, e.run.n * GRID.warm) * 100)}%${e.loop ? ' · running on' : ''}</p>`;
    if (mine && d.hold) x += `<p class="st">Inside: ${e.inside?.length || 0} of ${d.hold}</p>`;
    if (mine && p.f !== 's' && d.make)
      x += `<p class="st">Energy +${p.en.make.toFixed(1)} made${p.f === 'r' ? `, +${p.en.eat.toFixed(1)} eaten, −${p.en.need.toFixed(1)} used` : ''} · `
        + `room for ${p.en.room}</p>`;
    if (mine && d.id === 'r_hq') x += `<p class="st">Directive: ${p.mode ? ABILITIES[p.mode].n.split(': ')[1] : 'none'}</p>`;
    if (mine && d.id === 'e_hq') {
      const n = s.orbit.filter(o => o.pl === this.pl).length;
      x += `<p class="st">In orbit: ${n ? n + ' healing' : 'nobody'}</p>`;
    }
    if (mine && e.def.w?.[0].rg > 2 && !d.air) {
      if (e.kind === 'u' && s.tick - e.shotAt < 60 && e.slope < 0)
        x += `<p class="st"><em>Shoots uphill: ${Math.round((1 - HIGH.up) * 100)}% less damage</em></p>`;
      else if (e.z - LV > HIGH.step) x += `<p class="st">High ground: +${HIGH.rg} range against everybody below</p>`;
    }
    if (e.guest) x += `<p class="st">Helps out for ${Math.ceil((e.die - s.tick) / TICK)} s</p>`;
    if (e.shield > s.tick) x += '<p class="st">Under a shield from orbit</p>';
    if (e.stun > s.tick) x += '<p class="st"><em>Switched off</em></p>';
    if (mine && p.en.volt < .9)
      x += `<p class="st"><em>${p.head === false ? 'No core, no mind' : 'Power is short'}: works at ${Math.round(p.en.volt * 100)}%</em></p>`;
    if (mine && e.rot > s.tick - 20) x += '<p class="st"><em>The overgrowth is eating this building!</em></p>';
    if (e.blind > s.tick) x += '<p class="st"><em>Blinded: half range</em></p>';
    this.put('about', x + '</div></div>');
  },
};
