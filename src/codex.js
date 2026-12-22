// The codex: every unit and building of a faction with a moving model, a short text and its numbers.
import { DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, trains } from './data.js';
import { glyph, cost, fxName } from './ui.js';
import { voice } from './voice.js';

const LORE = {
  k_worker: 'Signed up for one winter, eleven winters ago. Shovels coal, raises walls and welds shut whatever still has a crew inside.',
  k_guard: 'The backbone of the Cartel. Alone a nuisance, in a line of twenty a wall of hot rivets that nothing cheap walks through.',
  k_breaker: 'A boiler with a man inside. Walks in front, takes the bites and turns a swarm into ash.',
  k_medic: 'Nobody taught it to care. It follows the column and closes every hole it finds, in steel or in skin.',
  k_hunter: 'Built to hunt what others flee from. Its harpoons punch through plating and drag flyers out of the sky.',
  k_tank: 'Harmless on the road, terrible once the supports are down. Keep something in front of it: right next to the tracks the great gun is blind.',
  k_zep: 'The last argument of the board of directors. Slow, loud and visible for miles, and that is the point.',
  k_hq: 'The furnace that founded the colony. As long as it burns, the Cartel owns this ground.',
  k_sup: 'Heat, soup and bunks for eight more. Without boiler houses no army marches.',
  k_gas: 'Drives a pipe into the glowing wound of the planet and drinks.',
  k_bar: 'Contracts are signed on the left, rivet guns handed out on the right.',
  k_tech: 'Drawing boards, slide rules and prototypes that only exploded twice.',
  k_fac: 'Plates go in red hot, war machines roll out. The first step towards siege warfare.',
  k_air: 'Miles of canvas and a hydrogen permit nobody has checked.',
  k_tur: 'Two barrels and a very bored gunner. Guards mines and stops raids until help arrives.',
  c_worker: 'It gathers, it hums, and one day it lies down and becomes a house. No Creeper has ever complained.',
  c_rip: 'Born in pairs, hungry from the first breath. One is prey, forty are weather.',
  c_spit: 'Keeps its distance and dissolves the problem. The only early voice of the Choir that reaches the sky.',
  c_bloat: 'Carries its whole life in one swollen sac. Send it into the densest crowd you can find.',
  c_moth: 'Drifts over cliffs and walls, dusts the miners and is gone before the guns turn round.',
  c_mother: 'She sings, and the ground answers. Her clouds choke a gun line, her broodlings distract the rest.',
  c_plow: 'Grown around a wrecked locomotive. It does not go around obstacles.',
  c_brood: 'Hatched by a Choirmother in the middle of a fight. It has sixteen seconds and spends them all biting.',
  c_amal: 'What is left of a pack after a bad fight, holding on to each other until nobody can say where one ends. Whoever tears it apart meets the pieces.',
  c_hq: 'The first heart, sunk deep into the rock. Everything that crawls on this ground was once a pulse in here.',
  c_sup: 'Pumps sweet rot into the soil. Where it stands, the mycelium spreads and the Choir runs faster.',
  c_gas: 'Fastens itself to a well and never lets go again.',
  c_pit: 'A bowl of teeth. Hatches extra larvae, so more of them make a bigger swarm.',
  c_aci: 'What it brews eats through glass, brass and good intentions.',
  c_tech: 'Hundreds of throats grown into one wall. Here the song learns new verses.',
  c_nest: 'Warm, dusty and never quite still. Do not hold a lamp near it.',
  c_gra: 'The Choir throws nothing away. Least of all the bones.',
  c_tur: 'A stalk that can smell metal. Spits at everything that comes too close.',
  o_worker: 'Opens a door in time, lets the building walk through and goes back to work.',
  o_blade: 'A knight without a knight inside. Shields take the first blows, the glaive needs only two of its own.',
  o_stalk: 'Is here, then over there. Strikes from a ledge and blinks away before the answer arrives.',
  o_lens: 'A lens, a spark and endless patience. Outranges almost everything and breaks at the first touch.',
  o_weaver: 'Rarely fires a shot. Its storm empties a battlefield, its stasis decides who gets to take part.',
  o_mono: 'A gravestone that carries its own funeral with it. Sweeps light through whole rows of infantry.',
  o_seraph: 'The last hour given wings. Where it hovers, broken shields begin to glow again.',
  o_hq: 'Its bells ring for hours that have not happened yet. The Conclave counts everything from here.',
  o_sup: 'A small, steady light. Nothing of the Conclave can be built where none of them shines.',
  o_gas: 'Bends the glow of a well until it can be stored.',
  o_gate: 'A frame with nothing in it, until someone steps out. Nobody has ever been seen walking in.',
  o_tech: 'Every mechanism ever built, and a note on how each one failed.',
  o_ob: 'The stones in here are not decoration. They are waiting.',
  o_spire: 'The tallest needle of the Conclave. The Seraphs come down along it.',
  o_tur: 'Sees for miles, thinks briefly, shoots straight. Goes dark without power nearby.',
};
const TAG = { light: 'Light', armored: 'Armoured', bio: 'Organic', mech: 'Machine', massive: 'Massive', shield: 'Shielded', building: 'Building' };
export const entries = f => [Object.values(UNITS).filter(u => u.f === f), Object.values(BUILDINGS).filter(b => b.f === f && !b.special)];

