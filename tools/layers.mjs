// Writes the synthesised layers that tools/sfx.py mixes into the recordings. Usage: node tools/layers.mjs <folder>
import fs from 'fs';
import { make } from '../src/foley.js';
const dir = process.argv[2];
fs.mkdirSync(dir, { recursive: true });
for (const n of ['bolt', 'zap', 'beam', 'ray', 'sweep', 'shield']) for (let i = 0; i < 4; i++) fs.writeFileSync(`${dir}/${n}-${i}.f32`, Buffer.from(make(n, i).buffer));
