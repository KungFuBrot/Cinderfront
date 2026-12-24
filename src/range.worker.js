// Runs the test of the proving ground in the background and sends one row after the other
import { entries, measure } from './range.js';
const l = entries();
l.forEach((e, i) => postMessage({ row: measure(e), k: (i + 1) / l.length }));
