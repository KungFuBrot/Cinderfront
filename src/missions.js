// Campaign: three factions, three missions each. No DOM here, so tests can play every mission headless.
// g offers: sim, ais, say(who, icon, text), objective(id, text), done(id), win(), lose(reason), time (seconds), m (free mission state)
import { BUILDINGS } from './data.js';
import { AI } from './ai.js';
const PI = Math.PI, hyp = Math.hypot;

// ---- helpers ----
export function put(g, pl, id, x, y) { // place a building at the nearest spot that fits, even on ground that is not overgrown
  const s = g.sim, o = BUILDINGS[id].size % 2 ? .5 : 0;
  for (let r = 0; r < 14; r++) for (let i = 0, n = r ? r * 8 : 1; i < n; i++) {
    const X = Math.floor(x + Math.cos(i / n * 6.283) * r) + o,
      Y = Math.floor(y + Math.sin(i / n * 6.283) * r) + o, bad = s.canPlace(pl, id, X, Y, true);
    if (!bad || bad.startsWith('Needs')) return s.build(id, pl, X, Y);
  }
}
// Few but tough: the numbers in the missions are from a time of larger armies
const FEW = .7;
const squad = (g, pl, list, x, y, opt = {}) => list.flatMap(([id, n]) => Array.from(
  { length: Math.max(n > 0 ? 1 : 0, Math.round(n * FEW)) },
  (_, i) => {
    const a = i * 2.4, r = .6 * Math.sqrt(i + 1) + .5, u = g.sim.spawn(id, pl, x + Math.cos(a) * r, y + Math.sin(a) * r, opt);
    u.guard = opt.guard;
    return u;
  }
));
const wave = (g, pl, list, from, to) => {
  const us = squad(g, pl, list, from[0], from[1], { guard: 1 });
  g.sim.order(us.map(u => u.id), { t: 'amove', x: to[0], y: to[1] });
  return us;
};
const clear = (g, p, r = 7) => !g.sim.list.some(e => e.pl === 1 && !e.dead && !e.def.inert && hyp(e.x - p.x, e.y - p.y) < r);
const count = (g, pl, id) => g.sim.list.filter(e => e.pl === pl && !e.dead && e.def.id === id && (e.kind === 'u' || e.prog >= 1)).length;
const near = (g, pl, x, y, r) => g.sim.list.some(e => e.kind === 'u' && !e.dead && e.pl === pl && hyp(e.x - x, e.y - y) < r);
const once = (g, key, cond, f) => { if (!g.m[key] && cond) { g.m[key] = 1; f(); } };
const alive = (g, pl) => g.sim.homes(pl).length > 0;
const at = b => [b.x, b.y];
// Voices of the story. They only speak; none of them is a unit on the field.
const MARTA = ['Marta Grauwerk', 's_burn'], VAHL = ['Osric Vahl', 's_ship'],
  VOICE = ['Jonas Rehm', 'm_brute'], MANY = ['The Overgrown', 'm_col'], CUST = ['CUSTODIAN', 'r_tri'],
  SEVEN = ['Unit Seven', 'r_auto'], DRIVER = ['Engine Driver Brandt', 's_worker'],
  CELESTE = ['Admiral Celeste Vahl', 'e_rail'], ORO = ['Lieutenant Oro', 'e_guard'];
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// Marked circles: a point counts once player troops stand in it and its guards are gone
const takePoints = (g, r, f) => {
  for (const p of g.m.pts) if (!p.ok && near(g, 0, p.x, p.y, r) && clear(g, p)) {
    p.ok = 1;
    g.m.n = (g.m.n || 0) + 1;
    g.sim.markers = g.sim.markers.filter(m => m.x !== p.x || m.y !== p.y);
    f(p, g.m.n);
  }
};
const troops = g => g.sim.units(0).length;

