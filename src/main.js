// Game shell: menus, starting and ending matches, the main loop, story dialogue.
import { View } from './render.js';
import { UI, ZOOM } from './ui.js';
import { Sim } from './sim.js';
import { makeMap, MAPS } from './map.js';
import { MISSIONS, Session, skirmish } from './missions.js';
import { arena, ARENAS, LIMIT, draft, fighters, size, worth } from './arena.js';
import { UNITS, BUILDINGS, FACTIONS, DEF, DT } from './data.js';
import * as audio from './audio.js';
import { voice } from './voice.js';
import { Codex } from './codex.js';
import { prepare } from './meshes.js';
import { cost } from './ui/glyphs.js';

const $ = id => document.getElementById(id),
  menu = $('menu'),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  FX = {
    s: ['s_gun', 's_catch', 's_tank'], m: ['m_claw', 'm_brute', 'm_vat'], r: ['r_mite', 'r_auto', 'r_moloch'],
    e: ['e_guard', 'e_tank', 'e_dread'],
  };
const css = n => '#' + n.toString(16).padStart(6, '0'), save = JSON.parse(localStorage.cfSave || '{}');
const LEVEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

class Game {
  constructor() {
    this.view = new View($('view'));
    this.icons = {};
    this.paused = false;
    this.edge = localStorage.cfEdge !== '0';
    this.level = localStorage.cfLevel || 'normal';
    this.speed = 1;
    this.dev = localStorage.cfDev === '1';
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
    this.demo();
    this.home();
    requestAnimationFrame(t => this.loop(t));
    $('fade').classList.remove('on');
    setTimeout(() => ($('fade').innerHTML = ''), 600);
    const sound = () => {
      audio.start();
      audio.playMusic(this.ses?.demo ? 's' : this.fac);
    };
    for (const e of ['mousedown', 'pointerup', 'click', 'keydown']) addEventListener(e, sound, { capture: true, passive: true });
    $('menuBtn').onclick = () => this.pause(true);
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
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.ui && !this.ses.result) this.pause(true); });
  }

  // A battle between two computers runs behind the menu
  demo() {
    const m = MAPS.cauldron.opts,
      T = [
        [['s_gun', 9], ['s_tank', 2], ['s_burn', 3], ['s_walk', 2], ['s_catch', 1], ['s_hound', 3]],
        [['m_claw', 18], ['m_acid', 6], ['m_brute', 3], ['m_vat', 1], ['m_col', 1]],
        [['r_auto', 9], ['r_tri', 4], ['r_thresh', 2], ['r_moloch', 1]],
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
        + '<button class="btn" data-go="codex">Codex</button>'
        + '<button class="btn" data-go="help">How to play</button><button class="btn" data-go="settings">Settings</button></div>'
    );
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
        if (a.sides.length === 2 && ARENAS[a.map]) return a;
      } catch {}
      return { map: 'basin', sides: ['s', 'r'].map(f => ({ f, level: 'normal', army: draft(f, 2400) })) };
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
      `<section class="army" style="--c:${css(FACTIONS[S.f].color)}"><h3>${p ? 'Right' : 'Left'} army</h3>`
        + `<div class="pick"><select id="arF${p}" aria-label="Faction">${opt(names, S.f)}</select>`
        + `<select id="arL${p}" aria-label="Skill of the computer">${opt(LEVEL, S.level)}</select></div>`
        + `<ul>${fighters(S.f).map(d => row(p, d, S.army[d.id] || 0)).join('')}</ul><p><b>${size(S.army)}</b> of ${LIMIT} units, worth `
        + `<b>${Math.round(worth(S.army))}</b></p><div class="btns row"><button class="btn" data-go="arDraft:${p}">Random army</button>`
        + `<button class="btn" data-go="arEqual:${p}" title="A random army of the same value as the other side">Match value</button>`
        + `<button class="btn" data-go="arClear:${p}">Clear</button></div></section>`;
    const top = menu.scrollTop, again = !!menu.querySelector('.armies');
    this.show(
      '<h2>Arena</h2><p class="sub">Two computer generals, two armies of your choice, no bases. You watch until one side has nobody left, '
        + `or until you have seen enough. Hold Shift to change numbers by five.</p><div class="armies">${A.sides.map(side).join('')}</div>`
        + `<div class="form"><label for="arM">Ground</label><select id="arM">`
        + opt(Object.fromEntries(Object.entries(ARENAS).map(([k, m]) => [k, m.name])), A.map) + '</select></div><div class="btns row">'
        + `<button class="btn main" data-go="playAr" ${A.sides.every(S => size(S.army)) ? '' : 'disabled'}>Let them fight</button>`
        + '<button class="btn" data-go="home">Back</button></div>'
    );
    if (again) menu.scrollTop = top;
    $('arM').onchange = e => { A.map = e.target.value; this.arena(); };
    A.sides.forEach((S, p) => {
      $('arF' + p).onchange = e => {
        S.f = e.target.value;
        S.army = draft(S.f, 2400);
        this.arena();
      };
      $('arL' + p).onchange = e => { S.level = e.target.value; this.arena(); };
    });
  }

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
  playAr() { const A = this.ar; this.start(arena(...A.sides, ARENAS[A.map]), null); }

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
        + '<dd>Cancel, pause</dd></dl></div><div><h4>First minutes</h4><p>Keep training workers and send them to the ore. Build '
        + 'supply before you run out. Put three workers on every aether well (Robots only need a tap). Then add military '
        + 'buildings and scout.</p></div><div><h4>Factions differ</h4><p><b>Survivors</b> stay on the building site. Right-click '
        + 'a wreck with a Scavenger to get it running again, or to strip it for ore. Handlers tame small mutants with a net. '
        + 'Only they can put up towers and hidden traps anywhere on the map. <b>Mutants</b> turn into the building, and need '
        + 'overgrown ground. Choose a creature at the Motherheart: its pod sprouts at the rally point if that is overgrown. More '
        + 'land means more pods at once, and whoever eats the dead grows. <b>Robots</b> need no supply, only energy. Threshers '
        + 'eat plants and corpses by themselves, taps and dynamos do the rest. Assembly lines get faster the longer they build '
        + 'the same. The Central Core gives one directive to all machines; without a core they stagger. Their buildings are '
        + 'fired down from orbit and hurt enemies on the spot. Very late they can build one silo with an atomic bomb: everybody '
        + 'sees the mark and has eleven seconds to leave it. <b>Elites</b> land in drop pods at any rally point they can see. '
        + 'Recalled units heal in orbit and come back, and an Uplink fires the lance of the fleet. The Spectre can vanish, and '
        + 'marks targets for a strike: three seconds that she has to survive.</p><p>Late in a match every faction can build one '
        + 'super unit. It is expensive, needs most of the tech tree, and you can only have one at a time.</p></div></div>'
        + `<div class="btns row"><button class="btn main" data-go="${this.ui ? 'pause:1' : 'home'}">Back</button></div>`,
      this.ui ? 'pause' : 'solid'
    );
  }

  settings() {
    this.sub = 1;
    const v = this.view;
    this.show(
      '<h2>Settings</h2><div class="form"><label for="q">Graphics</label><select id="q">'
        + Object.entries({ high: 'High', mid: 'Medium', low: 'Low' }).map(
          ([k, n]) => `<option value="${k}" ${k === v.quality ? 'selected' : ''}>${n}</option>`
        ).join('') + '</select><label for="rs">Resolution</label><select id="rs">'
        + [
          ['auto', 'Automatic'], ['.75', '75 %, faster'], ['1', '100 %, sharp'], ['1.5', '150 %, very sharp'],
          ['2', '200 %, strong graphics card'],
        ].map(([k, n]) => `<option value="${k}" ${k === v.res ? 'selected' : ''}>${n}</option>`).join('')
        + '</select><span></span><small id="px"></small><label for="vs">Sound effects</label>'
        + `<input type="range" id="vs" min="0" max="1" step=".05" value="${audio.vol.sfx}"><label for="vm">Music</label>`
        + `<input type="range" id="vm" min="0" max="1" step=".05" value="${audio.vol.mus}"><label for="vc">Unit voices</label>`
        + '<select id="vc">'
        + [['normal', 'Now and then'], ['rare', 'Rare'], ['off', 'Off']].map(
          ([k, n]) => `<option value="${k}" ${k === voice.mode ? 'selected' : ''}>${n}</option>`
        ).join('') + '</select><label for="sk">Screen shake</label><select id="sk">'
        + [['1', 'Full'], ['0.4', 'Light'], ['0', 'Off']].map(([k, n]) => `<option value="${k}" ${+k === v.shakeK ? 'selected' : ''}>${n}</option>`).join('')
        + '</select><label for="ed">Scroll at screen edge</label><select id="ed"><option value="1">On</option>'
        + `<option value="0" ${this.edge ? '' : 'selected'}>Off</option></select><label for="sp">Game speed</label>` + '<select id="sp">'
        + [[.75, 'Slow'], [1, 'Normal'], [1.35, 'Fast']].map(([k, n]) => `<option value="${k}" ${k === this.speed ? 'selected' : ''}>${n}</option>`).join('')
        + `</select><label for="dv">Developer mode</label><select id="dv"><option value="0">Off</option>`
        + `<option value="1" ${this.dev ? 'selected' : ''}>On</option></select><span></span>`
        + '<small>Endless money for you, and everything you order is built at once. For trying things out.</small>'
        + `</div><div class="btns row"><button class="btn main" data-go="${this.ui ? 'pause:1' : 'home'}">Done</button>`
        + '<button class="btn" data-go="full">Toggle fullscreen</button></div>',
      this.ui ? 'pause' : 'solid'
    );
    const px = () => ($('px').textContent = `Now ${v.post.main.width} × ${v.post.main.height} pixels`);
    px();
    $('q').onchange = e => { v.setQuality(e.target.value); px(); };
    $('rs').onchange = e => { v.setRes(e.target.value); px(); };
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
  develop() { if (this.ses && !this.ses.demo && !this.mis?.arena) this.ses.sim.players[0].dev = this.dev; }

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
        + `${this.mis.arena ? 'End the fight' : 'Leave battle'}</button></div>`,
      'pause'
    );
  }

  again() { this.cx = null; this.start(this.mis, this.misId); }
  async quit() {
    $('fade').classList.add('on');
    await wait(500);
    this.ui?.destroy();
    this.paused = false;
    this.demo();
    audio.playMusic('s');
    if (this.misId) this.missions(this.mis.f); else if (this.mis.arena) this.arena(); else this.skirm();
    $('fade').classList.remove('on');
  }

  play(id) { this.start(MISSIONS[id], id); }
  playSk() { const S = this.sk; this.start(skirmish(S.f, S.foe, MAPS[S.map], this.level), null); }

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
    this.paused = false;
    this.talk = [];
    this.talking = null;
    $('talk').hidden = true;
    $('toasts').innerHTML = '';
    const ses = (this.ses = new Session(
      mis, makeMap(mis.map), Sim, (Math.random() * 1e9) | 0,
      {
        say: (who, icon, text) => this.say(who, icon, text),
        done: t => { audio.play('objective'); this.ui?.toast('Objective complete: ' + t.replace(/\s*\(.*\)$/, '')); },
      },
      this.level
    ));
    this.develop();
    const me = mis.arena ? 2 : 0; // in the arena the player only watches
    this.view.reveal = !!mis.arena;
    this.view.load(ses.sim, me);
    this.ui = new UI(this, this.view, ses, me);
    const b = mis.arena ? ses.m.focus : ses.sim.builds(0, b => b.def.hq)[0] || ses.sim.units(0)[0];
    this.view.look.set(b.x, 0, b.y + 2);
    this.view.zoomT = Math.max(ZOOM[0], Math.min(ZOOM[1], +localStorage.cfZoom || ZOOM[2]));
    this.view.zoom = this.view.zoomT * 1.3;
    $('hud').hidden = false;
    this.ui.hud();
    audio.playMusic(mis.f);
    audio.music.heat = 0;
    this.acc = 0;
    this.endT = 0;
    if (mis.arena) this.ui.toast('The camera follows the fight. Move it yourself, or press Space to let it follow again.');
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
        + `<p class="sub">${r.why || `${mis.place}, after ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} minutes`}</p>`
        + '<table class="tally"><tr><th></th><th>Sent</th><th>Left</th><th>Destroyed</th><th>Value</th></tr>'
        + [0, 1].map(p =>
          `<tr class="${p === w ? 'won' : ''}" style="--c:${col(p)}"><th>${mis.name(p)}</th><td>${m.sent[p]}</td>`
            + `<td>${m.left[p]}</td><td>${s.players[p].stats.kills}</td><td>${Math.round(worth(mis.sides[p].army))}</td></tr>`).join('')
        + '</table><div class="btns row"><button class="btn main" data-go="again">Once more</button>'
        + '<button class="btn" data-go="rearm">Change the armies</button><button class="btn" data-go="leave">Main menu</button></div>'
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
        + `<div class="stats"><b>${Math.floor(this.ses.time / 60)}:${String(Math.floor(this.ses.time % 60)).padStart(2, '0')}</b>`
        + `<b>${Math.round(p.stats.mined)}</b><b>${p.stats.kills}</b><b>${p.stats.lost}</b><span>Time</span><span>Gathered</span>`
        + '<span>Destroyed</span><span>Lost</span></div><div class="btns row">'
        + (nx ? `<button class="btn main" data-go="brief:${nx[0]}">Next mission</button>` : '')
        + `<button class="btn ${nx ? '' : 'main'}" data-go="again">${r.win ? 'Play again' : 'Try again'}</button>`
        + '<button class="btn" data-go="quit">Main menu</button></div>'
    );
  }

  sound(e) {
    const v = this.view,
      at = (x, y) => {
        const d = Math.hypot(x - v.look.x, y - v.look.z);
        return [Math.max(0, 1 - d / Math.max(30, v.zoom * 1.05)) * (v.lit(x, y) ? 1 : 0) * (this.ses.demo ? .25 : 1), (x - v.look.x) / 22];
      };
    if (e.t === 'shot') {
      if (e.fx === 'flame') {
        const F = (this.burn ||= new Map()), T = this.ses.sim.tick;
        if (T - (F.get(e.id) ?? -99) > 24) audio.play('ignite', ...at(e.x, e.y));
        F.set(e.id, T);
        if (F.size > 200) F.clear();
      }
      audio.play(e.fx, ...at(e.x, e.y));
      if (!this.ses.demo) audio.music.heat = Math.min(1, audio.music.heat + .012);
    } else if (e.t === 'hit') {
      const n = HIT[e.fx];
      if (n) audio.play(n, ...at(e.x, e.y));
    } else if (e.t === 'hurt') {
      if (e.d >= 13 && !HIT[e.fx]) {
        const t = this.ses.sim.byId.get(e.id);
        if (t) {
          const [k, p] = at(e.x, e.y);
          audio.play(t.def.f === 'm' || t.def.id === 's_hound' ? 'gore' : 'clang', k * Math.min(1, .35 + e.d / 60), p);
        }
      }
    } else if (e.t === 'blast') audio.play('boiler', ...at(e.x, e.y));
    else if (e.t === 'impact') {
      audio.play('boom', ...at(e.x, e.y));
      audio.play('crash', ...at(e.x, e.y));
    } else if (e.t === 'touch') audio.play('siege', ...at(e.x, e.y));
    else if (e.t === 'snap') audio.play({ s_jaw: 'clang', s_mine: 'boiler', s_jar: 'glass' }[e.def], ...at(e.x, e.y));
    else if (e.t === 'launch') {
      audio.play('alarm');
      audio.play('rocket', ...at(e.x0, e.y0));
      audio.play('boiler', ...at(e.x0, e.y0));
    } else if (e.t === 'sunfall') {
      const [k, p] = at(e.x, e.y), q = Math.max(k, .5) * (this.ses.demo ? .25 : 1);
      for (const n of ['boom', 'boiler', 'collapse', 'storm']) audio.play(n, q, p);
    } else if (e.t === 'rod') {
      audio.play('lance', ...at(e.x, e.y));
      audio.play('boom', ...at(e.x, e.y));
      audio.play('collapse', ...at(e.x, e.y));
    } else if (e.t === 'marked' && e.pl === this.ui?.pl) audio.play('alarm');
    else if (e.t === 'bulk') audio.play('squish', ...at(e.x, e.y));
    else if (e.t === 'feed') audio.play('gore', at(e.x, e.y)[0] * .25);
    else if (e.t === 'eat') {
      const [k, p] = at(e.x, e.y);
      audio.play('eat', k * .6, p);
    } else if (e.t === 'fixed') audio.play('siege', ...at(e.x, e.y));
    else if (e.t === 'land') audio.play(DEF[e.def].air ? 'cast_e' : 'thud', ...at(e.x, e.y));
    else if (e.t === 'beam') audio.play('cast_e', ...at(e.x, e.y));
    else if (e.t === 'sprout') audio.play('spore', at(e.x, e.y)[0] * .5);
    else if (e.t === 'die' && !e.quiet) {
      const d = DEF[e.def], [k, p] = at(e.x, e.y);
      if (d.kind === 'b' && d.f === 'm') audio.play('burst', k, p);
      audio.play(
        d.pod
          ? 'squish'
          : d.kind === 'b' ? { m: 'thud', r: 'collapse' }[d.f] || 'boom'
          : d.f === 'm' || (d.id === 's_hound' && !(e.id & 1)) ? 'squish'
          : d.tags.includes('massive') ? 'pop'
          : d.f === 'r' || d.id === 's_hound' ? 'shatter'
          : 'die',
        k, p
      );
      if (e.def === 'm_burst') audio.play('burst', k, p);
    } else if (e.t === 'cast') audio.play(CAST[e.ab] || 'cast_' + (this.ses.sim.players[e.pl]?.f || 's'), ...at(e.x, e.y));
  }

  loop(t) {
    requestAnimationFrame(t => this.loop(t));
    const dt = Math.min(.1, (t - this.last) / 1000 || 0);
    this.last = t;
    const S = this.ses;
    if (!S) return;
    if (!this.paused) {
      this.acc = Math.min(this.acc + dt * this.speed, DT * 5);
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
        if ((this.wildT = (this.wildT || 0) - dt) <= 0) {
          this.wildT = 2;
          const c = S.sim.creep;
          let n = 0;
          for (let i = 0; i < c.length; i++) n += c[i] ? 1 : 0;
          audio.music.wild = Math.min(1, n / c.length / .35);
        }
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
    this.view.frame(this.paused ? 0 : dt, this.acc / DT, this.ui);
  }
}
// Sounds of impacts and abilities; everything else plays the sound named like its weapon
const HIT = {
  shell: 'impact', cannon: 'pop', harpoon: 'pierce', acid: 'sizzle', spore: 'spore', glob: 'splash', rocket: 'pop', plasma: 'zap',
};
const CAST = {
  pool: 'acid', siege: 'siege', vent: 'steam', snare: 'harpoon', net: 'harpoon', leap: 'claw', bombs: 'bombs', barrage: 'bombs',
  detonate: 'burst', hurl: 'smash', stampede: 'smash', scorch: 'ignite', sear: 'sweep', assemble: 'siege', brace: 'siege', lance: 'lance',
  ion: 'storm', swarm: 'claw', allguns: 'siege', scream: 'storm', dominate: 'sweep',
};
const game = (window.game = new Game());
game.boot();
