// All balance data. Pure data, no rendering and no DOM, so Node tests can import it.
// w = weapon {dmg, rg range, cd seconds, vs 'g'|'a'|'ga', spl splash radius, bonus {tag: extra}, fx look, v projectile speed (0 = instant)}
// cost = [ore, aether], sup = supply, t = build seconds, req = building that must exist.

export const TICK = 20, DT = 1 / TICK, MAX_SUPPLY = 120;

export const FACTIONS = {
  k: {
    id: 'k', name: 'Eisernes Kartell', short: 'Kartell', color: 0xe8862e, glow: 0xff8a2a,
    motto: 'Dampf. Stahl. Gehorsam.',
    style: 'Schwer gepanzert, langsam, enorme Reichweite. Arbeiter bauen und reparieren selbst. Eingegrabene Donnerwalzen halten jede Linie.',
    traits: ['Arbeiter reparieren Maschinen und Gebäude', 'Belagerungsmodus: höchste Reichweite im Spiel', 'Überdruck: Tempo gegen Lebenspunkte'],
    worker: 'k_worker', hq: 'k_hq', supply: 'k_sup', gas: 'k_gas', tech: 'k_tech', turret: 'k_tur',
  },
  c: {
    id: 'c', name: 'Der Fahle Chor', short: 'Chor', color: 0x9fd63a, glow: 0xa8ff3a,
    motto: 'Viele Münder. Ein Lied.',
    style: 'Billiger, schneller Schwarm aus Fleisch und Rost. Alles schlüpft gleichzeitig aus Larven. Auf Myzel heilt und rennt der Chor.',
    traits: ['Larven: viele Einheiten gleichzeitig', 'Myzel: schneller laufen, schneller heilen', 'Arbeiter werden selbst zum Gebäude'],
    worker: 'c_worker', hq: 'c_hq', supply: 'c_sup', gas: 'c_gas', tech: 'c_tech', turret: 'c_tur',
  },
  o: {
    id: 'o', name: 'Konklave der Stille', short: 'Konklave', color: 0x5aa8ff, glow: 0x66d0ff,
    motto: 'Die Zeit gehört uns.',
    style: 'Wenige, teure Elitekämpfer mit Ätherschilden. Truppen erscheinen direkt am Sammelpunkt, wenn dort ein Leuchtfeuer strahlt.',
    traits: ['Schilde laden sich außerhalb des Kampfes auf', 'Phasenruf: Truppen erscheinen in jedem Kraftfeld', 'Blinzeln, Äthersturm und Stasis'],
    worker: 'o_worker', hq: 'o_hq', supply: 'o_sup', gas: 'o_gas', tech: 'o_tech', turret: 'o_tur',
  },
};

