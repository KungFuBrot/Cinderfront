// The codex: every unit and building of a faction with a moving model, a short text and its numbers.
import { DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, ROMAN, STUDY, trains, needs, specials } from './data.js';
import { glyph, cost, fxName } from './ui/glyphs.js';
import { lesson } from './ui/card.js';
import { voice } from './voice.js';

// Names for the extra guns of the super units
const GUN = {
  cannon: 'Side gun', mg: 'Machine gun', glob: 'Squeezed toad', flame: 'Flamethrower', beam: 'Stolen heat ray', harpoon: 'Harpoon',
  rocket: 'Rocket rack', torpedo: 'Great rocket', thorn: 'Thorns', laser: 'Laser', lash: 'Tentacle', mind: 'Whisper', plasma: 'Plasma turret', ebeam: 'Beam turret',
  slug: 'Autocannon', bite: 'The wolf', disc: 'Discus', saw: 'Chainsaw', coconut: 'Coconuts', bird: 'Bird',
};
// What a weapon does besides its damage
const traits = w => [
  w.spl && 'splash', w.join && 'joins with its neighbours', w.cone && 'hits everybody in a cone', w.chain && `jumps on ${w.chain} times`, w.line && 'goes through', w.fire && 'sets on fire', w.slow && 'slows',
  w.rust && 'eats armour', w.drink && 'heals itself', w.spin && 'gets faster', w.pool && 'leaves a puddle', w.bomb && 'sheds small bombs', w.sweep && 'never goes out',
  w.suicide && 'dies with it',
].filter(Boolean).map(t => ' · ' + t).join('');
const LORE = {
  s_worker: 'Was a plumber. The claw on his arm used to belong to a Drudge, and he says it is the first tool that never got lost.',
  s_gun: 'A coat, a scarf, half a tyre, and on her back a sign that says no entry. She built the rifle from four others, and it '
    + 'still thinks it is all of them.',
  s_burn: 'Biggest man in the camp, so he got the bottles. The plate in front of his belly has a window, so that everybody can see '
    + 'how hot it is. The mask was a mixing bowl.',
  s_catch: 'Found the wolf in a snare, three legs and very angry. She built the fourth, and a jaw, and has not walked since. Talks more to it than to people.',
  s_walk: 'Sawed the top off a Tripod, tied a saddle on what was left, and has refused to walk ever since.',
  s_beast: 'Raised on soup from the day they found it. The arm comes from a Welder, the battery from a Pallbearer, the bad temper it had before.',
  s_tank: 'The hull harvested people, the plates come from a Tetrapod, the barrel from a mine. Harmless on the road, terrible once '
    + 'the supports are down. Right next to the tracks the great gun is blind.',
  s_ship: 'Forty-one leather coats, one mammoth and a Pallbearer. It should not fly. Nobody has told the crew.',
  s_fort: 'It began as a tank. Then everybody brought something along: a gun, a door, a stove, two toads, an aunt. The railgun fell '
    + 'out of the sky and only needed a new trigger. There is only '
    + 'one Bertha, because there is nothing left to build a second one from.',
  s_hq: 'A fence, a stove and a light that never goes out. As long as it burns, somebody will find the way home.',
  s_sup: 'Eight bunks, sixteen sleepers, two shifts. The soup is better than it looks.',
  s_bar: 'Names are written down on the left, guns are handed out on the right. The list on the left is the important one.',
  s_tech: 'Every invention starts with the sentence: hold this for a moment.',
  s_fac: 'A machine comes in on ropes and drives out on its own. What is left over becomes a roof.',
  s_yard: 'Every spanner in Varn is here, and so is everybody who knows better. Bertha was a bus once. Then she was four buses.',
  s_air: 'Needles as long as an arm, and a hydrogen permit nobody has asked for in years.',
  s_tur: 'Two barrels and a very tired gunner. Stops a raid until help arrives, usually. Two people carry it anywhere in an afternoon.',
  s_bunk: 'The sign says four persons. In the winter of the third year it held eleven and a goat.',
  s_spit: 'It took nine people to get the toad in and one to turn the wheel. The toad is fed well. It has not forgiven anybody.',
  s_jaw: 'Made for wolves, back when there were wolves. The spring comes from a Thresher and has teeth of its own.',
  s_mine: 'One boiler, two pounds of nails, one bad idea. Please remember where you put it.',
  s_jar: 'Pickled in 31, labelled in chalk: DO NOT OPEN. Somebody always does.',
  m_worker: 'Has not needed eyes since the lamps went out. It digs, it hums, it carries a garden and a snail, and one day it lies down '
    + 'and becomes a house.',
  m_claw: 'They lived in the shafts long before the miners did. One is a nuisance, forty are weather.',
  m_acid: 'The pond behind the smelter had nineteen colours. This is what still lived in it. When it left, it took the pond along.',
  m_burst: 'He had a name, a pension and a bad lung. Now he has eleven thousand bees, and they are very fond of him. Do not let him '
    + 'hug you.',
  m_brute: 'Foreman, level six. When the shaft came down he grew two more hands to hold it up, and he has not put the pickaxe down '
    + 'since. He used to fell trees as well. One of them has forgiven him.',
  m_lotus: 'Somebody kept flowers on the grave of a goddess nobody remembered, and the rain that fell on it was green. What stood up had six arms, and every one of them had already chosen something. She does not hate anybody. She dances, and then it is quiet.',
  m_spore: 'Where it has walked, there are mushrooms a week later. Where it has stood, there is nobody left to pick them.',
  m_wasp: 'Their nest hangs in the bell tower. They have learned that a sting does not have to stay where it grew, and another one is ready within a second.',
  m_veil: 'The dust on its wings swallows light. Under it a gunner sees his own hands and nothing else. The answer to every siege tank.',
  m_col: 'It lay down next to a locomotive in the first winter, and a forest grew over it. In spring it got up and took the '
    + 'forest along. Birds still nest in it. They have got used to the noise.',
  m_drake: 'In the third spring something climbed out of the roots. One wing had leaves, the other had been through a fire. It '
    + 'breathed on a burnt village, and the next morning there was a meadow. The monkeys of the zoo moved in on its back the same day.',
  m_vat: 'Two hundred years old. It drank slowly, so it had time to make something of the poison. The frog on its head believes '
    + 'that it is in charge.',
  m_deep: 'The miners broke into its cave on a Tuesday. It had been listening to them for eleven years, and it knew all their names. '
    + 'It was not alone down there.',
  m_brood: 'Falls out of the fur of a stag. It has sixteen seconds and spends them all biting.',
  m_pod: 'Warm to the touch. Do not touch.',
  m_hq: 'The first bud, rooted deep in the rock. It decides what the ground will bring forth next.',
  m_sup: 'It turns with the sun all day and glows a little at night. Where its roots go the ground is green within the hour, and there is room for more of everything.',
  m_pit: 'Smells of straw, warm fur and a great many children.',
  m_aci: 'Do not drink from the cups. The wasps did, and they are still in there.',
  m_den: 'Somebody lay down here before the war, and the wood grew over him. You can hear him breathe from outside.',
  m_nest: 'In every lamp somebody is growing wings. Do not knock.',
  m_bone: 'Nobody remembers what it was. The wisteria does not mind.',
  m_tur: 'A blossom that can smell metal. What sits in the middle of it has never missed.',
  r_worker: 'Used to carry shopping. The hands had to be replaced for that: they were too soft.',
  r_thresh: 'Model name: Harvest Helper. The manual warns against loose clothing. Nobody has read the manual in years.',
  r_auto: 'Once it stood in doorways and asked for tickets. Everything that made it look friendly was removed as unnecessary weight.',
  r_weld: 'Four blades, two pincers, one cutting laser. It repairs machines. With people it starts in the same way.',
  r_tri: 'The first second only warms. By the third, steel drips. It has never needed a fifth.',
  r_tetra: 'The mind asked the Tripod what it would change about itself. It said: one leg more, and nothing decorative. That is the whole '
    + 'drawing.',
  r_bomb: 'No seat, no window, no front: just eyes, fans and missiles. The manual says: for the dignified transport of the '
    + 'deceased. It has found a way to keep itself busy.',
  r_harb: 'It does not aim at people. It aims at places, and it has a list. Whoever hears it has still two seconds to be somewhere else.',
  r_titan: 'For a long time CUSTODIAN had a billion hands and no body. Then it read what people used to write about gods, left out '
    + 'the beard, and added missiles.',
  r_hq: 'In the middle of it sits CUSTODIAN, who was built to look after mankind. The eye does not blink. It was asked to, once.',
  r_pow: 'A star the size of a fist, and six magnets that must never get tired. Stand well back when it stops.',
  r_line: 'The first skeleton takes its time. The hundredth walks out before the ninety-ninth has left the hall.',
  r_tech: 'Forty thousand punch cards, and one of them says why all this was started. Nobody is looking for it.',
  r_heavy: 'The floor shakes so evenly that the neighbours, when there were neighbours, set their clocks by it.',
  r_dock: 'One launch every few minutes, day and night. No landing lights: few come back in need of them.',
  r_spire: 'Nobody has ever been asked for a statement. The hum is the hearing, and it takes one point one seconds.',
  r_tur: 'It counts everything that moves within eight hundred paces. It rounds up.',
  r_mite: 'Costs less than the bullet that stops it. That was the whole idea.',
  e_worker: 'Four degrees, no doubts, and hands that have never slipped. Both were ordered from a catalogue.',
  e_guard: 'Volunteered as an embryo. Six foot five, resting pulse thirty-one, and behind the visor the same smile as the other nine '
    + 'hundred.',
  e_rail: 'She was in the room when you decided to look for her. The suit bends light, the mask hides the only face among them '
    + 'that was never copied, and one word from her brings the sky down.',
  e_aegis: 'The first series could lift a car. This one can hold a dome over his friends for as long as he has any.',
  e_inq: 'Nobody up there ever asked for a judge, but the catalogue had one. It arrives like furniture, without a manual, and has never needed one. What it wants to know it asks with its fists.',
  e_exo: 'The old order is gone, the oath is still in the manual. The shield was the door of a hangar once, and the blade is a welding torch nobody dared to build twice.',
  e_tank: 'Leaves no tracks, so that afterwards nobody can say it was there.',
  e_wing: 'Used to escort yachts. The pilots still say "madam" when they return fire.',
  e_frig: 'Its ion pulse was made to switch off a single machine. It was used too late.',
  e_dread: 'She carried the last nine hundred away from here. Every one of them has slept under that hull, and nobody is allowed to '
    + 'scratch it. When the light gathers in her bow, they stop talking.',
  r_forge: 'It has drawn itself a body eleven thousand times. This is the first drawing without an apology in the margin.',
  m_tree: 'It was a dead oak behind a filling station. Then everything that had died there went into its roots, and one half of it began to '
    + 'bloom. The other half remembers.',
  m_womb: 'The miners let down a lamp on two hundred metres of rope. Something at the bottom handed it back.',
  e_dock: 'No scaffolding, no noise, no smell of oil. The workers wear white. One of them has never seen a screw.',
  r_silo: 'It found the plans in a drawer marked NEVER. It asked what the word meant, and nobody was left to answer. The '
    + 'calculation took nine seconds, and eight of them were spent on the weather.',
  e_hq: 'It was only supposed to stop here for fuel. That was also the plan the other nine times.',
  e_sup: 'Quiet, clean and white. The wind and the sun are the only ones who never sent a bill.',
  e_bar: 'A circle on the ground. Whoever stands in it should take two steps back.',
  e_tech: 'The fleet hears everything through this dish. Lately it has been asked to stop listening to the fence.',
  e_fac: 'Smells of new leather. It has done so for eleven years.',
  e_port: 'Guides four hundred thousand tons down to the metre. The potatoes were not on the map.',
  e_tur: 'Greets everyone by name before it fires. The list is out of date. Where several of them stand, they talk about you first.',
};
const TAG = { light: 'Light', armored: 'Armoured', bio: 'Organic', mech: 'Machine', massive: 'Massive', building: 'Building' };
export const entries = f => [Object.values(UNITS).filter(u => u.f === f), Object.values(BUILDINGS).filter(b => b.f === f && !b.special)];