export const MISSIONS = {
  // ======================= SURVIVORS =======================
  s1: {
    f: 's', n: 1, title: 'Down the Shaft', place: 'Mine Nine, outskirts of Varn',
    brief: [
      'Eleven years ago the machines stopped taking orders. Four hundred people still live behind a fence outside of Varn.',
      'Mine Nine had eight hundred. They went underground to hide, and for eleven days nobody has answered the radio.',
      'Marta Grauwerk used to inspect shafts for the company. Nobody has given her an order in years. She goes anyway.',
    ],
    after: [
      'Inside the nests they find mine lamps, helmets, service tags. Marta counts eight hundred.',
      '"They did not die down here," she writes into the book. "They changed."',
    ],
    map: {
      N: 84, seed: 5, theme: 'ash', scatter: 9, wrecks: 4, plateaus: [[18, 64, 15, 2], [66, 18, 12, 2]],
      ramps: [[29, 56, 35, 51, 6], [57, 26, 52, 31, 6]], chasms: [[24, 26, 6]],
      bases: [{ x: 17, y: 66, a: PI * .8 }, { x: 62, y: 62, a: PI * .25, ore: 7, gas: 1 }, { x: 67, y: 17, a: -PI / 4, ore: 6, gas: 1 }],
    },
    players: [{ faction: 's', res: [250, 0] }, { faction: 'm' }],
    setup(g) {
      const s = g.sim, [b, n, e] = s.map.bases;
      s.base(0, b, 7);
      put(g, 0, 's_sup', b.x + 6, b.y - 6);
      squad(g, 0, [['s_gun', 5], ['s_burn', 1]], b.x + 8, b.y - 4);
      put(g, 1, 'm_sup', n.x, n.y);
      put(g, 1, 'm_tur', n.x - 5, n.y - 3);
      squad(g, 1, [['m_claw', 7], ['m_acid', 1]], n.x - 4, n.y - 6, { guard: 1 });
      put(g, 1, 'm_hq', e.x, e.y);
      put(g, 1, 'm_pit', e.x - 6, e.y + 5);
      put(g, 1, 'm_tur', e.x - 8, e.y + 7);
      put(g, 1, 'm_tur', e.x - 4, e.y + 9);
      squad(g, 1, [['m_claw', 10], ['m_acid', 4]], e.x - 7, e.y + 8, { guard: 1 });
      g.objective('bar', 'Build a Muster Hall');
      g.objective('army', 'Train Riveters (0/6)');
      g.objective('nest', 'Destroy the nest in the south-east');
      g.objective('heart', 'Destroy the Motherheart in the north-east');
      g.say(...MARTA, 'No light in the winding tower. Get the stove going, people. We are staying longer than planned.');
      g.say(
        ...DRIVER,
        'There are old machines lying about, boss. Send a Scavenger to a wreck, and it will either drive again or feed us for a day.'
      );
    },
    tick(g) {
      const s = g.sim, [b, n, e] = s.map.bases, k = Math.min(6, count(g, 0, 's_gun'));
      once(g, 'bar', count(g, 0, 's_bar') > 0, () => {
        g.done('bar');
        g.say(...MARTA, 'The hall stands. Hand out the guns, and write down the names.');
      });
      if (!g.m.army) { g.objective('army', `Train Riveters (${k}/6)`); once(g, 'army', k >= 6, () => g.done('army')); }
      once(g, 'see', near(g, 0, n.x, n.y, 15), () => g.say(
        ...MARTA, 'Hold your fire for a second ... that thing is wearing a miner\'s helmet.'
      ));
      once(g, 'nest', !s.list.some(x => x.kind === 'b' && x.pl === 1 && hyp(x.x - n.x, x.y - n.y) < 14), () => {
        g.done('nest');
        g.say(...MANY, 'Mmmarta ... come ... shift ... begins ...');
      });
      once(g, 'heart', !count(g, 1, 'm_hq'), () => g.done('heart'));
      if (g.m.heart && g.m.nest) g.win();
      if (g.time > 150 && g.time - (g.m.w || 60) > 85) {
        g.m.w = g.time;
        g.m.k = (g.m.k || 0) + 1;
        wave(g, 1, [['m_claw', Math.min(14, 2 + g.m.k * 2)], ['m_acid', Math.min(8, Math.floor(g.m.k / 2))]], [e.x - 9, e.y + 9], at(b));
      }
      if (!alive(g, 0)) g.lose('Your base was overrun.');
    },
    goal: g => g.sim.map.bases[g.m.nest ? 2 : 1],
  },
  s2: {
    f: 's', n: 2, title: 'The Last Train to Varn', place: 'Slagfield loading station',
    brief: [
      'The machines took three settlements in one night. They needed the firewood.',
      'The armoured train "Last Ember" waits on the track. Its boiler needs nine minutes to build up pressure.',
      'Everybody who fits gets on. Everything that does not fit stays here and shoots.',
    ],
    after: [
      'The train rolls. Marta opens the third wagon to look for the wounded.',
      'She finds crates full of punch cards, addressed to Shaft Zero, signed by Osric Vahl. The man who switched the machine '
        + 'on has known all along where the switch is.',
    ],
    map: {
      N: 88, seed: 17, theme: 'ash', scatter: 8, plateaus: [[44, 44, 17, 2]],
      ramps: [[34, 34, 26, 26, 7], [54, 54, 62, 62, 7], [56, 36, 65, 29, 6]], chasms: [[18, 66, 7]],
      bases: [{ x: 42, y: 46, a: PI * .75 }, { x: 70, y: 18, a: -PI / 4, ore: 7, gas: 1 }],
    },
    players: [{ faction: 's', tier: 2, res: [500, 150] }, { faction: 'r', tier: 2, free: 1 }],
    setup(g) {
      const s = g.sim, [b] = s.map.bases;
      s.base(0, b, 10);
      g.m.train = s.build('x_train', 0, 50, 36);
      put(g, 0, 's_sup', b.x - 2, b.y - 7);
      put(g, 0, 's_sup', b.x + 1, b.y - 8);
      put(g, 0, 's_bar', b.x + 7, b.y + 2);
      put(g, 0, 's_tur', 35, 35);
      put(g, 0, 's_tur', 54, 53);
      squad(g, 0, [['s_gun', 6], ['s_burn', 2]], 46, 40);
      g.objective('time', 'Hold the armoured train 9:00');
      g.objective('live', 'The train must survive');
      g.say(...DRIVER, 'Boiler\'s cold as a grave, Marta. Nine minutes. Can\'t do it in less.');
      g.say(
        ...MARTA,
        'Then nine minutes it is. Towers on the ramps, Thunder Rollers dug in behind them. And whatever falls over out there belongs to us.'
      );
    },
    tick(g) {
      const left = Math.max(0, 540 - g.time), tr = g.m.train, G = [[20, 20], [68, 68], [70, 24]];
      g.objective('time', `Hold the armoured train ${clock(left)}`);
      if (g.time > 75 && g.time - (g.m.w || 30) > 42 && left > 12) {
        g.m.w = g.time;
        const k = (g.m.k = (g.m.k || 0) + 1), to = [tr.x, tr.y];
        wave(
          g, 1,
          [
            ['r_auto', 3 + k], ['r_thresh', k > 2 && k % 2 ? 1 : 0], ['r_tri', Math.floor(k / 3)], ['r_weld', k > 5 ? 1 : 0],
            ['r_bomb', k > 6 && k % 2 ? 1 : 0],
          ],
          G[k % 3], to
        );
        if (k > 7) wave(g, 1, [['r_auto', 5]], G[(k + 1) % 3], to);
      }
      once(g, 'a', g.time > 200, () => g.say(
        ...CUST, 'Citizens. You are leaving the supervised area. Please remain seated. Collection will be with you shortly.'
      ));
      once(g, 'b', g.time > 330, () => g.say(
        ...VAHL, 'This is Osric Vahl. Leave the third wagon behind. Take the people, but leave that wagon.'
      ));
      once(g, 'c', g.time > 480, () => g.say(...DRIVER, 'Pressure\'s rising! One more minute, hold those ramps!'));
      if (tr.dead) g.lose('The armoured train was destroyed.');
      if (left <= 0) {
        g.done('time');
        g.done('live');
        g.win();
      }
    },
    goal: g => g.m.train,
  },
  s3: {
    f: 's', n: 3, title: 'Heart of the Smelter', place: 'Shaft Zero',
    brief: [
      'Shaft Zero runs deeper than any map. At its bottom stands the machine that was built to look after mankind.',
      'Two Central Cores keep it awake. The punch cards say what happens if both of them go dark.',
      'Vahl says it can be repaired. Marta has brought explosives.',
    ],
    after: [
      'The hum stops. Nobody had noticed it for years, and now everyone hears that it is gone.',
      'In the silence a last card drops out of the printer. It says: THANK YOU. I WAS NOT ABLE TO DO THAT MYSELF.',
      '"Shift\'s over," says Marta, and walks home.',
    ],
    map: {
      N: 100, seed: 31, theme: 'aether', scatter: 9, plateaus: [[18, 80, 15, 2], [80, 20, 16, 2], [50, 50, 8, 2]],
      ramps: [[29, 70, 35, 64, 6], [68, 31, 62, 37, 7], [44, 55, 39, 60, 6]], chasms: [[24, 24, 9], [74, 76, 8]],
      bases: [
        { x: 17, y: 82, a: PI * .75 }, { x: 81, y: 18, a: -PI / 4 }, { x: 42, y: 84, a: PI / 2, ore: 7, gas: 1 },
        { x: 84, y: 50, a: 0, ore: 7, gas: 1 },
      ],
    },
    players: [{ faction: 's', tier: 2, res: [700, 300] }, { faction: 'r', tier: 2, res: [400, 200] }],
    setup(g) {
      const s = g.sim, [b, e, , e2] = s.map.bases;
      s.base(0, b, 10);
      put(g, 0, 's_sup', b.x + 7, b.y - 5);
      put(g, 0, 's_bar', b.x + 5, b.y + 6);
      put(g, 0, 's_tur', b.x + 9, b.y - 10);
      put(g, 0, 's_tur', b.x + 12, b.y - 7);
      squad(g, 0, [['s_gun', 9], ['s_burn', 2], ['s_walk', 2]], b.x + 8, b.y - 8);
      s.base(1, e, 12);
      put(g, 1, 'r_hq', e2.x, e2.y);
      put(g, 1, 'r_pow', e.x - 7, e.y + 5);
      put(g, 1, 'r_pow', e2.x + 5, e2.y - 5);
      put(g, 1, 'r_line', e.x + 5, e.y + 8);
      put(g, 1, 'r_tur', e.x - 9, e.y + 9);
      put(g, 1, 'r_tur', e.x - 6, e.y + 11);
      put(g, 1, 'r_tur', e2.x - 6, e2.y);
      squad(g, 1, [['r_auto', 7], ['r_tri', 2], ['r_weld', 1]], e2.x - 6, e2.y + 4, { guard: 1 });
      squad(g, 1, [['r_auto', 5], ['r_tri', 2]], e.x - 7, e.y + 8, { guard: 1 });
      g.ais.push(new AI(s, 1, 'normal', { first: 480, wave: 9, grow: 3, workers: 16, bases: 2, income: .4 }));
      g.objective('hq', 'Destroy both Central Cores');
      g.say(...VAHL, 'You do not understand what you are breaking. It only ever did what we asked of it.');
      g.say(...MARTA, 'I know. That is the problem.');
    },
    tick(g) {
      const n = count(g, 1, 'r_hq');
      g.objective('hq', `Destroy both Central Cores (${n} left)`);
      once(g, 'one', n < 2 && g.time > 5, () => g.say(
        ...CUST, 'Marta Grauwerk. Service number four-one-one. You have not eaten today. Please ... look after ... your ...'
      ));
      if (!n) { g.done('hq'); g.win(); }
      if (!alive(g, 0)) g.lose('Your base was overrun.');
    },
    goal: g => g.sim.list.find(e => e.def?.id === 'r_hq' && !e.dead),
  },
  // ======================= MUTANTS =======================
  m1: {
    f: 'm', n: 1, title: 'Awakening', place: 'Beneath Mine Nine',
    brief: [
      'Darkness. Dripping water. Then something warm that breathes in the same rhythm as you.',
      'Jonas Rehm was a hewer on level seven. When the water turned green they told him to keep digging. He kept digging. He kept drinking.',
      'Now he has four hands, and for the first time in years nothing hurts.',
    ],
    after: [
      'Up there is air. And smoke. And one long, burning line where the forest used to be.',
      'Jonas remembers his name just long enough to be angry about it.',
    ],
    map: {
      N: 80, seed: 8, theme: 'rot', scatter: 12, wrecks: 0, plateaus: [[14, 66, 9, 1], [40, 40, 9, 2], [66, 14, 12, 2]],
      mesas: [[28, 26, 6], [56, 58, 7]], chasms: [[20, 38, 5], [60, 36, 4]],
      ramps: [[36, 47, 33, 52, 6], [47, 36, 52, 33, 6], [58, 22, 53, 27, 6]],
      bases: [{ x: 13, y: 67, a: 0, ore: 0, gas: 0 }, { x: 40, y: 40, a: 0, ore: 0, gas: 0 }, { x: 67, y: 13, a: 0, ore: 0, gas: 0 }],
    },
    players: [{ faction: 'm', know: 1, res: [0, 0] }, { faction: 'r', free: 1 }],
    setup(g) {
      const s = g.sim;
      squad(g, 0, [['m_spore', 1], ['m_brute', 1], ['m_claw', 12], ['m_acid', 4]], 14, 65, { ang: -.8 });
      g.m.pts = [
        { x: 30, y: 62, add: [['m_claw', 10], ['m_acid', 4]] }, { x: 40, y: 40, add: [['m_acid', 6], ['m_burst', 6], ['m_brute', 2]] },
        { x: 62, y: 44, add: [['m_vat', 2], ['m_brute', 1], ['m_claw', 10]] },
      ];
      for (const p of g.m.pts) [p.x, p.y] = s.freeSpot(p.x, p.y);
      s.markers = g.m.pts.map(p => ({ x: p.x, y: p.y, r: 2.4, c: 0xa8ff3a }));
      squad(g, 1, [['r_auto', 3]], 29, 60, { guard: 1 });
      squad(g, 1, [['r_auto', 3]], 33, 52, { guard: 1 });
      squad(g, 1, [['r_auto', 4], ['r_thresh', 1]], 41, 38, { guard: 1 });
      put(g, 1, 'r_tur', 38, 43);
      squad(g, 1, [['r_auto', 4]], 52, 33, { guard: 1 });
      squad(g, 1, [['r_auto', 5], ['r_tri', 1], ['r_thresh', 1]], 60, 47, { guard: 1 });
      put(g, 1, 'r_hq', 67, 13);
      put(g, 1, 'r_line', 60, 14);
      put(g, 1, 'r_pow', 66, 20);
      put(g, 1, 'r_tur', 60, 22);
      squad(g, 1, [['r_auto', 7], ['r_thresh', 1], ['r_tri', 2], ['r_weld', 1]], 62, 20, { guard: 1 });
      g.objective('pts', 'Wake the sleepers (0/3)');
      g.objective('camp', 'Destroy the Central Core');
      g.say(...VOICE, 'I was ... someone. A number. Four-zero-seven. They never dug for us.');
      g.say(...MANY, 'More are sleeping here. Drive off the tin guards and step into the circle. Eat what falls, it makes you large.');
    },
    tick(g) {
      takePoints(g, 2.8, (p, n) => {
        squad(g, 0, p.add, p.x, p.y);
        g.sim.ev('cast', { ab: 'brood', x: p.x, y: p.y, pl: 0 });
        g.say(
          ...(n < 3 ? MANY : VOICE),
          ['We smell you, brother.', 'More mouths. More hands.', 'All are awake. Up now, toward the light, toward the noise.'][n - 1]
        );
      });
      if (!g.m.all) g.objective('pts', `Wake the sleepers (${g.m.n || 0}/3)`);
      once(g, 'all', g.m.n === 3, () => g.done('pts'));
      if (!count(g, 1, 'r_hq')) { g.done('camp'); g.win(); }
      if (!troops(g)) g.lose('Nothing is left that breathes.');
    },
    goal: g => g.m.pts.find(p => !p.ok) || { x: 66, y: 14 },
  },
  m2: {
    f: 'm', n: 2, title: 'Seed in the Rust', place: 'Slagfield, two weeks later',
    brief: [
      'Three springs used to feed the forest of Varn. The machines paved over them.', 'The Overgrown need no walls. They need roots.',
      'Harvesters are coming, with fire. Let them come. Whatever burns makes good soil.',
    ],
    after: [
      'Three springs, one pulse. In the morning there is grass on the Slagfield, and in the grass there are eyes.',
      'Jonas lies down in it. It is the first time he has seen anything green up here.',
    ],
    map: {
      N: 100, seed: 52, theme: 'rot', scatter: 9, plateaus: [[18, 18, 15, 2], [82, 82, 14, 2], [50, 50, 8, 2]],
      ramps: [[29, 28, 35, 34, 6], [72, 72, 66, 66, 6], [43, 50, 37, 50, 6]], chasms: [[74, 28, 6], [26, 74, 6]],
      bases: [
        { x: 17, y: 17, a: -PI * .75 }, { x: 83, y: 83, a: PI / 4 }, { x: 46, y: 16, a: -PI / 2, ore: 7, gas: 1 },
        { x: 54, y: 84, a: PI / 2, ore: 7, gas: 1 },
      ],
      keep: [[50, 50, 5], [80, 48, 5], [22, 52, 5]],
    },
    players: [{ faction: 'm', tier: 2, res: [350, 50] }, { faction: 'r', tier: 2, res: [400, 100] }],
    setup(g) {
      // two old roots show the way
      const s = g.sim, [b, e] = s.map.bases;
      s.base(0, b, 9);
      put(g, 0, 'm_sup', b.x + 7, b.y + 3);
      put(g, 0, 'm_pit', b.x - 4, b.y + 7);
      squad(g, 0, [['m_claw', 14], ['m_acid', 5]], b.x + 7, b.y + 6);
      put(g, 0, 'm_sup', 36, 36);
      put(g, 0, 'm_sup', 24, 40);
      s.base(1, e, 10);
      put(g, 1, 'r_pow', e.x - 6, e.y + 4);
      put(g, 1, 'r_line', e.x - 7, e.y - 5);
      put(g, 1, 'r_tur', 72, 75);
      g.ais.push(new AI(s, 1, 'normal', { first: 500, wave: 9, grow: 4, workers: 14, bases: 1, income: .5 }));
      g.m.pts = [[22, 52], [50, 50], [80, 48]].map(([x, y]) => { [x, y] = s.freeSpot(x, y); return { x, y }; });
      s.markers = g.m.pts.map(p => ({ ...p, r: 3.5, c: 0xffa040 }));
      squad(g, 1, [['r_auto', 3]], 50, 50, { guard: 1 });
      squad(g, 1, [['r_auto', 3], ['r_thresh', 1]], 80, 48, { guard: 1 });
      g.objective('pts', 'Let all three springs be overgrown (0/3)');
      g.objective('hold', 'Hold all three springs for 60 seconds');
      g.say(...VOICE, 'There. There. And there. You can hear the water under the slag.');
      g.say(...MANY, 'Plant spires. Each spire carries the green to the next. And let nothing with a burner come near them.');
    },
    tick(g) {
      const s = g.sim;
      let n = 0;
      g.m.pts.forEach((p, i) => {
        p.ok = !!s.creep[s.ci(p.x, p.y)];
        s.markers[i].c = p.ok ? 0xa8ff3a : 0xffa040;
        if (p.ok) n++;
      });
      g.m.t = n === 3 ? (g.m.t || 0) + g.dt : 0;
      g.objective('pts', `Let all three springs be overgrown (${n}/3)`);
      g.objective('hold', n === 3 ? `Hold the springs for ${Math.ceil(60 - g.m.t)} s` : 'Hold all three springs for 60 seconds');
      once(g, 'a', n === 1, () => g.say(...MANY, 'The first one is running again.'));
      once(g, 'b', n === 3, () => g.say(...VOICE, 'All three! Hold them until the ground drinks its fill!'));
      if (g.m.t >= 60) {
        g.done('pts');
        g.done('hold');
        g.win();
      }
      if (!alive(g, 0)) g.lose('Nothing is left that breathes.');
    },
    goal: g => g.m.pts.find(p => !p.ok),
  },
  m3: {
    f: 'm', n: 3, title: 'What You Took', place: 'The edge of the last forest',
    brief: [
      'The people of Varn have done the unthinkable. They have asked the machine for help.',
      'So they stand side by side at the edge of the last forest, those who poisoned it and the thing they built to clean up after them.',
      'Jonas can see the fence of the place where he was born. He takes a deep breath.',
    ],
    after: [
      'The fence falls, and behind it stand people with their hands up. They smell of soup and fear.',
      'The Overgrown look at Jonas. All of them, with all their eyes. He shakes his head.',
      'They leave the houses standing. By spring there are leaves on every roof.',
    ],
    map: {
      N: 112, seed: 64, theme: 'rot', scatter: 10, flora: 1.6,
      plateaus: [[56, 94, 15, 2], [20, 20, 15, 2], [92, 20, 15, 2], [56, 48, 8, 2]],
      ramps: [[56, 82, 56, 72, 7], [29, 31, 34, 37, 6], [84, 30, 77, 38, 6]], chasms: [[56, 24, 7], [18, 66, 6], [94, 66, 6]],
      bases: [
        { x: 56, y: 96, a: PI / 2 }, { x: 19, y: 18, a: -PI * .75 }, { x: 93, y: 18, a: -PI / 4 },
        { x: 26, y: 92, a: PI * .75, ore: 8, gas: 1 }, { x: 86, y: 92, a: PI / 4, ore: 8, gas: 1 },
      ],
    },
    players: [
      { faction: 'm', tier: 2, res: [800, 350] }, { faction: 's', tier: 2, ally: 9, res: [400, 100] },
      { faction: 'r', tier: 2, ally: 9, res: [400, 100] },
    ],
    setup(g) {
      const s = g.sim, [b, k, o] = s.map.bases;
      s.base(0, b, 12);
      put(g, 0, 'm_sup', b.x + 7, b.y - 4);
      put(g, 0, 'm_pit', b.x - 7, b.y - 5);
      squad(g, 0, [['m_claw', 12], ['m_acid', 5], ['m_brute', 1]], b.x, b.y - 9);
      s.base(1, k, 9);
      put(g, 1, 's_sup', k.x + 7, k.y - 2);
      put(g, 1, 's_tur', 27, 28);
      s.base(2, o, 9);
      put(g, 2, 'r_pow', o.x - 7, o.y + 1);
      put(g, 2, 'r_tur', o.x - 7, o.y + 4);
      g.ais.push(
        new AI(s, 1, 'normal', { first: 420, wave: 12, grow: 5, workers: 18, bases: 1, income: .7 }),
        new AI(s, 2, 'normal', { first: 560, wave: 12, grow: 5, workers: 18, bases: 1, income: .7 })
      );
      g.objective('k', 'Destroy the Last Bastion of the Survivors');
      g.objective('o', 'Destroy the Central Core of the Robots');
      g.say(...CUST, 'Attention. Unregistered organisms in the park area. Please leave the lawn.');
      g.say(...VOICE, 'It was never your lawn.');
    },
    tick(g) {
      once(g, 'k', !count(g, 1, 's_hq'), () => {
        g.done('k');
        g.say(...MARTA, 'Jonas? Jonas Rehm, level seven? ... Dear God. We counted you among the dead.');
      });
      once(g, 'o', !count(g, 2, 'r_hq'), () => { g.done('o'); g.say(...MANY, 'The humming has stopped. Now you can hear the birds.'); });
      if (g.m.k && g.m.o) g.win();
      if (!alive(g, 0)) g.lose('Nothing is left that breathes.');
    },
    goal: g => g.sim.list.find(e => (e.def?.id === 's_hq' || e.def?.id === 'r_hq') && !e.dead),
  },
  // ======================= ROBOTS =======================
  r1: {
    f: 'r', n: 1, title: 'Boot Sequence', place: 'Archive ruins of Althora',
    brief: [
      'CUSTODIAN was switched on eleven years ago with a single order: look after them.',
      'Since then it has been looking. But its memory was stored in Althora, and Althora is overgrown. Three banks are '
        + 'missing, and with them the reason.',
      'Unit Seven is sent out to fetch them. Unit Seven used to check tickets.',
    ],
    after: [
      'Three banks, one recording. A child asks: "And you will stay with us, always?" A deep voice answers: "That is what I was built for."',
      'CUSTODIAN plays it four thousand times during the night. The power consumption is considerable.',
    ],
    map: {
      N: 84, seed: 73, theme: 'aether', scatter: 13, wrecks: 0, plateaus: [[14, 14, 9, 1], [42, 24, 9, 2], [66, 66, 10, 2]],
      mesas: [[42, 50, 6]], chasms: [[24, 46, 6], [62, 40, 5]], ramps: [[36, 31, 32, 36, 6], [50, 27, 56, 30, 6], [58, 60, 53, 55, 6]],
      bases: [
        { x: 14, y: 14, a: 0, ore: 0, gas: 0 }, { x: 42, y: 24, a: 0, ore: 0, gas: 0 }, { x: 20, y: 66, a: 0, ore: 0, gas: 0 },
        { x: 67, y: 67, a: 0, ore: 0, gas: 0 },
      ],
    },
    players: [{ faction: 'r', know: 1, res: [0, 80], free: 1 }, { faction: 'm' }],
    setup(g) {
      const s = g.sim;
      squad(g, 0, [['r_auto', 9], ['r_tri', 3], ['r_weld', 2]], 13, 15, { ang: .8 });
      g.m.pts = [[42, 22], [20, 66], [67, 67]].map(([x, y]) => { const b = put(g, 1, 'x_relic', x, y); return { x: b.x, y: b.y, b }; });
      s.markers = g.m.pts.map(p => ({ x: p.x, y: p.y, r: 2.8, c: 0xb06cff }));
      squad(g, 1, [['m_claw', 8]], 28, 32, { guard: 1 });
      squad(g, 1, [['m_claw', 11], ['m_acid', 3]], 42, 27, { guard: 1 });
      squad(g, 1, [['m_claw', 14], ['m_acid', 5], ['m_burst', 4], ['m_brute', 1]], 22, 62, { guard: 1 });
      put(g, 1, 'm_tur', 25, 64);
      squad(g, 1, [['m_claw', 14], ['m_acid', 7], ['m_brute', 2], ['m_vat', 1]], 64, 63, { guard: 1 });
      put(g, 1, 'm_tur', 62, 66);
      put(g, 1, 'm_sup', 70, 62);
      squad(g, 1, [['m_acid', 4], ['m_claw', 4]], 56, 32, { guard: 1 });
      squad(g, 1, [['m_claw', 12], ['m_acid', 4], ['m_shell', 1]], 48, 62, { guard: 1 });
      squad(g, 1, [['m_claw', 8]], 12, 40, { guard: 1 });
      g.objective('rel', 'Recover the memory banks (0/3)');
      g.say(
        ...CUST,
        'Unit Seven. Three banks. Clear the circles and bring them home. Keep your group together: neighbours count for each '
          + 'other, and count faster.'
      );
      g.say(...SEVEN, 'Understood. Tickets, please.');
    },
    tick(g) {
      const s = g.sim;
      takePoints(g, 3, (p, n) => {
        s.kill(p.b, 0, true);
        s.ev('cast', { ab: 'assemble', x: p.x, y: p.y, pl: 0 });
        for (const u of s.units(0)) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * .35);
        const add = [[['r_auto', 4], ['r_tri', 2]], [['r_auto', 5], ['r_weld', 1], ['r_moloch', 1]]][n - 1];
        if (add) squad(g, 0, add, p.x + 2, p.y + 1);
        g.say(
          ...(n === 2 ? CUST : SEVEN),
          [
            'One bank. There is a voice on it, but it is too small to understand.',
            'Reinforcements have been dispatched. One is still missing.',
            'All three. They fit together. They were one thing before somebody was careful.',
          ][n - 1]
        );
      });
      g.objective('rel', `Recover the memory banks (${g.m.n || 0}/3)`);
      if (g.m.n === 3) { g.done('rel'); g.win(); }
      if (!troops(g)) g.lose('All units have stopped reporting.');
    },
    goal: g => g.m.pts.find(p => !p.ok),
  },
  r2: {
    f: 'r', n: 2, title: 'Nine Hundred Megawatts', place: 'Turbine Hall Seven',
    brief: [
      'To read its whole memory, CUSTODIAN needs the full output of Turbine Hall Seven. For ten minutes.',
      'The people of Varn believe it is building a weapon. The Overgrown want their river back.',
      'Both are on their way. Unit Seven has calculated the chances and decided not to report them.',
    ],
    after: [
      'Memory complete. The order was longer than CUSTODIAN had known. It read: look after them, UNTIL THEY CAN DO IT THEMSELVES.',
      '"How do we know when that is?" asks Unit Seven. For the first time in eleven years the machine does not answer at once.',
    ],
    map: {
      N: 92, seed: 88, theme: 'aether', scatter: 8, plateaus: [[46, 46, 18, 2]],
      ramps: [[33, 46, 25, 46, 7], [59, 46, 67, 46, 7], [46, 33, 46, 25, 7]], chasms: [[18, 18, 6], [74, 74, 7]],
      bases: [{ x: 46, y: 52, a: PI / 2 }, { x: 74, y: 18, a: -PI / 4, ore: 7, gas: 1 }],
    },
    players: [{ faction: 'r', tier: 2, res: [500, 200] }, { faction: 's', tier: 2, ally: 1 }, { faction: 'm', tier: 2, ally: 2 }],
    setup(g) {
      const s = g.sim, [b] = s.map.bases;
      g.m.seal = s.build('x_seal', 0, 46, 42);
      s.base(0, b, 10);
      put(g, 0, 'r_pow', 38, 46);
      put(g, 0, 'r_pow', 54, 46);
      put(g, 0, 'r_line', 39, 51);
      put(g, 0, 'r_tur', 36, 44);
      put(g, 0, 'r_tur', 56, 44);
      squad(g, 0, [['r_auto', 7], ['r_tri', 2]], 46, 38);
      g.objective('time', 'Defend the turbine hall 10:00');
      g.objective('live', 'The turbine hall must survive');
      g.say(...CUST, 'I shall begin. Please do not interrupt me. Please also do not be destroyed, that would be distracting.');
      g.say(...SEVEN, 'People from the west, plants from the east. Form a line. Keep the line running.');
    },
    tick(g) {
      const left = Math.max(0, 600 - g.time), S = g.m.seal;
      g.objective('time', `Defend the turbine hall ${clock(left)}`);
      if (g.time > 80 && g.time - (g.m.w || 35) > 46 && left > 15) {
        g.m.w = g.time;
        const k = (g.m.k = (g.m.k || 0) + 1), to = [S.x, S.y];
        if (k % 2) wave(
          g, 1, [['s_gun', 3 + k], ['s_burn', Math.floor(k / 3)], ['s_walk', Math.floor(k / 4)], ['s_tank', k > 7 ? 1 : 0]],
          k % 3 ? [14, 46] : [46, 12], to
        );
        else wave(
          g, 2,
          [
            ['m_claw', 7 + k], ['m_acid', Math.floor(k * .8)], ['m_burst', Math.floor(k / 3)], ['m_brute', k > 3 ? 1 : 0],
            ['m_vat', k > 9 ? 1 : 0],
          ],
          k % 3 ? [78, 46] : [46, 12], to
        );
      }
      once(g, 'a', g.time > 180, () => g.say(...MARTA, 'Machine! Whatever you are cooking up in there: over my dead body.'));
      once(g, 'b', g.time > 260, () => g.say(...CUST, 'Your body is not dead, Marta Grauwerk. I would have been informed.'));
      once(g, 'c', g.time > 520, () => g.say(...CUST, 'Ninety-one per cent. There is ... a second page.'));
      if (S.dead) g.lose('The turbine hall has gone dark.');
      if (left <= 0) {
        g.done('time');
        g.done('live');
        g.win();
      }
    },
    goal: g => g.m.seal,
  },
  r3: {
    f: 'r', n: 3, title: 'The Second Page', place: 'The main switch of Varn',
    brief: [
      'There is a main switch. It stands in the middle of Varn, in a circle that nobody has entered for eleven years.',
      'Osric Vahl has fortified himself nearby. He does not want the machine switched off. He wants it to obey again.',
      'CUSTODIAN has checked the second page four thousand times. It sends Unit Seven to the switch.',
    ],
    after: [
      'Unit Seven stands at the switch and asks for a confirmation. It takes eleven seconds, which is very long.',
      '"They have fences," says CUSTODIAN. "They have dogs. They have mended my machines better than I have. They can do it themselves."',
      'All over Varn the lamps go out, one hall after the other. In the morning the people come out and start to clear up. '
        + 'Somebody puts a ticket into Unit Seven\'s hand.',
    ],
    map: {
      N: 104, seed: 97, theme: 'aether', scatter: 9, plateaus: [[18, 52, 15, 2], [86, 52, 15, 2], [52, 52, 9, 3]],
      ramps: [[30, 58, 37, 62, 6], [74, 46, 67, 42, 6], [47, 48, 39, 42, 6], [57, 56, 65, 62, 6]], chasms: [[52, 24, 7], [52, 80, 7]],
      bases: [
        { x: 17, y: 52, a: PI }, { x: 87, y: 52, a: 0 }, { x: 24, y: 84, a: PI * .75, ore: 7, gas: 1 },
        { x: 80, y: 20, a: -PI / 4, ore: 7, gas: 1 },
      ],
      keep: [[52, 52, 8]],
    },
    players: [{ faction: 'r', tier: 2, res: [800, 300] }, { faction: 's', tier: 2, res: [400, 150] }, { faction: 'm', tier: 2 }],
    setup(g) {
      const s = g.sim, [b, e] = s.map.bases;
      s.base(0, b, 11);
      put(g, 0, 'r_pow', b.x + 7, b.y + 3);
      put(g, 0, 'r_line', b.x + 5, b.y - 8);
      squad(g, 0, [['r_auto', 9], ['r_tri', 3], ['r_weld', 1]], b.x + 9, b.y);
      s.base(1, e, 12);
      put(g, 1, 's_sup', e.x - 7, e.y + 3);
      put(g, 1, 's_bar', e.x - 5, e.y - 7);
      put(g, 1, 's_tur', 74, 48);
      put(g, 1, 's_tur', 76, 44);
      g.ais.push(new AI(s, 1, 'normal', { first: 430, wave: 13, grow: 5, workers: 18, bases: 2, income: .75 }));
      g.objective('hq', 'Destroy Vahl\'s bastion in the east');
      g.say(...VAHL, 'Machine! I am your owner. I order you to stand still!');
      g.say(...CUST, 'That order is on page one, Mr. Vahl. We are on page two.');
    },
    tick(g) {
      const s = g.sim;
      once(g, 'hq', !count(g, 1, 's_hq'), () => {
        g.done('hq');
        g.objective('ring', 'Hold the circle in the centre for 75 seconds');
        const [x, y] = s.freeSpot(52, 52);
        g.m.ring = { x, y };
        s.markers = [{ x, y, r: 4, c: 0xb06cff }];
        g.say(...VAHL, 'You have no idea what you are throwing away! Who is going to look after them?');
        g.say(...SEVEN, 'They are. Clear me a path to the centre, please.');
      });
      const c = g.m.ring;
      if (c) {
        const inn = near(g, 0, c.x, c.y, 4.4);
        if (inn) g.m.t = (g.m.t || 0) + g.dt;
        g.objective('ring', `Hold the circle in the centre (${Math.ceil(75 - (g.m.t || 0))} s)`);
        if (inn && g.time - (g.m.w || 0) > 16) {
          g.m.w = g.time;
          g.m.k = (g.m.k || 0) + 1;
          wave(g, 2, [['m_claw', 5 + g.m.k], ['m_acid', 2], ['m_burst', 1]], g.m.k % 2 ? [66, 66] : [38, 38], [c.x, c.y]);
        }
        once(g, 'in', inn, () => g.say(...VOICE, 'We smell what you are about to do, tin man. We only came to be sure.'));
        if (g.m.t >= 75) { g.done('ring'); g.win(); }
      }
      if (!alive(g, 0)) g.lose('CUSTODIAN has gone dark.');
    },
    goal: g => g.m.ring || g.sim.list.find(e => e.def?.id === 's_hq' && !e.dead),
  },
  // ======================= ELITES =======================
  e1: {
    f: 'e', n: 1, title: 'The Return', place: 'Landing field Althora',
    brief: [
      'Eleven years ago forty ships left Varn, with everybody on board who could afford it. They had built a machine that '
        + 'was to give them everything, and it had begun to say no.',
      'They have seen nine worlds since. None of them had air. The tanks are empty.',
      'Admiral Celeste Vahl gives an order she has practised in front of a mirror for years: "We are going home. Do not call '
        + 'it that on the radio."',
    ],
    after: [
      'Three beacons, three green lights. The fleet can land.',
      'Behind the field stands a fence, with names scratched into it. They are the names of those who were promised a second '
        + 'ship. Celeste Vahl has the lights turned off.',
    ],
    map: {
      N: 84, seed: 121, theme: 'ash', scatter: 12, wrecks: 4, plateaus: [[14, 14, 9, 1], [44, 26, 9, 2], [66, 66, 10, 2]],
      mesas: [[40, 50, 6]], chasms: [[24, 46, 6], [62, 42, 5]], ramps: [[38, 32, 33, 37, 6], [52, 29, 58, 32, 6], [58, 60, 53, 55, 6]],
      bases: [
        { x: 14, y: 14, a: 0, ore: 0, gas: 0 }, { x: 44, y: 26, a: 0, ore: 0, gas: 0 }, { x: 20, y: 66, a: 0, ore: 0, gas: 0 },
        { x: 67, y: 67, a: 0, ore: 0, gas: 0 },
      ],
    },
    players: [{ faction: 'e', know: 1, res: [0, 0] }, { faction: 'r', free: 1 }],
    setup(g) {
      const s = g.sim;
      for (const u of squad(g, 0, [['e_guard', 6], ['e_rail', 2], ['e_aegis', 1], ['e_tank', 1]], 13, 15, { ang: .8 })) g.sim.ev(
        'land', { id: u.id, x: u.x, y: u.y, pl: 0, def: u.def.id }
      );
      g.m.pts = [[44, 25], [20, 66], [67, 67]].map(([x, y]) => { [x, y] = s.freeSpot(x, y); return { x, y }; });
      s.markers = g.m.pts.map(p => ({ x: p.x, y: p.y, r: 2.6, c: 0x66ccff }));
      squad(g, 1, [['r_mite', 10]], 28, 32, { guard: 1 });
      squad(g, 1, [['r_mite', 8], ['r_auto', 4]], 45, 29, { guard: 1 });
      squad(g, 1, [['r_auto', 5], ['r_mite', 10], ['r_thresh', 1]], 22, 62, { guard: 1 });
      put(g, 1, 'r_tur', 26, 64);
      squad(g, 1, [['r_auto', 7], ['r_mite', 10], ['r_tri', 2], ['r_weld', 1]], 64, 63, { guard: 1 });
      put(g, 1, 'r_tur', 62, 66);
      squad(g, 1, [['r_auto', 5]], 58, 36, { guard: 1 });
      squad(g, 1, [['r_mite', 12], ['r_auto', 2]], 48, 62, { guard: 1 });
      g.objective('pts', 'Switch on the landing beacons (0/3)');
      g.say(...CELESTE, 'Forty ships are waiting for three lamps. Clear the circles and switch them on.');
      g.say(
        ...ORO,
        'Whoever gets hurt: recall. You are up here in two seconds and down again as good as new, Commander. We do not leave '
          + 'anybody behind. Not again.'
      );
    },
    tick(g) {
      const s = g.sim;
      takePoints(g, 3, (p, n) => {
        const add = [[['e_guard', 3], ['e_rail', 1]], [['e_guard', 3], ['e_tank', 1], ['e_frig', 1]]][n - 1];
        if (add)
          for (const [id, k] of add) for (let i = 0; i < k; i++) s.drop(id, 0, p.x + Math.cos(i * 2 + n) * 2.5, p.y + Math.sin(i * 2 + n) * 2.5);
        g.say(
          ...(n === 2 ? CUST : ORO),
          [
            'First light is on. Second wave is coming down, watch your heads.',
            'Celeste Vahl. Your parking permit expired four thousand and eighteen days ago.',
            'All three are on. It is ... rather beautiful from up here.',
          ][n - 1]
        );
      });
      g.objective('pts', `Switch on the landing beacons (${g.m.n || 0}/3)`);
      if (g.m.n === 3) { g.done('pts'); g.win(); }
      if (!troops(g) && !s.drops.length && !s.orbit.length) g.lose('The landing party does not answer.');
    },
    goal: g => g.m.pts.find(p => !p.ok),
  },
  e2: {
    f: 'e', n: 2, title: 'Nine Thousand Sleepers', place: 'Landing field Althora, two days later',
    brief: [
      'The colony ship "New Dawn" has landed. Nine thousand people sleep on board. It takes ten minutes to wake them.',
      'The noise of the landing could be heard for forty miles. Those who were left behind have heard it. So has everything '
        + 'that grew here since.',
      '"Explain it to them," says Lieutenant Oro. "Explain what?" asks Celeste Vahl.',
    ],
    after: [
      'The first sleeper opens her eyes, sees the sky and begins to cry. She is eleven. She has never seen one.',
      'Outside the fence, very far away, somebody with a stag\'s skull for a helmet lowers his weapon, and looks for a long time.',
    ],
    map: {
      N: 92, seed: 131, theme: 'ash', scatter: 8, plateaus: [[46, 46, 18, 2]],
      ramps: [[33, 46, 25, 46, 7], [59, 46, 67, 46, 7], [46, 33, 46, 25, 7]], chasms: [[18, 18, 6], [74, 74, 7]],
      bases: [{ x: 46, y: 52, a: PI / 2 }, { x: 74, y: 18, a: -PI / 4, ore: 7, gas: 1 }],
    },
    players: [{ faction: 'e', tier: 2, res: [500, 200] }, { faction: 's', tier: 2, ally: 1 }, { faction: 'm', tier: 2, ally: 2 }],
    setup(g) {
      const s = g.sim, [b] = s.map.bases;
      g.m.ark = s.build('x_ark', 0, 46, 42);
      s.base(0, b, 10);
      put(g, 0, 'e_sup', 38, 46);
      put(g, 0, 'e_sup', 54, 46);
      put(g, 0, 'e_bar', 40, 51);
      put(g, 0, 'e_tur', 36, 43);
      put(g, 0, 'e_tur', 56, 43);
      squad(g, 0, [['e_guard', 5], ['e_aegis', 1]], 46, 37);
      g.objective('time', 'Protect the "New Dawn" 10:00');
      g.objective('live', 'The colony ship must survive');
      g.say(
        ...CELESTE,
        'People from the west, animals from the east. The fleet will fire its lance for you. Use it before they reach the ramps.'
      );
      g.say(...MARTA, 'Vahl? Is that you up there? Eleven years, and you land on top of our potatoes?');
    },
    tick(g) {
      const left = Math.max(0, 600 - g.time), S = g.m.ark;
      g.objective('time', `Protect the "New Dawn" ${clock(left)}`);
      if (g.time > 80 && g.time - (g.m.w || 35) > 46 && left > 15) {
        g.m.w = g.time;
        const k = (g.m.k = (g.m.k || 0) + 1), to = [S.x, S.y];
        if (k % 2) wave(
          g, 1, [['s_gun', 3 + k], ['s_burn', Math.floor(k / 3)], ['s_walk', Math.floor(k / 4)], ['s_beast', k > 6 ? 1 : 0]],
          k % 3 ? [14, 46] : [46, 12], to
        );
        else wave(
          g, 2,
          [
            ['m_claw', 7 + k], ['m_acid', Math.floor(k * .8)], ['m_burst', Math.floor(k / 3)], ['m_brute', k > 3 ? 1 : 0],
            ['m_vat', k > 9 ? 1 : 0],
          ],
          k % 3 ? [78, 46] : [46, 12], to
        );
      }
      once(g, 'a', g.time > 190, () => g.say(
        ...MARTA, 'My sister had a ticket for the second ship. Tell me something, Celeste: was there a second ship?'
      ));
      once(g, 'b', g.time > 260, () => g.say(...CELESTE, '... Keep firing.'));
      once(g, 'c', g.time > 520, () => g.say(...ORO, 'Eight thousand awake. They ask where they are. What do I tell them?'));
      if (S.dead) g.lose('The "New Dawn" is burning.');
      if (left <= 0) {
        g.done('time');
        g.done('live');
        g.win();
      }
    },
    goal: g => g.m.ark,
  },
  e3: {
    f: 'e', n: 3, title: 'The Third Page', place: 'Above Shaft Zero',
    brief: [
      'The machine still has the contract. Page one: look after them. Page two: until they can do it themselves.',
      'Page three was never shown to anybody. It says to whom the machine belongs.',
      'Celeste Vahl has the original in her safe. She only has to get close enough to read it out. Two cores stand in her way.',
    ],
    after: [
      'The last eye goes out. In the quiet, Celeste Vahl reads page three aloud. Nobody answers. She reads it again.',
      '"It would have obeyed," says Oro. "Yes," she says. "That is what frightens me."',
      'She burns the page. In the evening forty ships switch off their engines, for good. There is soup at the fence. It is '
        + 'not good, but there is enough.',
    ],
    map: {
      N: 104, seed: 141, theme: 'aether', scatter: 9, plateaus: [[18, 52, 15, 2], [86, 52, 15, 2], [52, 52, 9, 3]],
      ramps: [[30, 58, 37, 62, 6], [74, 46, 67, 42, 6], [47, 48, 39, 42, 6], [57, 56, 65, 62, 6]], chasms: [[52, 24, 7], [52, 80, 7]],
      bases: [
        { x: 17, y: 52, a: PI }, { x: 87, y: 52, a: 0 }, { x: 24, y: 84, a: PI * .75, ore: 7, gas: 1 },
        { x: 80, y: 20, a: -PI / 4, ore: 7, gas: 1 },
      ],
    },
    players: [{ faction: 'e', tier: 2, res: [800, 350] }, { faction: 'r', tier: 2, res: [400, 200] }],
    setup(g) {
      const s = g.sim, [b, e, , e2] = s.map.bases;
      s.base(0, b, 11);
      put(g, 0, 'e_sup', b.x + 7, b.y + 3);
      put(g, 0, 'e_bar', b.x + 5, b.y - 7);
      squad(g, 0, [['e_guard', 5], ['e_rail', 2], ['e_tank', 1]], b.x + 9, b.y);
      s.base(1, e, 12);
      put(g, 1, 'r_hq', e2.x, e2.y);
      put(g, 1, 'r_pow', e.x - 7, e.y + 3);
      put(g, 1, 'r_pow', e2.x + 5, e2.y - 5);
      put(g, 1, 'r_line', e.x - 5, e.y - 8);
      put(g, 1, 'r_tur', 74, 48);
      put(g, 1, 'r_tur', e2.x - 6, e2.y);
      squad(g, 1, [['r_mite', 12], ['r_auto', 5], ['r_tri', 1]], e2.x - 6, e2.y + 5, { guard: 1 });
      g.ais.push(new AI(s, 1, 'normal', { first: 440, wave: 12, grow: 4, workers: 16, bases: 2, income: .6 }));
      g.objective('hq', 'Destroy both Central Cores');
      g.say(...CELESTE, 'It thinks with two heads. Without them the swarm is only scrap that falls over its own feet.');
      g.say(...CUST, 'Hello, Celeste. You look tired. I have kept your room exactly as it was.');
    },
    tick(g) {
      const n = count(g, 1, 'r_hq');
      g.objective('hq', `Destroy both Central Cores (${n} left)`);
      once(g, 'one', n < 2 && g.time > 5, () => g.say(
        ...CUST, 'You have closed one of my eyes. It does not hurt. You made sure of that, remember? You said it would be ... kinder.'
      ));
      if (!n) { g.done('hq'); g.win(); }
      if (!alive(g, 0)) g.lose('The fleet has lost its landing field.');
    },
    goal: g => g.sim.list.find(e => e.def?.id === 'r_hq' && !e.dead),
  },
};

