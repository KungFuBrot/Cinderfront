// All balance data. Pure data, no rendering and no DOM, so Node tests can import it.
// w = weapon {dmg, rg range, cd seconds, vs 'g'|'a'|'ga', spl splash radius, bonus {tag: extra}, fx look, v projectile speed (0 = instant)}
// cost = [ore, aether], sup = supply, t = build seconds, req = building that must exist.

export const TICK = 20, DT = 1 / TICK, MAX_SUPPLY = 120;

// Rules that belong to one faction only
export const STEAM = { link: 5, gain: .5, leak: .3, r: 3.4, unit: 70, build: 70 }; // pipe length, speed at full pressure, health share below which a boiler leaks, blast
export const FLESH = { part: .2, last: 40, heal: 4, fuse: 4 }; // share of a unit's price left as biomass, seconds it lasts, health per biomass, supply that makes an Amalgam
export const TIME = { back: 4, lock: 8, rest: 20 }; // seconds a rewind goes back, seconds a building stays frozen, seconds until it can be frozen again

export const FACTIONS = {
  k: {
    id: 'k', name: 'The Iron Cartel', short: 'Cartel', color: 0xe8862e, glow: 0xff8a2a,
    motto: 'Steam. Steel. Obedience.',
    style: 'Heavily armoured and slow, with enormous range. Workers build and repair by hand. Thunder Rollers in siege mode hold any line.',
    traits: ['Steam pressure: boilers on a pipe speed up production, and blow up when shot', 'Workers repair machines and buildings', 'Siege mode: the longest range in the game'],
    worker: 'k_worker', hq: 'k_hq', supply: 'k_sup', gas: 'k_gas', tech: 'k_tech', turret: 'k_tur',
  },
  c: {
    id: 'c', name: 'The Pale Choir', short: 'Choir', color: 0x9fd63a, glow: 0xa8ff3a,
    motto: 'Many mouths. One song.',
    style: 'A cheap, fast swarm of flesh and rust. Everything hatches at once from larvae. On mycelium the Choir runs faster and heals.',
    traits: ['The dead feed the mycelium and heal the living', 'Wounded units fuse into an Amalgam', 'Larvae: many units at the same time', 'Mycelium: run faster, heal faster'],
    worker: 'c_worker', hq: 'c_hq', supply: 'c_sup', gas: 'c_gas', tech: 'c_tech', turret: 'c_tur',
  },
  o: {
    id: 'o', name: 'Conclave of Silence', short: 'Conclave', color: 0x5aa8ff, glow: 0x66d0ff,
    motto: 'Time belongs to us.',
    style: 'Few, expensive elite fighters with aether shields. Troops appear right at the rally point wherever a Beacon shines.',
    traits: ['Rewind: warriors step back four seconds in time', 'Time Lock: buildings stand still', 'Phase call: troops appear in any power field', 'Shields recharge outside of combat'],
    worker: 'o_worker', hq: 'o_hq', supply: 'o_sup', gas: 'o_gas', tech: 'o_tech', turret: 'o_tur',
  },
};

