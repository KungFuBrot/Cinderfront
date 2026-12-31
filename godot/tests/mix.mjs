// Run a real Godot mixer without playing anything through the speakers.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const game = fileURLToPath(new URL('../', import.meta.url));
const steps = [
  'scale:.5', 'tales:on', 'levels:0,0,0,.7', 'mission:s1', 'listen:start', 'mix:line', 'wait:.55', 'listen:voice',
  'call:Pause,true', 'wait:.5', 'listen:tail', 'wait:.5', 'listen:paused', 'call:Pause,false', 'wait:.5', 'mix:resume',
  'levels:0,0,0,0', 'wait:.3', 'listen:stop', 'sound:boom', 'wait:.6', 'listen:silent',
  'levels:0,1,0,0', 'wait:1', 'listen:wind', 'field', 'levels:.7,0,0,0', 'listen:field',
  'sound:boom,1,-.8', 'wait:.8', 'listen:boom', 'levels:0,0,.5,0', 'wait:.6', 'listen:tail',
  ...Array(4).fill('heat:.05;wait:.8'), 'mix:rare', 'listen:music', 'heat:1', 'wait:1.55', 'mix:battle',
  'call:Pause,true', 'wait:1.5', 'mix:pause', 'call:Pause,false', 'wait:1.35', 'mix:return', 'wait:6', 'mix:calm',
];
const log = execFileSync(process.argv[2] || 'godot', [
  '--path', game, '--windowed', '--audio-driver', 'Dummy', '--quit-after', '6000',
  '--', 'tour', 'w=1024', 'h=640', 'do=' + steps.join(';'),
], { encoding: 'utf8', windowsHide: true, timeout: 180000 });

function read(label, pattern) {
  const line = log.split('\n').find(s => s.startsWith('fps - ' + label));
  const match = line?.match(pattern);
  assert.ok(match, 'Missing measurement ' + label + '\n' + log);
  return Number(match[1]);
}
const rms = name => read(name + ':', /left ([\d.]+)/);
const story = name => read(name + ' battle', /story ([\d.]+)/);
const battle = name => read(name + ' battle', /battle ([\d.]+)/);
assert.ok(rms('voice') > .001);
assert.equal(rms('paused'), 0);
const elapsed = story('resume') - story('line');
assert.ok(elapsed > 0 && elapsed < 3, 'Dialogue lost its place');
assert.equal(rms('silent'), 0);
assert.ok(rms('wind') > .0001);
assert.ok(rms('boom') > .01 && rms('boom') > read('boom:', /right ([\d.]+)/) * 1.15);
assert.ok(rms('music') > .001);
assert.ok(battle('rare') < .1 && battle('battle') > .7);
assert.ok(battle('pause') < .1 && battle('return') > .25 && battle('calm') < .15);
console.log('Audio levels, panning, dialogue and battle music OK');
