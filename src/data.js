// All balance data. Pure data, no rendering and no DOM, so Node tests can import it.
// w = weapon {dmg, rg range, cd seconds, vs 'g'|'a'|'ga', spl splash radius, bonus {tag: extra}, fx look, v projectile speed (0 = instant),
//             n missiles per salvo (each deals dmg), at muzzle [x, y, z] on the model, push cells a victim is thrown back, blind seconds,
//             heat extra damage per hit in a row on the same target, charge seconds it has to gather current before each shot, en energy
//             per shot, cone half angle of a spray that hits everybody in it, chain jumps of a lightning, line share of the damage for
//             everybody else in the line of fire, fire {dps, t} sets the victim on fire, slow seconds, rust armour eaten per hit (at most
//             3, for 6 s), drink share of the damage that heals the shooter, spin gain in pace while it keeps firing, pool {r, dps, t}
//             puddle that stays, bomb the small ones it sheds, sweep cells per second of a beam that never goes out, arc how far a side gun turns (radians), trail seconds the
//             ground burns behind it, bloom {heal, lawn radius, last seconds} a spray that heals its own side and lets the ground bloom,
//             combo {n, mul, push} every n-th blow does mul times the damage and throws the victim push cells back,
//             join {link, crew, gain} towers of the same kind within link cells that are free add their own shot to this one, and every one more adds
//             gain for all of them}
// kit = seconds it needs to put itself together after it has landed in pieces, jet = what it is in the air (see `morph`), base = and what it was
// block = share of a hit from the front that the shield takes, foot = can go into a bunker, hold = how many a bunker has room for
// cost = [ore, energy] (Survivors pay everything in ore, see bill), sup = supply, t = build seconds, req = building (or list of buildings) that must exist, tier = what the
// main building has to be, cradle = makes its creature or machine in front of everybody, nose = cells
// from which it notices hidden things (others: HIDE.near).

export const TICK = 20, DT = 1 / TICK, MAX_SUPPLY = 100;
// Saved games only run with the rules they were played with. One more whenever a number, a rule or a map changes; test/replay.mjs notices it.
// The same number stands in godot/core/Rules.cs
export const RULES = 7;

// Rules that belong to one faction only
// Survivors: share of the price gained by stripping / paid for restoring, health of a restored machine, seconds a wreck lasts, health share
// below which mutants can be tamed, largest supply
export const WRECK = { strip: .5, fix: .35, hp: .6, last: 90, tame: .6, tameSup: 3 };
// Mutants: share of a price left as biomass, seconds it lasts, health per biomass, pods without land, cells per extra pod, most pods,
// damage per second to foreign buildings on overgrowth; growing by eating: stages, factors, biomass per stage as a share of the price;
// share of overgrown cells that carry plants; reach left in the dust of a Veil Moth
export const GROWTH = {
  part: .2, last: 40, heal: 4, base: 3, land: 190, max: 16, rot: 1.6, stages: 2, size: 1.13, hp: 1.2, dmg: 1.12, meal: .45, bush: .16,
  dim: .5,
};
// Energy of Mutants, Robots and Elites, per second: main building, fusion cell, sunleaf, sunwind mast; what can be stored, and extra room per
// power house (cell). Robots only: energy per second used per supply, by a working factory and by a tower; slowest pace without power; energy
// from a plant and from biomass; assembly line:
// gain per finished unit of the same kind, most gain, seconds to change over; seconds the ground stays burnt; explosion of a power house
export const GRID = {
  core: 1.1, fusion: 1.7, leaf: 1.1, wind: 1.1, store: 300, cell: 120, unit: .033, shop: .4, gun: .12, low: .45, start: 60, plant: 5, meat: .8,
  warm: .15, hot: .9, retool: 5, ash: 60, blast: 3.4, burnUnit: 115, burnBuild: 70,
};
// Survivors have no energy. Whatever asks for some costs them ore instead
export const bill = (f, c) => (f === 's' && c[1] ? [c[0] + c[1], 0] : c);
// Survivors: extra range for whoever shoots out of a bunker
export const BUNKER = { rg: 1 };
// Robots, the mind: pace once every core is gone; what the three directives give; how many machines are linked, and how much faster each of
// them lets the others fire
export const MIND = { lost: .55, speed: 1.2, fire: 1.18, armour: 2, link: 6, pulse: .05 };
// Elites: seconds a drop pod falls, its impact, seconds until a recalled unit is gone, seconds it stays at least, share of health it
// regains per second up there; share of damage that gets through an Aegis
export const ORBIT = { fall: 2, hit: 26, r: 1.5, up: 2.2, stay: 5, heal: .08, ward: .65 };

// Robots: seconds a building kit falls, what it does to enemies under it and how far around; Elites: seconds until the dropship has set the
// house down
export const LANDING = { shot: 1.5, hit: 32, r: 1.2, lower: 5 };
// Elites: seconds a house needs to rise and to set down again, and its speed in the air
export const ALOFT = { up: 2.4, down: 2.4, sp: 1.8 };
// Weight. acc, stop: seconds until full speed and until it stands again; turn: radians per second; turret: aims without turning the hull,
// so many radians per second; glide: drifts on in the old direction. Whoever is not listed starts, stops and turns at once.
export const MASS = {
  s_tank: { acc: 1, stop: .5, turn: 2.6, turret: 4 }, s_catch: { acc: .35, stop: .25, turn: 6 }, s_beast: { acc: .5, stop: .3, turn: 5 }, s_fort: { acc: 2.2, stop: .9, turn: 1.2 },
  s_ship: { acc: 2, stop: 1.5, turn: 1.1, glide: 1 }, m_lotus: { acc: .3, stop: .2, turn: 8 }, m_col: { acc: 1.2, stop: .7, turn: 2 },
  m_drake: { acc: 1.2, stop: 1, turn: 1.7, glide: 1 },
  m_vat: { acc: .8, stop: .4, turn: 2.6 }, m_deep: { acc: .6, stop: .3, turn: 4 }, r_thresh: { acc: .5, stop: .25, turn: 3.6 },
  r_harb: { acc: 1.4, stop: .6, turn: 1.3 }, r_tetra: { acc: .7, stop: .3, turn: 3 }, e_exo: { acc: .4, stop: .25, turn: 5 }, e_inq: { acc: .4, stop: .25, turn: 6 }, e_inq_jet: { acc: .9, stop: .9, turn: 3.2, glide: 1 }, r_bomb: { acc: .7, stop: .6, turn: 3.4, glide: 1 },
  r_titan: { acc: 1, stop: .5, turn: 1.9 }, e_tank: { acc: .8, stop: .8, turn: 3, turret: 4.5, glide: 1 },
  e_frig: { acc: 1.4, stop: 1.1, turn: 1.8, glide: 1 }, e_dread: { acc: 2.4, stop: 1.8, turn: .9, glide: 1 },
};
// Who shoots at whom when nobody gave an order: fire is spread, only an attack order puts all guns on one target. ahead: seconds of fire
// that are counted, free: share of its health that others may already be taking before a target gets unattractive, each: how fast that
// grows, most, dead: how much farther away somebody may stand and still be preferred to a target with many attackers, or to one that
// will die of the shots already in the air; keep: head start of the target one already has, hot: the same for beams that heat up
export const SPREAD = { ahead: 2.5, free: .5, each: 4, most: 4, dead: 9, keep: .6, hot: .5 };
// High ground: difference in height that counts, extra range for shots down, share of the damage that shots up do. Shells and globs come
// down from above and do not care
export const HIGH = { step: 1.2, rg: 1.5, up: .75, lob: ['shell', 'glob', 'resin', 'missile', 'coconut', 'bird'] };
// Outposts: how close soldiers have to stand, seconds to take one, seconds to throw out whoever holds it
export const POST = { r: 3.4, take: 8, lose: 5 };
// hidden things (traps, cloaked units): cells from which units and towers notice them, ticks a shot gives them away, most traps per player
export const HIDE = { near: 2.4, tower: 5, shot: 30, traps: 24 };

// Tiers of a main building: price, seconds, extra health, the house each step needs, and seconds until its favour is ready for the first
// time.
// What opens on which tier is listed in STEP, further down.
export const ROMAN = ['', 'I', 'II', 'III'];
export const TIER = {
  cost: [null, null, [200, 50], [300, 150]], t: [0, 0, 45, 65], hp: [0, 0, 400, 900], first: 20,
  req: { s: [0, 0, 's_bar', 's_tech'], m: [0, 0, 'm_pit', 'm_den'], r: [0, 0, 'r_line', 'r_tech'], e: [0, 0, 'e_bar', 'e_tech'], },
  look: {
    s: ['', 'A fence, a stove and a flag', 'Second floor, winches, a proper smithy', 'The great gun Old Thunder on the roof'],
    m: ['', 'A bud, and the trees that hold it', 'Cherry trees have grown around it', 'It is in full bloom, and it is awake'],
    r: ['', 'One core, thinking', 'Second ring, twice the thoughts', 'Third ring. It has stopped asking'],
    e: ['', 'A ship that has landed', 'Wings unfolded, the hangar open', 'Full power, and a line to the fleet'],
  },
};

