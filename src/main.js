// Game shell: menus, starting and ending matches, the main loop, story dialogue.
import { View } from './render.js';
import { UI, ZOOM } from './ui.js';
import { Sim } from './sim.js';
import { makeMap, MAPS } from './map.js';
import { MISSIONS, Session, skirmish } from './missions.js';
import { arena, feud, ARENAS, LIMIT, draft, fighters, size, worth } from './arena.js';
import { games, keep, forget, record, game as pack, replay, playable } from './replay.js';
import { range, rate, KINDS } from './range.js';
import { heard } from './heard.js';
import { UNITS, BUILDINGS, FACTIONS, ABILITIES, STUDY, DEF, DT } from './data.js';
import * as audio from './audio.js';
import { voice } from './voice.js';
import { Codex } from './codex.js';
import { prepare } from './meshes.js';
import { cost, glyph } from './ui/glyphs.js';
import { OPTIONS, PRESETS, RATES } from './render/options.js';

const $ = id => document.getElementById(id),
  menu = $('menu'),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  FX = {
    s: ['s_gun', 's_catch', 's_tank'], m: ['m_claw', 'm_brute', 'm_vat'], r: ['r_mite', 'r_auto', 'r_harb'],
    e: ['e_guard', 'e_tank', 'e_dread'],
  };
const css = n => '#' + n.toString(16).padStart(6, '0'), save = JSON.parse(localStorage.cfSave || '{}');
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const LEVEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

const HASTE = [.25, .5, 1, 2, 4, 8]; // what the arena offers
class Game {
  constructor() {
    this.view = new View($('view'));
    this.icons = {};
    this.paused = false;
    this.edge = localStorage.cfEdge !== '0';
    this.level = localStorage.cfLevel || 'normal';
    this.speed = 1;
    this.haste = 1; // in the arena, on top of that; every fight starts with 1
    this.dev = localStorage.cfDev === '1';
    this.rate = this.view.rate = +localStorage.cfRate || 0; // most pictures per second, 0 = as many as the screen shows
    this.meter = localStorage.cfMeter === '1';
    $('fps').hidden = !this.meter;
    this.acc = 0;
    this.last = 0;
    this.talk = [];
  }

