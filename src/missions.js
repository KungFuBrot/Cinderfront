// Campaign: three factions, three missions each. No DOM here, so tests can play every mission headless.
// g offers: sim, ais, say(who, icon, text), objective(id, text), done(id), win(), lose(reason), time (seconds), m (free mission state)
import { DEF, BUILDINGS, UNITS, FACTIONS } from './data.js';
import { AI } from './ai.js';
const PI = Math.PI, hyp = Math.hypot;

// ---- helpers ----
export function put(g, pl, id, x, y) { // place a building at the nearest spot that fits, ignoring mycelium and power rules
  const s = g.sim, o = BUILDINGS[id].size % 2 ? .5 : 0;
  for (let r = 0; r < 14; r++) for (let i = 0, n = r ? r * 8 : 1; i < n; i++) { const X = Math.floor(x + Math.cos(i / n * 6.283) * r) + o, Y = Math.floor(y + Math.sin(i / n * 6.283) * r) + o, bad = s.canPlace(pl, id, X, Y, true); if (!bad || bad.startsWith('Needs')) return s.build(id, pl, X, Y); }
}
const squad = (g, pl, list, x, y, opt = {}) => list.flatMap(([id, n]) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = .6 * Math.sqrt(i + 1) + .5, u = g.sim.spawn(id, pl, x + Math.cos(a) * r, y + Math.sin(a) * r, opt); u.guard = opt.guard; return u; }));
const wave = (g, pl, list, from, to) => { const us = squad(g, pl, list, from[0], from[1], { guard: 1 }); g.sim.order(us.map(u => u.id), { t: 'amove', x: to[0], y: to[1] }); return us; };
const clear = (g, p, r = 7) => !g.sim.list.some(e => e.pl === 1 && !e.dead && !e.def.inert && hyp(e.x - p.x, e.y - p.y) < r);
const count = (g, pl, id) => g.sim.list.filter(e => e.pl === pl && !e.dead && e.def.id === id && (e.kind === 'u' || e.prog >= 1)).length;
const near = (g, pl, x, y, r) => g.sim.list.some(e => e.kind === 'u' && !e.dead && e.pl === pl && hyp(e.x - x, e.y - y) < r);
const once = (g, key, cond, f) => { if (!g.m[key] && cond) { g.m[key] = 1; f(); } };
const alive = (g, pl) => g.sim.builds(pl).length > 0;
const at = b => [b.x, b.y];
// Voices of the story. They only speak; none of them is a unit on the field.
const MARTA = ['Inspector Marta Grauwerk', 's_burn'], VAHL = ['Director Osric Vahl', 's_ship'], VOICE = ['The First Voice', 'm_spore'], CHOIR = ['The Choir', 'm_col'], SEPH = ['Warden Sephane', 'o_blade'], AREL = ['Custodian Arel', 'o_weaver'], DRIVER = ['Engine Driver Brandt', 's_worker'];
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// Marked circles: a point counts once player troops stand in it and its guards are gone
const takePoints = (g, r, f) => { for (const p of g.m.pts) if (!p.ok && near(g, 0, p.x, p.y, r) && clear(g, p)) { p.ok = 1; g.m.n = (g.m.n || 0) + 1; g.sim.markers = g.sim.markers.filter(m => m.x !== p.x || m.y !== p.y); f(p, g.m.n); } };
const troops = g => g.sim.units(0).length;