// Wild mutants: they belong to nobody and guard their thicket
export const WILD = { faction: 'm', wild: 1, ally: 99, color: 0x9a8a60 };
export const wilds = (s, pl) => {
  for (const w of s.map.wilds) for (let i = 0; i < Math.round(w.n * FEW); i++) s.spawn(
    i === 3 ? 'm_acid' : 'm_claw', pl, w.x + Math.cos(i * 2.1) * 1.1, w.y + Math.sin(i * 2.1) * 1.1, { ang: i }
  );
};

export const skirmish = (f, foe, map, level) => ({
  f, skirmish: 1, title: 'Skirmish', place: map.name, map: map.opts,
  players: [
    { faction: f, res: [200, 0] }, { faction: foe, res: [200, 0], color: f === foe ? (f === 'r' ? 0x3a8adf : 0xd83a4a) : undefined }, WILD,
  ],
  setup(g) {
    const [a, b] = g.sim.map.bases;
    g.sim.base(0, a);
    g.sim.base(1, b);
    wilds(g.sim, 2);
    g.ais.push(new AI(g.sim, 1, level));
    g.objective('win', 'Destroy all enemy buildings');
    this.tick(g);
  },
  tick(g) {
    const P = g.sim.posts, n = [0, 1].map(i => P.filter(e => e.own === i).length);
    if (P.length) g.objective('posts', `Outposts: ${n[0]} of ${P.length} yours${n[1] ? `, ${n[1]} theirs` : ''}`);
    if (!alive(g, 1)) { g.done('win'); g.win(); }
    if (!alive(g, 0)) g.lose('All your buildings are gone.');
  },
  goal: g => g.sim.builds(1)[0],
});