export const FACTIONS = {
  s: {
    id: 's', name: 'The Survivors', color: 0xe8862e, glow: 0xff8a2a,
    motto: 'Nothing is thrown away.',
    style: 'What is left of mankind. People in coats and work boots who use whatever they find: robot parts, mutant bones, '
      + 'planks, a garden gate. What still walks gets a leash, what still drives gets a driver.',
    traits: [
      'Traps and towers anywhere on the map, on slopes and overgrown ground too',
      'Salvage: strip wrecks for ore, or get them running again', 'Tamers ride cyborg wolves and tame weakened mutants for good',
      'Bunkers: four people inside, and everybody shoots farther',
      'Siege mode: a gun that reaches 12 cells and hits at once', 'Workers repair machines and buildings',
      'Super unit: Old Bertha, a tank with everybody\'s guns on it, put together under two cranes',
    ],
    worker: 's_worker', hq: 's_hq', supply: 's_sup', second: '',
  },
  m: {
    id: 'm', name: 'The Mutants', color: 0x9fd63a, glow: 0xa8ff3a,
    motto: 'What you took, we take back.',
    style: 'Rats, toads, stags, a man who used to be a miner: everything that drank the poison and did not die of it. They sprout '
      + 'wherever the ground is overgrown. More land means more of them.',
    traits: [
      'Thirteen creatures, each with its own way to kill', 'Pods sprout anywhere on overgrown ground',
      'Whoever eats the dead grows larger and stronger', 'Energy from leaves that store the light of the sun', 'Overgrowth: run faster, heal, and swallow foreign buildings',
      'Super unit: the Dragon of Life and Death. It is born in the Tree of Life, and its breath burns the one and heals the other',
    ],
    worker: 'm_worker', hq: 'm_hq', supply: 'm_sup', second: 'energy',
  },
  r: {
    id: 'r', name: 'The Robots', color: 0xd42a1c, glow: 0xff4a36,
    motto: 'Input required.',
    style: 'One mind, ten thousand bodies. CUSTODIAN thinks, the machines are its hands. It begins with a swarm of cheap ones, '
      + 'and once the current flows it builds the few that nobody can stop.',
    traits: [
      'Buildings are fired down from orbit and hurt whoever stands there', 'Energy from small fusion reactors: everything that moves draws on it',
      'One mind: the core gives directives to every machine at once. Without a core they stagger',
      'Swarm first: Mites by the dozen, and linked machines fire faster', 'Harbingers throw missiles farther than anybody can shoot, at whatever stands still',
      'Threshers devour plants and the dead, and leave burnt ground',
      'Late and expensive: the Sunfall Silo fires an atomic bomb anywhere on the map',
      'Super unit: the Titan, a battle machine as tall as a house, assembled part by part',
    ],
    worker: 'r_worker', hq: 'r_hq', supply: 'r_pow', second: 'energy',
  },
  e: {
    id: 'e', name: 'The Elites', color: 0x5fb4f0, glow: 0x9fdcff,
    motto: 'We left nothing behind. Only people.',
    style: 'They paid for the machine, lost control of it and left in their own ships. Now they are back in orbit, still without '
      + 'a home. Few soldiers, but bred for war, with the best weapons from before it, and a fleet overhead.',
    traits: [
      'Cruisers deliver every building in one piece', 'Genetically optimised soldiers land in drop pods wherever you can see',
      'Recall: wounded units return to orbit, heal and land again', 'Orbital lance: the fleet fires from space', 'Energy from sun and wind', 'Laser towers that stand together join their beams',
      'Spectres: cloaked agents who mark targets for the fleet', 'Inquisitors: fighting machines that turn into aircraft and back', 'Super unit: the Battle Cruiser, flagship of the fleet, built in mid-air',
    ],
    worker: 'e_worker', hq: 'e_hq', supply: 'e_sup', second: 'energy',
  },
};

