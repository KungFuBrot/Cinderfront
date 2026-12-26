// Plays a match with the browser version and prints checksums, to compare the C# rules with the original. The mathematics is replaced by
// the same routines as in core/M.cs, otherwise the last digits would differ.
// node trace.mjs duel <a> <b> <map> <seed> <ticks> <every> | mission <id> <seed> <ticks> <every> | arena <a> <b> <ground> <seed> <ticks> <every>
const IH = 6.36619772367581382433e-01, P1 = 1.57079632673412561417e+00, P1T = 6.07710050650619224932e-11;
const ks = x => { const z = x * x, v = z * x, r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))); return x + v * (-1.66666666666666324348e-01 + z * r); };
const kc = x => { const z = x * x, r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))); return 1 - (0.5 * z - z * r); };
const red = x => { const n = Math.floor(x * IH + .5); return [((n % 4) + 4) % 4, x - n * P1 - n * P1T]; };
Math.sin = x => { const [q, r] = red(x); return q === 0 ? ks(r) : q === 1 ? kc(r) : q === 2 ? -ks(r) : -kc(r); };
Math.cos = x => { const [q, r] = red(x); return q === 0 ? kc(r) : q === 1 ? -ks(r) : q === 2 ? -kc(r) : ks(r); };
const at = x => {
  let hi = 0, lo = 0;
  if (x >= 2.4375) { x = -1 / x; hi = 1.57079632679489655800e+00; lo = 6.12323399573676603587e-17; }
  else if (x >= 1.1875) { x = (x - 1.5) / (1 + 1.5 * x); hi = 9.82793723247329054082e-01; lo = 1.39033110312309984516e-17; }
  else if (x >= .6875) { x = (x - 1) / (x + 1); hi = 7.85398163397448278999e-01; lo = 3.06161699786838301793e-17; }
  else if (x >= .4375) { x = (2 * x - 1) / (2 + x); hi = 4.63647609000806093515e-01; lo = 2.26987774529616870924e-17; }
  const z = x * x, w = z * z, a = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02))))),
    b = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
  return hi === 0 ? x - x * (a + b) : hi - (x * (a + b) - lo - x);
};
Math.atan2 = (y, x) => { if (x === 0 && y === 0) return 0; const X = Math.abs(x), Y = Math.abs(y); let r = X === 0 ? Math.PI / 2 : at(Y / X); if (x < 0) r = Math.PI - r; return y < 0 ? -r : r; };
Math.hypot = (a, b) => Math.sqrt(a * a + b * b);
const src = '../../src/', { Sim } = await import(src + 'sim.js'), { AI } = await import(src + 'ai.js'), { makeMap, MAPS } = await import(src + 'map.js'),
  { WILD, wilds, MISSIONS, Session, skirmish } = await import(src + 'missions.js'), { arena, feud, ARENAS } = await import(src + 'arena.js'), { UNITS } = await import(src + 'data.js');
const [, , mode, ...a] = process.argv;
if (mode === 'trial') { // every n-th unit or building through the test of the proving ground
  const { entries, measure, KINDS } = await import(src + 'range.js'), num = x => (x === null ? '-' : x.dps !== undefined ? x.dps : x.once + '!');
  entries().filter((_, i) => i % +a[0] === +a[1]).forEach(e => {
    const r = measure(e);
    console.log(r.id, r.dug ? 1 : 0, r.life, r.pace, KINDS.map(k => num(r[k])).join(' '), r.deeds.map(d => `${d.ab}:${d.dmg}:${d.ok}`).join(' '));
  });
  process.exit();
}
let g, s, step, ticks, every, from;
const ARMY = f => Object.fromEntries(Object.values(UNITS).filter(u => u.f === f && u.from && !u.worker).map((u, i) => [u.id, u.only ? 1 : 1 + i % 3]));
if (mode === 'duel') {
  const [A, B, map, seed, t, e, f] = a;
  ticks = +t; every = +e; from = +f || 0;
  const m = makeMap(MAPS[map].opts);
  s = new Sim(m, [{ faction: A }, { faction: B }, WILD], +seed);
  s.base(0, m.bases[0]); s.base(1, m.bases[1]); wilds(s, 2); s.vision();
  const ais = [new AI(s, 0, 'normal'), new AI(s, 1, 'normal')];
  step = () => { ais.forEach(x => x.update()); s.step(); };
} else if (mode === 'mission') {
  const [id, seed, t, e, f] = a;
  ticks = +t; every = +e; from = +f || 0;
  g = new Session(MISSIONS[id], makeMap(MISSIONS[id].map), Sim, +seed);
  s = g.sim;
  const bot = s.builds(0, b => b.def.hq).length && s.units(0, u => u.def.worker).length ? new AI(s, 0, 'normal') : null, hands = bot || new AI(s, 0, 'normal');
  step = () => {
    if (bot) bot.update();
    else {
      if (s.tick % 7 === 0) hands.micro();
      const G = MISSIONS[id].goal(g);
      if (s.tick % 40 === 0 && G) s.order(s.units(0).map(u => u.id), { t: 'amove', x: G.x, y: G.y });
    }
    g.step();
  };
} else {
  const [A, B, ground, seed, t, e, f] = a;
  ticks = +t; every = +e; from = +f || 0;
  const sides = [A, B].map(f => ({ f, army: ARMY(f), level: 'normal' })), mis = mode === 'feud' ? feud(...sides, MAPS[ground], 1) : arena(...sides, ARENAS[ground]);
  g = new Session(mis, makeMap(mis.map), Sim, +seed);
  s = g.sim;
  step = () => g.step();
}
const line = () => {
  let x = 0, y = 0, hp = 0, n = 0, q = 0;
  for (const e of s.list) { n++; x += e.x; y += e.y; hp += e.hp || 0; q += e.amt || 0; }
  return [s.tick, n, x, y, hp, q, s.players.map(p => p.res[0] + '/' + p.res[1]).join(','), s.proj.length, s.zones.length, s.remains.length, g?.result ? (g.result.win ? 'win' : g.result.winner ?? 'lose') : ''].join(' ');
};
const m = s.map;
console.log('map', m.H.reduce((a, b) => a + b, 0), m.cliff.reduce((a, b) => a + b, 0), m.flora.reduce((a, b) => a + b, 0), m.wrecks.length, m.wilds.length, m.props.length, m.marks.length);
console.log(line());
const t0 = performance.now();
for (let i = 0; i < ticks; i++) {
  step();
  s.events.length = 0;
  if (s.tick >= from && s.tick % every === 0) console.log(line());
  if (process.env.WHO && s.tick === +process.env.WHO) for (const e of s.list) if (e.kind !== 'n') console.log('  ', e.id, e.def.id, e.x, e.y, e.hp, e.ang, e.cd, e.tgt || 0, (e.q || []).map(o => o.t || o.u || o.up || o.ab || o.tier).join('|'));
}
console.error('js', ((performance.now() - t0) / ticks).toFixed(3), 'ms/tick');
