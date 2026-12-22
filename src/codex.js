// The codex: every unit and building of a faction with a moving model, a short text and its numbers.
import { DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, trains, needs } from './data.js';
import { glyph, cost, fxName } from './ui.js';
import { voice } from './voice.js';

const LORE = {
  s_worker: 'Used to be a clerk, a nurse, a hewer on level four. Now he pulls bolts out of dead machines and knows which ones still hold.',
  s_gun: 'The rivet gun once built bridges. Alone he is a nuisance, in a line of twenty nothing cheap walks through, least of all sheet metal.',
  s_burn: 'A boiler, a bathtub and forty welds, with a man inside. Walks in front, takes the bites and turns a thicket into ash.',
  s_catch: 'Talks more to the dogs than to people. The trick is not the net, says she. The trick is to let go of it afterwards.',
  s_hound: 'Bit three of the men who fed it. The fourth it follows everywhere.',
  s_walk: 'Somebody climbed up its leg one night with a crowbar. In the morning it had a new owner and a harpoon.',
  s_tank: 'The chassis comes from a harvester, the barrel from a mine, the crew from everywhere. Harmless on the road, terrible once the supports are down. Right next to the tracks the great gun is blind.',
  s_ship: 'Bedsheets, sailcloth, one church roof. It should not fly. Nobody has told it.',
  s_hq: 'A fence, a stove and a light that never goes out. As long as it burns, somebody will find the way home.',
  s_sup: 'Eight bunks, sixteen sleepers, two shifts. The soup is better than it looks.',
  s_gas: 'Drives a pipe into the glowing wound of the planet and drinks. Everybody knows how that ended last time.',
  s_bar: 'Names are written down on the left, guns are handed out on the right. The list on the left is the important one.',
  s_tech: 'Every invention starts with the sentence: hold this for a moment.',
  s_fac: 'A machine comes in on ropes and drives out on its own. What is left over becomes a roof.',
  s_air: 'Needles as long as an arm, and a hydrogen permit nobody has asked for in years.',
  s_tur: 'Two barrels and a very tired gunner. Stops a raid until help arrives, usually.',
  m_worker: 'It gathers, it hums, and one day it lies down and becomes a house. No Creeper has ever complained.',
  m_claw: 'The first thing the poison made that could run. One is prey, forty are weather.',
  m_acid: 'What it drank it gives back, a mouthful at a time. The only early mutation that reaches the sky.',
  m_burst: 'Carries its whole life in one swollen sac. Send it into the densest crowd you can find.',
  m_brute: 'Muscle that never got the signal to stop. It does not kill you so much as put you somewhere else.',
  m_shell: 'The bones kept growing until they met on the outside. Riveters are advised to run.',
  m_spore: 'Every breath is a cloud, and in every cloud something small is looking for a warm place.',
  m_moth: 'Drifts over cliffs and walls, dusts the miners and is gone before the guns turn round.',
  m_veil: 'The dust on its wings swallows light. Under it, a gunner sees his own hands and nothing else. The answer to every siege tank.',
  m_col: 'Grown around a wrecked locomotive. It does not go around obstacles.',
  m_vat: 'A stomach on legs. It has learned that what it cannot keep down lands nine paces further on.',
  m_brood: 'It has sixteen seconds and spends them all biting.',
  m_pod: 'Warm to the touch. Do not touch.',
  m_hq: 'The first heart, sunk deep into the rock. It decides what the ground will bring forth next.',
  m_sup: 'Pumps sweet rot into the soil. Where it stands, the overgrowth spreads, and there is room for more of everything.',
  m_gas: 'Fastens itself to a well and never lets go again.',
  m_pit: 'A bowl of teeth. The pattern for everything that runs is kept in here.',
  m_aci: 'Grows acid, pus and spores like other gardens grow pears.',
  m_den: 'You can hear it from outside: a slow, heavy sound, like somebody lifting a house and putting it down again.',
  m_nest: 'Warm, dusty and never quite still. Do not hold a lamp near it.',
  m_bone: 'Nothing is wasted. Least of all the bones.',
  m_tur: 'A stalk that can smell metal. Spits at everything that comes too close.',
  r_worker: 'Designed to carry shopping. It still says "mind the step" to the ore.',
  r_thresh: 'Model name: Harvest Helper. It was never told where the harvest ends.',
  r_auto: 'Once it stood in doorways and asked for tickets. In a row of five it is a wall that shoots, and every one of them counts along.',
  r_weld: 'Patches the line while the line is being shot at. It has no opinion about that.',
  r_tri: 'Built to light the way for miners. Then somebody turned the lamp up, and nobody turned it down.',
  r_bomb: 'The manual says: for the dignified transport of the deceased. It only flies in the other direction now.',
  r_moloch: 'A factory that no longer waits for material to be delivered. In front go woods, wrecks and houses, at the back come Automatons.',
  r_hq: 'In the middle of it sits CUSTODIAN, who was built to look after mankind, and is looking.',
  r_pow: 'Turns ore into motion and motion into current. Stand well back when it stops.',
  r_gas: 'Ten years ago there was a sign here: temporary installation.',
  r_line: 'The first piece takes its time. The hundredth is finished before the ninety-ninth has left the hall.',
  r_tech: 'Forty thousand punch cards, and one of them says why all this was started. Nobody is looking for it.',
  r_heavy: 'The floor shakes so evenly that the neighbours, when there were neighbours, set their clocks by it.',
  r_dock: 'One launch every few minutes, day and night. No landing lights: few come back in need of them.',
  r_tur: 'The hair on your arms stands up first. That is the warning.',
};
const TAG = { light: 'Light', armored: 'Armoured', bio: 'Organic', mech: 'Machine', massive: 'Massive', building: 'Building' };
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
    const made = u ? [] : trains(id), opens = this.all.filter(x => needs(x).includes(id)), gun = (g, n) => (g ? row(n, `${fxName(g)}${g.spl ? ' · splash' : ''}${g.suicide ? ' · dies with it' : ` · every ${g.cd} s`}`) : '');
    this.root.querySelector('#cxInfo').innerHTML = `<h3>${d.n}</h3><p class="tags">${d.tags.filter(t => u || t !== 'building').map(t => TAG[t]).join(' · ')}${d.air ? ' · Flying' : ''}</p><p class="what">${d.d}</p><p class="lore">${LORE[id] || ''}</p>
      <dl>${d.cost[0] || d.cost[1] ? row('Cost', `<span class="cost">${cost(d.cost, d.f)}${u && d.sup ? `<i class="sup">${d.sup * (d.pair || 1)}</i>` : ''}<i class="clock">${d.t} s</i></span>`) : ''}${row('Health', d.hp)}${row('Armour', d.ar)}${row('Speed', d.sp)}${row('Sight', d.si)}${gun(w, d.siege ? 'Twin guns' : 'Weapon')}${gun(d.siege, 'Siege gun')}${d.heal ? row('Repairs', `${d.heal.rate} health per second · range ${d.heal.rg}`) : ''}${d.life ? row('Lifetime', d.life + ' s') : ''}${d.body ? row('Mutation', `${d.gene}, on the ${d.body} body`) : ''}${d.with ? row('Comes with', names([DEF[d.with[0]]]) + ' ×' + d.with[1]) : ''}
      ${u && d.from ? row('Comes from', names([DEF[d.from]])) : ''}${d.req ? row('Requires', names(needs(d).map(i => DEF[i]))) : ''}${made.length ? row(d.f === 'm' ? 'Grows' : d.f === 'r' ? 'Builds' : 'Trains', names(made)) : ''}${opens.length ? row('Unlocks', names(opens)) : ''}</dl>
      ${(d.ab || []).map(a => { const A = ABILITIES[a]; return `<div class="ab">${glyph(a)}<p><b>${A.n}</b> ${A.d}${A.cd > 3 ? ` <small>Ready every ${A.cd} s.</small>` : ''}</p></div>`; }).join('')}`;
    this.root.querySelector('#cxInfo').onclick = e => { const b = e.target.closest('[data-cx]'); if (b) this.pick(b.dataset.cx); };
    this.modes();
  }
  modes() {
    const d = DEF[this.id], u = d.kind === 'u', l = [['idle', u ? 'Stand' : 'Rest']]; if (u) l.push(['walk', d.air ? 'Fly' : 'Move']); if (d.w) l.push(['attack', 'Attack']); if (d.eat) l.push(['work', 'Devour']); if (d.siege) l.push(['siege', 'Siege mode']); if (!u && (trains(d.id).length || d.up || d.gas)) l.push(['work', 'At work']);
    this.root.querySelector('#cxModes').innerHTML = l.map(([m, n]) => `<button data-m="${m}" class="${m === this.mode ? 'on' : ''}" aria-pressed="${m === this.mode}">${n}</button>`).join('') + (u && d.from && voice.mode !== 'off' ? '<button data-m="speak">Speak</button>' : '');
  }
  frame(dt) { this.yaw += this.spin * dt; this.game.view.portrait(this.cv, this.id, dt, null, voice.talking(this.id), this); }
}