export class Codex {
  constructor(game, f, id) {
    const [us, bs] = entries(f);
    Object.assign(this, { game, f, us, bs, all: [...us, ...bs], yaw: 1.1, pitch: .36, zoom: 1, spin: .25, mode: 'idle' });
    voice.load(f);
    const tile = d => `<button data-cx="${d.id}"><img src="${game.icons[d.id]}" alt=""><span>${d.n}</span></button>`;
    const tab = F =>
      `<button data-go="codex:${F.id}" class="${F.id === f ? 'on' : ''}" style="--c:#${F.color.toString(16).padStart(6, '0')}">`
        + `${F.name}</button>`;
    this.html = `<div class="cxHead"><h2>Codex</h2><div class="cxTabs">${Object.values(FACTIONS).map(tab).join('')}</div></div>
      <div class="cx">
        <div class="cxList"><h4>Units</h4><div>${us.map(tile).join('')}</div><h4>Buildings</h4><div>${bs.map(tile).join('')}</div></div>
        <div class="cxStage">
          <canvas id="cxPic" width="520" height="520" title="Drag to turn, wheel to zoom"></canvas><div id="cxModes"></div>
        </div>
        <div id="cxInfo" aria-live="polite"></div>
      </div>
      <div class="btns row"><button class="btn main" data-go="${game.ui ? 'pause:1' : 'home'}">Back</button></div>`;
    this.id = DEF[id]?.f === f ? id : us[0].id;
  }