export const UNITS = {
  // ---- Iron Cartel ----
  k_worker: { n: 'Stoker', hp: 50, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'bio'], from: 'k_hq', worker: 1, w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Builds, mines and repairs.' },
  k_guard: { n: 'Riveter', hp: 60, sp: 3, r: .4, si: 9, cost: [50, 0], sup: 1, t: 14, tags: ['light', 'bio'], from: 'k_bar', w: [{ dmg: 6, rg: 5, cd: .7, vs: 'ga', bonus: { shield: 2 }, fx: 'rivet' }], ab: ['stim'], d: 'Marksman with a rivet gun. Hits ground and air.' },
  k_breaker: { n: 'Boilerbreaker', hp: 145, ar: 2, sp: 2.8, r: .6, si: 8, cost: [100, 25], sup: 2, t: 20, tags: ['armored', 'bio'], from: 'k_bar', w: [{ dmg: 10, rg: 2.3, cd: 1.1, vs: 'g', spl: 1.1, bonus: { light: 7 }, fx: 'flame' }], ab: ['vent'], d: 'Exo-suit with a steam flamer. Burns swarms.' },
  k_medic: { n: 'Mender Drone', hp: 70, ar: 1, sp: 3.4, r: .45, si: 9, cost: [75, 50], sup: 2, t: 22, tags: ['light', 'mech'], from: 'k_bar', req: 'k_tech', heal: { rate: 11, rg: 4.5 }, d: 'Automatically patches up flesh and steel of nearby allies.' },
  k_hunter: { n: 'Stilt Hunter', hp: 150, ar: 1, sp: 3.4, r: .75, si: 10, cost: [125, 50], sup: 3, t: 26, tags: ['armored', 'mech'], from: 'k_fac', w: [{ dmg: 15, rg: 6.5, cd: 1.4, vs: 'ga', bonus: { armored: 16 }, fx: 'harpoon', v: 20 }], ab: ['snare'], d: 'Walker with harpoons against armour and aircraft.' },
  k_tank: { n: 'Thunder Roller', hp: 200, ar: 2, sp: 2.6, r: .9, si: 10, cost: [150, 125], sup: 3, t: 34, tags: ['armored', 'mech'], from: 'k_fac', w: [{ dmg: 16, rg: 6.5, cd: 1.1, vs: 'g', bonus: { armored: 9 }, fx: 'cannon', v: 24 }], siege: { dmg: 38, rg: 12, min: 2, cd: 2.3, vs: 'g', spl: 1.7, bonus: { armored: 22 }, fx: 'shell', v: 17 }, ab: ['siege'], d: 'Siege tank. Twin guns on the move; in siege mode one huge gun with a range of 12.' },
  k_zep: { n: 'Iron Cloud', hp: 460, ar: 3, sp: 2.1, r: 1.5, si: 11, cost: [300, 200], sup: 6, t: 60, tags: ['armored', 'mech', 'massive'], from: 'k_air', air: 1, w: [{ dmg: 9, rg: 6, cd: .28, vs: 'ga', fx: 'broadside' }], ab: ['bombs'], d: 'Battle airship with broadsides and bombs.' },
  // ---- Pale Choir ----
  c_worker: { n: 'Creeper', hp: 40, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'bio'], from: 'c_hq', worker: 1, w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Gathers, and turns itself into buildings.' },
  c_rip: { n: 'Ripper', hp: 36, sp: 4.5, r: .36, si: 8, cost: [50, 0], sup: .5, pair: 2, t: 15, tags: ['light', 'bio'], from: 'c_hq', req: 'c_pit', w: [{ dmg: 5, rg: .3, cd: .52, vs: 'g', fx: 'claw' }], ab: ['leap', 'fuse'], d: 'Hatches in pairs. Fast, cheap, hungry.' },
  c_spit: { n: 'Spitter', hp: 92, sp: 3.5, r: .55, si: 9, cost: [75, 25], sup: 1.5, t: 20, tags: ['light', 'bio'], from: 'c_hq', req: 'c_aci', w: [{ dmg: 12, rg: 5.2, cd: 1.15, vs: 'ga', fx: 'acid', v: 16 }], ab: ['pool', 'fuse'], d: 'Spits acid at ground and air targets.' },
  c_bloat: { n: 'Bloater', hp: 40, sp: 4.1, r: .45, si: 8, cost: [35, 25], sup: .5, t: 14, tags: ['bio'], from: 'c_hq', req: 'c_aci', w: [{ dmg: 24, rg: .4, cd: 1, vs: 'g', spl: 2.1, bonus: { light: 16, building: 50 }, fx: 'burst', suicide: 1 }], ab: ['detonate'], d: 'Bursts on its target. Devastating against groups.' },
  c_moth: { n: 'Night Moth', hp: 115, sp: 5.2, r: .6, si: 10, cost: [100, 75], sup: 2, t: 26, tags: ['light', 'bio'], from: 'c_hq', req: 'c_nest', air: 1, w: [{ dmg: 10, rg: 3.4, cd: 1, vs: 'ga', spl: .9, fx: 'spore', v: 18 }], d: 'Nimble flyer for raids.' },
  c_mother: { n: 'Choirmother', hp: 130, sp: 2.8, r: .7, si: 10, cost: [100, 125], sup: 2, t: 34, tags: ['bio'], from: 'c_hq', req: 'c_tech', w: [{ dmg: 9, rg: 5, cd: 1.4, vs: 'ga', fx: 'acid', v: 14 }], ab: ['spores', 'brood'], d: 'Sings up spore clouds and broodlings.' },
  c_plow: { n: 'Boneplough', hp: 520, ar: 4, sp: 3, r: 1.25, si: 9, cost: [275, 175], sup: 6, t: 50, tags: ['armored', 'bio', 'massive'], from: 'c_hq', req: 'c_gra', w: [{ dmg: 34, rg: .7, cd: .95, vs: 'g', spl: 1.4, fx: 'smash' }], ab: ['stampede'], d: 'A living battering ram of bone and boilerplate.' },
  c_brood: { n: 'Broodling', hp: 28, sp: 4.4, r: .3, si: 6, cost: [0, 0], sup: 0, t: 1, tags: ['light', 'bio'], w: [{ dmg: 5, rg: .3, cd: .6, vs: 'g', fx: 'claw' }], life: 16, d: 'Lives only briefly.' },
  c_amal: { n: 'Amalgam', hp: 320, ar: 2, sp: 3.4, r: .95, si: 9, cost: [0, 0], sup: 4, t: 1, tags: ['armored', 'bio'], w: [{ dmg: 20, rg: .6, cd: .95, vs: 'g', spl: 1.2, fx: 'smash' }], young: 3, d: 'Rippers and Spitters grown together. Breaks up into 3 Broodlings when it dies.' },
  // ---- Conclave of Silence ----
  o_worker: { n: 'Acolyte', hp: 25, sh: 25, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'mech'], from: 'o_hq', worker: 1, w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Summons buildings and returns to work at once.' },
  o_blade: { n: 'Blade Warden', hp: 100, sh: 50, ar: 1, sp: 3.2, r: .5, si: 9, cost: [100, 0], sup: 2, t: 23, tags: ['light', 'mech'], from: 'o_gate', w: [{ dmg: 18, rg: .4, cd: 1, vs: 'g', fx: 'blade' }], ab: ['dash', 'rewind'], d: 'Clockwork knight with an aether glaive.' },
  o_stalk: { n: 'Phase Prowler', hp: 80, sh: 80, ar: 1, sp: 3.7, r: .65, si: 10, cost: [125, 50], sup: 2, t: 26, tags: ['armored', 'mech'], from: 'o_gate', req: 'o_tech', w: [{ dmg: 14, rg: 6, cd: 1.35, vs: 'ga', bonus: { armored: 6 }, fx: 'bolt', v: 22 }], ab: ['blink', 'rewind'], d: 'Four-legged hunter. Blinks across cliffs.' },
  o_lens: { n: 'Light Lancer', hp: 50, sh: 50, sp: 2.9, r: .45, si: 10, cost: [75, 75], sup: 2, t: 24, tags: ['light', 'mech'], from: 'o_gate', req: 'o_tech', w: [{ dmg: 17, rg: 7.5, cd: 1.5, vs: 'ga', bonus: { light: 7 }, fx: 'beam' }], ab: ['focus', 'rewind'], d: 'Fragile beam marksman with long range.' },
  o_weaver: { n: 'Storm Weaver', hp: 60, sh: 70, sp: 2.7, r: .5, si: 10, cost: [75, 150], sup: 2, t: 36, tags: ['light', 'mech'], from: 'o_ob', w: [{ dmg: 7, rg: 5, cd: 1.4, vs: 'ga', fx: 'bolt', v: 18 }], ab: ['storm', 'stasis', 'lock'], d: 'Weaves aether storms and stops time.' },
  o_mono: { n: 'Monolith', hp: 230, sh: 150, ar: 2, sp: 2.4, r: 1.1, si: 10, cost: [275, 175], sup: 6, t: 50, tags: ['armored', 'mech', 'massive'], from: 'o_ob', w: [{ dmg: 21, rg: 8.5, cd: 1.45, vs: 'g', spl: 1.6, fx: 'sweep' }], ab: ['gravity'], d: 'Hovering obelisk. Burns swathes through armies.' },
  o_seraph: { n: 'Seraph', hp: 270, sh: 200, ar: 2, sp: 2.5, r: 1.3, si: 11, cost: [300, 225], sup: 6, t: 60, tags: ['armored', 'mech', 'massive'], from: 'o_spire', air: 1, w: [{ dmg: 32, rg: 7, cd: 1.35, vs: 'ga', bonus: { massive: 12 }, fx: 'ray' }], ab: ['surge'], d: 'Winged clockwork. Strengthens the shields of all.' },
};