export const MISSIONS = {
  // ======================= IRON CARTEL =======================
  k1: {
    f: 'k', n: 1, title: 'Down the Shaft', place: 'Mine Nine, outskirts of Varn',
    brief: ['Mine Nine has been silent for eleven days. Eight hundred workers, no radio, no smoke.', 'The Cartel sends Inspector Marta Grauwerk. Her orders fit on a single line: restore production.', 'The line says nothing about survivors.'],
    after: ['Inside the nests they find mine lamps, helmets, service tags. Marta counts eight hundred.', 'Director Vahl has the report sealed. "Fungal blight", the newspapers will say.'],
    map: { N: 84, seed: 5, theme: 'ash', scatter: 9, plateaus: [[18, 64, 15, 2], [66, 18, 12, 2]], ramps: [[29, 56, 35, 51, 6], [57, 26, 52, 31, 6]], chasms: [[24, 26, 6]], bases: [{ x: 17, y: 66, a: PI * .8 }, { x: 62, y: 62, a: PI * .25, ore: 7, gas: 1 }, { x: 67, y: 17, a: -PI / 4, ore: 6, gas: 1 }] },
    players: [{ faction: 'k', res: [250, 0] }, { faction: 'c' }],
    setup(g) {
      const s = g.sim, [b, n, e] = s.map.bases; s.base(0, b, 7); put(g, 0, 's_sup', b.x + 6, b.y - 6); squad(g, 0, [['s_gun', 5], ['s_burn', 1]], b.x + 8, b.y - 4);
      put(g, 1, 'm_sup', n.x, n.y); put(g, 1, 'm_tur', n.x - 5, n.y - 3); squad(g, 1, [['m_claw', 7], ['m_acid', 1]], n.x - 4, n.y - 6, { guard: 1 });
      put(g, 1, 'm_hq', e.x, e.y); put(g, 1, 'm_pit', e.x - 6, e.y + 5); put(g, 1, 'm_tur', e.x - 8, e.y + 7); put(g, 1, 'm_tur', e.x - 4, e.y + 9); squad(g, 1, [['m_claw', 10], ['m_acid', 4]], e.x - 7, e.y + 8, { guard: 1 });
      g.objective('bar', 'Build a Barracks'); g.objective('army', 'Train Riveters (0/8)'); g.objective('nest', 'Destroy the nest in the south-east'); g.objective('heart', 'Destroy the Motherheart in the north-east');
      g.say(...MARTA, 'No light in the winding tower. Fire up the boilers, people. We are staying longer than planned.'); g.say(...VAHL, 'Inspector, every idle hour costs the Cartel forty thousand marks. Do hurry.');
    },
    tick(g) {
      const s = g.sim, [b, n, e] = s.map.bases, k = Math.min(8, count(g, 0, 's_gun'));
      once(g, 'bar', count(g, 0, 's_bar') > 0, () => { g.done('bar'); g.say(...MARTA, 'The Barracks stands. Hand out the rifles, and keep the valves hot.'); });
      if (!g.m.army) { g.objective('army', `Train Riveters (${k}/8)`); once(g, 'army', k >= 8, () => g.done('army')); }
      once(g, 'see', near(g, 0, n.x, n.y, 15), () => g.say(...MARTA, 'By all the boilers ... that thing is wearing a miner\'s helmet.'));
      once(g, 'nest', !s.list.some(x => x.kind === 'b' && x.pl === 1 && hyp(x.x - n.x, x.y - n.y) < 14), () => { g.done('nest'); g.say(...CHOIR, 'Mmmarta ... come ... shift ... begins ...'); });
      once(g, 'heart', !count(g, 1, 'm_hq'), () => g.done('heart')); if (g.m.heart && g.m.nest) g.win();
      if (g.time > 150 && g.time - (g.m.w || 60) > 85) { g.m.w = g.time; g.m.k = (g.m.k || 0) + 1; wave(g, 1, [['m_claw', Math.min(14, 2 + g.m.k * 2)], ['m_acid', Math.min(8, Math.floor(g.m.k / 2))]], [e.x - 9, e.y + 9], at(b)); }
      if (!alive(g, 0)) g.lose('Your base was overrun.');
    }, goal: g => g.sim.map.bases[g.m.nest ? 2 : 1],
  },
  k2: {
    f: 'k', n: 2, title: 'The Last Train to Varn', place: 'Slagfield loading station',
    brief: ['The Pale Choir took three shafts in one night. The Slagfield cannot be held.', 'The armoured train "Last Ember" waits on the track. Its boiler needs nine minutes to build up pressure.', 'Vahl wants the cargo at any price. Marta wants the people.'],
    after: ['The train rolls. Marta opens the third wagon to look for the wounded.', 'She finds drill heads. Black metal, as large as church bells, addressed to Shaft Zero. Vahl is digging for the core.'],
    map: { N: 88, seed: 17, theme: 'ash', scatter: 8, plateaus: [[44, 44, 17, 2]], ramps: [[34, 34, 26, 26, 7], [54, 54, 62, 62, 7], [56, 36, 65, 29, 6]], chasms: [[18, 66, 7]], bases: [{ x: 42, y: 46, a: PI * .75 }, { x: 70, y: 18, a: -PI / 4, ore: 7, gas: 1 }] },
    players: [{ faction: 'k', res: [500, 150] }, { faction: 'c' }],
    setup(g) {
      const s = g.sim, [b] = s.map.bases; s.base(0, b, 10); g.m.train = s.build('x_train', 0, 50, 36);
      put(g, 0, 's_sup', b.x - 2, b.y - 7); put(g, 0, 's_sup', b.x + 1, b.y - 8); put(g, 0, 's_bar', b.x + 7, b.y + 2); put(g, 0, 's_tur', 35, 35); put(g, 0, 's_tur', 54, 53); squad(g, 0, [['s_gun', 6], ['s_burn', 2]], 46, 40);
      g.objective('time', 'Hold the armoured train 9:00'); g.objective('live', 'The train must survive');
      g.say(...DRIVER, 'Boiler\'s cold as a grave, Inspector. Nine minutes. Can\'t do it in less.'); g.say(...MARTA, 'Then nine minutes it is. Towers on the ramps, Thunder Rollers dug in behind them.');
    },
    tick(g) {
      const left = Math.max(0, 540 - g.time), tr = g.m.train, G = [[20, 20], [68, 68], [70, 24]]; g.objective('time', `Hold the armoured train ${clock(left)}`);
      if (g.time > 75 && g.time - (g.m.w || 30) > 42 && left > 12) {
        g.m.w = g.time; const k = (g.m.k = (g.m.k || 0) + 1), to = [tr.x, tr.y];
        wave(g, 1, [['m_claw', 5 + k], ['m_acid', Math.floor(k * .7)], ['m_burst', k > 3 ? Math.floor(k / 2) : 0], ['m_col', k > 8 && k % 3 === 0 ? 1 : 0], ['m_moth', k > 5 && k % 2 ? 2 : 0]], G[k % 3], to); if (k > 6) wave(g, 1, [['m_claw', 6]], G[(k + 1) % 3], to);
      }
      once(g, 'a', g.time > 200, () => g.say(...VAHL, 'The cargo in wagon three has priority. Over everything else. Do we understand each other?')); once(g, 'b', g.time > 330, () => g.say(...CHOIR, 'We ... had ... children ... too ... Marta ...')); once(g, 'c', g.time > 480, () => g.say(...DRIVER, 'Pressure\'s rising! One more minute, hold those ramps!'));
      if (tr.dead) g.lose('The armoured train was destroyed.'); if (left <= 0) { g.done('time'); g.done('live'); g.win(); }
    }, goal: g => g.m.train,
  },
  k3: {
    f: 'k', n: 3, title: 'Heart of the Smelter', place: 'Shaft Zero',
    brief: ['Shaft Zero runs deeper than any map. At its bottom beats the core of Varn, and the Choir sings along.', 'Vahl\'s orders: destroy the Motherhearts, assemble the drill, tap the core.', 'Marta has plans of her own. And enough explosives for both.'],
    after: ['The singing stops. In the silence Marta hears the names, all eight hundred, one after the other.', 'Vahl radios: "Start the drill." Marta throws the switch. Shaft Zero collapses, and the future of the Cartel with it.', '"Shift\'s over," she says, and walks home.'],
    map: { N: 100, seed: 31, theme: 'rot', scatter: 9, plateaus: [[18, 80, 15, 2], [80, 20, 16, 2], [50, 50, 8, 2]], ramps: [[29, 70, 35, 64, 6], [68, 31, 62, 37, 7], [44, 55, 39, 60, 6]], chasms: [[24, 24, 9], [74, 76, 8]], bases: [{ x: 17, y: 82, a: PI * .75 }, { x: 81, y: 18, a: -PI / 4 }, { x: 42, y: 84, a: PI / 2, ore: 7, gas: 1 }, { x: 84, y: 50, a: 0, ore: 7, gas: 1 }] },
    players: [{ faction: 'k', res: [500, 200] }, { faction: 'c', res: [600, 300] }],
    setup(g) {
      const s = g.sim, [b, e, , e2] = s.map.bases; s.base(0, b, 10); put(g, 0, 's_sup', b.x + 7, b.y - 5); put(g, 0, 's_bar', b.x + 5, b.y + 6); put(g, 0, 's_tur', b.x + 9, b.y - 10); put(g, 0, 's_tur', b.x + 12, b.y - 7); squad(g, 0, [['s_gun', 9], ['s_burn', 2], ['s_walk', 2]], b.x + 8, b.y - 8);
      s.base(1, e, 12); put(g, 1, 'm_hq', e2.x, e2.y); put(g, 1, 'm_sup', e.x - 7, e.y + 5); put(g, 1, 'm_pit', e.x + 6, e.y + 7); put(g, 1, 'm_tur', e.x - 9, e.y + 9); put(g, 1, 'm_tur', e.x - 6, e.y + 11); put(g, 1, 'm_tur', e2.x - 6, e2.y); squad(g, 1, [['m_claw', 12], ['m_acid', 6], ['m_spore', 1]], e2.x - 6, e2.y + 4, { guard: 1 }); squad(g, 1, [['m_claw', 8], ['m_acid', 4], ['m_col', 1]], e.x - 7, e.y + 8, { guard: 1 });
      g.ais.push(new AI(s, 1, 'normal', { first: 450, wave: 11, grow: 4, workers: 16, bases: 2, income: .5 })); g.objective('hq', 'Destroy all Motherhearts');
      g.say(...VAHL, 'There is enough aether down there for a thousand years. Go and get it for me.'); g.say(...MARTA, 'Do you hear that? That is no song. That is a roll call.');
    },
    tick(g) {
      const n = count(g, 1, 'm_hq'); g.objective('hq', `Destroy all Motherhearts (${n} left)`); once(g, 'one', n < 2 && g.time > 5, () => g.say(...CHOIR, 'Marta ... Grauwerk ... service number ... four-one-one ... we ... remember ...'));
      if (!n) { g.done('hq'); g.win(); } if (!alive(g, 0)) g.lose('Your base was overrun.');
    }, goal: g => g.sim.list.find(e => e.def?.id === 'm_hq' && !e.dead),
  },
  // ======================= PALE CHOIR =======================
  c1: {
    f: 'c', n: 1, title: 'Awakening', place: 'Beneath Mine Nine',
    brief: ['Darkness. Dripping water. Then a note so deep that the stones hum along.', 'Jonas Rehm was a hewer on level seven. The gallery came down, and the Cartel booked him as property damage.', 'Something picked him up. Something with many mouths. Now he is its First Voice.'],
    after: ['Up there is air. And smoke. And eight hundred unpaid debts.', 'Jonas remembers his name just long enough to let it go.'],
    map: { N: 80, seed: 8, theme: 'rot', scatter: 12, plateaus: [[14, 66, 9, 1], [40, 40, 9, 2], [66, 14, 12, 2]], mesas: [[28, 26, 6], [56, 58, 7]], chasms: [[20, 38, 5], [60, 36, 4]], ramps: [[36, 47, 33, 52, 6], [47, 36, 52, 33, 6], [58, 22, 53, 27, 6]], bases: [{ x: 13, y: 67, a: 0, ore: 0, gas: 0 }, { x: 40, y: 40, a: 0, ore: 0, gas: 0 }, { x: 67, y: 13, a: 0, ore: 0, gas: 0 }] },
    players: [{ faction: 'c', res: [0, 0] }, { faction: 'k' }],
    setup(g) {
      const s = g.sim; squad(g, 0, [['m_spore', 1], ['m_claw', 14], ['m_acid', 4]], 14, 65, { ang: -.8 });
      g.m.pts = [{ x: 30, y: 62, add: [['m_claw', 10], ['m_acid', 4]] }, { x: 40, y: 40, add: [['m_acid', 6], ['m_burst', 6], ['m_spore', 1]] }, { x: 62, y: 44, add: [['m_col', 2], ['m_claw', 10]] }]; for (const p of g.m.pts) [p.x, p.y] = s.freeSpot(p.x, p.y); s.markers = g.m.pts.map(p => ({ x: p.x, y: p.y, r: 2.4, c: 0xa8ff3a }));
      squad(g, 1, [['s_gun', 5]], 29, 60, { guard: 1 }); squad(g, 1, [['s_gun', 4]], 33, 52, { guard: 1 }); squad(g, 1, [['s_gun', 6], ['s_burn', 1]], 41, 38, { guard: 1 }); put(g, 1, 's_tur', 38, 43); squad(g, 1, [['s_gun', 6]], 52, 33, { guard: 1 }); squad(g, 1, [['s_gun', 7], ['s_walk', 2], ['s_burn', 1]], 60, 47, { guard: 1 });
      put(g, 1, 's_hq', 67, 13); put(g, 1, 's_bar', 60, 14); put(g, 1, 's_sup', 66, 20); put(g, 1, 's_tur', 60, 22); squad(g, 1, [['s_gun', 10], ['s_burn', 2], ['s_walk', 2], ['s_mend', 1]], 62, 20, { guard: 1 });
      g.objective('pts', 'Wake the sleepers (0/3)'); g.objective('camp', 'Destroy the Foundry Citadel');
      g.say(...VOICE, 'I was ... someone. A number. Four-zero-seven. They never dug for us.'); g.say(...CHOIR, 'More are sleeping here. Drive off the guards and step into the circle. Sing.');
    },
    tick(g) {
      takePoints(g, 2.8, (p, n) => { squad(g, 0, p.add, p.x, p.y); g.sim.ev('cast', { ab: 'brood', x: p.x, y: p.y, pl: 0 }); g.say(...(n < 3 ? CHOIR : VOICE), ['We hear you, brother.', 'More mouths. More song.', 'All are awake. Up now, toward the light, toward the chimneys.'][n - 1]); });
      if (!g.m.all) g.objective('pts', `Wake the sleepers (${g.m.n || 0}/3)`); once(g, 'all', g.m.n === 3, () => g.done('pts'));
      if (!count(g, 1, 's_hq')) { g.done('camp'); g.win(); } if (!troops(g)) g.lose('The song has fallen silent.');
    }, goal: g => g.m.pts.find(p => !p.ok) || { x: 66, y: 14 },
  },
  c2: {
    f: 'c', n: 2, title: 'Seed in the Rust', place: 'Slagfield, two weeks later',
    brief: ['Three old pumping stations stand on three old veins. Whoever holds them drinks from the core.', 'The Choir needs no walls. It needs roots.', 'The Cartel is coming with Thunder Rollers. Let them. Iron rusts.'],
    after: ['Three roots, one pulse. The core answers, and for the first time the Choir understands the words.', 'It is not a song. It is a plea: let me sleep.'],
    map: { N: 100, seed: 52, theme: 'rot', scatter: 9, plateaus: [[18, 18, 15, 2], [82, 82, 14, 2], [50, 50, 8, 2]], ramps: [[29, 28, 35, 34, 6], [72, 72, 66, 66, 6], [43, 50, 37, 50, 6]], chasms: [[74, 28, 6], [26, 74, 6]], bases: [{ x: 17, y: 17, a: -PI * .75 }, { x: 83, y: 83, a: PI / 4 }, { x: 46, y: 16, a: -PI / 2, ore: 7, gas: 1 }, { x: 54, y: 84, a: PI / 2, ore: 7, gas: 1 }], keep: [[50, 50, 5], [80, 48, 5], [22, 52, 5]] },
    players: [{ faction: 'c', res: [350, 50] }, { faction: 'k', res: [400, 100] }],
    setup(g) {
      const s = g.sim, [b, e] = s.map.bases; s.base(0, b, 9); put(g, 0, 'm_sup', b.x + 7, b.y + 3); put(g, 0, 'm_pit', b.x - 4, b.y + 7); squad(g, 0, [['m_claw', 14], ['m_acid', 5]], b.x + 7, b.y + 6); put(g, 0, 'm_sup', 36, 36); put(g, 0, 'm_sup', 24, 40); // two old roots show the way
      s.base(1, e, 10); put(g, 1, 's_sup', e.x - 6, e.y + 4); put(g, 1, 's_bar', e.x - 7, e.y - 4); put(g, 1, 's_tur', 72, 75); g.ais.push(new AI(s, 1, 'normal', { first: 500, wave: 9, grow: 4, workers: 14, bases: 1, income: .5 }));
      g.m.pts = [[22, 52], [50, 50], [80, 48]].map(([x, y]) => { [x, y] = s.freeSpot(x, y); return { x, y }; }); s.markers = g.m.pts.map(p => ({ ...p, r: 3.5, c: 0xffa040 })); squad(g, 1, [['s_gun', 4]], 50, 50, { guard: 1 }); squad(g, 1, [['s_gun', 5], ['s_burn', 1]], 80, 48, { guard: 1 });
      g.objective('pts', 'Cover all three veins with mycelium (0/3)'); g.objective('hold', 'Hold all three veins for 60 seconds');
      g.say(...VOICE, 'There. There. And there. The earth breathes in those places.'); g.say(...CHOIR, 'Plant spires. Each spire carries the mycelium to the next. A new heart grows anywhere.');
    },
    tick(g) {
      const s = g.sim; let n = 0; g.m.pts.forEach((p, i) => { p.ok = !!s.creep[s.ci(p.x, p.y)]; s.markers[i].c = p.ok ? 0xa8ff3a : 0xffa040; if (p.ok) n++; }); g.m.t = n === 3 ? (g.m.t || 0) + g.dt : 0;
      g.objective('pts', `Cover all three veins with mycelium (${n}/3)`); g.objective('hold', n === 3 ? `Hold the veins for ${Math.ceil(60 - g.m.t)} s` : 'Hold all three veins for 60 seconds');
      once(g, 'a', n === 1, () => g.say(...CHOIR, 'The first vein is singing.')); once(g, 'b', n === 3, () => g.say(...VOICE, 'All three! Hold them until the core answers!'));
      if (g.m.t >= 60) { g.done('pts'); g.done('hold'); g.win(); } if (!alive(g, 0)) g.lose('Your swarm has fallen silent.');
    }, goal: g => g.m.pts.find(p => !p.ok),
  },
  c3: {
    f: 'c', n: 3, title: 'The Great Chorale', place: 'At the edge of the core',
    brief: ['The Cartel drills. The Conclave guards. Both stand between the Choir and the sleeper in the deep.', 'They have formed an alliance, the first in a hundred years. That is how great their fear is.', 'The First Voice draws breath.'],
    after: ['When the last bell of the Conclave shatters, the way lies open. A million mouths bend over the core.', 'They do not wake it. They sing it a lullaby.', 'For the first time since the drilling began, rain falls on Varn.'],
    map: { N: 112, seed: 64, theme: 'rot', scatter: 10, plateaus: [[56, 94, 15, 2], [20, 20, 15, 2], [92, 20, 15, 2], [56, 48, 8, 2]], ramps: [[56, 82, 56, 72, 7], [29, 31, 34, 37, 6], [84, 30, 77, 38, 6]], chasms: [[56, 24, 7], [18, 66, 6], [94, 66, 6]], bases: [{ x: 56, y: 96, a: PI / 2 }, { x: 19, y: 18, a: -PI * .75 }, { x: 93, y: 18, a: -PI / 4 }, { x: 26, y: 92, a: PI * .75, ore: 8, gas: 1 }, { x: 86, y: 92, a: PI / 4, ore: 8, gas: 1 }] },
    players: [{ faction: 'c', res: [600, 250] }, { faction: 'k', ally: 9, res: [400, 100] }, { faction: 'o', ally: 9, res: [400, 100] }],
    setup(g) {
      const s = g.sim, [b, k, o] = s.map.bases; s.base(0, b, 12); put(g, 0, 'm_sup', b.x + 7, b.y - 4); put(g, 0, 'm_pit', b.x - 7, b.y - 5); squad(g, 0, [['m_claw', 12], ['m_acid', 5]], b.x, b.y - 9);
      s.base(1, k, 9); put(g, 1, 's_sup', k.x + 7, k.y - 2); put(g, 1, 's_tur', 27, 28); s.base(2, o, 9); put(g, 2, 'o_sup', o.x - 7, o.y + 1); put(g, 2, 'o_tur', o.x - 7, o.y + 4);
      g.ais.push(new AI(s, 1, 'normal', { first: 390, wave: 16, grow: 7, workers: 22, bases: 1 }), new AI(s, 2, 'normal', { first: 500, wave: 16, grow: 7, workers: 22, bases: 1 }));
      g.objective('k', 'Destroy the Foundry Citadel of the Cartel'); g.objective('o', 'Destroy the Cathedral of Hours of the Conclave'); g.say(...AREL, 'Children of the deep, turn back. What sleeps there must never wake.'); g.say(...VOICE, 'We know what sleeps there. It has asked something of us.');
    },
    tick(g) {
      once(g, 'k', !count(g, 1, 's_hq'), () => { g.done('k'); g.say(...CHOIR, 'The chimneys are silent.'); }); once(g, 'o', !count(g, 2, 'o_hq'), () => { g.done('o'); g.say(...CHOIR, 'The clocks stand still.'); }); if (g.m.k && g.m.o) g.win(); if (!alive(g, 0)) g.lose('The Choir has fallen silent.');
    }, goal: g => g.sim.list.find(e => (e.def?.id === 's_hq' || e.def?.id === 'o_hq') && !e.dead),
  },
  // ======================= CONCLAVE OF SILENCE =======================
  o1: {
    f: 'o', n: 1, title: 'The Broken Hour', place: 'Ruins of Althora',
    brief: ['A thousand years ago the Conclave stopped time to bind the core. The price was one hour that never happened.', 'Now it has shattered. Three splinters lie in the ruins of Althora, and the Seal is losing sand.', 'Warden Sephane sends out her blades. She has waited four hundred years to give that order.'],
    after: ['Three splinters, one circle. In the reflection Sephane sees herself, older, in a place she does not know.', 'Custodian Arel says it means nothing. He is a poor liar.'],
    map: { N: 84, seed: 73, theme: 'aether', scatter: 13, plateaus: [[14, 14, 9, 1], [42, 24, 9, 2], [66, 66, 10, 2]], mesas: [[42, 50, 6]], chasms: [[24, 46, 6], [62, 40, 5]], ramps: [[36, 31, 32, 36, 6], [50, 27, 56, 30, 6], [58, 60, 53, 55, 6]], bases: [{ x: 14, y: 14, a: 0, ore: 0, gas: 0 }, { x: 42, y: 24, a: 0, ore: 0, gas: 0 }, { x: 20, y: 66, a: 0, ore: 0, gas: 0 }, { x: 67, y: 67, a: 0, ore: 0, gas: 0 }] },
    players: [{ faction: 'o', res: [0, 0] }, { faction: 'c' }],
    setup(g) {
      const s = g.sim; squad(g, 0, [['o_blade', 6], ['o_stalk', 4], ['o_lens', 2]], 13, 15, { ang: .8 });
      g.m.pts = [[42, 22], [20, 66], [67, 67]].map(([x, y]) => { const b = put(g, 1, 'x_relic', x, y); return { x: b.x, y: b.y, b }; }); s.markers = g.m.pts.map(p => ({ x: p.x, y: p.y, r: 2.8, c: 0xb06cff }));
      squad(g, 1, [['m_claw', 8]], 28, 32, { guard: 1 }); squad(g, 1, [['m_claw', 11], ['m_acid', 3]], 42, 27, { guard: 1 }); squad(g, 1, [['m_claw', 13], ['m_acid', 5], ['m_burst', 3]], 22, 62, { guard: 1 }); put(g, 1, 'm_tur', 25, 64); squad(g, 1, [['m_claw', 14], ['m_acid', 6], ['m_col', 1]], 64, 63, { guard: 1 }); put(g, 1, 'm_tur', 62, 66); put(g, 1, 'm_sup', 70, 62); squad(g, 1, [['m_acid', 4], ['m_claw', 4]], 56, 32, { guard: 1 }); squad(g, 1, [['m_claw', 10], ['m_acid', 3]], 48, 62, { guard: 1 }); squad(g, 1, [['m_claw', 8]], 12, 40, { guard: 1 });
      g.objective('rel', 'Recover the Hour Relics (0/3)'); g.say(...SEPH, 'Althora. I danced here before the clocks stopped. Clear the circles and bring me the splinters.'); g.say(...AREL, 'Prowlers blink across cliffs, Warden, and every blade can step back four seconds before a wound. Your shields mend themselves if you grant them a little peace.');
    },
    tick(g) {
      const s = g.sim; takePoints(g, 3, (p, n) => {
        s.kill(p.b, 0, true); s.ev('cast', { ab: 'surge', x: p.x, y: p.y, pl: 0 }); for (const u of s.units(0)) u.sh = u.shMax;
        const add = [[['o_stalk', 3], ['o_blade', 2]], [['o_weaver', 1], ['o_lens', 2], ['o_blade', 3], ['o_mono', 1]]][n - 1]; if (add) squad(g, 0, add, p.x + 2, p.y + 1, { warp: 1 });
        g.say(...(n === 2 ? AREL : SEPH), ['One splinter. I can hear it ticking, backwards.', 'Reinforcements are through the gate. One is still missing.', 'All three. They fit together, as if they had been waiting.'][n - 1]);
      });
      g.objective('rel', `Recover the Hour Relics (${g.m.n || 0}/3)`); if (g.m.n === 3) { g.done('rel'); g.win(); } if (!troops(g)) g.lose('All your blades are broken.');
    }, goal: g => g.m.pts.find(p => !p.ok),
  },
  o2: {
    f: 'o', n: 2, title: 'The Seal', place: 'Chamber of Silence',
    brief: ['The Seal stands. For now. Above it the drills of the Cartel are digging, beneath it the Choir sings.', 'Arel needs ten minutes to set the broken hour back in place.', 'Ten minutes against two armies. Sephane has seen worse days. One.'],
    after: ['The hour clicks into place. The noise of the world grows quiet, then thin, then far away.', '"It holds," says Arel. "For how long?" asks Sephane. Arel looks at his hands. They have become transparent.'],
    map: { N: 92, seed: 88, theme: 'aether', scatter: 8, plateaus: [[46, 46, 18, 2]], ramps: [[33, 46, 25, 46, 7], [59, 46, 67, 46, 7], [46, 33, 46, 25, 7]], chasms: [[18, 18, 6], [74, 74, 7]], bases: [{ x: 46, y: 52, a: PI / 2 }, { x: 74, y: 18, a: -PI / 4, ore: 7, gas: 1 }] },
    players: [{ faction: 'o', res: [500, 200] }, { faction: 'k', ally: 1 }, { faction: 'c', ally: 2 }],
    setup(g) {
      const s = g.sim, [b] = s.map.bases; g.m.seal = s.build('x_seal', 0, 46, 42); s.base(0, b, 10); put(g, 0, 'o_sup', 38, 46); put(g, 0, 'o_sup', 54, 46); put(g, 0, 'o_gate', 40, 50); put(g, 0, 'o_tur', 36, 44); put(g, 0, 'o_tur', 56, 44); squad(g, 0, [['o_blade', 5], ['o_stalk', 3]], 46, 38);
      g.objective('time', 'Defend the Seal 10:00'); g.objective('live', 'The Seal must survive'); g.say(...AREL, 'I shall begin. Do not interrupt me. Do not get killed either, that would be distracting.'); g.say(...SEPH, 'Cartel from the west, Choir from the east. Set rally points beside a Beacon, and every blade stands at the ramp at once.');
    },
    tick(g) {
      const left = Math.max(0, 600 - g.time), S = g.m.seal; g.objective('time', `Defend the Seal ${clock(left)}`);
      if (g.time > 80 && g.time - (g.m.w || 35) > 46 && left > 15) { g.m.w = g.time; const k = (g.m.k = (g.m.k || 0) + 1), to = [S.x, S.y]; if (k % 2) wave(g, 1, [['s_gun', 3 + k], ['s_burn', Math.floor(k / 3)], ['s_walk', Math.floor(k / 4)], ['s_tank', k > 7 ? 1 : 0]], k % 3 ? [14, 46] : [46, 12], to); else wave(g, 2, [['m_claw', 6 + k], ['m_acid', Math.floor(k * .7)], ['m_burst', Math.floor(k / 3)], ['m_col', k > 7 ? 1 : 0]], k % 3 ? [78, 46] : [46, 12], to); }
      once(g, 'a', g.time > 180, () => g.say(...VAHL, 'This is Director Vahl. Vacate the chamber. The core is property of the Cartel.')); once(g, 'b', g.time > 360, () => g.say(...VOICE, 'Warden. The thing you guard is weeping. Can you not hear it?')); once(g, 'c', g.time > 520, () => g.say(...AREL, 'Almost ... the hands ... are interlocking ...'));
      if (S.dead) g.lose('The Seal is broken.'); if (left <= 0) { g.done('time'); g.done('live'); g.win(); }
    }, goal: g => g.m.seal,
  },
  o3: {
    f: 'o', n: 3, title: 'Silence', place: 'The hour that never happened',
    brief: ['The Seal holds, but Arel is fading. A seal needs a keeper, and the keeper pays.', 'Vahl has raised one last drilling station. As long as it runs, nothing stays locked.', 'Sephane knows the place from the reflection. Now she knows why she looked older in it.'],
    after: ['The drill stands still. Sephane steps into the circle, and the hour closes around her like a cloak.', 'Out on Varn, workers, priests and Choir all hear the same stroke of a bell. After it comes nothing. No noise, no song.', 'Only time. Enough of it, at last.'],
    map: { N: 104, seed: 97, theme: 'aether', scatter: 9, plateaus: [[18, 52, 15, 2], [86, 52, 15, 2], [52, 52, 9, 3]], ramps: [[30, 58, 37, 62, 6], [74, 46, 67, 42, 6], [47, 48, 39, 42, 6], [57, 56, 65, 62, 6]], chasms: [[52, 24, 7], [52, 80, 7]], bases: [{ x: 17, y: 52, a: PI }, { x: 87, y: 52, a: 0 }, { x: 24, y: 84, a: PI * .75, ore: 7, gas: 1 }, { x: 80, y: 20, a: -PI / 4, ore: 7, gas: 1 }], keep: [[52, 52, 8]] },
    players: [{ faction: 'o', res: [600, 250] }, { faction: 'k', res: [500, 200] }, { faction: 'c' }],
    setup(g) {
      const s = g.sim, [b, e] = s.map.bases; s.base(0, b, 11); put(g, 0, 'o_sup', b.x + 7, b.y + 3); put(g, 0, 'o_gate', b.x + 5, b.y - 7); squad(g, 0, [['o_blade', 6], ['o_stalk', 5], ['o_lens', 2]], b.x + 9, b.y);
      s.base(1, e, 12); put(g, 1, 's_sup', e.x - 7, e.y + 3); put(g, 1, 's_bar', e.x - 5, e.y - 7); put(g, 1, 's_tur', 74, 48); put(g, 1, 's_tur', 76, 44); g.ais.push(new AI(s, 1, 'normal', { first: 390, wave: 18, grow: 7, workers: 20, bases: 2 }));
      g.objective('hq', 'Destroy the Cartel drilling station (Citadel in the east)'); g.say(...AREL, 'My hands are already gone. Do hurry, I would hate to miss my own ending.'); g.say(...SEPH, 'Vahl first. Then the circle.');
    },
    tick(g) {
      const s = g.sim;
      once(g, 'hq', !count(g, 1, 's_hq'), () => { g.done('hq'); g.objective('ring', 'Hold the circle in the centre for 75 seconds'); const [x, y] = s.freeSpot(52, 52); g.m.ring = { x, y }; s.markers = [{ x, y, r: 4, c: 0xb06cff }]; g.say(...VAHL, 'You have no idea what you are throwing away! A thousand years of light!'); g.say(...SEPH, 'A thousand years of smoke. Come, my blades. Clear me a path to the centre.'); });
      const c = g.m.ring; if (c) {
        const inn = near(g, 0, c.x, c.y, 4.4); if (inn) g.m.t = (g.m.t || 0) + g.dt; g.objective('ring', `Hold the circle in the centre (${Math.ceil(75 - (g.m.t || 0))} s)`);
        if (inn && g.time - (g.m.w || 0) > 16) { g.m.w = g.time; g.m.k = (g.m.k || 0) + 1; wave(g, 2, [['m_claw', 5 + g.m.k], ['m_acid', 2], ['m_burst', 1]], g.m.k % 2 ? [66, 66] : [38, 38], [c.x, c.y]); }
        once(g, 'in', inn, () => g.say(...VOICE, 'Warden. We have not come to stop you. We have come to say goodbye. It is ... hard to tell the two apart.')); if (g.m.t >= 75) { g.done('ring'); g.win(); }
      }
      if (!alive(g, 0)) g.lose('The Conclave has fallen.');
    }, goal: g => g.m.ring || g.sim.list.find(e => e.def?.id === 's_hq' && !e.dead),
  },
};

