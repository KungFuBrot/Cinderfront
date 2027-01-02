// Small helpers for all parts of the simulation
export const hyp = Math.hypot, INF = 65535;
export const has = (d, tag) => d.tags.includes(tag);
// Where the energy of an ability comes from: Survivors have none and pay with ore
export const fuel = p => (p.f === 's' ? 0 : 1);