export const BUILDINGS = {
  k_hq: { n: 'Foundry Citadel', hp: 1500, ar: 1, size: 4, cost: [400, 0], t: 70, sup: 15, si: 11, hq: 1, d: 'Main building. Trains Stokers.' },
  k_sup: { n: 'Boiler House', hp: 420, ar: 1, size: 2, cost: [100, 0], t: 20, sup: 8, si: 8, steam: 1, d: '+8 supply. Feeds steam to every building on the same pipe. Explodes when destroyed.' },
  k_gas: { n: 'Aether Pump', hp: 500, ar: 1, size: 3, cost: [75, 0], t: 20, si: 7, gas: 1, d: 'Extracts aether from a well.' },
  k_bar: { n: 'Barracks', hp: 900, ar: 1, size: 3, cost: [150, 0], t: 42, si: 9, req: 'k_sup', d: 'Infantry and exo-suits.' },
  k_tech: { n: 'Engineering Bureau', hp: 700, ar: 1, size: 3, cost: [125, 50], t: 30, si: 8, req: 'k_bar', up: 1, d: 'Upgrades. Unlocks the Mender Drone.' },
  k_fac: { n: 'Rolling Mill', hp: 1100, ar: 1, size: 3, cost: [150, 100], t: 42, si: 9, req: 'k_bar', d: 'Siege tanks and walkers.' },
  k_air: { n: 'Airship Yard', hp: 1100, ar: 1, size: 4, cost: [150, 150], t: 48, si: 9, req: 'k_fac', d: 'Builds the Iron Cloud.' },
  k_tur: { n: 'Rivet Tower', hp: 320, ar: 1, size: 2, cost: [100, 0], t: 22, si: 10, req: 'k_bar', w: [{ dmg: 13, rg: 7, cd: .8, vs: 'ga', fx: 'rivet' }], d: 'Defence against ground and air.' },

  c_hq: { n: 'Motherheart', hp: 1500, ar: 1, size: 4, cost: [350, 0], t: 70, sup: 15, si: 11, hq: 1, larva: 3, creep: 11, free: 1, d: 'Main building. Brings forth larvae.' },
  c_sup: { n: 'Nutrient Spire', hp: 380, size: 2, cost: [100, 0], t: 20, sup: 8, si: 11, creep: 10, near: 1, d: '+8 supply. Spreads mycelium.' },
  c_gas: { n: 'Aether Leech', hp: 480, size: 3, cost: [50, 0], t: 20, si: 7, gas: 1, free: 1, d: 'Sucks aether from a well.' },
  c_pit: { n: 'Ripper Pit', hp: 800, ar: 1, size: 3, cost: [150, 0], t: 38, si: 8, larva: 2, req: 'c_sup', d: 'Unlocks Rippers. Extra larvae.' },
  c_aci: { n: 'Acid Gland', hp: 700, ar: 1, size: 3, cost: [100, 50], t: 30, si: 8, req: 'c_pit', d: 'Unlocks Spitter and Bloater.' },
  c_tech: { n: 'Choir Chamber', hp: 750, ar: 1, size: 3, cost: [125, 75], t: 32, si: 8, req: 'c_pit', up: 1, d: 'Upgrades. Unlocks Choirmother.' },
  c_nest: { n: 'Moth Nest', hp: 800, ar: 1, size: 3, cost: [150, 125], t: 42, si: 9, req: 'c_aci', d: 'Unlocks Night Moth.' },
  c_gra: { n: 'Bone Crypt', hp: 900, ar: 1, size: 3, cost: [175, 150], t: 48, si: 8, req: 'c_tech', d: 'Unlocks Boneplough.' },
  c_tur: { n: 'Scourge Thorn', hp: 300, ar: 1, size: 2, cost: [90, 0], t: 20, si: 10, req: 'c_pit', w: [{ dmg: 18, rg: 7, cd: 1.2, vs: 'ga', fx: 'acid', v: 18 }], d: 'Defence against ground and air.' },

  o_hq: { n: 'Cathedral of Hours', hp: 1000, sh: 600, ar: 1, size: 4, cost: [400, 0], t: 70, sup: 15, si: 11, hq: 1, power: 7, free: 1, d: 'Main building. Assembles Acolytes.' },
  o_sup: { n: 'Beacon', hp: 200, sh: 200, size: 2, cost: [100, 0], t: 18, sup: 8, si: 9, power: 7, free: 1, d: '+8 supply. Projects a power field.' },
  o_gas: { n: 'Aether Prism', hp: 300, sh: 200, size: 3, cost: [75, 0], t: 20, si: 7, gas: 1, free: 1, d: 'Focuses aether from a well.' },
  o_gate: { n: 'Phase Gate', hp: 500, sh: 450, ar: 1, size: 3, cost: [150, 0], t: 44, si: 9, req: 'o_sup', warp: 1, d: 'Calls warriors. They appear at the rally point if it lies in a power field.' },
  o_tech: { n: 'Clockwork Archive', hp: 450, sh: 400, ar: 1, size: 3, cost: [125, 50], t: 32, si: 8, req: 'o_gate', up: 1, d: 'Upgrades. Unlocks Phase Prowler and Light Lancer.' },
  o_ob: { n: 'Obelisk Hall', hp: 500, sh: 450, ar: 1, size: 3, cost: [175, 125], t: 45, si: 8, req: 'o_tech', warp: 1, d: 'Calls Storm Weavers and Monoliths.' },
  o_spire: { n: 'Seraph Spire', hp: 550, sh: 500, ar: 1, size: 3, cost: [150, 150], t: 48, si: 9, req: 'o_ob', warp: 1, d: 'Calls the Seraph.' },
  o_tur: { n: 'Watch Crystal', hp: 160, sh: 170, ar: 1, size: 2, cost: [125, 0], t: 24, si: 10, req: 'o_gate', w: [{ dmg: 19, rg: 7, cd: 1.2, vs: 'ga', fx: 'bolt', v: 24 }], d: 'Defence against ground and air.' },

  // Mission-only structures, never buildable
  x_seal: { n: 'The Seal', hp: 2500, sh: 500, ar: 2, size: 4, cost: [0, 0], t: 1, si: 11, special: 1, power: 10, d: 'Keeps the core beneath the world locked away.' },
  x_train: { n: 'Armoured Train "Last Ember"', hp: 1800, ar: 2, size: 4, cost: [0, 0], t: 1, si: 9, special: 1, d: 'The last train to Varn. It needs time to build up steam.' },
  x_relic: { n: 'Hour Relic', hp: 500, size: 2, cost: [0, 0], t: 1, si: 4, special: 1, inert: 1, d: 'A splinter of the broken hour.' },
};