export const UNITS = {
  // ---- Survivors ----
  s_worker: {
    n: 'Scavenger', foot: 1, hp: 50, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'bio'], from: 's_hq', worker: 1,
    w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }],
    d: 'Builds, mines and repairs. Strips wrecks for ore, or gets them running again.',
  },
  s_gun: {
    n: 'Riveter', foot: 1, hp: 185, sp: 2.7, r: .4, si: 9, cost: [70, 0], sup: 1.5, t: 14, tags: ['light', 'bio'], from: 's_bar',
    w: [{ dmg: 6, rg: 5, cd: .7, vs: 'ga', bonus: { mech: 3 }, fx: 'mg' }], ab: ['stim'],
    d: 'A coat, a plate tied on, and a heavy machine gun that eats rivets. Hits ground and air.',
  },
  s_burn: {
    n: 'Boilerbreaker', foot: 1, hp: 375, ar: 2, sp: 2.5, r: .6, si: 8, cost: [175, 0], sup: 3, t: 20, tags: ['armored', 'bio'], from: 's_bar',
    w: [{ dmg: 5, rg: 2.6, cd: .6, vs: 'g', spl: 1.1, bonus: { light: 5 }, fire: { dps: 5, t: 3 }, fx: 'flame' }], ab: ['vent'],
    d: 'Two gas bottles, a welding apron and robot braces for the weight. What he has set on fire goes on burning.',
  },
  s_catch: {
    n: 'Tamer', hp: 410, ar: 1, sp: 3.5, r: .8, si: 10, cost: [175, 0], sup: 4, t: 26, tags: ['light', 'bio'], from: 's_bar', nose: 5,
    w: [{ dmg: 13, rg: 4.6, cd: 1.3, vs: 'ga', cone: .36, fx: 'scatter' }],
    guns: [{ dmg: 16, rg: .9, cd: .9, vs: 'g', arc: 1.1, fx: 'bite', at: [1.15, 1.02, 0] }], ab: ['net'],
    d: 'Rides a wolf that is half machine. The pump-action shotgun hits everybody in front of it, the closer the harder, and the wolf bites '
      + 'whoever comes near. It smells traps and cloaked units five cells away. The net tames weakened mutants.',
  },
  s_walk: {
    n: 'Stilt Hunter', hp: 460, ar: 1, sp: 3.1, r: .7, si: 10, cost: [220, 0], sup: 3.5, t: 23, tags: ['armored', 'mech'], from: 's_fac',
    w: [{ dmg: 20, rg: 6.5, cd: 1.4, vs: 'ga', bonus: { armored: 12 }, slow: 1, fx: 'harpoon', v: 20 }], ab: ['snare'],
    d: 'A rider in a saddle on two Tripod legs, with a harpoon made of tusk. Against armour and aircraft. Whoever has it in him drags the rope.',
  },
  s_beast: {
    n: 'Warbeast', hp: 645, ar: 1, sp: 2.6, r: .88, si: 9, cost: [350, 0], sup: 6, t: 35, tags: ['armored', 'bio'], from: 's_fac',
    w: [{ dmg: 14, n: 3, rg: 7, cd: 2.1, vs: 'ga', spl: 1, fx: 'rocket', v: 15 }], ab: ['hurl'],
    d: 'A tamed bear with a robot arm and a missile battery on its back.',
  },
  s_tank: {
    n: 'Thunder Roller', hp: 535, ar: 2, sp: 2.3, r: 1, si: 10, cost: [385, 0], sup: 5, t: 32, tags: ['armored', 'mech'], from: 's_fac',
    w: [{ dmg: 18, rg: 6.5, cd: 1.1, vs: 'g', bonus: { armored: 9 }, fx: 'cannon', v: 24 }],
    siege: { dmg: 60, rg: 12, min: 2, cd: 2.9, vs: 'g', spl: 2.1, bonus: { armored: 30 }, fx: 'shell' }, ab: ['siege'],
    d: 'Siege tank: hull of a Thresher, plates of a Tetrapod. Twin guns on the move; in siege mode one huge gun with a range of 12 that strikes at once.',
  },
  s_ship: {
    n: 'Iron Cloud', hp: 1140, ar: 3, sp: 1.9, r: 1.4, si: 11, cost: [665, 0], sup: 8, t: 60, tags: ['armored', 'mech', 'massive'],
    from: 's_air', air: 1, w: [{ dmg: 9, rg: 6, cd: .28, vs: 'ga', bonus: { mech: 2 }, fx: 'broadside' }], ab: ['bombs'],
    d: 'A balloon of old leather over the hull of a Pallbearer. It turns its side to the enemy for a broadside, and it drops bombs.',
  },
  s_fort: {
    n: 'Old Bertha', hp: 2200, ar: 3, sp: 1.4, r: 2.5, si: 12, cost: [1420, 0], sup: 16, t: 110, only: 1,
    tags: ['armored', 'mech', 'massive'], from: 's_yard',
    w: [{ dmg: 95, rg: 12, cd: 4.1, vs: 'ga', bonus: { armored: 40 }, line: .6, fx: 'rail' }],
    guns: [
      ...[-.92, .9].map((z, i) => ({
        dmg: 9, rg: 7.5, cd: 1.1 + i * .1, vs: 'g', bonus: { armored: 7 }, fx: 'cannon', v: 24, at: [2.1, 1.66, z],
      })),
      // side guns
      ...[[1, 2.43, .62], [-.54, 2.43, -.4], [2.25, 1.58, -.5], [2.25, 1.58, .5]].map((at, i) => ({
        dmg: 4, rg: 6.5, cd: .5 + i * .04, vs: 'ga', bonus: { mech: 3 }, fx: 'mg', at,
      })),
      // machine guns
      { dmg: 17, rg: 8, cd: 2, vs: 'ga', bonus: { armored: 13 }, fx: 'harpoon', v: 20, at: [1.65, 2.47, -.52] },
      ...[-1.6, 1.6].map((z, i) => ({
        dmg: 90, rg: 11, cd: 12 + i * 1.5, vs: 'g', spl: 2.5, push: 1.6, bonus: { building: 60 }, fx: 'torpedo', v: 9, arc: 1.2, at: [1.0, 2.05, z],
      })),
      // the two great rockets
      ...[-1.3, 1.3].map((z, i) => ({
        dmg: 13, rg: 7, cd: 2.6 + i * .3, vs: 'g', spl: 1.5, bonus: { light: 5 }, fx: 'glob', v: 13, at: [-1.25, 1.68, z],
      })),
      // squeezed toads
      ...[-1.02, 1.02].map((z, i) => ({
        dmg: 4, rg: 2.8, cd: .6 + i * .05, vs: 'g', spl: 1.1, bonus: { light: 3 }, fire: { dps: 4, t: 3 }, arc: 1.7, fx: 'flame', at: [2.75, 1.22, z],
      })),
      // flamethrowers
      { dmg: 5, rg: 7.5, cd: .7, vs: 'ga', fx: 'beam', at: [-.75, 2.84, .42] },
    ],
    ab: ['allguns'],
    d: 'Super unit, only one at a time. A tank as large as a house: a railgun from a fallen warship in the bow, a great rocket on '
      + 'each side, side guns, machine guns, harpoon, flamethrowers, a stolen heat ray, and two toads that spit when somebody turns the wheel.',
  },
  // ---- Mutants: body is the page in the growth menu, gene what makes the creature special. Each one used to be a different animal, or a
  // human ----
  m_worker: {
    n: 'Digger Mole', hp: 40, sp: 3, r: .48, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'bio'], from: 'm_hq', worker: 1,
    w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Digs for ore, and turns itself into buildings.',
  },
  m_claw: {
    n: 'Gnaw Rat', body: 'Small', gene: 'Teeth', hp: 96, sp: 4.1, r: .42, si: 8, cost: [70, 0], sup: .75, pair: 2, t: 19,
    tags: ['light', 'bio'], from: 'm_hq', req: 'm_pit', w: [{ dmg: 5, rg: .3, cd: .52, vs: 'g', fx: 'claw' }], ab: ['leap'],
    d: 'Two rats from one pod. Fast, cheap, hungry.',
  },
  m_acid: {
    n: 'Bile Toad', body: 'Small', gene: 'Acid', hp: 210, sp: 3.2, r: .62, si: 9, cost: [105, 35], sup: 2, t: 25, tags: ['light', 'bio'],
    from: 'm_hq', req: 'm_aci', w: [{ dmg: 11, rg: 5.2, cd: 1.15, vs: 'ga', rust: 1, fx: 'acid', v: 16 }], ab: ['pool'],
    d: 'Hops into range and spits acid at ground and air targets. Every hit eats a point of armour, up to three.',
  },
  m_burst: {
    n: 'Bloated Man', body: 'Small', gene: 'Gas', hp: 95, sp: 3.7, r: .45, si: 8, cost: [50, 35], sup: .75, t: 18, tags: ['bio'],
    from: 'm_hq', req: 'm_aci',
    w: [{ dmg: 38, rg: .4, cd: 1, vs: 'g', spl: 2.1, bonus: { light: 13, building: 50 }, fx: 'burst', suicide: 1 }], ab: ['detonate'],
    d: 'Once a man, now full of gas. Bursts on his target. Devastating against groups.',
  },
  m_brute: {
    n: 'Hewer', body: 'Large', gene: 'Four arms', hp: 625, ar: 1, sp: 3, r: .75, si: 8, cost: [210, 35], sup: 4, t: 32,
    tags: ['armored', 'bio'], from: 'm_hq', req: 'm_den', w: [{ dmg: 20, rg: .5, cd: 1.05, vs: 'g', spl: .9, push: 1.6, fx: 'smash' }],
    ab: ['hurl'], d: 'A miner with four arms and his old pickaxe. Every blow throws the victim back.',
  },
  m_lotus: {
    n: 'Lotus Fury', body: 'Large', gene: 'Six arms', hp: 690, ar: 3, sp: 3.1, r: .75, si: 10, cost: [210, 105], sup: 5.5, t: 40,
    tags: ['armored', 'bio'], from: 'm_hq', req: ['m_den', 'm_bone'],
    w: [{ dmg: 11, rg: .8, cd: .5, vs: 'g', spl: .9, fx: 'claw' }], guns: [{ dmg: 20, rg: 6.5, cd: 3, vs: 'ga', spl: .7, fx: 'disc', v: 14 }], ab: ['dance'],
    d: 'A warrior with six arms. Two swords and a mace for whoever stands in front of her, and a discus that comes back, also for whoever flies. '
      + 'In her dance nobody gets near her.',
  },
  m_spore: {
    n: 'Spore Stag', body: 'Large', gene: 'Spores', hp: 410, sp: 2.6, r: .75, si: 10, cost: [140, 175], sup: 4, t: 42, tags: ['bio'],
    from: 'm_hq', req: ['m_den', 'm_aci'], w: [{ dmg: 9, rg: 5, cd: 1.4, vs: 'ga', fx: 'bees', v: 14 }], ab: ['spores', 'brood'],
    d: 'Mushrooms and a nest of hornets in its antlers. Sends out the hornets, spreads spore clouds, and drops leeches.',
  },
  m_wasp: {
    n: 'Dread Hornet', body: 'Flying', gene: 'Sting', hp: 280, sp: 4.7, r: .72, si: 10, cost: [140, 105], sup: 3, t: 32, tags: ['light', 'bio'],
    from: 'm_hq', req: 'm_nest', air: 1, w: [{ dmg: 13, rg: 3.6, cd: .9, vs: 'ga', rust: 1, fx: 'sting', v: 20 }],
    d: 'As long as a man, and made for raids. It bends its tail forward and shoots the sting; the poison eats a point of armour, up to three.',
  },
  m_veil: {
    n: 'Veil Moth', body: 'Flying', gene: 'Dust', hp: 295, sp: 3.4, r: .75, si: 11, cost: [140, 140], sup: 3, t: 35,
    tags: ['light', 'bio'],
    from: 'm_hq', req: 'm_nest', air: 1, w: [{ dmg: 4, rg: 5.5, cd: 1.6, vs: 'g', spl: 1.8, blind: 3, fx: 'dust', v: 14 }],
    d: 'Its dust eats the light. Whoever stands in it shoots only half as far.',
  },
  m_vat: {
    n: 'Vat Tortoise', body: 'Giant', gene: 'Boiling sap', hp: 910, ar: 2, sp: 2.2, r: 1.15, si: 10, cost: [315, 280], sup: 8, t: 65,
    tags: ['armored', 'bio', 'massive'], from: 'm_hq', req: ['m_bone', 'm_aci'],
    w: [{ dmg: 30, rg: 9, cd: 2.4, vs: 'g', spl: 1.7, bonus: { armored: 14, building: 25 }, pool: { r: 1.3, dps: 9, t: 3 }, fx: 'resin', v: 13 }],
    ab: ['pool'], d: 'Carries a pot of boiling sap on its back and throws it over the front line. A hot puddle stays where it lands.',
  },
  m_deep: {
    n: 'Deep One', body: 'Pool', gene: 'Telepathy', hp: 640, ar: 1, sp: 2.5, r: 1.05, si: 12, cost: [210, 280], sup: 6, t: 48,
    tags: ['bio'], from: 'm_womb', w: [{ dmg: 17, rg: 7, cd: 1.5, vs: 'ga', fx: 'mind' }], ab: ['dominate', 'scream'],
    d: 'Spellcaster. It came up through the deepest shaft and whispers: it takes a will away, or freezes everybody who can hear.',
  },
  m_col: {
    n: 'World Mammoth', body: 'Giant', gene: 'Forest', hp: 1550, ar: 4, sp: 2.1, r: 1.65, si: 10, cost: [490, 385], sup: 11, t: 85,
    tags: ['armored', 'bio', 'massive'], from: 'm_hq', req: ['m_bone', 'm_nest'],
    w: [{ dmg: 36, rg: .9, cd: 1.35, vs: 'g', spl: 1.9, push: 2, fx: 'smash' }],
    guns: [[-.1, 3.8, .55], [.1, 3.7, -.55]].map((at, i) => ({
      dmg: 13, rg: 7.5, cd: 1.25 + i * .1, vs: 'ga', spl: .9, bonus: { mech: 4 }, fx: 'thorn', v: 17, at,
    })),
    ab: ['stampede'],
    d: 'The last forest walks on its back. It tosses, sweeps and rams with two tusks and nothing else, and its trees throw thorns at whatever flies.',
  },
  m_drake: {
    n: 'Dragon of Life and Death', gene: 'Life and death', hp: 2700, ar: 3, sp: 2.5, r: 2.9, si: 13, cost: [820, 645], sup: 16, t: 110,
    only: 1, tags: ['armored', 'bio', 'massive'], from: 'm_tree', air: 1,
    w: [{
      dmg: 36, rg: 5, cd: 1.5, vs: 'ga', cone: .4, fire: { dps: 9, t: 3 }, bonus: { building: 12 }, bloom: { heal: 16, lawn: 1.8, last: 14 }, fx: 'breath',
    }],
    guns: [
      ...[.15, -.15].map((z, i) => ({ dmg: 15, rg: 7.5, cd: 1.15 + i * .1, vs: 'ga', spl: .7, fx: 'coconut', v: 13, at: [.12, 1.35, z] })),
      // the birds: they fly out, peck, and come back
      ...[.9, -.9].map((z, i) => ({ dmg: 9, rg: 8, cd: 1.7 + i * .15, vs: 'ga', fx: 'bird', v: 11, at: [-.2, 2, z] })),
    ],
    ab: ['dragonfire'],
    d: 'Super unit, only one at a time. One half of it is in leaf, the other has burnt down. Its breath burns every enemy in front of it, heals your own '
      + 'creatures in the same flames, and where the fire has passed the ground blooms. The monkeys on its back throw coconuts, and the birds around it dive at whoever comes close.',
  },
  m_brood: {
    n: 'Leech', hp: 65, sp: 4, r: .3, si: 6, cost: [0, 0], sup: 0, t: 1, tags: ['light', 'bio'],
    w: [{ dmg: 5, rg: .3, cd: .6, vs: 'g', drink: .6, fx: 'claw' }], life: 16, d: 'Lives only briefly, and heals itself with what it drinks.',
  },
  // ---- Robots ----
  r_worker: {
    n: 'Drudge', hp: 45, ar: 1, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'mech'], from: 'r_hq', worker: 1,
    w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }],
    d: 'Claws on tracks. Hauls ore, and marks the spots at which the foundry in orbit fires its building kits.',
  },
  r_thresh: {
    n: 'Thresher', hp: 520, ar: 2, sp: 2.3, r: .95, si: 8, cost: [175, 0], sup: 3, t: 30, tags: ['armored', 'mech'], from: 'r_hq', eat: 1,
    w: [{ dmg: 8, rg: .4, cd: .45, vs: 'g', spl: .8, bonus: { light: 3 }, fx: 'saw' }], ab: ['scorch'],
    d: 'Harvester. Devours plants and the dead on its own and turns them into energy.',
  },
  r_mite: {
    n: 'Mite', hp: 80, sp: 4.2, r: .36, si: 7, cost: [90, 0], sup: .75, pair: 4, t: 19, tags: ['light', 'mech'], from: 'r_line', rank: 1,
    w: [{ dmg: 4, rg: .4, cd: .5, vs: 'g', fx: 'claw' }], ab: ['swarm'],
    d: 'Four from one mould. Alone it is scrap, linked with others it is a flood.',
  },
  r_auto: {
    n: 'Automaton', hp: 245, ar: 1, sp: 2.4, r: .45, si: 9, cost: [105, 0], sup: 2, t: 24, tags: ['light', 'mech'], from: 'r_line',
    rank: 1,
    w: [{ dmg: 9.5, rg: 5, cd: .95, vs: 'ga', fx: 'laser' }], ab: ['brace'],
    d: 'Steel skeleton with a laser rifle. Fires faster the more machines it is linked with.',
  },
  r_weld: {
    n: 'Welder', hp: 170, ar: 1, sp: 3.2, r: .5, si: 9, cost: [105, 55], sup: 2, t: 28, tags: ['light', 'mech'], from: 'r_line',
    air: 1, heal: { rate: 18, rg: 4.5 }, d: 'Flying repair drone. Keeps the line standing.',
  },
  r_tri: {
    n: 'Tripod', hp: 390, ar: 1, sp: 2.7, r: .78, si: 10, cost: [190, 130], sup: 3.5, t: 34, tags: ['armored', 'mech'], from: 'r_heavy',
    w: [{ dmg: 10, rg: 6.8, cd: .5, vs: 'ga', bonus: { armored: 3 }, heat: .22, fx: 'beam' }], ab: ['sear'],
    d: 'Walks on three legs. Its beam burns hotter the longer it stays on one target.',
  },
  r_harb: {
    n: 'Harbinger', hp: 460, ar: 1, sp: 1.9, r: 1.2, si: 9, cost: [330, 260], sup: 7, t: 60, tags: ['armored', 'mech'], from: 'r_heavy', boom: 1,
    w: [{ dmg: 125, rg: 16, min: 5, cd: 8.5, vs: 'g', spl: 2.5, bonus: { building: 210 }, charge: 1.6, en: 8, fx: 'missile', v: 6 }],
    d: 'A launch ramp on tracks. It stands on its feet, lifts one great missile and sends it 16 cells far. The missile flies to where the target '
      + 'was: houses and towers cannot get out of the way, everybody else can. Blind within 5 cells, and every launch costs 8 energy.',
  },
  r_bomb: {
    n: 'Pallbearer', hp: 500, ar: 2, sp: 3.3, r: 1.05, si: 10, cost: [245, 240], sup: 4.5, t: 48, tags: ['armored', 'mech'],
    from: 'r_dock',
    air: 1, w: [{
      dmg: 12, n: 2, rg: 4.5, cd: 2, vs: 'g', spl: 1.2, bonus: { building: 10 }, bomb: { n: 3, dmg: 5, spl: 1, v: 5, vs: 'g', cd: 1, rg: 1, fx: 'bomblet' },
      fx: 'rocket', v: 15,
    }],
    ab: ['barrage'],
    d: 'Hunter drone: four fans, a cluster of cameras and a belly full of cluster missiles. Nobody sits in it. Defenceless against '
      + 'aircraft, merciless to everything below.',
  },
  r_tetra: {
    n: 'Tetrapod', hp: 800, ar: 2, sp: 2.2, r: 1.25, si: 10, cost: [265, 190], sup: 5.5, t: 46, tags: ['armored', 'mech'], from: 'r_heavy',
    w: [{ dmg: 12, rg: 8, cd: .2, vs: 'g', spl: .85, sweep: 4, trail: 4, fire: { dps: 8, t: 2 }, fx: 'sweep' }], ab: ['sear'],
    d: 'The Tripod, calculated again: larger, one leg more, and a laser that never goes out. Its spot crawls across the ground after its '
      + 'victims, and the ground burns behind it. It cannot look up.',
  },
  r_titan: {
    n: 'Titan', hp: 2600, ar: 4, sp: 1.7, r: 2.05, si: 13, cost: [875, 600], sup: 16, t: 110, only: 1,
    tags: ['armored', 'mech', 'massive'],
    from: 'r_forge', boom: 1, w: [{ dmg: 8.5, rg: 9, cd: .22, vs: 'ga', spin: .4, fx: 'pulse' }],
    guns: [
      { dmg: 26, rg: 1.7, cd: .4, vs: 'g', spl: 1.2, bonus: { armored: 10 }, arc: 1.7, fx: 'saw', at: [2.3, 2.3, -1.56] },
      ...[-.98, .98].map((z, i) => ({ dmg: 9, n: 4, rg: 10, cd: 2.4 + i * .3, vs: 'ga', spl: 1.1, arc: 1.3, fx: 'rocket', v: 16, at: [.36, 4.05, z] })),
      ...[-.58, .58].map((z, i) => ({ dmg: 8, rg: 7, cd: .85 + i * .1, vs: 'ga', fire: { dps: 3, t: 2 }, arc: 1.2, fx: 'laser', at: [1.32, 2.67, z] })),
    ],
    ab: ['barrage', 'allguns'],
    d: 'Super unit, only one at a time. A battle machine as tall as a house: a chainsaw for everybody who comes too close on one arm, a laser gatling on the other, '
      + 'lasers in the chest and missile racks on the shoulders. The only body the mind has ever wanted for itself.',
  },
  // ---- Elites ----
  e_worker: {
    n: 'Engineer', hp: 50, sp: 3.2, r: .4, si: 8, cost: [50, 0], sup: 1, t: 12, tags: ['light', 'bio'], from: 'e_hq', worker: 1,
    w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Mines, and marks the place where a dropship is to set down a house.',
  },
  e_guard: {
    n: 'Vanguard', hp: 260, ar: 1, sp: 2.8, r: .5, si: 10, cost: [140, 0], sup: 3, t: 22, tags: ['light', 'bio'], from: 'e_bar',
    w: [{ dmg: 14, rg: 5.5, cd: 1, vs: 'ga', spl: .4, bonus: { mech: 5 }, fx: 'plasma', v: 26 }], ab: ['recall'],
    d: 'Bred for war and sealed into powered armour. The plasma rifle hits ground and air, and burns best through metal.',
  },
  e_rail: {
    n: 'Spectre', hp: 180, sp: 2.9, r: .45, si: 12, cost: [140, 105], sup: 3, t: 32, tags: ['light', 'bio'], from: 'e_bar',
    w: [{ dmg: 25, rg: 9, cd: 2.4, vs: 'ga', bonus: { armored: 23 }, line: .4, fx: 'sniper' }], ab: ['cloak', 'snipe', 'strike', 'recall'],
    d: 'Agent in a suit that bends light. Kneels down for every shot, hits from very far, right through whoever stands behind, and marks targets for the fleet.',
  },
  e_aegis: {
    n: 'Aegis', hp: 365, ar: 1, sp: 2.8, r: .6, si: 9, cost: [105, 140], sup: 3, t: 35, tags: ['light', 'bio'], from: 'e_bar',
    aura: 3.6, w: [{ dmg: 10, rg: 4.5, cd: 1.1, vs: 'ga', chain: 2, fx: 'arc' }], ab: ['recall'],
    d: 'The strongest of the line carries a dome projector. Friends inside take a third less damage. The lightning of his coil jumps on twice.',
  },
  e_exo: {
    n: 'Paladin', hp: 780, ar: 4, sp: 2.9, r: .85, si: 10, cost: [230, 150], sup: 6, t: 42, tags: ['armored', 'mech'], from: 'e_fac', block: .5,
    w: [{ dmg: 44, rg: .9, cd: 1.1, vs: 'g', spl: 1.1, push: .8, bonus: { armored: 14 }, fx: 'blade' }], ab: ['leap', 'recall'],
    d: 'An exosuit, twice as tall as the soldier inside, with a blade of light and a tower shield. The shield takes half of every hit that '
      + 'comes from the front, the blade goes through armour, and jets carry it into the enemy line. It cannot reach anything that flies.',
  },
  e_inq: {
    n: 'Inquisitor', hp: 640, ar: 2, sp: 3.3, r: .95, si: 11, cost: [270, 210], sup: 7, t: 52, tags: ['armored', 'mech'], from: 'e_fac', kit: 5,
    w: [{ dmg: 21, rg: .8, cd: .55, vs: 'g', bonus: { armored: 5 }, combo: { n: 4, mul: 2.4, push: 1.8 }, fx: 'fist' }], ab: ['morph', 'recall'],
    // in the air: a fighter with machine guns and missiles
    jet: {
      ar: 1, sp: 5, air: 1, w: [{ dmg: 10, rg: 5.5, cd: .4, vs: 'ga', fx: 'mg' }], guns: [{ dmg: 15, n: 4, rg: 7.5, cd: 5.5, vs: 'ga', spl: .9, fx: 'rocket', v: 13 }],
      d: 'The Inquisitor as an aircraft. Two machine guns, and four missiles that look for a target of their own.',
    },
    d: 'A fighting machine that comes down in six pieces and puts itself together. On the ground it boxes, and every fourth blow is a kick that '
      + 'throws the victim back. In the air it is a fighter with machine guns and missiles.',
  },
  e_tank: {
    n: 'Lancer', hp: 630, ar: 2, sp: 3.2, r: 1, si: 10, cost: [245, 140], sup: 6, t: 42, tags: ['armored', 'mech'], from: 'e_fac',
    w: [{ dmg: 32, rg: 7, cd: 1.7, vs: 'g', spl: 1.5, bonus: { armored: 6, light: 14 }, fx: 'plasma', v: 20 }], ab: ['unite', 'recall'],
    d: 'Hover tank with a plasma cannon. Glides, and never leaves a track. Several of them can join their beams into one.',
  },
  e_wing: {
    n: 'Interceptor', hp: 285, sp: 5, r: .8, si: 11, cost: [175, 105], sup: 3, t: 32, tags: ['light', 'mech'], from: 'e_port', air: 1,
    w: [{ dmg: 9, rg: 4.5, cd: .55, vs: 'ga', bonus: { massive: 4 }, fx: 'plasma', v: 30 }], ab: ['recall'],
    d: 'Fast fighter against everything that flies or runs away.',
  },
  e_frig: {
    n: 'Frigate', hp: 900, ar: 2, sp: 2.6, r: 1.3, si: 11, cost: [315, 210], sup: 7, t: 60, tags: ['armored', 'mech'], from: 'e_port',
    air: 1, w: [{ dmg: 22, rg: 6.5, cd: 1, vs: 'ga', fx: 'ebeam' }], ab: ['ion'],
    d: 'Star ship with beam cannons. Its ion pulse switches machines off.',
  },
  e_dread: {
    n: 'Battle Cruiser', hp: 2290, ar: 4, sp: 1.5, r: 2.6, si: 14, cost: [820, 645], sup: 16, t: 110, only: 1,
    tags: ['armored', 'mech', 'massive'], from: 'e_dock', air: 1,
    w: [{ dmg: 16, rg: 8.5, cd: .75, vs: 'ga', fx: 'ebeam' }],
    guns: [
      { dmg: 13, rg: 7.5, cd: 1.91, vs: 'ga', fx: 'ebeam', at: [1.94, 1.99, -.41] },
      { dmg: 13, rg: 7.5, cd: 2.03, vs: 'ga', fx: 'ebeam', at: [1.94, 1.99, .41] },
      { dmg: 13, rg: 7.5, cd: 2.16, vs: 'ga', fx: 'ebeam', at: [.76, 2.17, -.7] },
      { dmg: 13, rg: 7.5, cd: 1.97, vs: 'ga', fx: 'ebeam', at: [.76, 2.17, .7] },
      { dmg: 13, rg: 7.5, cd: 2.1, vs: 'ga', fx: 'ebeam', at: [-.35, 2.23, -.86] },
      { dmg: 13, rg: 7.5, cd: 2.22, vs: 'ga', fx: 'ebeam', at: [-.35, 2.23, .86] },
      { dmg: 13, rg: 7.5, cd: 2.03, vs: 'ga', fx: 'ebeam', at: [-1.9, 2.15, -2.36] },
      { dmg: 13, rg: 7.5, cd: 2.16, vs: 'ga', fx: 'ebeam', at: [-1.9, 2.15, 2.36] },
      { dmg: 13, rg: 7.5, cd: 1.91, vs: 'ga', fx: 'ebeam', at: [-.82, .49, -.94] },
      { dmg: 13, rg: 7.5, cd: 2.22, vs: 'ga', fx: 'ebeam', at: [-.82, .49, .94] },
    ],
    ab: ['dawn', 'ion', 'jump'],
    d: 'Super unit, only one at a time. Flagship of the fleet: a dozen small lasers that find their own targets, and one great gun in the '
      + 'bow that has to gather light first. When it gets too hot it jumps.',
  },
};