export const UNITS = {
  // ---- Iron Cartel ----
  k_worker: { n: 'Ventiler', hp: 50, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'bio'], from: 'k_hq', worker: 1, w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Baut, fördert, repariert.' },
  k_guard: { n: 'Nietengardist', hp: 55, sp: 3, r: .4, si: 9, cost: [50, 0], sup: 1, t: 14, tags: ['light', 'bio'], from: 'k_bar', w: [{ dmg: 6, rg: 5, cd: .7, vs: 'ga', fx: 'rivet' }], ab: ['stim'], d: 'Schütze mit Nietengewehr. Trifft Boden und Luft.' },
  k_breaker: { n: 'Kesselbrecher', hp: 145, ar: 2, sp: 2.8, r: .6, si: 8, cost: [100, 25], sup: 2, t: 20, tags: ['armored', 'bio'], from: 'k_bar', w: [{ dmg: 10, rg: 2.3, cd: 1.1, vs: 'g', spl: 1.1, bonus: { light: 9 }, fx: 'flame' }], d: 'Exo-Rüstung mit Dampfflammer. Verbrennt Schwärme.' },
  k_medic: { n: 'Flickdrohne', hp: 70, ar: 1, sp: 3.4, r: .45, si: 9, cost: [75, 50], sup: 2, t: 22, tags: ['light', 'mech'], from: 'k_bar', req: 'k_tech', heal: { rate: 11, rg: 4.5 }, d: 'Flickt Fleisch und Stahl der Verbündeten.' },
  k_hunter: { n: 'Stelzenjäger', hp: 150, ar: 1, sp: 3.4, r: .75, si: 10, cost: [125, 50], sup: 3, t: 26, tags: ['armored', 'mech'], from: 'k_fac', w: [{ dmg: 15, rg: 6.5, cd: 1.4, vs: 'ga', bonus: { armored: 13 }, fx: 'harpoon', v: 20 }], d: 'Läufer mit Harpunen gegen Panzer und Luft.' },
  k_tank: { n: 'Donnerwalze', hp: 175, ar: 2, sp: 2.6, r: .9, si: 10, cost: [150, 125], sup: 3, t: 34, tags: ['armored', 'mech'], from: 'k_fac', req: 'k_tech', w: [{ dmg: 16, rg: 6.5, cd: 1.1, vs: 'g', bonus: { armored: 9 }, fx: 'cannon', v: 24 }], siege: { dmg: 38, rg: 12, min: 2, cd: 2.3, vs: 'g', spl: 1.7, bonus: { armored: 22 }, fx: 'shell', v: 17 }, ab: ['siege'], d: 'Kettenpanzer. Eingegraben: gewaltige Reichweite.' },
  k_zep: { n: 'Eiserne Wolke', hp: 460, ar: 3, sp: 2.1, r: 1.5, si: 11, cost: [300, 200], sup: 6, t: 60, tags: ['armored', 'mech', 'massive'], from: 'k_air', air: 1, w: [{ dmg: 9, rg: 6, cd: .28, vs: 'ga', fx: 'broadside' }], ab: ['bombs'], d: 'Schlachtluftschiff mit Breitseiten und Bomben.' },
  // ---- Pale Choir ----
  c_worker: { n: 'Kriecher', hp: 40, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'bio'], from: 'c_hq', worker: 1, w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Sammelt und verwandelt sich in Gebäude.' },
  c_rip: { n: 'Reißer', hp: 36, sp: 4.5, r: .36, si: 8, cost: [50, 0], sup: .5, pair: 2, t: 15, tags: ['light', 'bio'], from: 'c_hq', req: 'c_pit', w: [{ dmg: 5, rg: .3, cd: .52, vs: 'g', fx: 'claw' }], d: 'Schlüpft paarweise. Schnell, billig, hungrig.' },
  c_spit: { n: 'Speier', hp: 85, sp: 3.5, r: .55, si: 9, cost: [75, 25], sup: 1.5, t: 20, tags: ['light', 'bio'], from: 'c_hq', req: 'c_aci', w: [{ dmg: 12, rg: 5.2, cd: 1.15, vs: 'ga', fx: 'acid', v: 16 }], d: 'Spuckt Säure auf Boden- und Luftziele.' },
  c_bloat: { n: 'Blähwanst', hp: 40, sp: 4.1, r: .45, si: 8, cost: [35, 25], sup: .5, t: 14, tags: ['bio'], from: 'c_hq', req: 'c_aci', w: [{ dmg: 24, rg: .4, cd: 1, vs: 'g', spl: 2.1, bonus: { light: 16, building: 50 }, fx: 'burst', suicide: 1 }], d: 'Platzt am Ziel. Verheerend gegen Gruppen.' },
  c_moth: { n: 'Nachtmotte', hp: 115, sp: 5.2, r: .6, si: 10, cost: [100, 75], sup: 2, t: 26, tags: ['light', 'bio'], from: 'c_hq', req: 'c_nest', air: 1, w: [{ dmg: 10, rg: 3.4, cd: 1, vs: 'ga', spl: .9, fx: 'spore', v: 18 }], d: 'Flinker Flieger für Überfälle.' },
  c_mother: { n: 'Chormutter', hp: 130, sp: 2.8, r: .7, si: 10, cost: [100, 125], sup: 2, t: 34, tags: ['bio'], from: 'c_hq', req: 'c_tech', w: [{ dmg: 9, rg: 5, cd: 1.4, vs: 'ga', fx: 'acid', v: 14 }], ab: ['spores', 'brood'], d: 'Singt Sporenwolken und Brütlinge herbei.' },
  c_plow: { n: 'Knochenpflug', hp: 520, ar: 4, sp: 3, r: 1.25, si: 9, cost: [275, 175], sup: 6, t: 50, tags: ['armored', 'bio', 'massive'], from: 'c_hq', req: 'c_gra', w: [{ dmg: 34, rg: .7, cd: .95, vs: 'g', spl: 1.4, fx: 'smash' }], d: 'Lebender Rammbock aus Knochen und Kesselblech.' },
  c_brood: { n: 'Brütling', hp: 28, sp: 4.4, r: .3, si: 6, cost: [0, 0], sup: 0, t: 1, tags: ['light', 'bio'], w: [{ dmg: 5, rg: .3, cd: .6, vs: 'g', fx: 'claw' }], life: 16, d: 'Lebt nur kurz.' },
  // ---- Conclave of Silence ----
  o_worker: { n: 'Messdiener', hp: 25, sh: 25, sp: 3, r: .4, si: 8, cost: [50, 0], sup: 1, t: 11, tags: ['light', 'mech'], from: 'o_hq', worker: 1, w: [{ dmg: 4, rg: .3, cd: 1.2, vs: 'g', fx: 'melee' }], d: 'Ruft Gebäude herbei und kehrt sofort zurück.' },
  o_blade: { n: 'Klingenwächter', hp: 100, sh: 50, ar: 1, sp: 3.2, r: .5, si: 9, cost: [100, 0], sup: 2, t: 23, tags: ['light', 'mech'], from: 'o_gate', w: [{ dmg: 18, rg: .4, cd: 1, vs: 'g', fx: 'blade' }], ab: ['dash'], d: 'Uhrwerkritter mit Ätherglefe.' },
  o_stalk: { n: 'Phasenpirscher', hp: 80, sh: 80, ar: 1, sp: 3.7, r: .65, si: 10, cost: [125, 50], sup: 2, t: 26, tags: ['armored', 'mech'], from: 'o_gate', req: 'o_tech', w: [{ dmg: 14, rg: 6, cd: 1.35, vs: 'ga', bonus: { armored: 6 }, fx: 'bolt', v: 22 }], ab: ['blink'], d: 'Vierbeiniger Jäger. Blinzelt über Klippen.' },
  o_lens: { n: 'Lichtlanze', hp: 50, sh: 50, sp: 2.9, r: .45, si: 10, cost: [75, 75], sup: 2, t: 24, tags: ['light', 'mech'], from: 'o_gate', req: 'o_tech', w: [{ dmg: 17, rg: 7.5, cd: 1.5, vs: 'ga', bonus: { light: 7 }, fx: 'beam' }], d: 'Zerbrechlicher Strahlenschütze mit großer Reichweite.' },
  o_weaver: { n: 'Sturmweber', hp: 60, sh: 70, sp: 2.7, r: .5, si: 10, cost: [75, 150], sup: 2, t: 36, tags: ['light', 'mech'], from: 'o_ob', w: [{ dmg: 7, rg: 5, cd: 1.4, vs: 'ga', fx: 'bolt', v: 18 }], ab: ['storm', 'stasis'], d: 'Webt Ätherstürme und hält die Zeit an.' },
  o_mono: { n: 'Monolith', hp: 230, sh: 150, ar: 2, sp: 2.4, r: 1.1, si: 10, cost: [275, 175], sup: 6, t: 50, tags: ['armored', 'mech', 'massive'], from: 'o_ob', w: [{ dmg: 21, rg: 8.5, cd: 1.45, vs: 'g', spl: 1.6, fx: 'sweep' }], d: 'Schwebender Obelisk. Brennt Schneisen in Heere.' },
  o_seraph: { n: 'Seraph', hp: 270, sh: 200, ar: 2, sp: 2.5, r: 1.3, si: 11, cost: [300, 225], sup: 6, t: 60, tags: ['armored', 'mech', 'massive'], from: 'o_spire', air: 1, w: [{ dmg: 32, rg: 7, cd: 1.35, vs: 'ga', bonus: { massive: 12 }, fx: 'ray' }], ab: ['surge'], d: 'Geflügeltes Uhrwerk. Stärkt die Schilde aller.' },
};