for (const [id, d] of Object.entries(UNITS)) { d.id = id; d.f = id[0]; d.kind = 'u'; d.ar ??= 0; d.sh ??= 0; if (d.sh) d.tags.push('shield'); }
for (const [id, d] of Object.entries(BUILDINGS)) { d.id = id; d.f = id[0]; d.kind = 'b'; d.ar ??= 0; d.sh ??= 0; d.tags = ['building', 'armored']; if (d.sh) d.tags.push('shield'); d.r = d.size / 2; }
export const DEF = { ...UNITS, ...BUILDINGS };

// Units a building can train (larva buildings share the hatchery list) and what a worker can build.
export const trains = (bid) => {
  const b = BUILDINGS[bid];
  return Object.values(UNITS).filter(u => u.from && (u.from === bid || (b.larva && u.from === 'c_hq' && (bid === 'c_hq' || !u.worker))));
};
export const buildable = (f) => Object.values(BUILDINGS).filter(b => b.f === f && !b.special);

export const UPGRADES = {
  atk: { n: { k: 'Hardened Rivets', c: 'Sharper Teeth', o: 'Honed Aether' }, d: '+10% damage per level', max: 3 },
  arm: { n: { k: 'Double Plating', c: 'Horned Hide', o: 'Folded Plates' }, d: '+1 armour per level', max: 3 },
};
export const upCost = (lvl) => [75 + 75 * lvl, 75 + 50 * lvl];
export const upTime = (lvl) => 45 + 20 * lvl;