// Wild mutants: they belong to nobody and guard their thicket
export const WILD = { faction: 'm', wild: 1, ally: 99, color: 0x9a8a60 };
export const wilds = (s, pl) => { for (const w of s.map.wilds) for (let i = 0; i < w.n; i++) s.spawn(i === 3 ? 'm_acid' : 'm_claw', pl, w.x + Math.cos(i * 2.1) * 1.1, w.y + Math.sin(i * 2.1) * 1.1, { ang: i }); };

export const skirmish = (f, foe, map, level) => ({
  f, skirmish: 1, title: 'Skirmish', place: map.name, map: map.opts, players: [{ faction: f, res: [200, 0] }, { faction: foe, res: [200, 0], color: f === foe ? 0xd83a4a : undefined }, WILD],
  setup(g) { const [a, b] = g.sim.map.bases; g.sim.base(0, a); g.sim.base(1, b); wilds(g.sim, 2); g.ais.push(new AI(g.sim, 1, level)); g.objective('win', 'Destroy all enemy buildings'); },
  tick(g) { if (!alive(g, 1)) { g.done('win'); g.win(); } if (!alive(g, 0)) g.lose('All your buildings are gone.'); },
  goal: g => g.sim.builds(1)[0],
});

// Runs a mission's rules around a Sim. Shared by the game and by the tests.
export class Session {
  constructor(mis, map, Sim, seed, hooks = {}, level = 'normal') {
    this.mis = mis; this.m = {}; this.ais = []; this.objs = new Map(); this.hooks = hooks; this.time = 0; this.dt = .25; this.result = null;
    this.sim = new Sim(map, mis.players, seed); mis.players.forEach((p, i) => (this.sim.players[i].color = p.color)); if (!mis.skirmish) this.sim.players[0].dmgTaken = { easy: .7, normal: 1, hard: 1.25 }[level]; mis.setup(this); this.sim.vision(); this.sim.count();
  }
  say(who, icon, text) { this.hooks.say?.(who, icon, text); }
  objective(id, text) { const o = this.objs.get(id); if (o) { if (!o.done) o.text = text; } else this.objs.set(id, { text, done: false }); }
  done(id) { const o = this.objs.get(id); if (o && !o.done) { o.done = true; this.hooks.done?.(o.text); } }
  win() { this.result ||= { win: true }; }
  lose(why) { this.result ||= { win: false, why }; }
  step() { for (const a of this.ais) a.update(); this.sim.step(); this.time = this.sim.tick / 20; if (this.sim.tick % 5 === 0 && !this.result) this.mis.tick(this); }
}