export const BUILDINGS = {
  k_hq: { n: 'Gießerei-Zitadelle', hp: 1500, ar: 1, size: 4, cost: [400, 0], t: 70, sup: 15, si: 11, hq: 1, d: 'Hauptgebäude. Bildet Ventiler aus.' },
  k_sup: { n: 'Kesselhaus', hp: 420, ar: 1, size: 2, cost: [100, 0], t: 20, sup: 8, si: 8, d: '+8 Versorgung.' },
  k_gas: { n: 'Ätherpumpe', hp: 500, ar: 1, size: 3, cost: [75, 0], t: 20, si: 7, gas: 1, d: 'Fördert Äther aus einer Quelle.' },
  k_bar: { n: 'Kaserne', hp: 900, ar: 1, size: 3, cost: [150, 0], t: 42, si: 9, req: 'k_sup', d: 'Infanterie und Exo-Rüstungen.' },
  k_tech: { n: 'Konstruktionsbüro', hp: 700, ar: 1, size: 3, cost: [125, 50], t: 30, si: 8, req: 'k_bar', up: 1, d: 'Verbesserungen. Schaltet Flickdrohne und Donnerwalze frei.' },
  k_fac: { n: 'Walzwerk', hp: 1100, ar: 1, size: 3, cost: [150, 100], t: 42, si: 9, req: 'k_bar', d: 'Fahrzeuge und Läufer.' },
  k_air: { n: 'Luftschiffwerft', hp: 1100, ar: 1, size: 4, cost: [150, 150], t: 48, si: 9, req: 'k_fac', d: 'Baut die Eiserne Wolke.' },
  k_tur: { n: 'Nietenturm', hp: 320, ar: 1, size: 2, cost: [100, 0], t: 22, si: 10, req: 'k_bar', w: [{ dmg: 13, rg: 7, cd: .8, vs: 'ga', fx: 'rivet' }], d: 'Verteidigung gegen Boden und Luft.' },

  c_hq: { n: 'Mutterherz', hp: 1500, ar: 1, size: 4, cost: [350, 0], t: 70, sup: 15, si: 11, hq: 1, larva: 3, creep: 11, free: 1, d: 'Hauptgebäude. Bringt Larven hervor.' },
  c_sup: { n: 'Nährsäule', hp: 380, size: 2, cost: [100, 0], t: 20, sup: 8, si: 9, creep: 8, near: 1, d: '+8 Versorgung. Breitet Myzel aus.' },
  c_gas: { n: 'Ätheregel', hp: 480, size: 3, cost: [50, 0], t: 20, si: 7, gas: 1, free: 1, d: 'Saugt Äther aus einer Quelle.' },
  c_pit: { n: 'Reißgrube', hp: 800, ar: 1, size: 3, cost: [150, 0], t: 38, si: 8, larva: 2, req: 'c_sup', d: 'Schaltet Reißer frei. Zusätzliche Larven.' },
  c_aci: { n: 'Säuredrüse', hp: 700, ar: 1, size: 3, cost: [100, 50], t: 30, si: 8, req: 'c_pit', d: 'Schaltet Speier und Blähwanst frei.' },
  c_tech: { n: 'Chorkammer', hp: 750, ar: 1, size: 3, cost: [125, 75], t: 32, si: 8, req: 'c_pit', up: 1, d: 'Verbesserungen. Schaltet Chormutter frei.' },
  c_nest: { n: 'Mottennest', hp: 800, ar: 1, size: 3, cost: [150, 125], t: 42, si: 9, req: 'c_aci', d: 'Schaltet Nachtmotte frei.' },
  c_gra: { n: 'Knochengruft', hp: 900, ar: 1, size: 3, cost: [175, 150], t: 48, si: 8, req: 'c_tech', d: 'Schaltet Knochenpflug frei.' },
  c_tur: { n: 'Geißeldorn', hp: 300, ar: 1, size: 2, cost: [90, 0], t: 20, si: 10, req: 'c_pit', w: [{ dmg: 18, rg: 7, cd: 1.2, vs: 'ga', fx: 'acid', v: 18 }], d: 'Verteidigung gegen Boden und Luft.' },

  o_hq: { n: 'Stundendom', hp: 1000, sh: 600, ar: 1, size: 4, cost: [400, 0], t: 70, sup: 15, si: 11, hq: 1, power: 7, free: 1, d: 'Hauptgebäude. Fertigt Messdiener.' },
  o_sup: { n: 'Leuchtfeuer', hp: 200, sh: 200, size: 2, cost: [100, 0], t: 18, sup: 8, si: 9, power: 7, free: 1, d: '+8 Versorgung. Erzeugt ein Kraftfeld.' },
  o_gas: { n: 'Ätherprisma', hp: 300, sh: 200, size: 3, cost: [75, 0], t: 20, si: 7, gas: 1, free: 1, d: 'Bündelt Äther aus einer Quelle.' },
  o_gate: { n: 'Phasentor', hp: 500, sh: 450, ar: 1, size: 3, cost: [150, 0], t: 44, si: 9, req: 'o_sup', warp: 1, d: 'Ruft Krieger. Sie erscheinen am Sammelpunkt im Kraftfeld.' },
  o_tech: { n: 'Uhrwerk-Archiv', hp: 450, sh: 400, ar: 1, size: 3, cost: [125, 50], t: 32, si: 8, req: 'o_gate', up: 1, d: 'Verbesserungen. Schaltet Pirscher und Lichtlanze frei.' },
  o_ob: { n: 'Obeliskenhalle', hp: 500, sh: 450, ar: 1, size: 3, cost: [175, 125], t: 45, si: 8, req: 'o_tech', warp: 1, d: 'Ruft Sturmweber und Monolithen.' },
  o_spire: { n: 'Seraphenturm', hp: 550, sh: 500, ar: 1, size: 3, cost: [150, 150], t: 48, si: 9, req: 'o_ob', warp: 1, d: 'Ruft den Seraph.' },
  o_tur: { n: 'Wachkristall', hp: 160, sh: 170, ar: 1, size: 2, cost: [125, 0], t: 24, si: 10, req: 'o_gate', w: [{ dmg: 19, rg: 7, cd: 1.2, vs: 'ga', fx: 'bolt', v: 24 }], d: 'Verteidigung gegen Boden und Luft.' },

  // Mission-only structures, never buildable
  x_seal: { n: 'Das Siegel', hp: 2500, sh: 500, ar: 2, size: 4, cost: [0, 0], t: 1, si: 11, special: 1, power: 10, d: 'Hält den Kern unter der Welt verschlossen.' },
  x_train: { n: 'Panzerzug „Letzte Glut“', hp: 1800, ar: 2, size: 4, cost: [0, 0], t: 1, si: 9, special: 1, d: 'Der letzte Zug nach Varn. Er braucht Zeit, um Druck aufzubauen.' },
  x_relic: { n: 'Stundenrelikt', hp: 500, size: 2, cost: [0, 0], t: 1, si: 4, special: 1, inert: 1, d: 'Ein Splitter der zerbrochenen Stunde.' },
};

