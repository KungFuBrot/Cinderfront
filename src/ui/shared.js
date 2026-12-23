// Keys and helpers for all parts of the interface
export const $ = id => document.getElementById(id), hyp = Math.hypot;
export const KEYS = [
  'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB',
];
// Keys are bound by position; the labels follow the user's keyboard layout (Z and Y swap on German keyboards)
export const CAP = KEYS.map(k => k[3]);
navigator.keyboard?.getLayoutMap?.().then(m => KEYS.forEach((k, i) => (CAP[i] = (m.get(k) || CAP[i]).toUpperCase()))).catch(() => {});
