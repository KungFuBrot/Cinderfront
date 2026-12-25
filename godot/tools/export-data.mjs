// Writes the numbers and texts of the browser version to godot/data, so that both versions start from the same balance.
// node godot/tools/export-data.mjs
import fs from 'fs';
import { UNITS, BUILDINGS, ABILITIES, FACTIONS, UPGRADES, TIER } from '../../src/data.js';
import { MISSIONS } from '../../src/missions.js';
const out = (n, o) => fs.writeFileSync(new URL(`../data/${n}.json`, import.meta.url), JSON.stringify(o, null, 1) + '\n');
const list = o => Object.values(o).map(d => ({ ...d, req: d.req ? [].concat(d.req) : undefined, cloudR: undefined }));
out('units', list(UNITS));
out('buildings', list(BUILDINGS));
out('abilities', Object.values(ABILITIES));
out('factions', Object.values(FACTIONS));
out('upgrades', { ...UPGRADES, look: TIER.look });
out('missions', Object.entries(MISSIONS).map(([id, m]) => ({ id, f: m.f, n: m.n, title: m.title, place: m.place, brief: m.brief, after: m.after, map: m.map, players: m.players })));
