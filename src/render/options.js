// Graphics settings. Every part can be changed on its own, a preset sets all of them at once.
// [key, name, choices from cheap to expensive]
export const OPTIONS = [
  ['models', 'Models', ['Simple', 'Reduced', 'Medium', 'Fine', 'Very fine']],
  ['surface', 'Surfaces', ['Plain', 'Detailed']],
  ['shadows', 'Shadows', ['Off', 'Low', 'Medium', 'High', 'Very high']],
  ['effects', 'Smoke and explosions', ['Few', 'Reduced', 'Full']],
  ['nature', 'Plants and animals', ['Few', 'Reduced', 'Full']],
  ['edges', 'Smooth edges', ['Off', 'Fast', 'Good', 'Best']],
  ['glow', 'Glow', ['Off', 'On']],
];
const all = l => Object.fromEntries(OPTIONS.map(([k], i) => [k, l[i]]));
// cap: most pixels per CSS pixel while the resolution is on automatic
export const PRESETS = {
  min: { n: 'Very low', cap: .75, ...all([0, 0, 0, 0, 0, 0, 0]) },
  low: { n: 'Low', cap: 1, ...all([1, 0, 1, 1, 1, 1, 0]) },
  mid: { n: 'Medium', cap: 2, ...all([2, 1, 2, 2, 2, 2, 1]) },
  high: { n: 'High', cap: 2, ...all([3, 1, 3, 2, 2, 3, 1]) },
  max: { n: 'Very high', cap: 2, ...all([4, 1, 4, 2, 2, 3, 1]) },
};
// Pixels per world unit from which the finest and the middle level are used, and how many corners one picture may have
export const MODELS_AT = [
  { fine: 1e9, mid: 1e9, max: 9e4 }, { fine: 1e9, mid: 34, max: 1.4e5 }, { fine: 78, mid: 21, max: 2.2e5 },
  { fine: 48, mid: 0, max: 1.4e6 },
  { fine: 24, mid: 0, max: 4e6 },
];
export const SHADOW = [0, 512, 1024, 2048, 4096], PARTICLES = [.35, .65, 1], GROWTH = [0, .4, 1];
export const RATES = [[0, 'As fast as possible'], [60, '60 per second'], [30, '30 per second, quiet and cool']];

// What the player has chosen; strong defaults only for graphics cards that can take them
export function load(gpu) {
  const name = localStorage.cfQuality in PRESETS || localStorage.cfQuality === 'own'
      ? localStorage.cfQuality
      : /Intel|UHD|Iris|Swift|llvmpipe|Mali|Adreno/i.test(gpu) ? 'mid'
      : 'high', g = { ...PRESETS[name === 'own' ? 'mid' : name], name };
  if (name === 'own') { try { Object.assign(g, JSON.parse(localStorage.cfGfx)); } catch { g.name = 'mid'; } }
  return g;
}
export function save(g) {
  localStorage.cfQuality = g.name;
  if (g.name === 'own') localStorage.cfGfx = JSON.stringify(g);
}
