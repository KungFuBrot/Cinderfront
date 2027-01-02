// Finished games that can be watched again. A match follows completely from how it starts and from what the player orders, so nothing else
// is kept: who, where, the number the dice begin with, and every command with its tick. That is small, but it only works with the same
// rules: RULES in data.js says which ones a game was played with.
import { MAPS } from './map.js';
import { ARENAS, arena, feud, again } from './arena.js';
import { RULES } from './data.js';

const KEY = 'cfGames', MOST = 40,
  DOES = [
    'order', 'unload', 'orderBuild', 'orderLand', 'takeOff', 'ability', 'special', 'train', 'keepOn', 'research', 'study', 'raise', 'cancel', 'setRally',
  ],
  copy = x => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

export const games = () => { try { return JSON.parse(localStorage[KEY]) || []; } catch { return []; } }; // the newest first
function store(l) {
  while (l.length) try { localStorage[KEY] = JSON.stringify(l); return true; } catch { l.pop(); } // no room: the oldest goes
  delete localStorage[KEY];
  return false;
}
export const keep = g => store([g, ...games()].slice(0, MOST));
export const forget = id => { store(games().filter(g => g.id !== id)); };

// Writes down what is ordered from outside while the match runs. What the computer orders happens inside of a step, and it will order the
// same again
export function record(ses) {
  const s = ses.sim, log = [];
  let deep = 0;
  for (const c of DOES) {
    const f = s[c];
    s[c] = (...a) => {
      if (ses.busy || deep) return f.apply(s, a);
      log.push([s.tick, c, a.map(copy)]);
      deep++;
      try { return f.apply(s, a); } finally { deep--; }
    };
  }
  return log;
}

// What to keep of a match that is over
export const game = ({ mis, sim, result, time, tape, m }) => ({
  id: Date.now(), v: RULES, ...mis.tape, ...tape, time, end: result.winner ?? (result.win ? 0 : 1), left: m.left || [0, 1].map(p => sim.homes(p).length),
});
// The same match once more, for somebody who only watches
export function replay(g) {
  const map = (g.kind === 'army' ? ARENAS : MAPS)[g.map],
    mis = g.kind === 'army' ? arena(...g.sides, map, g.rich) : g.kind === 'bases' ? feud(...g.sides, map, g.rich) : again(...g.sides, map);
  return { ...mis, title: 'Saved game', tape: g, replay: g };
}
export const playable = g => g.v === RULES && !!(g.kind === 'army' ? ARENAS : MAPS)[g.map];