export const BUILDINGS = {
  s_hq: {
    n: 'Last Bastion', hp: 1500, ar: 1, size: 4, cost: [400, 0], t: 70, sup: 15, si: 11, hq: 1, d: 'Main building. Takes in Scavengers.',
  },
  s_sup: { n: 'Shelter', hp: 420, ar: 1, size: 2, cost: [100, 0], t: 20, sup: 8, si: 8, d: '+8 supply. Bunks, soup and a stove.' },
  s_bar: {
    n: 'Muster Hall', hp: 900, ar: 1, size: 3, cost: [125, 0], t: 34, si: 9, req: 's_sup',
    d: 'Trains Riveters, Boilerbreakers and Tamers.',
  },
  s_tech: {
    n: 'Tinker Shop', hp: 700, ar: 1, size: 3, cost: [175, 0], t: 30, si: 8, req: 's_bar', up: 1,
    d: 'Upgrades, and research: here people work out the abilities of all Survivors. Has to stand before the Bastion can reach tier III.',
  },
  s_fac: {
    n: 'Scrapyard', hp: 1100, ar: 1, size: 3, cost: [225, 0], t: 36, si: 9, req: 's_bar',
    d: 'Turns captured machines into tanks and walkers.',
  },
  s_air: {
    n: 'Balloon Yard', hp: 1100, ar: 1, size: 4, cost: [300, 0], t: 48, si: 9, req: 's_fac', d: 'Stitches the Iron Cloud together.',
  },
  s_yard: {
    n: 'Bertha\'s Cradle', hp: 1400, ar: 1, size: 5, cost: [400, 0], t: 50, si: 9, only: 1, cradle: 1,
    d: 'Two cranes, a pit, and everybody who can hold a spanner. Old Bertha is put together here, piece by piece.',
  },
  s_tur: {
    n: 'Rivet Tower', hp: 320, ar: 1, size: 2, cost: [80, 0], t: 16, steep: 1, si: 10, req: 's_bar',
    w: [{ dmg: 20, rg: 7, cd: .8, vs: 'ga', fx: 'mg' }],
    d: 'A twin machine gun against ground and air. Survivors put up towers wherever they can stand.',
  },
  s_bunk: {
    n: 'Bunker', hp: 750, ar: 2, size: 3, cost: [125, 0], t: 26, si: 10, req: 's_bar', hold: 4,
    d: 'Sandbags, railway sleepers and the roof of a tank. Four Scavengers, Riveters or Boilerbreakers find room inside: nobody can hurt them there, and '
      + 'they shoot one cell farther. When it falls, they climb out.',
  },
  s_spit: {
    n: 'Toad Press', hp: 340, ar: 1, size: 2, cost: [150, 0], t: 20, si: 10, steep: 1, req: 's_tech',
    w: [{ dmg: 35, rg: 8, cd: 2.2, vs: 'g', spl: 1.6, bonus: { light: 8 }, fx: 'glob', v: 13 }],
    d: 'A caged Bile Toad under a screw press. Squeeze it, and it spits. Splash damage against ground.',
  },
  s_jaw: {
    n: 'Jaw Trap', hp: 60, size: 1, cost: [20, 0], t: 4, si: 2, steep: 1, req: 's_bar', trap: { r: .75, dmg: 50, hold: 4, again: 14 },
    d: 'Snaps shut on the first ground enemy: 50 damage, and it holds the victim for 4 s. Winds itself up again. Enemies do '
      + 'not see traps until they stand next to them.',
  },
  s_mine: {
    n: 'Scrap Mine', hp: 60, size: 1, cost: [35, 0], t: 5, si: 2, steep: 1, req: 's_bar', trap: { r: .9, dmg: 105, spl: 2.2 },
    d: 'A boiler full of nails. 105 damage around it when an enemy steps on it. Works once.',
  },
  s_jar: {
    n: 'Bile Jar', hp: 60, size: 1, cost: [45, 0], t: 5, si: 2, steep: 1, req: 's_tech',
    trap: { r: .9, dmg: 10, spl: 1.6, cloud: { r: 2.3, dps: 27, t: 7 } },
    d: 'Breaks under the first step and leaves a cloud of acid for 7 s: 27 damage/s, and slow. Works once.',
  },
  m_hq: {
    n: 'Motherheart', hp: 1500, ar: 1, size: 4, cost: [350, 0], t: 70, si: 11, hq: 1, creep: 11, free: 1, make: 'core',
    d: 'Main building. Choose a body, then its mutation. Mutants on overgrown ground heal by themselves, six times faster than elsewhere.',
  },
  m_sup: {
    n: 'Sunleaf', hp: 380, size: 2, cost: [100, 0], t: 20, si: 11, creep: 10, near: 1, make: 'leaf',
    d: 'Broad leaves drink the light of the sun and store it: energy, and room for more of it. Spreads the overgrowth, and with it the room for pods.',
  },
  m_pit: {
    n: 'Rat Burrow', hp: 800, ar: 1, size: 3, cost: [90, 0], t: 34, si: 8, req: 'm_sup', d: 'Unlocks the Gnaw Rat, and teaches it to leap.',
  },
  m_aci: {
    n: 'Pitcher Garden', hp: 700, ar: 1, size: 3, cost: [75, 40], t: 30, si: 8, req: 'm_pit',
    d: 'Unlocks the Bile Toad and the Bloated Man, and everything else that carries acid or spores. Breeds their abilities, too.',
  },
  m_den: {
    n: 'Sleeper\'s Den', hp: 750, ar: 1, size: 3, cost: [90, 30], t: 32, si: 8, req: 'm_pit', up: 1,
    d: 'Unlocks the Hewer and other large creatures. Upgrades, and the Ground Slam.',
  },
  m_nest: { n: 'Roost', hp: 800, ar: 1, size: 3, cost: [110, 75], t: 42, si: 9, req: 'm_aci', d: 'Unlocks hornets and moths.' },
  m_bone: {
    n: 'Bone Arbour', hp: 900, ar: 1, size: 3, cost: [140, 100], t: 48, si: 8, req: 'm_den',
    d: 'Unlocks the Lotus Fury and the giants, and wakes what they can do.',
  },
  m_womb: {
    n: 'Black Pool', hp: 1000, size: 5, cost: [175, 125], t: 40, si: 9, cradle: 1, creep: 4, req: 'm_aci',
    d: 'Nobody knows how deep it is. Deep Ones grow in it, and look up from time to time.',
  },
  m_tree: {
    n: 'Tree of Life', hp: 1500, ar: 1, size: 5, cost: [275, 175], t: 55, si: 10, only: 1, cradle: 1, creep: 6, ab: ['sap', 'wither'],
    d: 'One half of it blooms, the other half is dead, and both are needed. The Dragon of Life and Death hatches between its roots. It heals '
      + 'whoever stands around it, and drinks the life out of any place you can see.',
  },
  m_tur: {
    n: 'Scourge Thorn', hp: 300, ar: 1, size: 2, cost: [90, 0], t: 20, si: 10, req: 'm_pit',
    w: [{ dmg: 25, rg: 7, cd: 1.2, vs: 'ga', rust: 1, fx: 'thorn', v: 18 }], d: 'Defence against ground and air. Its thorns break armour open.',
  },
  m_pod: { n: 'Pod', hp: 110, size: 1, cost: [0, 0], t: 1, si: 3, pod: 1, special: 1, d: 'Something is growing in there.' },
  r_hq: {
    n: 'Central Core', hp: 1700, ar: 1, size: 4, cost: [400, 0], t: 70, si: 11, hq: 1, make: 'core', ab: ['hunt', 'burn', 'endure'],
    d: 'Houses the mind of the swarm. Gives directives to every machine.',
  },
  r_pow: {
    n: 'Fusion Cell', hp: 380, ar: 1, size: 2, cost: [125, 0], t: 22, si: 8, make: 'fusion', boom: 1,
    d: 'A small star behind a ring of magnets. Energy, and room for more of it, anywhere. Explodes when destroyed.',
  },
  r_line: {
    n: 'Assembly Line', hp: 1250, ar: 1, size: 4, cost: [225, 0], t: 46, si: 9, req: 'r_pow', line: 1,
    d: 'Mites, Automatons and Welders. Gets faster the longer it builds the same.',
  },
  r_tech: {
    n: 'Logic Core', hp: 750, ar: 1, size: 3, cost: [125, 50], t: 32, si: 8, req: 'r_line', up: 1,
    d: 'Upgrades, and research: here the mind works out the abilities of its machines. Unlocks the Verdict Spire, and has '
      + 'to stand before the Core can reach tier III.',
  },
  r_heavy: {
    n: 'Heavy Works', hp: 1400, ar: 1, size: 4, cost: [225, 150], t: 48, si: 9, req: 'r_line', line: 1,
    d: 'War machines: Tripods, Tetrapods and Harbingers. They swallow whole stores of energy.',
  },
  r_dock: { n: 'Sky Dock', hp: 1100, ar: 1, size: 3, cost: [150, 125], t: 46, si: 9, req: 'r_heavy', line: 1, d: 'Launches Pallbearers.' },
  r_tur: {
    n: 'Missile Battery', hp: 330, ar: 1, size: 2, tie: 11, cost: [125, 0], t: 24, si: 10, req: 'r_line',
    w: [{ dmg: 16, n: 2, rg: 7.5, cd: 1.3, vs: 'ga', fx: 'rocket', v: 18 }],
    d: 'Defence against ground and air. Has to stand near the other halls, and slows down without power.',
  },
  r_spire: {
    n: 'Verdict Spire', hp: 520, ar: 2, size: 2, tie: 11, cost: [200, 150], t: 38, si: 11, req: 'r_tech',
    w: [{ dmg: 170, rg: 10, cd: 3.2, vs: 'g', bonus: { armored: 50 }, charge: 1.1, en: 12, join: { link: 6, crew: 2, gain: .1 }, fx: 'verdict' }],
    d: 'A steel needle. It hums for a second, and then one beam ends whatever it was looking at. Every shot costs 12 energy. Spires within '
      + '6 cells of each other join their beams. Too slow for a swarm, and it cannot look up.',
  },
  r_forge: {
    n: 'Titan Works', hp: 1500, ar: 2, size: 5, cost: [250, 150], t: 50, si: 9, only: 1, cradle: 1,
    d: 'Four arms and a ring of light. A body for the mind is assembled here, part by part, without a single mistake.',
  },
  r_silo: {
    n: 'Sunfall Silo', hp: 1100, ar: 1, size: 4, cost: [600, 450], t: 90, si: 9, only: 1, req: 'r_dock', boom: 1,
    ab: ['sunfall'],
    d: 'One atomic missile, and a hatch. The first warhead is ready 90 s after the silo stands. Only one silo at a time, and '
      + 'it explodes when destroyed.',
  },
  e_hq: {
    n: 'Landed Flagship', hp: 1600, ar: 2, size: 4, cost: [425, 0], t: 70, si: 12, hq: 1, aloft: 1, make: 'core',
    d: 'Main building. Calls down Engineers. Recalled units land at its rally point.',
  },
  e_sup: {
    n: 'Sunwind Mast', hp: 420, ar: 1, size: 2, cost: [90, 0], t: 18, si: 9, make: 'wind',
    d: 'A rotor for the wind and two wings for the sun. Energy, and room for more of it.',
  },
  e_bar: {
    n: 'Drop Bay', hp: 950, ar: 1, size: 3, cost: [135, 0], t: 40, si: 9, req: 'e_sup', aloft: 1,
    d: 'Calls Vanguards, Spectres and Aegis from orbit. They land at the rally point if you can see it.',
  },
  e_tech: {
    n: 'Uplink', hp: 700, ar: 1, size: 3, cost: [125, 75], t: 34, si: 9, req: 'e_bar', up: 1,
    d: 'Upgrades, the line to the fleet, and the training of every special ability. Has to stand before the Flagship can reach tier III.',
  },
  e_fac: {
    n: 'Grav Hangar', hp: 1100, ar: 1, size: 3, cost: [150, 100], t: 42, si: 9, req: 'e_bar', aloft: 1, d: 'Paladins, Lancers and Inquisitors, straight from the hold.',
  },
  e_port: {
    n: 'Orbital Dock', hp: 1150, ar: 1, size: 4, cost: [175, 150], t: 48, si: 10, req: 'e_bar', aloft: 1, d: 'Guides star ships down from orbit.',
  },
  e_dock: {
    n: 'Star Dock', hp: 1300, ar: 2, size: 5, cost: [250, 150], t: 50, si: 10, only: 1, cradle: 1, aloft: 1,
    d: 'A shipyard between four pylons. The Battle Cruiser takes shape in mid-air, first as light, then as armour.',
  },
  e_tur: {
    n: 'Sentinel', hp: 340, ar: 1, size: 2, tie: 11, cost: [110, 0], t: 22, si: 11, req: 'e_bar',
    w: [{ dmg: 30, rg: 7, cd: 1.1, vs: 'ga', spl: 1, join: { link: 6, crew: 3, gain: .1 }, fx: 'prism' }],
    d: 'Laser tower against ground and air. Towers within 6 cells of each other join their beams: whoever is ready first fires with the light '
      + 'of up to three others. Has to stand near other modules.',
  },
  // Mission-only structures, never buildable
  x_seal: {
    n: 'Turbine Hall Seven', hp: 3000, ar: 2, size: 4, cost: [0, 0], t: 1, si: 11, special: 1, d: 'The last working turbine hall on Varn.',
  },
  x_train: {
    n: 'Armoured Train "Last Ember"', hp: 1800, ar: 2, size: 4, cost: [0, 0], t: 1, si: 9, special: 1,
    d: 'The last train to Varn. It needs time to build up steam.',
  },
  x_ark: {
    n: 'Colony Ship "New Dawn"', hp: 2800, ar: 2, size: 4, cost: [0, 0], t: 1, si: 11, special: 1, d: 'Nine thousand sleepers on board.',
  },
  // Outposts on skirmish maps, see sim/posts.js. gives: ore and energy per second
  x_mast: {
    n: 'Radio Mast', hp: 1, size: 2, cost: [0, 0], t: 1, si: 20, special: 1, inert: 1,
    d: 'Still on the air after all these years. Whoever holds it sees everything within 20 cells, high ground included.',
  },
  x_rig: {
    n: 'Old Derrick', hp: 1, size: 2, cost: [0, 0], t: 1, si: 7, special: 1, inert: 1, gives: [2.5, .8],
    d: 'It never stopped pumping. Brings its holder 2.5 ore and 0.8 energy per second (Survivors: 3.3 ore), without any workers.',
  },
  x_relic: {
    n: 'Memory Bank', hp: 500, size: 2, cost: [0, 0], t: 1, si: 4, special: 1, inert: 1, d: 'A piece of what the machine once knew.',
  },
};