export class Codex {
  constructor(game, f, id) {
    const [us, bs] = entries(f); Object.assign(this, { game, f, us, bs, all: [...us, ...bs], yaw: 1.1, pitch: .36, zoom: 1, spin: .25, mode: 'idle' }); voice.load(f);
    const tile = d => `<button data-cx="${d.id}"><img src="${game.icons[d.id]}" alt=""><span>${d.n}</span></button>`;
    this.html = `<div class="cxHead"><h2>Codex</h2><div class="cxTabs">${Object.values(FACTIONS).map(F => `<button data-go="codex:${F.id}" class="${F.id === f ? 'on' : ''}" style="--c:#${F.color.toString(16).padStart(6, '0')}">${F.name}</button>`).join('')}</div></div>
      <div class="cx"><div class="cxList"><h4>Units</h4><div>${us.map(tile).join('')}</div><h4>Buildings</h4><div>${bs.map(tile).join('')}</div></div>
      <div class="cxStage"><canvas id="cxPic" width="520" height="520" title="Drag to turn, wheel to zoom"></canvas><div id="cxModes"></div></div><div id="cxInfo" aria-live="polite"></div></div>
      <div class="btns row"><button class="btn main" data-go="${game.ui ? 'pause:1' : 'home'}">Back</button></div>`;
    this.id = DEF[id]?.f === f ? id : us[0].id;
  }
  // The page is in the document now: wire it up
  open(root) {
    this.root = root; this.cv = root.querySelector('#cxPic');
    root.querySelector('.cxList').onclick = e => { const b = e.target.closest('[data-cx]'); if (b) this.pick(b.dataset.cx); };
    root.querySelector('#cxModes').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; if (b.dataset.m === 'speak') voice.say(this.id, 's', 1); else { this.mode = b.dataset.m; this.modes(); } };
    const cv = this.cv; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); this.drag = [e.clientX, e.clientY]; this.spin = 0; };
    cv.onpointermove = e => { if (!this.drag) return; this.yaw += (e.clientX - this.drag[0]) * .01; this.pitch = Math.max(-.05, Math.min(1.35, this.pitch + (e.clientY - this.drag[1]) * .008)); this.drag = [e.clientX, e.clientY]; };
    cv.onpointerup = cv.onpointercancel = () => (this.drag = null); cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(.45, Math.min(1.4, this.zoom * 1.1 ** Math.sign(e.deltaY))); }, { passive: false });
    this.pick(this.id);
  }
  key(e) {
    const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (!n) return false;
    const i = this.all.findIndex(d => d.id === this.id); this.pick(this.all[(i + n + this.all.length) % this.all.length].id); this.root.querySelector(`[data-cx="${this.id}"]`).focus(); return true;
  }
  pick(id) {
    this.id = id; this.mode = 'idle'; this.zoom = 1; const d = DEF[id], u = d.kind === 'u', w = d.w?.[0], names = l => l.map(x => `<button class="ln" data-cx="${x.id}">${x.n}</button>`).join(', '), row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
    for (const b of this.root.querySelectorAll('.cxList [data-cx]')) { b.classList.toggle('on', b.dataset.cx === id); b.setAttribute('aria-pressed', b.dataset.cx === id); }
    const made = u ? [] : trains(id), opens = this.all.filter(x => x.req === id && x !== d), gun = (g, n) => (g ? row(n, `${fxName(g)}${g.spl ? ' · splash' : ''}${g.suicide ? ' · dies with it' : ` · every ${g.cd} s`}`) : '');
    this.root.querySelector('#cxInfo').innerHTML = `<h3>${d.n}</h3><p class="tags">${d.tags.filter(t => u || t !== 'building').map(t => TAG[t]).join(' · ')}${d.air ? ' · Flying' : ''}</p><p class="what">${d.d}</p><p class="lore">${LORE[id] || ''}</p>
      <dl>${d.cost[0] || d.cost[1] ? row('Cost', `<span class="cost">${cost(d.cost)}${u && d.sup ? `<i class="sup">${d.sup * (d.pair || 1)}</i>` : ''}<i class="clock">${d.t} s</i></span>`) : ''}${row('Health', d.hp + (d.sh ? ` <span class="sh">+ ${d.sh} shield</span>` : ''))}${row('Armour', d.ar)}${row('Speed', d.sp)}${row('Sight', d.si)}${gun(w, d.siege ? 'Twin guns' : 'Weapon')}${gun(d.siege, 'Siege gun')}${d.heal ? row('Repairs', `${d.heal.rate} health per second · range ${d.heal.rg}`) : ''}${d.life ? row('Lifetime', d.life + ' s') : ''}
      ${u && d.from ? row('Comes from', names([DEF[d.from]])) : ''}${d.req ? row('Requires', names([DEF[d.req]])) : ''}${made.length ? row(d.larva ? 'Hatches' : 'Trains', names(made)) : ''}${opens.length ? row('Unlocks', names(opens)) : ''}</dl>
      ${(d.ab || []).map(a => { const A = ABILITIES[a]; return `<div class="ab">${glyph(a)}<p><b>${A.n}</b> ${A.d}${A.cd > 3 ? ` <small>Ready every ${A.cd} s.</small>` : ''}</p></div>`; }).join('')}`;
    this.root.querySelector('#cxInfo').onclick = e => { const b = e.target.closest('[data-cx]'); if (b) this.pick(b.dataset.cx); };
    this.modes();
  }
  modes() {
    const d = DEF[this.id], u = d.kind === 'u', l = [['idle', u ? 'Stand' : 'Rest']]; if (u) l.push(['walk', d.air ? 'Fly' : 'Move']); if (d.w) l.push(['attack', 'Attack']); if (d.siege) l.push(['siege', 'Siege mode']); if (!u && (trains(d.id).length || d.up || d.gas)) l.push(['work', 'At work']);
    this.root.querySelector('#cxModes').innerHTML = l.map(([m, n]) => `<button data-m="${m}" class="${m === this.mode ? 'on' : ''}" aria-pressed="${m === this.mode}">${n}</button>`).join('') + (u && d.from && voice.mode !== 'off' ? '<button data-m="speak">Speak</button>' : '');
  }
  frame(dt) { this.yaw += this.spin * dt; this.game.view.portrait(this.cv, this.id, dt, null, voice.talking(this.id), this); }
}
