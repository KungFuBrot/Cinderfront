// Command glyphs and short texts, also used by the codex
import { bill } from '../data.js';
const P = {
  // command glyphs, drawn on a 24 grid
  attack: 'M4 20 16 8M13 5h6v6M6 14l4 4M4 20l2-2', stop: 'M6 6h12v12H6z', hold: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  patrol: 'M4 9h14l-4-4M20 15H6l4 4', build: 'M5 19 14 10M12 6l6 6 2-2-6-6zM4 20l2-2',
  repair: 'M14 6a4 4 0 0 0-5 5L4 16l4 4 5-5a4 4 0 0 0 5-5l-3 3-3-3z', back: 'M10 6 4 12l6 6M4 12h16', cancel: 'M6 6l12 12M18 6 6 18',
  stim: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 1-2 0-4 0-7z',
  siege: 'M3 20h4M17 20h4M5 20l3-5M19 20l-3-5M7 15h10v-3H7zM11 12l8-9',
  morph: 'M12 2v20M12 8L3 15v2l9-3 9 3v-2zM9 22l3-2 3 2',
  unmorph: 'M10 2h4v4h-4zM6 7h12l-2 7H8zM3 8v8M21 8v8M9 14v8M15 14v8',
  unsiege: 'M4 13h16l-2 5H6zM8 13V9h6v4M14 11h7M8 18v0M12 18v0M16 18v0',
  barrage: 'M4 20 9 15M9 21l5-5M14 21l4-4M8 12l7-7 3-1-1 3-7 7zM13 15l5-5 3-1-1 3-5 5z', bombs: 'M12 9a6 6 0 1 0 .1 0M15 8l3-4M18 4l2 1',
  spores: 'M7 14a3 3 0 1 0 .1 0M15 11a4 4 0 1 0 .1 0M9 5a2 2 0 1 0 .1 0',
  brood: 'M12 8a5 4 0 1 0 .1 0M7 11 3 8M7 14H3M17 11l4-3M17 14h4M9 8 7 4M15 8l2-4',
  net: 'M4 6c5 3 11 3 16 0M4 6v12c5 3 11 3 16 0V6M4 12c5 3 11 3 16 0M9 8v12M15 8v12',
  hurl: 'M12 14v7M5 21h14M12 3v6M9 7l3 3 3-3M4 14l4-2M20 14l-4-2',
  scorch: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9zM3 21h18',
  brace: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6zM8 12h8', sear: 'M4 4l9 9M13 13l7 2M13 13l2 7M13 13l5 5M3 8l2-1M8 3 7 5',
  dance: 'M12 12c-2-4-2-7 0-10 2 3 2 6 0 10zM12 12c4-2 7-2 10 0-3 2-6 2-10 0zM12 12c2 4 2 7 0 10-2-3-2-6 0-10zM12 12c-4 2-7 2-10 0 3-2 6-2 10 0z',
  allguns: 'M3 8h9M3 12h12M3 16h9M12 8l3-2M15 12h6M12 16l3 2M18 6l3-2M18 18l3 2',
  sap: 'M12 3c-4 5-6 8-6 11a6 6 0 0 0 12 0c0-3-2-6-6-11zM12 11v6M9 14h6',
  wither: 'M12 21v-9M12 14l-5-4M12 12l5-5M7 10V6M7 10H4M17 7V3M17 7h3M4 21h16M9 17l-3 1M15 17l3 1',
  dominate: 'M12 5a5 5 0 1 0 .1 0M9 14v3h6v-3M12 1v2M4 4l2 2M20 4l-2 2M5 21c4-3 10-3 14 0',
  scream: 'M12 9a3 3 0 1 0 .1 0M6 6a8.5 8.5 0 0 0 0 12M18 6a8.5 8.5 0 0 1 0 12M3 3a13 13 0 0 0 0 18M21 3a13 13 0 0 1 0 18',
  swarm: 'M3 7h5M3 12h8M3 17h5M12 5l5 4-5 4M14 12l6 4-6 4', hunt: 'M12 4a8 8 0 1 0 .1 0M12 1v6M12 17v6M1 12h6M17 12h6M12 11v2',
  burn: 'M12 2c2 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-3 0-6 1-10z',
  endure: 'M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5zM8 8h8v7H8z', recall: 'M12 21V8M6 13l6-6 6 6M5 3h14',
  dawn: 'M2 9l8 2M2 15l8-2M2 12h11M17 8.5a3.5 3.5 0 1 0 .1 0M17 3v2.5M17 18.5V21M21 6l-1.5 1.5M21 18l-1.5-1.5',
  jump: 'M14 3c4 0 6 4 6 9s-2 9-6 9-5-4-5-9 1-9 5-9M2 12h13l-4-3M15 12l-4 3M2 7h4M2 17h4',
  dragonfire: 'M3 7c4-3 8-2 10 2l4 1-1 2-3 .5 2 2-2 1.5c-5 0-8-2-9-5.5zM5 6 3 2M15 16c3 0 5 2 5 5-3 0-5-2-5-5',
  unite: 'M2 4l8 7M2 20l8-7M2 12h7M14 12h8M12 9a3 3 0 1 0 .1 0',
  ion: 'M12 12a2 2 0 1 0 .1 0M4 12c0-5 16-5 16 0s-16 5-16 0M12 4c5 0 5 16 0 16s-5-16 0-16',
  lance: 'M12 1v13M9 1v9M15 1v9M5 21h14M8 17l4 4 4-4M4 15l3 3M20 15l-3 3',
  strip: 'M4 20l7-7M13 5l6 6M10 8l6 6 4-4-6-6zM4 15h4M5 11h3',
  restore: 'M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 12a7 7 0 0 1-12 5l-2-2M5 20v-5h5',
  loop: 'M6 8h10l-3-3M18 16H8l3 3M4 12v-1a3 3 0 0 1 3-3M20 12v1a3 3 0 0 1-3 3',
  vent: 'M12 20v-6M7 18c-3-3-3-6 0-9M17 18c3-3 3-6 0-9M9 8c0-2 3-2 3-5M14 9c0-2 3-2 3-5', snare: 'M4 4l16 16M20 4 4 20M12 2v20M2 12h20',
  leap: 'M3 19c2-12 12-14 17-7M20 5v7h-7', pool: 'M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9zM3 20h18',
  detonate: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4', stampede: 'M3 7h8M3 12h6M3 17h8M12 5l9 7-9 7z',
  cloak: 'M3 12c5-7 13-7 18 0-5 7-13 7-18 0M12 9a3 3 0 1 0 .1 0M4 20 20 4', snipe: 'M12 5a7 7 0 1 0 .1 0M12 2v6M12 16v6M2 12h6M16 12h6',
  strike: 'M12 1v11M9 9l3 3 3-3M12 15a3 2 0 1 0 .1 0M5 13c-4 4 0 8 7 8s11-4 7-8',
  sunfall: 'M12 10a2 2 0 1 0 .1 0M10 9 6.5 3a10.5 10.5 0 0 1 11 0L14 9M15 12h7a10.5 10.5 0 0 1-5.5 9L13 15M9 12H2a10.5 10.5 0 0 0 5.5 9L11 15',
  tier2: 'M4 20h16M6 20v-7h12v7M8 13V9h8v4M10 4v2M14 4v2', tier3: 'M4 21h16M6 21v-6h12v6M8 15v-4h8v4M10 11V8h4v3M9 3v2M12 2v3M15 3v2',
  tunnel: 'M3 20h18M6 20c0-8 12-8 12 0M12 14V4M9 7l3-3 3 3',
  thunder: 'M4 20h9M6 20l2-5M4 15h8l9-9-3-3-9 9M18 11l3 1M15 5l-1-3',
  frenzy: 'M12 20C5 15 3 12 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4-2 7-9 12M7 11h3l2-3 2 6 1-3h2',
  grasp: 'M3 21h18M6 21c0-6 1-8 4-10M12 21c0-8-1-11 1-17M18 21c0-5-1-7-4-9M10 11l-3-2M13 8l3-2M15 13l3-1',
  cargo: 'M12 2v7M8 5l4 4 4-4M8 21l-2-6 3-4h6l3 4-2 6zM10 15h4',
  blackout: 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0l-1 2H9zM4 4l16 16',
  bulwark: 'M3 19c0-13 18-13 18 0M7 19c0-7 10-7 10 0M3 19h18M12 2v4',
  lift: 'M5 20h14M8 16h8V9l-4-4-4 4zM9 18v1M12 18v1M15 18v1M4 9l-1-2M20 9l1-2', land: 'M4 20h16M8 14h8V7H8zM12 14v0M6 10l-2 3M18 10l2 3M10 16v2M14 16v2M12 1v3',
  out: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6M12 13V8M9.5 10.5 12 8l2.5 2.5',
  pause: 'M8 5v14M16 5v14', run: 'M7 4l12 8-12 8z', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  atk: 'M4 20 18 6M14 4h6v6M5 13l6 6', arm: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 7v10',
};
export const glyph = k => `<svg viewBox="0 0 24 24"><path d="${P[k]}"/></svg>`;
export const cost = (raw, f) => { const c = bill(f, raw); return `<i class="ore">${c[0]}</i>${c[1] ? `<i class="pow">${c[1]}</i>` : ''}`; };
export const fxName = w =>
  `${w.n ? w.n + ' × ' : ''}${w.sweep ? w.dmg / w.cd + ' damage/s' : w.dmg + ' damage'}`
    + (w.bonus
      ? Object.entries(w.bonus).map(
        ([t, v]) => ` (+${v} vs ${{ light: 'light', armored: 'armoured', building: 'buildings', massive: 'massive', mech: 'machines' }[t]})`
      ).join('')
      : '') + ` · range ${w.rg < 1 ? 'melee' : w.rg} · ` + (w.vs === 'ga' ? 'ground & air' : w.vs === 'g' ? 'ground only' : 'air only')
    + `${w.push ? ' · throws back' : ''}${w.blind ? ` · blinds for ${w.blind} s` : ''}${w.heat ? ' · heats up' : ''}${w.charge ? ` · charges for ${w.charge} s` : ''}`;