for (const [id, d] of Object.entries(UNITS)) {
  d.id = id;
  d.f = id[0];
  d.kind = 'u';
  d.ar ??= 0;
  d.mass = MASS[id];
}
for (const [id, d] of Object.entries(BUILDINGS)) {
  d.id = id;
  d.f = id[0];
  d.kind = 'b';
  d.ar ??= 0;
  d.tags = d.pod ? ['light', 'bio'] : d.trap ? ['light'] : ['building', 'armored'];
  d.r = d.size / 2;
}
// What opens when the main building reaches tier II and III. Everything that is not listed is there from the start
const STEP = {
  2: 's_catch s_walk s_tank s_fac s_spit s_jar m_brute m_wasp m_veil m_spore m_den m_nest r_weld r_tri r_tetra r_heavy r_spire e_rail e_aegis e_exo e_tank e_wing e_fac e_port',
  3: 's_beast s_ship s_fort s_air s_yard m_lotus m_col m_drake m_vat m_deep m_bone m_womb m_tree r_harb r_bomb r_titan r_dock r_forge r_silo e_inq e_frig e_dread e_dock',
};
export const DEF = { ...UNITS, ...BUILDINGS };
for (const d of Object.values(DEF)) d.tier = 1;
for (const n of [2, 3]) for (const id of STEP[n].split(' ')) DEF[id].tier = n;
// What a house is while it flies. Nobody trains it and it is in no list, only DEF knows it
for (const b of Object.values(BUILDINGS)) if (b.aloft) DEF[b.id + '_aloft'] = {
  id: b.id + '_aloft', kind: 'u', f: b.f, house: b.id, n: b.n, d: 'In the air. It can only move, and land where there is room for it.', hp: b.hp, ar: b.ar,
  sp: ALOFT.sp, r: b.size * .42, si: b.si, cost: b.cost, sup: 0, t: b.t, tier: b.tier, tags: ['armored', 'mech', 'massive'], air: 1,
};
// The same for whoever turns into something else
for (const u of Object.values(UNITS)) if (typeof u.jet === 'object') {
  const id = u.id + '_jet';
  DEF[id] = { ...u, kit: 0, from: undefined, ...u.jet, jet: undefined, base: u.id, id, mass: MASS[id] };
  u.jet = id;
}