for (const [id, d] of Object.entries(UNITS)) { d.id = id; d.f = id[0]; d.kind = 'u'; d.ar ??= 0; d.sh ??= 0; }
for (const [id, d] of Object.entries(BUILDINGS)) { d.id = id; d.f = id[0]; d.kind = 'b'; d.ar ??= 0; d.sh ??= 0; d.tags = ['building', 'armored']; d.r = d.size / 2; }
export const DEF = { ...UNITS, ...BUILDINGS };

// Units a building can train (larva buildings share the hatchery list) and what a worker can build.
export const trains = (bid) => {
  const b = BUILDINGS[bid];
  return Object.values(UNITS).filter(u => u.from && (u.from === bid || (b.larva && u.from === 'c_hq' && (bid === 'c_hq' || !u.worker))));
};
export const buildable = (f) => Object.values(BUILDINGS).filter(b => b.f === f && !b.special);

export const UPGRADES = {
  atk: { n: { k: 'Gehärtete Nieten', c: 'Schärfere Zähne', o: 'Geschliffener Äther' }, d: '+10 % Schaden je Stufe', max: 3 },
  arm: { n: { k: 'Doppelte Panzerung', c: 'Verhornte Haut', o: 'Gefaltete Platten' }, d: '+1 Panzerung je Stufe', max: 3 },
};
export const upCost = (lvl) => [75 + 75 * lvl, 75 + 50 * lvl];
export const upTime = (lvl) => 45 + 20 * lvl;