  // The page is in the document now: wire it up
  open(root) {
    this.root = root;
    this.cv = root.querySelector('#cxPic');
    root.querySelector('.cxList').onclick = e => {
      const b = e.target.closest('[data-cx]');
      if (b) this.pick(b.dataset.cx);
    };
    root.querySelector('#cxModes').onclick = e => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      if (b.dataset.m === 'speak') voice.say(this.id, 's', 1); else { this.mode = b.dataset.m; this.modes(); }
    };
    const cv = this.cv;
    cv.onpointerdown = e => {
      cv.setPointerCapture(e.pointerId);
      this.drag = [e.clientX, e.clientY];
      this.spin = 0;
    };
    cv.onpointermove = e => {
      if (!this.drag) return;
      this.yaw += (e.clientX - this.drag[0]) * .01;
      this.pitch = Math.max(-.05, Math.min(1.35, this.pitch + (e.clientY - this.drag[1]) * .008));
      this.drag = [e.clientX, e.clientY];
    };
    cv.onpointerup = cv.onpointercancel = () => (this.drag = null);
    cv.addEventListener(
      'wheel', e => { e.preventDefault(); this.zoom = Math.max(.45, Math.min(1.4, this.zoom * 1.1 ** Math.sign(e.deltaY))); },
      { passive: false }
    );
    this.pick(this.id);
  }

  key(e) {
    const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
    if (!n) return false;
    const i = this.all.findIndex(d => d.id === this.id);
    this.pick(this.all[(i + n + this.all.length) % this.all.length].id);
    this.root.querySelector(`[data-cx="${this.id}"]`).focus();
    return true;
  }

  pick(id) {
    this.id = id;
    this.mode = 'idle';
    this.zoom = 1;
    const d = DEF[id], u = d.kind === 'u', w = d.w?.[0],
      names = l => l.map(x => `<button class="ln" data-cx="${x.id}">${x.n}</button>`).join(', '),
      row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
    for (const b of this.root.querySelectorAll('.cxList [data-cx]')) {
      b.classList.toggle('on', b.dataset.cx === id);
      b.setAttribute('aria-pressed', b.dataset.cx === id);
    }
    const made = u ? [] : trains(id),
      opens = this.all.filter(x => needs(x).includes(id)),
      gun = (g, n) => (g
        ? row(n, `${fxName(g)}${g.sweep || g.suicide ? '' : ` · every ${+(g.cd + (g.charge || 0)).toFixed(1)} s`}${traits(g)}`)
        : '');
    // guns of the same kind share a row
    const guns = (d.guns || []).map(g => [g, d.guns.filter(h => h.fx === g.fx && h.dmg === g.dmg)]).filter(([g, same]) => same[0] === g);
    const table = [
      (d.cost[0] || d.cost[1])
        && row(
          'Cost',
          `<span class="cost">${cost(d.cost, d.f)}${u && d.sup ? `<i class="sup">${d.sup * (d.pair || 1)}</i>` : ''}<i class="clock">${d.t} s</i></span>`
        ),
      row('Health', d.hp), row('Armour', d.ar), row('Speed', d.sp), row('Sight', d.si), gun(w, d.siege ? 'Twin guns' : 'Weapon'),
      gun(d.siege, 'Siege gun'), ...(d.jet ? [gun(DEF[d.jet].w[0], 'In the air'), gun(DEF[d.jet].guns[0], 'Missiles')] : []), ...guns.map(([g, same]) => gun(g, `${same.length} × ${GUN[g.fx]}`)),
      d.heal && row('Repairs', `${d.heal.rate} health per second · range ${d.heal.rg}`), d.life && row('Lifetime', d.life + ' s'),
      d.gene && row('Mutation', d.gene), d.with && row('Comes with', names([DEF[d.with[0]]]) + ' ×' + d.with[1]),
      u && d.from && row('Comes from', names([DEF[d.from]])), d.req && row('Requires', names(needs(d).map(i => DEF[i]))),
      d.tier > 1 && row('Tier', `${ROMAN[d.tier]} <small>(${DEF[FACTIONS[d.f].hq].n})</small>`),
      made.length && row({ m: 'Grows', r: 'Builds' }[d.f] || 'Trains', names(made)), opens.length && row('Unlocks', names(opens)),
    ];
    const ability = a => {
      const A = ABILITIES[a], l = u && STUDY[d.f][a];
      return `<div class="ab">${glyph(a)}<p><b>${A.n}</b> ${A.d}${A.cd > 3 ? ` <small>Ready every ${A.cd} s.</small>` : ''}`
        + `${l ? ` <small>${lesson(l)} for <span class="cost">${cost(l.cost, d.f)}</span></small>` : ''}</p></div>`;
    };
    const tags = d.tags.filter(t => u || t !== 'building').map(t => TAG[t]).join(' · ') + (d.air ? ' · Flying' : '');
    this.root.querySelector('#cxInfo').innerHTML = `<h3>${d.n}</h3><p class="tags">${tags}</p><p class="what">${d.d}</p>
      <p class="lore">${LORE[id] || ''}</p>
      <dl>${table.filter(Boolean).join('')}</dl>
      ${(d.ab || []).map(ability).join('')}
      ${d.hq ? '<h4>Favours, one for each tier</h4>' + specials(d.f).map(a => ability(a.id).replace('<b>', `<b>${ROMAN[a.tier]} · `)).join('') : ''}`;
    this.root.querySelector('#cxInfo').onclick = e => {
      const b = e.target.closest('[data-cx]');
      if (b) this.pick(b.dataset.cx);
    };
    this.modes();
  }

  modes() {
    const d = DEF[this.id], u = d.kind === 'u', l = [['idle', u ? 'Stand' : 'Rest']];
    if (u) l.push(['walk', d.air ? 'Fly' : 'Move']);
    if (d.w) l.push(['attack', 'Attack']);
    if (d.ab?.includes('sunfall')) l.push(['work', 'Load']);
    if (d.ab?.includes('dawn')) l.push(['work', 'Charge']);
    if (d.eat) l.push(['work', 'Devour']);
    if (d.siege) l.push(['siege', 'Siege mode']);
    if (d.jet) l.push(['jet', 'Aircraft']);
    if (d.hq) l.push(['tier2', 'Tier II'], ['tier3', 'Tier III']);
    else if (!u && (trains(d.id).length || d.up)) l.push(['work', 'At work']);
    this.root.querySelector('#cxModes').innerHTML = l.map(
      ([m, n]) => `<button data-m="${m}" class="${m === this.mode ? 'on' : ''}" aria-pressed="${m === this.mode}">${n}</button>`
    ).join('') + (u && d.from && voice.mode !== 'off' ? '<button data-m="speak">Speak</button>' : '');
  }

  frame(dt) { this.yaw += this.spin * dt; this.game.view.portrait(this.cv, this.id, dt, null, voice.talking(this.id), this); }
}