export const needs = d => (d.req ? [].concat(d.req) : []);
// Units a building can train and what a worker can build.
export const trains = bid => Object.values(UNITS).filter(u => u.from === bid);
export const specials = f => Object.values(ABILITIES).filter(a => a.f === f && a.tier).sort((a, b) => a.tier - b.tier);
export const buildable = f => Object.values(BUILDINGS).filter(b => b.f === f && !b.special);
// Wrecks of these machines can be driven again
export const drivable = d => d.kind === 'u' && d.tags.includes('mech') && !d.tags.includes('massive') && !d.worker && d.sup > 2;

// Abilities of units have to be researched, once for the whole side. Price and seconds go by the tier of the first unit that has the
// ability, `more` lists the exceptions; `at` is the house that does it. Buildings and favours need no lessons, and a captured creature
// keeps what it knows.
export const LAB = {
  cost: [null, [50, 25], [75, 75], [100, 100]], t: [0, 25, 35, 45], more: { recall: [100, 75] },
  at: {
    s: 's_tech', r: 'r_tech', e: 'e_tech', leap: 'm_pit', pool: 'm_aci', detonate: 'm_aci', dance: 'm_bone', spores: 'm_aci', brood: 'm_aci', hurl: 'm_den',
    stampede: 'm_bone', dragonfire: 'm_tree', dominate: 'm_womb', scream: 'm_womb',
  },
};