// type: self (no target), point (ground target)
export const ABILITIES = {
  stim: { n: 'Überdruck', type: 'self', cd: 14, d: '6 s lang +50 % Tempo und Feuerrate. Kostet 10 Leben.' },
  siege: { n: 'Eingraben / Ausgraben', type: 'self', cd: 2.5, d: 'Unbeweglich, dafür Reichweite 12 und Flächenschaden.' },
  bombs: { n: 'Bombenteppich', type: 'point', rg: 5, r: 2.6, cd: 28, d: '80 Schaden an allen Bodenzielen im Gebiet.' },
  spores: { n: 'Sporenwolke', type: 'point', rg: 8, r: 2.6, cd: 18, d: '11 Schaden/s und Verlangsamung, 6 s lang.' },
  brood: { n: 'Brut rufen', type: 'self', cd: 20, d: 'Ruft 4 Brütlinge für 16 s.' },
  dash: { n: 'Sturmschritt', type: 'self', cd: 11, d: '2,5 s lang doppeltes Tempo.' },
  blink: { n: 'Blinzeln', type: 'point', rg: 8, cd: 9, d: 'Teleport bis 8 Felder, auch über Klippen.' },
  storm: { n: 'Äthersturm', type: 'point', rg: 9, r: 2.2, cd: 22, d: '22 Schaden/s, 4 s lang.' },
  stasis: { n: 'Stasis', type: 'point', rg: 8, r: 2, cd: 26, d: 'Friert Gegner 4 s ein.' },
  surge: { n: 'Ätherwoge', type: 'self', cd: 30, d: 'Verbündete im Umkreis erhalten 70 Schild zurück.' },
};