// type: self (no target), point (ground target). each: every selected unit casts, otherwise only the closest one.
export const ABILITIES = {
  stim: { n: 'Overpressure', type: 'self', cd: 14, d: '+50% speed and fire rate for 6 s. Costs 10 health.' },
  vent: { n: 'Steam Vent', type: 'self', r: 2.8, cd: 16, d: '22 damage to all ground enemies around the suit and slows them for 3 s.' },
  snare: { n: 'Chain Snare', type: 'point', rg: 8, r: 1.9, cd: 15, d: 'Slows all enemies in the area to a crawl for 5 s, aircraft included.' },
  siege: { n: 'Siege Mode', type: 'self', cd: 2.5, d: 'Braces the tank and runs out the great gun: range 12 and splash damage, but it cannot move or hit anything right next to it.', off: { n: 'Tank Mode', d: 'Pulls in the supports. The tank can drive again.' } },
  bombs: { n: 'Carpet Bombing', type: 'point', rg: 5, r: 2.6, cd: 28, d: '80 damage to all ground targets in the area.' },
  leap: { n: 'Leap', type: 'point', rg: 5, cd: 10, each: 1, d: 'Jumps up to 5 cells, straight into the enemy line.' },
  pool: { n: 'Acid Pool', type: 'point', rg: 6.5, r: 1.7, cd: 18, d: 'Leaves a pool: 13 damage/s to ground targets for 5 s.' },
  detonate: { n: 'Detonate', type: 'self', cd: 1, d: 'Bursts immediately, right where it stands.' },
  spores: { n: 'Spore Cloud', type: 'point', rg: 8, r: 2.6, cd: 18, d: '11 damage/s and slow for 6 s.' },
  brood: { n: 'Call Brood', type: 'self', cd: 20, d: 'Calls 4 Broodlings for 16 s.' },
  stampede: { n: 'Stampede', type: 'self', cd: 18, d: 'Double speed for 3 s, trampling every ground enemy in the way.' },
  dash: { n: 'Storm Step', type: 'self', cd: 11, d: 'Double speed for 2.5 s.' },
  blink: { n: 'Blink', type: 'point', rg: 8, cd: 9, each: 1, d: 'Teleports up to 8 cells, across cliffs too.' },
  fuse: { n: 'Fuse', type: 'self', cd: 1, d: 'Rippers and Spitters worth 4 supply grow together into one Amalgam, the most wounded first. Wounds close on the way.' },
  rewind: { n: 'Rewind', type: 'self', cd: 45, d: 'Steps back to where it stood 4 s ago, with the health it had then. Shields do not come back.' },
  lock: { n: 'Time Lock', type: 'point', rg: 9, r: 1, cd: 35, d: 'Stops time in a building for 8 s, friend or foe. It neither works nor shoots, and nothing can hurt it.' },
  focus: { n: 'Focus Beam', type: 'self', cd: 15, d: 'The next shot deals triple damage.' },
  storm: { n: 'Aether Storm', type: 'point', rg: 9, r: 2.2, cd: 22, d: '22 damage/s for 4 s.' },
  stasis: { n: 'Stasis', type: 'point', rg: 8, r: 2, cd: 26, d: 'Freezes enemies for 4 s. They cannot be hurt meanwhile.' },
  gravity: { n: 'Gravity Well', type: 'point', rg: 8.5, r: 3.2, cd: 24, d: 'Drags all ground enemies toward the centre for 3 s.' },
  surge: { n: 'Aether Surge', type: 'self', cd: 30, d: 'Nearby allies regain 70 shield.' },
};
