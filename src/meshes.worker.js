// Computes one level of detail of one model and hands the arrays over.
import { MODELS } from './models.js';
onmessage = e => {
  const [id, level] = e.data, move = [],
    list = MODELS[id].geo(level).map(g => {
      const attr = Object.entries(g.attributes).map(([n, a]) => (move.push(a.array.buffer), [n, a.array, a.itemSize]));
      move.push(g.index.array.buffer);
      return { index: g.index.array, attr, user: g.userData };
    });
  MODELS[id].cache.length = 0;
  postMessage([id, level, list], move);
};
