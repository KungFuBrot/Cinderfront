// Computes the sound effects that have no recording, in the background while the menu is showing. It is told first which
// effects to skip.
import { NAMES, variants, make } from './foley.js';
onmessage = e => {
  for (let i = 0; i < 6; i++)
    for (const n of NAMES) if (i < variants(n) && !e.data.includes(n)) { const b = make(n, i); postMessage([n, i, b], [b.buffer]); }
};