  async boot() {
    const all = [...Object.keys(UNITS), ...Object.keys(BUILDINGS)];
    $('fade').classList.add('on');
    $('fade').innerHTML = '<b>Cinderfront</b><i><u></u></i><span>Waking everybody up</span>';
    await wait(30);
    await prepare(1, k => ($('fade').querySelector('u').style.width = k * 100 + '%'));
    prepare(0);
    this.icons = this.view.icons(all);
    for (const b of Object.values(BUILDINGS)) if (b.aloft) this.icons[b.id + '_aloft'] = this.icons[b.id];
    this.demo();
    this.home();
    requestAnimationFrame(t => this.loop(t));
    $('fade').classList.remove('on');
    setTimeout(() => ($('fade').innerHTML = ''), 600);
    const sound = () => {
      audio.start();
      if (!this.reel) audio.playMusic(!this.ses || this.ses.demo ? 'x' : this.fac);
    };
    for (const e of ['mousedown', 'pointerup', 'click', 'keydown']) addEventListener(e, sound, { capture: true, passive: true });
    $('menuBtn').onclick = () => this.pause(true);
    for (const b of document.querySelectorAll('[data-haste]')) b.onclick = () => this.hurry(+b.dataset.haste);
    $('haltBtn').onclick = () => this.halt();
    $('mapBtn').onclick = () => this.ui?.chart();
    $('talk').onclick = () => this.nextTalk();
    menu.addEventListener('click', e => {
      const b = e.target.closest('[data-go]');
      if (b && !b.disabled) {
        audio.play('click');
        const [f, ...a] = b.dataset.go.split(':');
        this.shift = e.shiftKey;
        this[f](...a);
      }
    });
    addEventListener('keydown', e => {
      if (!this.cx) return;
      if (this.cx.key(e)) e.preventDefault(); else if (e.code === 'Escape' && !this.ui) this.home();
    });
    this.view.onCrash = (x, y, flesh) => {
      const d = Math.hypot(x - this.view.look.x, y - this.view.look.z);
      audio.play(
        flesh ? 'thud' : 'crash', Math.max(0, 1 - d / Math.max(30, this.view.zoom * 1.05)) * (this.ses.demo ? .25 : 1),
        (x - this.view.look.x) / 22
      );
    };
    this.view.onWork = (what, x, y) => { // somebody is building over there
      const d = Math.hypot(x - this.view.look.x, y - this.view.look.z);
      audio.play(what, Math.max(0, 1 - d / Math.max(24, this.view.zoom * .9)) * (this.ses.demo ? .2 : .8), (x - this.view.look.x) / 22);
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.ui && !this.ses.result) this.pause(true); });
  }

  // A battle between two computers runs behind the menu
  demo() {
    const m = MAPS.cauldron.opts,
      T = [
        [['s_gun', 9], ['s_tank', 2], ['s_burn', 3], ['s_walk', 2], ['s_catch', 3]],
        [['m_claw', 18], ['m_acid', 6], ['m_brute', 3], ['m_vat', 1], ['m_deep', 1]],
        [['r_auto', 9], ['r_tri', 4], ['r_thresh', 2], ['r_harb', 1]],
      ],
      P = [[39, 60], [62, 60], [51, 41]];
    const S = (this.ses = new Session(
      {
        skirmish: 1, map: m, players: [{ faction: 's' }, { faction: 'm' }, { faction: 'r' }],
        setup(g) {
          const s = g.sim;
          for (let x = 54; x < 74; x++) for (let y = 52; y < 72; y++)
            if (!s.map.cliff[y * s.N + x] && Math.hypot(x - 63, y - 62) < 9 + Math.sin(x) * 2) s.creep[y * s.N + x] = 2;
          T.forEach((l, p) => l.forEach(([id, n]) => {
            for (let i = 0; i < n; i++) s.spawn(id, p, P[p][0] + Math.random() * 7 - 3.5, P[p][1] + Math.random() * 7 - 3.5);
          }));
        },
        tick(g) {
          const s = g.sim;
          if (s.tick % 100 !== 5) return;
          s.players[2].res[1] = 200;
          for (const p of [0, 1, 2]) {
            const us = s.units(p, u => !u.sieged), f = s.units((p + 1 + (s.tick / 100 | 0) % 2) % 3)[0];
            if (f && us.length) s.order(us.map(u => u.id), { t: 'amove', x: f.x, y: f.y });
            if (us.length < 9) for (const [id, n] of T[p])
              for (let i = 0; i < Math.ceil(n * .7); i++) s.spawn(id, p, P[p][0] + Math.random() * 5, P[p][1] + Math.random() * 5);
          }
        },
      },
      makeMap(m), Sim, 3
    ));
    S.demo = 1;
    this.ui = null;
    this.view.reveal = true;
    this.view.load(S.sim, 0);
    this.view.look.set(50, 0, 54);
    this.view.zoom = this.view.zoomT = 27;
    $('hud').hidden = true;
    this.theme('s');
  }

  theme(f) { document.body.className = 'f-' + f; }

  // ---------- menus ----------
  show(html, cls = 'solid') {
    this.cx = null;
    voice.hush();
    menu.className = 'on ' + cls;
    menu.innerHTML = `<div class="wrap">${html}</div>`;
    menu.scrollTop = 0;
    menu.querySelector('.btn.main')?.focus({ preventScroll: true });
  }

  home() {
    this.theme('s');
    this.show(
      '<h1 class="title">Cinderfront</h1><p class="lead">Varn burns along one long line. On this side the woods eat the '
        + 'cities, on that side the machines eat the woods. In between, people are still alive, and overhead those who left are '
        + 'coming back. Pick a side.</p><div class="btns"><button class="btn main" data-go="campaign">Campaign</button>'
        + '<button class="btn" data-go="skirm">Skirmish</button><button class="btn" data-go="arena">Arena</button>'
        + '<button class="btn" data-go="proving">Proving ground</button>'
        + '<button class="btn" data-go="codex">Codex</button><button class="btn" data-go="film">Intro video</button>'
        + '<button class="btn" data-go="help">How to play</button><button class="btn" data-go="settings">Settings</button></div>'
    );
  }

  // The intro film: how it all came about, and who is fighting. Made with tools/film.html
  film() {
    const box = document.createElement('div'),
      end = () => {
        if (!box.isConnected) return;
        removeEventListener('keydown', key, true);
        box.querySelector('video').pause();
        box.remove();
        this.reel = false;
        audio.playMusic('x');
        menu.querySelector('[data-go=film]')?.focus({ preventScroll: true });
      },
      key = e => {
        if (e.code !== 'Escape') return;
        e.stopPropagation();
        e.preventDefault();
        end();
      };
    box.id = 'film';
    box.innerHTML = '<p>Loading ...</p><video src="film/intro.webm" autoplay playsinline controls></video><button class="btn">Skip</button>';
    document.body.append(box);
    const v = box.querySelector('video'), p = box.querySelector('p');
    v.volume = Math.min(1, Math.max(audio.vol.mus, audio.vol.sfx) * 1.3);
    v.onplaying = () => { p.hidden = true; };
    v.onended = end;
    v.onerror = () => {
      p.hidden = false;
      p.textContent = 'This browser cannot play the film.';
      v.hidden = true;
    };
    box.querySelector('button').onclick = end;
    addEventListener('keydown', key, true);
    audio.playMusic(null);
    this.reel = true; // nothing else is drawn meanwhile
  }

  codex(f, id) {
    this.sub = 1;
    f ||= this.cxF || this.ui && this.fac || 's';
    this.cxF = f;
    this.theme(f);
    const c = new Codex(this, f, id);
    this.show(c.html, 'solid codex');
    c.open(menu);
    this.cx = c;
  }

  facCard(f, go, on) {
    const F = FACTIONS[f];
    return `<button class="fac ${on ? 'on' : ''}" style="--c:${css(F.color)}" data-go="${go}:${f}"><span class="pics">`
      + FX[f].map(i => `<img src="${this.icons[i]}" alt="">`).join('')
      + `</span><h3>${F.name}</h3><i>${F.motto}</i><p>${F.style}</p><ul>${F.traits.map(t => `<li>${t}</li>`).join('')}</ul>` + '</button>';
  }

  campaign() {
    this.theme('s');
    this.show(
      '<h2>Campaign</h2>' + '<p class="sub">Four stories about the same end of the world. The Survivors are the gentlest start.</p>'
        + '<div class="facs">' + ['s', 'm', 'r', 'e'].map(f => this.facCard(f, 'missions')).join('')
        + '</div><div class="btns row"><button class="btn" data-go="home">Back</button></div>'
    );
  }

  missions(f) {
    this.theme(f);
    const l = Object.entries(MISSIONS).filter(([, m]) => m.f === f);
    this.show(
      `<h2>${FACTIONS[f].name}</h2><p class="sub">${FACTIONS[f].motto}</p><div class="mis">`
        + l.map(([id, m], i) => {
          const open = !i || save[l[i - 1][0]];
          return `<button data-go="brief:${id}" ${open ? '' : 'disabled'}><b>${m.n}</b><strong>${m.title}</strong>`
            + `<em>${save[id] ? 'Completed' : open ? '' : 'Locked'}</em><small>${m.place}</small></button>`;
        }).join('') + '</div><div class="btns row"><button class="btn" data-go="campaign">Back</button></div>'
    );
  }

  levelSelect() {
    return '<label for="lvl">Difficulty</label><select id="lvl">'
      + Object.entries(LEVEL).map(([k, n]) => `<option value="${k}" ${k === this.level ? 'selected' : ''}>${n}</option>`).join('')
      + '</select>';
  }

  bindLevel() { $('lvl').onchange = e => { this.level = localStorage.cfLevel = e.target.value; }; }
  brief(id) {
    const m = MISSIONS[id];
    this.theme(m.f);
    this.show(
      `<p class="sub">${FACTIONS[m.f].name}, mission ${m.n} of 3 · ${m.place}</p><h2>${m.title}</h2>`
        + `<div class="brief">${m.brief.map(p => `<p>${p}</p>`).join('')}</div><div class="form">${this.levelSelect()}</div>`
        + `<div class="btns row"><button class="btn main" data-go="play:${id}">Begin mission</button>`
        + `<button class="btn" data-go="missions:${m.f}">Back</button></div>`
    );
    this.bindLevel();
  }

  skirm(f) {
    this.sk ||= { f: 's', foe: 'm', map: 'cauldron' };
    if (f) this.sk.f = f;
    const S = this.sk;
    this.theme(S.f);
    const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('');
    this.show(
      '<h2>Skirmish</h2><p class="sub">Build a base, raise an army, tear down everything the enemy owns.</p>' + '<div class="facs">'
        + ['s', 'm', 'r', 'e'].map(x => this.facCard(x, 'skirm', x === S.f)).join('')
        + '</div><div class="form"><label for="foe">Opponent</label><select id="foe">'
        + opt(Object.fromEntries(Object.entries(FACTIONS).map(([k, F]) => [k, F.name])), S.foe)
        + '</select><label for="map">Map</label><select id="map">'
        + opt(Object.fromEntries(Object.entries(MAPS).map(([k, m]) => [k, m.name])), S.map)
        + `</select>${this.levelSelect()}</div><div class="btns row">`
        + '<button class="btn main" data-go="playSk">Start battle</button><button class="btn" data-go="home">Back</button></div>'
    );
    $('foe').onchange = e => (S.foe = e.target.value);
    $('map').onchange = e => (S.map = e.target.value);
    this.bindLevel();
  }

  // ---------- arena: two computer generals with hand-picked armies ----------
  arena() {
    const A = this.ar ||= (() => {
      try {
        const a = JSON.parse(localStorage.cfArena);
        if (a.sides.length === 2 && ARENAS[a.map]) return { land: 'cauldron', ...a };
      } catch {}
      return { map: 'basin', land: 'cauldron', sides: ['s', 'r'].map(f => ({ f, level: 'normal', army: draft(f, 2400) })) };
    })();
    localStorage.cfArena = JSON.stringify(A);
    this.theme(A.sides[0].f);
    const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join(''),
      names = Object.fromEntries(Object.entries(FACTIONS).map(([k, F]) => [k, F.name]));
    const row = (p, d, n) =>
      `<li class="${n ? 'on' : ''}"><img src="${this.icons[d.id]}" alt=""><span><b>${d.n}</b><span class="cost">${cost(d.cost, d.f)}</span></span>`
        + `<button data-go="arUnit:${p}:${d.id}:-1" ${n ? '' : 'disabled'} aria-label="One ${d.n} less">−</button><em>${n}</em>`
        + `<button data-go="arUnit:${p}:${d.id}:1" aria-label="One ${d.n} more">+</button></li>`;
    const side = (S, p) =>
      `<section class="army" style="--c:${css(FACTIONS[S.f].color)}"><h3>${p ? 'Right' : 'Left'} ${A.bases ? 'side' : 'army'}</h3>`
        + `<div class="pick"><select id="arF${p}" aria-label="Faction">${opt(names, S.f)}</select>`
        + `<select id="arL${p}" aria-label="Skill of the computer">${opt(LEVEL, S.level)}</select></div>`
        + (A.bases ? '</section>' : `<ul>${fighters(S.f).map(d => row(p, d, S.army[d.id] || 0)).join('')}</ul><p><b>${size(S.army)}</b> of ${LIMIT} units, worth `
        + `<b>${Math.round(worth(S.army))}</b></p><div class="btns row"><button class="btn" data-go="arDraft:${p}">Random army</button>`
        + `<button class="btn" data-go="arEqual:${p}" title="A random army of the same value as the other side">Match value</button>`
        + `<button class="btn" data-go="arClear:${p}">Clear</button></div></section>`);
    const top = menu.scrollTop, again = !!menu.querySelector('.armies');
    this.show(
      '<h2>Arena</h2><p class="sub">Two computer generals, and you watch. '
        + (A.bases
          ? 'Both start with a base, gather, build and attack until one of them has no building left.'
          : 'Two armies of your choice, no bases, until one side has nobody left. Hold Shift to change numbers by five.')
        + '</p><div class="form"><label for="arB">Kind of fight</label><select id="arB">' + opt({ 0: 'Two armies', 1: 'With bases' }, A.bases ? '1' : '0')
        + '</select><label for="arR">Resources</label><select id="arR">' + opt({ 0: 'Normal', 1: 'Unlimited' }, A.rich ? '1' : '0')
        + '</select><label for="arM">Ground</label><select id="arM">'
        + opt(Object.fromEntries(Object.entries(A.bases ? MAPS : ARENAS).map(([k, m]) => [k, m.name])), A.bases ? A.land : A.map)
        + `</select></div><div class="armies">${A.sides.map(side).join('')}</div><div class="btns row">`
        + `<button class="btn main" data-go="playAr" ${A.bases || A.sides.every(S => size(S.army)) ? '' : 'disabled'}>Let them fight</button>`
        + `<button class="btn" data-go="saved">Saved games${games().length ? ` (${games().length})` : ''}</button>`
        + '<button class="btn" data-go="home">Back</button></div>'
    );
    if (again) menu.scrollTop = top;
    $('arM').onchange = e => { A[A.bases ? 'land' : 'map'] = e.target.value; this.arena(); };
    $('arB').onchange = e => { A.bases = +e.target.value; this.arena(); };
    $('arR').onchange = e => { A.rich = +e.target.value; this.arena(); };
    A.sides.forEach((S, p) => {
      $('arF' + p).onchange = e => {
        S.f = e.target.value;
        S.army = draft(S.f, 2400);
        this.arena();
      };
      $('arL' + p).onchange = e => { S.level = e.target.value; this.arena(); };
    });
  }

  // Finished games that were kept
  saved() {
    const l = games(), who = (g, p) => FACTIONS[g.sides[p].f].name;
    this.theme('s');
    this.show(
      '<h2>Saved games</h2><p class="sub">Fights and skirmishes that you kept at the end. They are played again exactly as they were, and you '
        + 'can pause, speed up and look wherever you like.</p>'
        + (l.length
          ? '<table class="saved">' + l.map(g => {
            const ok = playable(g), map = (g.kind === 'army' ? ARENAS : MAPS)[g.map]?.name || '';
            return `<tr class="${ok ? '' : 'old'}"><td>${new Date(g.id).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>`
              + `<td><b style="color:${css(FACTIONS[g.sides[0].f].color)}">${who(g, 0)}</b> vs <b style="color:${css(FACTIONS[g.sides[1].f].color)}">${who(g, 1)}</b></td>`
              + `<td>${{ army: 'Two armies', bases: 'With bases', skirmish: 'Skirmish' }[g.kind]}, ${map}</td><td>${clock(g.time)}</td>`
              + `<td>${g.end < 0 ? 'Nobody won' : g.kind === 'skirmish' ? (g.end ? 'You lost' : 'You won') : `${who(g, g.end)} (${g.end ? 'right' : 'left'}) won`}</td>`
              + `<td>${ok ? `<button class="btn" data-go="watch:${g.id}">Watch</button>` : 'Played with older rules'}</td>`
              + `<td><button class="btn" data-go="drop:${g.id}" aria-label="Delete this game">Delete</button></td></tr>`;
          }).join('') + '</table>'
          : '<p>Nothing here yet. When a fight or a skirmish is over, press “Save this game”.</p>')
        + '<div class="btns row"><button class="btn main" data-go="arena">Back</button></div>'
    );
  }

  watch(id) { const g = games().find(g => g.id === +id); if (g) this.start(replay(g), null); }
  drop(id) { forget(+id); this.saved(); }
  // At the end of a match
  keepGame() {
    const ok = keep(pack(this.ses)), b = menu.querySelector('[data-go=keepGame]');
    b.disabled = true;
    b.textContent = ok ? 'Saved' : 'No room to save';
  }

  keepBtn() { return this.ses.tape && !this.mis.replay ? '<button class="btn" data-go="keepGame">Save this game</button>' : ''; }

  arUnit(p, id, d) {
    const S = this.ar.sides[p], n = S.army[id] || 0, room = LIMIT - size(S.army);
    S.army[id] = Math.max(0, n + Math.min(room, d * (this.shift ? 5 : 1)));
    if (!S.army[id]) delete S.army[id];
    this.arena();
  }

  arDraft(p) {
    const S = this.ar.sides[p];
    S.army = draft(S.f, 1500 + Math.random() * 3500);
    this.arena();
  }

  arEqual(p) {
    const S = this.ar.sides[p], o = worth(this.ar.sides[1 - p].army);
    S.army = draft(S.f, o || 2400);
    this.arena();
  }

  arClear(p) { this.ar.sides[p].army = {}; this.arena(); }
  // ---------- proving ground: try out anything, or put everybody through the same test ----------
  proving() {
    this.theme('s');
    this.show(
      '<h2>Proving ground</h2><p class="sub">Every unit and every building of all four factions, on one flat field.</p><div class="help">'
        + '<div><h4>Try it yourself</h4><p>Put down whatever you like, for your side or for the enemy. Both sides obey you, everything is '
        + 'researched and nothing costs anything. A meter shows the damage of whoever you have selected. Enemies can stand still or refuse to '
        + 'die, and time can run slower.</p><div class="btns row"><button class="btn main" data-go="playRg">To the field</button></div></div>'
        + '<div><h4>The same test for everybody</h4><p>The computer sends each of them through the same course, one after the other: 20 seconds '
        + 'of fire at the same five targets, the same hail of bullets, the same run, and each ability once into the same crowd. It takes less '
        + 'than a minute.</p><div class="btns row"><button class="btn" data-go="tests">Test them all</button></div></div></div>'
        + '<div class="btns row"><button class="btn" data-go="home">Back</button></div>'
    );
  }

  playRg() { this.was = this.speed; this.start(range('s'), null); }

  // One table for all. The rows arrive from a worker, and they stay until the page is loaded again
  tests() {
    const Q = this.rg ||= { rows: [], k: 0, by: 'f', up: 1, show: 'u', f: '' };
    if (!Q.work) {
      Q.work = new Worker(new URL('./range.worker.js', import.meta.url), { type: 'module' });
      Q.work.onmessage = e => {
        Q.rows.push(e.data.row);
        Q.k = e.data.k;
        if (Q.k === 1) { rate(Q.rows); Q.work.terminate(); }
        if (menu.querySelector('#rgT')) this.testRows();
      };
      Q.work.onerror = () => {
        Q.bad = 1;
        if (menu.querySelector('#rgT')) this.testRows();
      };
    }
    const opt = (o, v) => o.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('');
    this.show(
      '<h2>The same test for everybody</h2><p class="sub">Damage per second over 20 seconds. Click a heading to sort.</p>'
        + '<div class="form"><label for="rgF">Faction</label><select id="rgF">'
        + opt([['', 'All of them'], ...Object.entries(FACTIONS).map(([k, F]) => [k, F.name])], Q.f)
        + '</select><label for="rgS">Show</label><select id="rgS">'
        + opt([['u', 'Units'], ['a', 'Abilities'], ['w', 'Towers and traps'], ['b', 'Other buildings']], Q.show)
        + '</select></div><div class="bar" id="rgB"><u></u></div><div id="rgT"></div>'
        + '<p class="note"><b>Endures</b>: seconds under ten hits of 10 damage per second. <b>Crowd</b>: twelve light targets close together. '
        + '<b>Strength</b>: damage and endurance for the money, 100 is the average. <b>!</b>: all it can do in its only attack. '
        + 'Abilities are cast once into the crowd, with a tank in the middle of it, and all the damage is added up.</p>'
        + '<div class="btns row"><button class="btn main" data-go="proving">Back</button></div>'
    );
    $('rgF').onchange = e => { Q.f = e.target.value; this.testRows(); };
    $('rgS').onchange = e => { Q.show = e.target.value; this.testRows(); };
    this.testRows();
  }

  sortBy(k) {
    const Q = this.rg;
    Q.up = Q.by === k ? -Q.up : k === 'f' || k === 'n' ? 1 : -1;
    Q.by = k;
    this.testRows();
  }

  testRows() {
    const Q = this.rg,
      hit = x => (x ? x.dps ?? x.once / 20 : -1),
      arms = d => d.w || d.trap || d.ab?.includes('sunfall'),
      price = d => (d.cost[0] + d.cost[1]) / (d.pair || 1),
      num = x => (x === null ? '·' : x.dps === undefined ? Math.round(x.once) + '!' : x.dps.toFixed(1)),
      NAME = { light: 'Light', heavy: 'Armoured', crowd: 'Crowd', air: 'Aircraft', house: 'Building' },
      fight = Q.show !== 'b', unit = Q.show === 'u' || Q.show === 'a', deeds = Q.show === 'a',
      cols = deeds
        ? [['n', 'Name'], ['ab', 'Ability'], ['dmg', 'Damage'], ['cd', 'Ready every'], ['lab', 'Research'], ['at', 'Where']]
        : [
          ['n', 'Name'], ['cost', 'Cost'], ['hp', 'Health'], ['life', 'Endures'], ...(unit ? [['pace', 'Speed']] : []),
          ...(fight ? [['rg', 'Range'], ...KINDS.map(k => [k, NAME[k]]), ['worth', 'Strength']] : [['t', 'Build time']]),
        ],
      val = (r, k) => {
        const d = DEF[r.id];
        return {
          f: 0, n: d.n, cost: price(d), hp: d.hp, t: d.t, rg: (r.dug ? d.siege : d.w?.[0])?.rg || 0, ab: r.ab && ABILITIES[r.ab.ab].n,
          dmg: r.ab?.dmg,
          cd: r.ab && ABILITIES[r.ab.ab].cd, lab: r.ab && STUDY[d.f][r.ab.ab].cost.reduce((x, y) => x + y),
          at: r.ab && BUILDINGS[STUDY[d.f][r.ab.ab].at].n, life: r.life, pace: r.pace, worth: r.worth || 0,
        }[k] ?? hit(r[k]);
      },
      rows = Q.rows.filter(r => {
          const d = DEF[r.id];
          return (!Q.f || d.f === Q.f) && (unit ? d.kind === 'u' : d.kind === 'b' && !!arms(d) === fight);
        })
        .flatMap(r => (deeds ? r.deeds.map(ab => ({ ...r, ab })) : [r]))
        .sort((a, b) => { const x = val(a, Q.by), y = val(b, Q.by); return (x < y ? -1 : x > y ? 1 : 0) * Q.up; });
    $('rgB').hidden = Q.k === 1;
    $('rgB').firstChild.style.width = Q.k * 100 + '%';
    const best = Object.fromEntries(cols.map(([k]) => [k, Math.max(...rows.map(r => +val(r, k) || 0))])),
      cell = (r, k) => {
        const d = DEF[r.id], v = val(r, k),
          t = KINDS.includes(k)
            ? num(r[k])
            : k === 'cost' ? cost(d.cost, d.f)
            : k === 'life' ? v.toFixed(v < 10 ? 1 : 0) + ' s'
            : k === 'pace' ? v.toFixed(1)
            : k === 't' ? v + ' s'
            : k === 'ab' ? v + (r.ab.ok ? '' : ' <em>failed</em>')
            : k === 'dmg' ? (v ? Math.round(v) : '·')
            : k === 'cd' ? v + ' s'
            : k === 'lab' ? cost(STUDY[d.f][r.ab.ab].cost, d.f)
            : k === 'rg' ? (v ? (v < 1 ? 'melee' : v) : '·')
            : k === 'worth' ? (Q.k < 1 ? '…' : v || '·')
            : v;
        if (k === 'cost' || k === 'lab') return `<td class="cost">${t}</td>`;
        if (['ab', 'at', 'cd'].includes(k)) return `<td>${t}</td>`;
        return `<td style="--k:${Math.max(0, v / (best[k] || 1)).toFixed(2)}">${t}</td>`; // a line as long as the value
      };
    $('rgT').innerHTML = Q.bad
      ? '<p>The test could not be started in this browser.</p>'
      : '<table class="tests"><tr>'
        + cols.map(([k, n]) => `<th><button data-go="sortBy:${k}" class="${Q.by === k ? 'on' : ''}">${n}</button></th>`).join('') + '</tr>'
        + rows.map(r => {
          const d = DEF[r.id];
          return `<tr style="--c:${css(FACTIONS[d.f].color)}"><th><img src="${this.icons[r.id]}" alt="">`
            + `<span>${d.n}${r.dug ? ' <small>dug in</small>' : ''}</span></th>` + cols.slice(1).map(([k]) => cell(r, k)).join('')
            + '</tr>';
        }).join('') + '</table>';
  }

  playAr() {
    const A = this.ar, sides = structuredClone(A.sides), rich = A.rich ? 1 : 0;
    this.start(
      A.bases
        ? { ...feud(...sides, MAPS[A.land], rich), tape: { kind: 'bases', sides: sides.map(({ f, level }) => ({ f, level })), map: A.land, rich } }
        : { ...arena(...sides, ARENAS[A.map], rich), tape: { kind: 'army', sides, map: A.map, rich } },
      null
    );
  }

  help() {
    this.sub = 1;
    this.show(
      '<h2>How to play</h2><div class="help"><div><h4>Mouse</h4><dl><dt>Left click, drag</dt><dd>Select units</dd>'
        + '<dt>Double click</dt><dd>All units of that type</dd><dt>Right click</dt>'
        + '<dd>Move, attack, gather, repair, salvage, set rally point</dd><dt>Wheel</dt><dd>Zoom</dd>'
        + '<dt>Screen edge, middle drag</dt><dd>Move the camera</dd></dl></div><div><h4>Keyboard</h4><dl><dt>Letter keys</dt>'
        + '<dd>The command grid at the bottom right</dd><dt>Shift</dt><dd>Queue orders and see the whole plan, train five</dd>'
        + '<dt>Ctrl or Alt + number</dt><dd>Create a group</dd><dt>Shift + number</dt><dd>Add to a group</dd>'
        + '<dt>Number, twice</dt><dd>Select group, jump to it</dd><dt>F1 / F2</dt><dd>Idle worker / whole army</dd><dt>Tab</dt>'
        + '<dd>Next unit type in the selection</dd><dt>Space, Backspace</dt><dd>Last event, main building</dd><dt>Esc</dt>'
        + '<dd>Cancel, pause</dd></dl></div><div><h4>First minutes</h4><p>Keep training workers and send them to the ore. There '
        + 'is nothing else to dig for, and the crystals shrink until they are gone. Survivors need shelters for their supply, everybody else houses '
        + 'that make energy. Then add military buildings and scout.</p></div><div><h4>Factions differ</h4><p><b>Survivors</b> stay on the building site. Right-click '
        + 'a wreck with a Scavenger to get it running again, or to strip it for ore. Tamers catch small mutants with a net. Send people into a bunker with a right click. '
        + 'Only they can put up towers and hidden traps anywhere on the map. <b>Mutants</b> turn into the building, and need '
        + 'overgrown ground. Choose a creature at the Motherheart: its pod sprouts at the rally point if that is overgrown. More '
        + 'land means more pods at once, wounds close quickly on it, and whoever eats the dead grows. Sunleaves store energy. <b>Robots</b> draw on their energy all the time. Threshers '
        + 'eat plants and corpses by themselves, fusion cells do the rest. Assembly lines get faster the longer they build '
        + 'the same. The Central Core gives one directive to all machines; without a core they stagger. Their buildings are '
        + 'fired down from orbit and hurt enemies on the spot. Very late they can build one silo with an atomic bomb: everybody '
        + 'sees the mark and has eleven seconds to leave it. <b>Elites</b> live on sun and wind, and land in drop pods at any rally point they can see. '
        + 'Recalled units heal in orbit and come back, on tier II a shield from orbit covers your troops, and on tier III the fleet fires its lance. Their flagship and everything that '
        + 'trains troops can take off and land somewhere else. The Spectre can vanish, and '
        + 'marks targets for a strike: three seconds that she has to survive.</p><p>Late in a match every faction can build one '
        + 'super unit. It is expensive, comes out of works of its own, and you can only have one at a time.</p></div><div>'
        + '<h4>Three tiers</h4><p>Raise your main building to tier II and III: select it and press the button with the steps. Every '
        + 'tier opens better units and buildings, the third one also the works for the super unit. Tier II and tier III each bring a <b>favour</b>, '
        + 'an ability that belongs to you and not to a building. The two buttons above the command grid show when they are ready '
        + '(J, K). Nobody is trained in the main building while it is being raised, so do it when the enemy is busy.</p></div><div>'
        + '<h4>High ground and outposts</h4><p>Whoever shoots down from a height reaches farther, and shots up at him do a quarter less '
        + 'damage. Shells and acid globs fly in an arc and do not care. A small arrow next to the health bar shows how your units stand. '
        + 'On skirmish maps there are <b>outposts</b>: the Radio Mast sees far, the '
        + 'Old Derrick brings ore and energy. Right-click one with soldiers and keep them there for eight seconds. It stays yours until '
        + 'somebody else does the same.</p></div><div>'
        + '<h4>Fire and weight</h4><p>Without orders your units spread their fire. Right-click an enemy to put all guns on it. Tanks, giants '
        + 'and big ships need time to get going, to turn and to stop, so move them early.</p></div><div>'
        + '<h4>Watching</h4><p>In the arena the board at the top shows the clock and what both sides own. P pauses, + and − change the '
        + 'speed, M shows the map, H the panels. When a fight, a skirmish or a duel is over, you can save it and watch it again under '
        + '“Saved games” in the arena.</p></div><div>'
        + '<h4>Abilities</h4><p>What a unit can do besides shooting has to be researched once: Survivors in the Tinker Shop, Robots in the '
        + 'Logic Core, Elites in the Uplink, Mutants in the building that unlocked the creature. A small lock marks what nobody knows yet. '
        + 'On the proving ground everything is known from the start.</p></div></div>'
        + `<div class="btns row"><button class="btn main" data-go="${this.ui ? 'pause:1' : 'home'}">Back</button></div>`,
      this.ui ? 'pause' : 'solid'
    );
  }

  settings() {
    this.sub = 1;
    const v = this.view,
      opt = (l, now) => l.map(([k, n]) => `<option value="${k}" ${String(k) === String(now) ? 'selected' : ''}>${n}</option>`).join(''),
      pick = (id, name, l, now, note = '') =>
        `<label for="${id}">${name}</label><select id="${id}">${opt(l, now)}</select>`
          + (note && `<span></span><small id="${id}n">${note}</small>`),
      range = (id, name, now) => `<label for="${id}">${name}</label><input type="range" id="${id}" min="0" max="1" step=".05" value="${now}">`;
    this.show(
      '<h2>Settings</h2><div class="sets"><div><h4>Graphics</h4><div class="form">'
        + pick('q', 'Preset', [...Object.entries(PRESETS).map(([k, P]) => [k, P.n]), ['own', 'Custom']], v.gfx.name)
        + pick(
          'rs', 'Resolution',
          [
            ['auto', 'Automatic'], ['.5', '50 %, fastest'], ['.75', '75 %, faster'], ['1', '100 %, sharp'], ['1.5', '150 %, very sharp'],
            ['2', '200 %, strong graphics card'],
          ],
          v.res, ' '
        ) + OPTIONS.map(([k, n, l]) => pick('g_' + k, n, l.map((x, i) => [i, x]), v.gfx[k])).join('')
        + pick('fr', 'Frame rate', RATES, this.rate) + pick('fp', 'Show frame rate', [[0, 'Off'], [1, 'On']], +this.meter)
        + '</div></div><div><h4>Sound</h4><div class="form">' + range('vs', 'Sound effects', audio.vol.sfx)
        + range('vm', 'Music', audio.vol.mus)
        + pick('vc', 'Unit voices', [['normal', 'Now and then'], ['rare', 'Rare'], ['off', 'Off']], voice.mode)
        + '</div><h4>Game</h4><div class="form">' + pick('sk', 'Screen shake', [[1, 'Full'], [.4, 'Light'], [0, 'Off']], v.shakeK)
        + pick('ed', 'Scroll at screen edge', [[1, 'On'], [0, 'Off']], +this.edge)
        + pick('sp', 'Game speed', [[.75, 'Slow'], [1, 'Normal'], [1.35, 'Fast']], this.speed)
        + pick(
          'dv', 'Developer mode', [[0, 'Off'], [1, 'On']], +this.dev,
          'Endless money for you, and everything you order is built at once. For trying things out.'
        ) + `</div></div></div><div class="btns row"><button class="btn main" data-go="${this.ui ? 'pause:1' : 'home'}">Done</button>`
        + '<button class="btn" data-go="full">Toggle fullscreen</button></div>',
      this.ui ? 'pause' : 'solid'
    );
    const px = () => {
      $('rsn').textContent = `Now ${v.post.main.width} × ${v.post.main.height} pixels. This and plain surfaces help weak machines the most.`;
      $('q').value = v.gfx.name;
      for (const [k] of OPTIONS) $('g_' + k).value = v.gfx[k];
    };
    px();
    $('q').onchange = e => { v.setGfx(e.target.value === 'own' ? {} : e.target.value); px(); };
    for (const [k] of OPTIONS) $('g_' + k).onchange = e => { v.setGfx({ [k]: +e.target.value }); px(); };
    $('rs').onchange = e => { v.setRes(e.target.value); px(); };
    $('fr').onchange = e => { this.rate = v.rate = localStorage.cfRate = +e.target.value; };
    $('fp').onchange = e => {
      this.meter = e.target.value === '1';
      localStorage.cfMeter = e.target.value;
      $('fps').hidden = !this.meter;
    };
    $('vs').oninput = e => {
      audio.start();
      audio.setVol('sfx', +e.target.value);
      audio.play('click');
    };
    $('vm').oninput = e => audio.setVol('mus', +e.target.value);
    $('vc').onchange = e => voice.set(e.target.value);
    $('sk').onchange = e => {
      v.shakeK = +e.target.value;
      localStorage.cfShake = e.target.value;
      v.shake = 0;
    };
    $('ed').onchange = e => { this.edge = e.target.value === '1'; localStorage.cfEdge = e.target.value; };
    $('sp').onchange = e => (this.speed = +e.target.value);
    $('dv').onchange = e => {
      this.dev = e.target.value === '1';
      localStorage.cfDev = e.target.value;
      this.develop();
    };
  }

  // Developer mode only ever helps the person in front of the screen, and it can be switched in the middle of a match
  develop() {
    if (!this.ses || this.ses.demo || this.mis?.arena || this.mis?.range) return;
    this.ses.sim.players[0].dev = this.dev;
    if (this.dev) this.ses.tape = null; // such a match cannot be played again from the commands alone
  }

  full() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().then(() => navigator.keyboard?.lock?.()).catch(() => {});
  }

  pause(on) {
    if (!this.ui || this.ses.result) return;
    if (this.paused && !on && this.sub) on = true;
    this.sub = 0;
    this.paused = !!on;
    if (!on) {
      this.cx = null;
      menu.className = '';
      return;
    }
    this.theme(this.fac);
    this.show(
      `<h2>Paused</h2><p class="sub">${this.mis.title}, ${this.mis.place}</p><div class="btns">`
        + '<button class="btn main" data-go="pause:">Resume</button><button class="btn" data-go="codex">Codex</button>'
        + '<button class="btn" data-go="help">How to play</button><button class="btn" data-go="settings">Settings</button>'
        + `<button class="btn" data-go="again">Restart</button><button class="btn" data-go="quit">`
        + `${this.mis.arena ? 'End the fight' : this.mis.range ? 'Leave the field' : 'Leave battle'}</button></div>`,
      'pause'
    );
  }

  // How fast time runs in the arena. by: steps up or down, nothing for normal
  hurry(by) {
    const l = HASTE, i = by ? Math.max(0, Math.min(l.length - 1, l.indexOf(this.haste) + by)) : l.indexOf(1);
    this.haste = l[i];
    const [less, more] = document.querySelectorAll('[data-haste]');
    less.disabled = !i;
    more.disabled = i === l.length - 1;
    document.querySelector('#haste output').textContent = { .25: '¼', .5: '½' }[l[i]] || l[i] + '×';
  }
  // Stops the clock of the arena. The camera goes on
  halt(on = !this.halted) {
    this.halted = on;
    const b = $('haltBtn');
    b.innerHTML = glyph(on ? 'run' : 'pause');
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? 'Go on' : 'Pause');
    this.ui?.hud();
  }
  again() { this.cx = null; this.start(this.mis, this.misId); }
  async quit() {
    $('fade').classList.add('on');
    await wait(500);
    this.ui?.destroy();
    this.paused = false;
    this.demo();
    this.hurry(0);
    this.halted = false;
    audio.playMusic('x');
    if (this.was) { this.speed = this.was; this.was = 0; } // the proving ground has a clock of its own
    if (this.misId) this.missions(this.mis.f);
    else if (this.mis.replay) this.saved(); else if (this.mis.arena) this.arena(); else if (this.mis.range) this.proving(); else this.skirm();
    $('fade').classList.remove('on');
  }

  play(id) { this.start(MISSIONS[id], id); }
  playSk() {
    const S = this.sk;
    this.start({ ...skirmish(S.f, S.foe, MAPS[S.map], this.level), tape: { kind: 'skirmish', sides: [{ f: S.f }, { f: S.foe, level: this.level }], map: S.map } }, null);
  }

  // ---------- match ----------
  async start(mis, id) {
    $('fade').classList.add('on');
    await wait(520);
    menu.className = '';
    this.ui?.destroy();
    this.mis = mis;
    this.misId = id;
    this.fac = mis.f;
    voice.load(mis.f);
    this.theme(mis.f);
    this.paused = this.halted = false;
    this.talk = [];
    this.talking = null;
    $('talk').hidden = true;
    $('toasts').innerHTML = '';
    const seed = mis.replay?.seed ?? (Math.random() * 1e9) | 0;
    const ses = (this.ses = new Session(
      mis, makeMap(mis.map), Sim, seed,
      {
        say: (who, icon, text) => this.say(who, icon, text),
        done: t => { audio.play('objective'); this.ui?.toast('Objective complete: ' + t.replace(/\s*\(.*\)$/, '')); },
      },
      this.level
    ));
    ses.play = mis.replay?.log;
    ses.tape = mis.tape && !mis.replay ? { seed, log: record(ses) } : null;
    this.develop();
    const me = mis.arena ? mis.players.findIndex(p => p.watch) : 0; // in the arena the player only watches
    this.view.reveal = !!(mis.arena || mis.range);
    this.view.load(ses.sim, me);
    this.ui = new UI(this, this.view, ses, me);
    const b = mis.arena || mis.range ? ses.m.focus : ses.sim.builds(0, b => b.def.hq)[0] || ses.sim.units(0)[0];
    this.view.look.set(b.x, 0, b.y + 2);
    this.view.zoomT = Math.max(ZOOM[0], Math.min(ZOOM[1], +localStorage.cfZoom || ZOOM[2]));
    this.view.zoom = this.view.zoomT * 1.3;
    $('hud').hidden = false;
    this.ui.hud();
    audio.playMusic(mis.f);
    audio.heat(0);
    this.acc = 0;
    this.endT = 0;
    this.hurry(0);
    this.halt(false);
    $('haste').hidden = !mis.arena;
    if (mis.arena) this.ui.toast('The camera follows the fight. Space: let it follow again. P: pause. + and −: speed. M: map. H: panels.');
    await wait(60);
    $('fade').classList.remove('on');
  }

  say(who, icon, text) {
    this.talk.push({ who, icon, text });
    voice.hush();
    if (!this.talking) this.nextTalk();
  }

  nextTalk() {
    const t = (this.talking = this.talk.shift());
    $('talk').hidden = !t;
    if (!t) return;
    $('talkWho').textContent = t.who;
    $('talkText').textContent = '';
    t.n = 0;
    t.end = t.text.length / 38 + 3.2 + t.text.length / 45;
    t.t = 0;
    audio.play('radio');
  }

  talkStep(dt) {
    const t = this.talking;
    if (!t) return;
    t.t += dt;
    const n = Math.min(t.text.length, Math.floor(t.t * 38));
    if (n !== t.n) { t.n = n; $('talkText').textContent = t.text.slice(0, n); }
    this.view.portrait($('talkPic'), t.icon, dt, null, n < t.text.length ? 1 : 0);
    if (t.t > t.end) this.nextTalk();
  }

  finishArena() {
    const { mis, m, result: r, sim: s, time: t } = this.ses, w = r.winner,
      col = p => css(s.players[p].color ?? FACTIONS[s.players[p].f].color);
    this.show(
      `<h2>${w < 0 ? 'Nobody wins' : mis.name(w) + (/s$/.test(mis.name(w)) ? ' win' : ' wins')}</h2>`
        + `<p class="sub">${r.why || `${mis.place}, after ${clock(t)} minutes`}</p>`
        + `<table class="tally"><tr><th></th>${(mis.bases ? ['Units', 'Buildings', 'Destroyed', 'Gathered'] : ['Sent', 'Left', 'Destroyed', 'Value']).map(t => `<th>${t}</th>`).join('')}</tr>`
        + [0, 1].map(p =>
          `<tr class="${p === w ? 'won' : ''}" style="--c:${col(p)}"><th>${mis.name(p)}</th><td>${m.sent[p]}</td>`
            + `<td>${m.left[p]}</td><td>${s.players[p].stats.kills}</td><td>${Math.round(mis.bases ? s.players[p].stats.mined : worth(mis.sides[p].army))}</td></tr>`).join('')
        + `</table><div class="btns row"><button class="btn main" data-go="again">${mis.replay ? 'Watch again' : 'Once more'}</button>${this.keepBtn()}`
        + `<button class="btn" data-go="rearm">${mis.replay ? 'Saved games' : 'Change the fight'}</button><button class="btn" data-go="leave">Main menu</button></div>`
    );
  }

  rearm() { this.quit(); }
  async leave() { await this.quit(); this.home(); }
  finish() {
    if (this.mis.arena) { this.finishArena(); return; }
    const r = this.ses.result, s = this.ses.sim, p = s.players[0], id = this.misId;
    if (r.win && id) { save[id] = 1; localStorage.cfSave = JSON.stringify(save); }
    const list = Object.entries(MISSIONS).filter(([, m]) => m.f === this.mis.f),
      nx = id && r.win && list[list.findIndex(([k]) => k === id) + 1];
    this.show(
      `<h2>${r.win ? 'Victory' : 'Defeat'}</h2>${r.win ? '' : `<p class="sub">${r.why || ''}</p>`}`
        + (r.win && this.mis.after ? `<div class="brief">${this.mis.after.map(p => `<p>${p}</p>`).join('')}</div>` : '')
        + `<div class="stats"><b>${clock(this.ses.time)}</b>`
        + `<b>${Math.round(p.stats.mined)}</b><b>${p.stats.kills}</b><b>${p.stats.lost}</b><span>Time</span><span>Gathered</span>`
        + '<span>Destroyed</span><span>Lost</span></div><div class="btns row">'
        + (nx ? `<button class="btn main" data-go="brief:${nx[0]}">Next mission</button>` : '')
        + `<button class="btn ${nx ? '' : 'main'}" data-go="again">${r.win ? 'Play again' : 'Try again'}</button>`
        + this.keepBtn() + '<button class="btn" data-go="quit">Main menu</button></div>'
    );
  }

  sound(e) {
    const demo = this.ses.demo;
    heard(e, { sim: this.ses.sim, view: this.view, play: audio.play, k: demo ? .25 : 1, me: this.ui?.pl });
    if (e.t === 'shot' && !demo) audio.heat(.012);
  }

  loop(t) {
    requestAnimationFrame(t => this.loop(t));
    if (this.rate) { // the player wants fewer pictures: keep the beat, whatever the screen can do
      if (t < this.due - 2) return;
      this.due = Math.max(this.due || 0, t - 1000 / this.rate) + 1000 / this.rate;
    }
    const dt = Math.min(.1, (t - this.last) / 1000 || 0);
    this.last = t;
    const S = this.ses;
    if (!S || this.reel) return;
    if (!this.paused) {
      if (!this.halted) this.acc = Math.min(this.acc + dt * this.speed * this.haste, DT * 5);
      while (this.acc >= DT) {
        this.acc -= DT;
        S.step();
        for (const e of S.sim.events) {
          this.view.event(e);
          this.ui?.event(e);
          this.sound(e);
        }
        S.sim.events.length = 0;
      }
      if (this.ui) {
        this.ui.frame(dt);
        this.talkStep(dt);
      } else {
        this.view.look.x = 49 + Math.sin(t / 9000) * 4;
        this.view.look.z = 53 + Math.cos(t / 12000) * 3;
      }
      if (S.result && !S.demo) {
        this.endT += dt;
        if (this.endT > 2.2) {
          this.paused = true;
          this.ui.og.clearRect(0, 0, innerWidth, innerHeight);
          this.finish();
        }
      }
    }
    this.cx?.frame(dt);
    this.view.frame(this.paused || this.halted ? 0 : dt, this.acc / DT, this.ui, this.paused ? 0 : dt);
    if (this.meter) this.measure(t);
  }

  // Pictures per second, and how large they are
  measure(t) {
    const m = this.count ||= { n: 0, t };
    m.n++;
    if (t - m.t < 500) return;
    const { width, height } = this.view.post.main;
    $('fps').textContent = `${Math.round(m.n * 1000 / (t - m.t))} fps · ${width} × ${height}`;
    this.count = null;
  }
}
const game = (window.game = new Game());
game.boot();
