// What every event of the simulation sounds like, how loud and from which side.
import { DEF } from './data.js';

// Sounds of impacts and abilities; everything else plays the sound named like its weapon
const HIT = {
  shell: 'impact', cannon: 'pop', harpoon: 'pierce', acid: 'sizzle', glob: 'splash', resin: 'sizzle', coconut: 'clang', disc: 'pierce', bird: 'pierce', thorn: 'pierce', sting: 'pierce', missile: 'impact', rocket: 'pop', plasma: 'zap', torpedo: 'impact', bomblet: 'pop',
};
const CAST = {
  pool: 'acid', siege: 'siege', vent: 'steam', snare: 'harpoon', dance: 'claw', net: 'harpoon', leap: 'claw', bombs: 'bombs', barrage: 'bombs',
  detonate: 'burst', hurl: 'smash', stampede: 'smash', scorch: 'ignite', sear: 'sweep', assemble: 'siege', brace: 'siege', lance: 'lance', dawn: 'charge', unite: 'charge',
  ion: 'storm', swarm: 'claw', allguns: 'siege', scream: 'storm', dominate: 'sweep', sap: 'cast_m', wither: 'collapse', tunnel: 'collapse',
  thunder: 'cannon',
  frenzy: 'cast_m', grasp: 'collapse', cargo: 'rocket', blackout: 'storm', bulwark: 'shield', jump: 'leapout', morph: 'siege', dragonfire: 'roar',
};
const burning = new Map(); // flamethrowers hiss once per burst, not once per flame

export function heard(e, { sim, view: v, play, k: loud, me }) {
  const at = (x, y) => {
    const d = Math.hypot(x - v.look.x, y - v.look.z);
    return [Math.max(0, 1 - d / Math.max(30, v.zoom * 1.05)) * (v.lit(x, y) ? 1 : 0) * loud, (x - v.look.x) / 22];
  };
  if (e.t === 'shot') {
    if (e.fx === 'flame') {
      const F = burning, T = sim.tick;
      if (T - (F.get(e.id) ?? -99) > 24) play('ignite', ...at(e.x, e.y));
      F.set(e.id, T);
      if (F.size > 200) F.clear();
    }
    play(e.fx, ...at(e.x, e.y));
  } else if (e.t === 'hit') {
    const n = HIT[e.fx];
    if (n) play(n, ...at(e.x, e.y));
  } else if (e.t === 'hurt') {
    if (e.d >= 13 && !HIT[e.fx]) {
      const t = sim.byId.get(e.id);
      if (t) {
        const [k, p] = at(e.x, e.y);
        play(t.def.f === 'm' || t.def.id === 's_catch' ? 'gore' : 'clang', k * Math.min(1, .35 + e.d / 60), p);
      }
    }
  } else if (e.t === 'arc') play('zap', ...at(e.x, e.y));
  else if (e.t === 'ray') play(e.first ? 'sweep' : 'torch', ...at(e.x, e.y));
  else if (e.t === 'charge') play('charge', ...at(e.x, e.y));
  else if (e.t === 'blast') play('boiler', ...at(e.x, e.y));
  else if (e.t === 'place') {
    const f = DEF[e.def].f;
    if (f === 'r' || f === 'e') play(f === 'r' ? 'fall' : 'haul', ...at(e.x, e.y));
  } else if (e.t === 'impact') play('slam', ...at(e.x, e.y));
  else if (e.t === 'slam') play('slam', ...at(e.x, e.y));
  else if (e.t === 'touch') play('setdown', ...at(e.x, e.y));
  else if (e.t === 'aloft' || e.t === 'sink') play('liftoff', ...at(e.x, e.y));
  else if (e.t === 'raise') play('siege', ...at(e.x, e.y));
  else if (e.t === 'tier') for (const n of ['boiler', 'siege']) play(n, ...at(e.x, e.y));
  else if (e.t === 'trained' && DEF[e.def].only) {
    const b = sim.byId.get(e.id);
    if (b) for (const n of ['boom', 'siege', DEF[e.def].f === 'm' ? 'cast_m' : 'storm']) play(n, ...at(b.x, b.y));
  } else if (e.t === 'snap') play({ s_jaw: 'clang', s_mine: 'boiler', s_jar: 'glass' }[e.def], ...at(e.x, e.y));
  else if (e.t === 'launch') {
    play('alarm');
    play('rocket', ...at(e.x0, e.y0));
    play('boiler', ...at(e.x0, e.y0));
  } else if (e.t === 'jump') {
    play('leapin', ...at(e.x, e.y));
  } else if (e.t === 'sunfall') {
    const [k, p] = at(e.x, e.y), q = Math.max(k, .5) * loud;
    for (const n of ['boom', 'boiler', 'collapse', 'storm']) play(n, q, p);
  } else if (e.t === 'rod') {
    play('lance', ...at(e.x, e.y));
    play('boom', ...at(e.x, e.y));
    play('collapse', ...at(e.x, e.y));
  } else if (e.t === 'dawn') for (const n of ['verdict', 'lance', 'boom']) play(n, ...at(e.x, e.y));
  else if (e.t === 'unite') for (const n of e.size > 2 ? ['lance', 'verdict'] : ['verdict']) play(n, ...at(e.x0, e.y0));
  else if (e.t === 'post') {
    play(e.own < 0 ? 'clang' : 'siege', ...at(e.x, e.y));
    if (e.own === me) play('objective');
  } else if (e.t === 'marked' && e.pl === me) play('alarm');
  else if (e.t === 'bulk') play('squish', ...at(e.x, e.y));
  else if (e.t === 'feed') play('gore', at(e.x, e.y)[0] * .25);
  else if (e.t === 'eat') {
    const [k, p] = at(e.x, e.y);
    play('eat', k * .6, p);
  } else if (e.t === 'fixed') play('siege', ...at(e.x, e.y));
  else if (e.t === 'land') play(DEF[e.def].air ? 'cast_e' : 'podland', ...at(e.x, e.y));
  else if (e.t === 'beam') play('cast_e', ...at(e.x, e.y));
  else if (e.t === 'sprout') play('spore', at(e.x, e.y)[0] * .5);
  else if (e.t === 'die' && !e.quiet) {
    const d = DEF[e.def], [k, p] = at(e.x, e.y);
    if (d.kind === 'b' && d.f === 'm') play('burst', k, p);
    play(
      d.pod
        ? 'squish'
        : d.kind === 'b' ? { m: 'thud', r: 'collapse' }[d.f] || 'boom'
        : d.f === 'm' || (d.id === 's_catch' && !(e.id & 1)) ? 'squish'
        : d.tags.includes('massive') ? 'pop'
        : d.f === 'r' || d.id === 's_catch' ? 'shatter'
        : 'die',
      k, p
    );
    if (e.def === 'm_burst') play('burst', k, p);
  } else if (e.t === 'cast') play(CAST[e.ab] || 'cast_' + (sim.players[e.pl]?.f || 's'), ...at(e.x, e.y));
}
