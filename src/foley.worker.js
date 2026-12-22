// Computes all sound effects in the background while the menu is showing
import { NAMES, variants, make } from './foley.js';
for (let i = 0; i < 6; i++) for (const n of NAMES) if (i < variants(n)) { const b = make(n, i); postMessage([n, i, b], [b.buffer]); }
