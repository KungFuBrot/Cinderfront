// Writes the few effects without a recording, which the browser version computes while it runs, as one WAV file with an index.
// node godot/tools/sounds.mjs
import fs from 'fs';
import { NAMES, ALIAS, RATE, variants, make } from '../../src/foley.js';
const at = f => new URL(`../assets/sound/${f}`, import.meta.url), known = Object.keys(JSON.parse(fs.readFileSync(at('sfx.json')))), index = {}, parts = [];
let n = 0;
for (const name of NAMES) if (!known.includes(name)) for (let i = 0; i < variants(name); i++) {
  const b = make(name, i);
  (index[name] ||= []).push([n / RATE, b.length / RATE]);
  parts.push(b);
  n += b.length;
}
const w = Buffer.alloc(44 + n * 2);
w.write('RIFF', 0); w.writeUInt32LE(36 + n * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22);
w.writeUInt32LE(RATE, 24); w.writeUInt32LE(RATE * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 2, 40);
let o = 44;
for (const b of parts) for (const x of b) { w.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), o); o += 2; }
fs.writeFileSync(at('foley.pcm'), w);
fs.writeFileSync(at('foley.json'), JSON.stringify({ alias: ALIAS, index }));
console.log(Object.keys(index).join(' '), (n / RATE).toFixed(1) + ' s');