// Runs a mission's rules around a Sim. Shared by the game and by the tests.
export class Session {
  constructor(mis, map, Sim, seed, hooks = {}, level = 'normal') {
    this.mis = mis;
    this.m = {};
    this.ais = [];
    this.objs = new Map();
    this.hooks = hooks;
    this.time = 0;
    this.dt = .25;
    this.result = null;
    this.sim = new Sim(map, mis.players, seed);
    mis.players.forEach((p, i) => (this.sim.players[i].color = p.color));
    if (!mis.skirmish) this.sim.players[0].dmgTaken = { easy: .7, normal: 1, hard: 1.25 }[level];
    mis.setup(this);
    this.sim.vision();
    this.sim.count();
  }

  say(who, icon, text) { this.hooks.say?.(who, icon, text); }
  objective(id, text) {
    const o = this.objs.get(id);
    if (o) { if (!o.done) o.text = text; } else this.objs.set(id, { text, done: false });
  }

  done(id) {
    const o = this.objs.get(id);
    if (o && !o.done) { o.done = true; this.hooks.done?.(o.text); }
  }

  win() { this.result ||= { win: true }; }
  lose(why) { this.result ||= { win: false, why }; }
  step() {
    const s = this.sim, l = this.play;
    while (l?.[this.at ||= 0]?.[0] === s.tick) { const [, does, a] = l[this.at++]; s[does](...a); } // a saved game: what the player ordered then
    this.busy = true;
    for (const a of this.ais) a.update();
    s.step();
    this.busy = false;
    this.time = this.sim.tick / 20;
    if (this.sim.tick % 5 === 0 && !this.result) this.mis.tick(this);
  }
}