export const UPGRADES = {
  atk: { n: { s: 'Better Powder', m: 'Sharper Teeth', r: 'Target Tables', e: 'Plasma Coils' }, d: '+10% damage per level', max: 3 },
  arm: { n: { s: 'Welded Plates', m: 'Horned Hide', r: 'Tempered Steel', e: 'Ceramic Weave' }, d: '+1 armour per level', max: 3 },
};
export const upCost = (lvl) => [75 + 75 * lvl, 75 + 50 * lvl];
export const upTime = (lvl) => 45 + 20 * lvl;

// type: self (no target), point (ground target). each: every selected unit casts, otherwise only the closest one. en: energy per
// use, ore: ore per use. first: seconds until it is ready for the first time.
export const ABILITIES = {
  stim: { n: 'Overpressure', type: 'self', cd: 14, hp: 20, d: '+50% speed and fire rate for 6 s. Costs 20 health.' },
  vent: {
    n: 'Steam Vent', type: 'self', r: 2.8, cd: 16, dmg: 36, d: '36 damage to all ground enemies around the suit and slows them for 3 s.',
  },
  net: {
    n: 'Taming Net', type: 'point', rg: 7, r: 1.7, cd: 14,
    d: 'Slows all enemies in the area for 4 s. Small mutants below 60% health change sides for good, wild ones always.',
  },
  snare: {
    n: 'Chain Snare', type: 'point', rg: 8, r: 1.9, cd: 15, d: 'Slows all enemies in the area to a crawl for 5 s, aircraft included.',
  },
  dance: {
    n: 'Lotus Dance', type: 'self', cd: 18, t: 3, r: 2, dps: 44,
    d: 'Whirls for 3 s with all six arms, twice as fast: 44 damage a second to everybody on the ground around her, and she takes only half of what is thrown at her.',
  },
  siege: {
    n: 'Siege Mode', type: 'self', cd: 2.5,
    d: 'Braces the tank and runs out the great gun: range 12 and splash damage, but it cannot move or hit anything right next to it.',
    off: { n: 'Tank Mode', d: 'Pulls in the supports. The tank can drive again.' },
  },
  morph: {
    n: 'Transform', type: 'self', cd: 5, t: 1.1, free: 1, dmg: 26, r: 1.8,
    d: 'Turns into an aircraft with machine guns and missiles within a second.',
    off: { n: 'Land', d: 'Comes down as a fighting machine: 26 damage to ground enemies next to it, and they are thrown back.' },
  },
  bombs: { n: 'Carpet Bombing', type: 'point', rg: 5, r: 2.6, cd: 28, dps: 85, d: '135 damage to all ground targets in the area.' },
  barrage: {
    n: 'Missile Barrage', type: 'point', rg: 8, r: 2.7, cd: 28, en: 20, dps: 85,
    d: '135 damage to all ground targets in the area. Costs 20 energy.',
  },
  leap: { n: 'Leap', type: 'point', rg: 5, cd: 10, each: 1, d: 'Jumps up to 5 cells, straight into the enemy line.' },
  pool: { n: 'Acid Pool', type: 'point', rg: 6.5, r: 1.7, cd: 18, dps: 22, d: 'Leaves a pool: 22 damage/s to ground targets for 5 s.' },
  detonate: { n: 'Detonate', type: 'self', cd: 1, d: 'Bursts immediately, right where it stands.' },
  hurl: { n: 'Ground Slam', type: 'self', r: 2.6, cd: 16, dmg: 30, d: '30 damage to all ground enemies around it, and hurls them away.' },
  spores: { n: 'Spore Cloud', type: 'point', rg: 8, r: 2.6, cd: 18, dps: 18, d: '18 damage/s and slow for 6 s.' },
  brood: { n: 'Drop Leeches', type: 'self', cd: 20, d: 'Drops 4 leeches that live for 16 s.' },
  stampede: { n: 'Stampede', type: 'self', cd: 18, d: 'Double speed for 3 s, trampling every ground enemy in the way.' },
  allguns: { n: 'Everything We Have', type: 'self', cd: 38, d: 'All guns fire three times as fast for 5 s.' },
  dominate: {
    n: 'Dominate', type: 'point', rg: 9, r: 1.4, cd: 55, en: 75,
    d: 'Breaks the will of one enemy unit, and it fights for you from then on. Does not work on super units. Costs 75 energy.',
  },
  scream: {
    n: 'Silent Scream', type: 'self', r: 5.5, cd: 32, en: 40,
    d: 'A cry inside every head: living enemies nearby freeze for 3 s, machines are slowed. Costs 40 energy.',
  },
  sap: {
    n: 'Sap of Life', type: 'self', r: 9, cd: 45, en: 60, heal: .4,
    d: 'All your units around the tree get back 40% of their health at once. Costs 60 energy.',
  },
  wither: {
    n: 'Last Breath', type: 'point', r: 3.6, cd: 80, first: 40, en: 120, t: 4, dps: 90, ash: 60,
    d: 'Draws the life out of any place you can see: plants, overgrowth, beasts and people, friend or foe, lose 90 health a second for 4 s, '
      + 'enemy machines a third of that. Half of it flows into the tree. Nothing grows there for a minute. Costs 120 energy.',
  },
  swarm: { n: 'Swarm Rush', type: 'self', cd: 15, d: 'Double speed for 2.5 s.' },
  hunt: { n: 'Directive: Hunt', type: 'self', cd: 12, set: 1, d: 'Every machine moves 20% faster until the mind decides otherwise.' },
  burn: { n: 'Directive: Burn', type: 'self', cd: 12, set: 1, d: 'Every machine fires 18% faster until the mind decides otherwise.' },
  endure: { n: 'Directive: Endure', type: 'self', cd: 12, set: 1, d: 'Every machine gains 2 armour until the mind decides otherwise.' },
  recall: {
    n: 'Recall', type: 'self', cd: 30,
    d: 'Back to orbit within 2 s. The unit heals up there and lands again at the rally point of the Flagship.',
  },
  jump: {
    n: 'Jump', type: 'point', rg: 30, cd: 60, en: 50, t: 2,
    d: 'The drives gather for 2 s, then the cruiser is somewhere else: up to 30 cells away, at any place you have explored. Costs 50 energy.',
  },
  dragonfire: {
    n: 'Dragonfire', type: 'point', rg: 10, r: 1.5, cd: 28, en: 40, t: 4, dmg: 110, heal: 150, fire: { dps: 12, t: 2 }, lawn: 1.8, last: 18,
    d: 'Breathes along a line of 10 cells: 110 damage to every enemy on it, in the air too, and the ground burns for 4 s. Your own creatures '
      + 'on the line get back 150 health, and behind the fire it turns green. Costs 40 energy.',
  },
  dawn: {
    n: 'Daybreak Cannon', type: 'point', rg: 12, r: 1.6, cd: 45, en: 40, t: 3, last: 3, speed: 5, dmg: 450,
    d: 'The great gun gathers light for 3 s, and everybody can see where it points. Then it burns for 3 s and follows the strongest enemy under the '
      + 'mark: 450 damage, on the ground or in the air, and a third of that to everything next to it. The cruiser stands still meanwhile. Costs 40 energy.',
  },
  unite: {
    n: 'Joined Beam', type: 'point', rg: 9, r: 1.6, cd: 22, en: 20, t: 1.6, dmg: 70, link: 6, crew: 5, gain: .15,
    d: 'One Lancer takes aim at the strongest enemy on the ground, and up to five others within 6 cells send it their light for 1.6 s. Then one beam '
      + 'fires: 70 damage alone, 161 with two, 273 with three, 406 with four, 735 with six. Nobody moves meanwhile. Costs 20 energy.',
  },
  ion: {
    n: 'Ion Pulse', type: 'point', rg: 7.5, r: 2.4, cd: 26,
    d: 'Switches off machines and buildings in the area for 4 s, everything else is slowed.',
  },
  cloak: {
    n: 'Vanish', type: 'self', cd: 26, en: 15, t: 14,
    d: 'The suit bends light for 14 s. Enemies only notice the Spectre from two cells away, towers and wolves from five. A shot gives it '
      + 'away for a moment. Costs 15 energy.',
  },
  snipe: {
    n: 'Dead Eye', type: 'point', rg: 11, r: .9, cd: 20, en: 25, dmg: 185,
    d: 'One perfect shot at the strongest enemy under the mark: 185 damage, and armour does not count. Costs 25 energy.',
  },
  strike: {
    n: 'Mark for the Fleet', type: 'point', rg: 10, r: 3.2, cd: 90, en: 90, t: 3, dmg: 240,
    d: 'Holds a laser on the ground for 3 s. If the Spectre lives that long, the fleet drops a rod of tungsten there: 240 '
      + 'damage to every enemy below, half of that to friends. Costs 90 energy.',
  },
  sunfall: {
    n: 'Atomic Strike', type: 'point', r: 7, cd: 150, first: 90, en: 300, ore: 200, t: 11, dmg: 720, wreck: 1.1, ash: 80,
    fallout: { t: 18, dps: 20 },
    d: 'Fires the warhead at any place you have explored. It falls for 11 s, and everybody sees where. Up to 720 damage, '
      + 'buildings included, friend or foe. The fallout hurts everything that lives there for 18 s; machines do not mind. Costs '
      + '200 ore and 300 energy.',
  },
  scorch: {
    n: 'Scorch', type: 'self', r: 3.6, cd: 20,
    d: 'Burns everything that grows around it, overgrowth included, and turns the plants into energy. Nothing grows there for a minute.',
  },
  brace: { n: 'Lock Joints', type: 'self', cd: 16, d: 'Takes half damage for 5 s, but cannot take a step.' },
  sear: {
    n: 'Sear', type: 'point', rg: 8, r: 1, cd: 18, en: 15, dmg: 70,
    d: 'Burns a line of 8 cells into the ground: 70 damage to everything on it. Costs 15 energy.',
  },
  // Favours: one for tier II and one for tier III, called in by the player. cd counts for the player, not for a building. who: troops that come to help for t seconds, without supply
  tunnel: {
    f: 's', tier: 2, n: 'Tunnel Crew', type: 'point', r: 2, cd: 120, t: 45, who: ['s_gun', 's_gun', 's_gun', 's_burn'],
    d: 'Old miners know every shaft. Three Riveters and a Boilerbreaker dig themselves out at any place you can see and stay for 45 s.',
  },
  thunder: {
    f: 's', tier: 3, n: 'Old Thunder', type: 'point', r: 3.4, cd: 150, shells: 6, dmg: 95,
    d: 'The great gun on the roof of the Bastion fires six shells at a place you can see. 95 damage each, to everything that hugs the ground.',
  },
  frenzy: {
    f: 'm', tier: 2, n: 'Blood Call', type: 'point', r: 5.5, cd: 110, t: 8, heal: .3,
    d: 'Your creatures in the area heal 30% of their health at once, and run and bite 50% faster for 8 s.',
  },
  grasp: {
    f: 'm', tier: 3, n: 'The Ground Opens', type: 'point', r: 3.6, cd: 150, t: 5, dps: 28,
    d: 'Roots break out of the ground at a place you can see. They hold every enemy that stands there for 5 s, and squeeze: 28 damage/s.',
  },
  cargo: {
    f: 'r', tier: 2, n: 'Swarm Slug', type: 'point', r: 2.2, cd: 120, t: 45, dmg: 45,
    who: ['r_mite', 'r_mite', 'r_mite', 'r_mite', 'r_mite', 'r_mite'],
    d: 'The foundry in orbit fires a slug at a place you can see: 45 damage where it lands, and six Mites climb out and stay for 45 s.',
  },
  blackout: {
    f: 'r', tier: 3, n: 'Blackout', type: 'point', r: 4.8, cd: 150, t: 6,
    d: 'Switches off everything hostile at a place you can see: machines, towers and buildings stand still for 6 s, the living see only half as far.',
  },
  lance: {
    f: 'e', tier: 3, n: 'Orbital Lance', type: 'point', r: 2.2, cd: 150, en: 100, wait: 3, t: 3, dps: 90,
    d: 'The fleet takes aim at a place you can see. Everybody has 3 s to get out of there, then it burns for 3 s: 90 damage/s, buildings included. Costs 100 energy.',
  },
  bulwark: {
    f: 'e', tier: 2, n: 'Bulwark', type: 'point', r: 4.5, cd: 120, t: 8,
    d: 'A shield from orbit covers a place you can see: everything of yours that stands there now takes 60% less damage for 8 s.',
  },
};
export const STUDY = {}; // faction -> ability -> lesson
for (const f in FACTIONS) {
  STUDY[f] = {};
  for (const u of Object.values(UNITS)) if (u.f === f) for (const ab of u.ab || []) if (!ABILITIES[ab].free) {
    const l = (STUDY[f][ab] ||= { ab, tier: 9, at: LAB.at[f] || LAB.at[ab], who: [] });
    l.who.push(u);
    l.tier = Math.min(l.tier, u.tier);
    l.cost = LAB.more[ab] || LAB.cost[l.tier];
    l.t = LAB.t[l.tier];
  }
}
export const lessons = bid => Object.values(STUDY[bid[0]] || {}).filter(l => l.at === bid).sort((a, b) => a.tier - b.tier);
for (const [id, a] of Object.entries(ABILITIES)) a.id = id;
