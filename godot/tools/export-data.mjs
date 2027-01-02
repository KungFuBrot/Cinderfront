// Writes the numbers and texts of the browser version to godot/data, so that both versions start from the same balance.
// node godot/tools/export-data.mjs
import fs from 'fs';
import { UNITS, BUILDINGS, DEF, ABILITIES, FACTIONS, UPGRADES, TIER } from '../../src/data.js';
const out = (n, o) => fs.writeFileSync(new URL(`../data/${n}.json`, import.meta.url), JSON.stringify(o, null, 1) + '\n');
const list = o => Object.values(o).map(d => ({ ...d, req: d.req ? [].concat(d.req) : undefined, cloudR: undefined }));
out('units', list({ ...UNITS, ...Object.fromEntries(Object.entries(DEF).filter(([, d]) => d.base)) }));
out('buildings', list(BUILDINGS));
out('abilities', Object.values(ABILITIES));
out('factions', Object.values(FACTIONS));
out('upgrades', { ...UPGRADES, look: TIER.look });
// missions.json, glyphs.json and lore.json are edited by hand since the campaign was extended
