// Scenery: rocks, plants and ruins of the three landscapes
import * as THREE from '../../vendor/three.module.js';
import { sh, O, ringOf, ca, sa, C, S, L, B, R, gear } from '../shapes.js';
import { def } from './kit.js';

def('ore', {
  a: [
    '', [0, 0, 0], sh(new THREE.DodecahedronGeometry(.42), 'rock', 0, .1, 0), O('ore', .3, .05, .42, .02, .8, 1.9, .8),
    O('ore', .22, -.25, .3, .15, .8, 1.8, .8, .6), O('ore', .2, .25, .28, -.2, .8, 1.7, .8, 1), O('ore', .14, .1, .24, .32, .8, 1.6, .8),
  ],
});
// What a worker carries home: a handful of ore with a rope around it
def('load_ore', {
  a: [
    '', [0, 0, 0], sh(new THREE.DodecahedronGeometry(.12), 'rock', 0, -.04, 0, 0, 0, 0, 1.2, .8, 1.2), O('ore', .13, .0, .1, .0, .8, 1.7, .8), O('ore', .11, -.12, .05, .05, .8, 1.6, .8, .7), O('ore', .1, .12, .05, -.05, .8, 1.6, .8, .9), O('ore', .09, .03, .03, .13, .8, 1.5, .8), O('ore', .08, -.03, .02, -.13, .8, 1.5, .8),
    R('rope', .16, .016, 0, .0, 0, 1.57), S('glowB', .05, 0, .06, 0, 1.6, 1, 1.6),
  ],
}, null, { h: .4 });
// What is left of a machine that blew up: not its body, just plates, pipes and a wheel
def('scrap', {
  a: [
    '', [0, 0, 0], S('char', .62, 0, -.3, 0, 1.25, .62, 1.1), S('coal', .3, .42, -.1, .3, 1.2, .5, 1),
    S('coal', .26, -.44, -.08, -.22, 1.2, .5, 1),
    B('char', .74, .05, .5, .1, .14, -.16, .28, .5, .22), B('iron', .56, .05, .4, -.34, .12, .2, -.25, 1.1, -.18),
    B('rust', .44, .045, .3, .36, .12, .32, .4, 2, .1),
    B('coal', .5, .04, .34, -.12, .24, -.02, .5, .3, .55),
    ...gear('iron', .24, 9, .07).map(s => (s.g.rotateX(1.1).translate(.5, .2, -.32), s)),
    R('char', .19, .055, -.5, .13, -.42, 1.35, .3, 0), L('char', .05, .045, [-.7, .05, .1], [.05, .34, .34]),
    L('rust', .035, .03, [.72, .04, .02], [.12, .4, -.2]),
    L('iron', .022, .02, [-.2, .1, -.55], [-.42, .5, -.3]), L('copper', .02, .018, [.2, .2, .1], [.34, .52, .16]),
    B('char', .2, .16, .22, .2, .16, .5, .3, .7, .2),
    ...[0, 1, 2, 3, 4, 5].map(i => B(
      i % 2 ? 'char' : 'rust', .14, .03, .1, ca(i * 1.9) * (.75 + i % 3 * .12), .03, sa(i * 1.9) * (.7 + i % 2 * .2), .1, i, .15
    )),
  ],
});
// What is left of a creature
def('meat', {
  a: [
    '', [0, 0, 0], S('sinew', .3, 0, .02, 0, 1.5, .4, 1.1), S('sinew', .2, .3, .02, .2, 1.3, .45, 1),
    S('hide', .17, -.28, .02, .16, 1.3, .45, 1), S('hide', .13, .05, .1, -.14, 1.6, .6, 1),
    ...[0, 1, 2].map(k => L('bone', .03, .012, [-.18 + k * .14, .06, -.1], [-.12 + k * .14, .3 - k * .04, .1])),
    L('sinew', .05, .02, [-.3, .05, 0], [-.68, .02, -.14]), L('sinew', .05, .02, [.3, .05, -.1], [.62, .02, -.34]),
    B('rust', .2, .05, .26, .16, .09, -.2, .3, .5, .25),
  ],
});
const prop = (id, ...s) => def(id, { a: ['', [0, 0, 0], ...s] });
prop('p_ash0', C('rust', .4, .55, 3.4, 0, 1.6, 0, .05, 0, .1), R('iron', .48, .06, .1, 2.6, 0, 1.57), C(
  'rust', .3, .3, 1.4, .9, .4, .3, 0, .4, 1.4
));
prop('p_ash1', ...gear('rust', 1.5, 14, .25).map(s => (s.g.rotateX(1.2).translate(0, .6, 0), s)));
prop(
  'p_ash2', L('iron', .12, .1, [-1, 0, -.5], [-.3, 3.2, 0], 4), L('iron', .12, .1, [1, 0, -.5], [.3, 3.2, 0], 4),
  B('rust', 1.6, .1, .1, 0, 1.4, -.25), B('rust', 1.2, .1, .1, 0, 2.2, -.12)
);
prop('p_ash3', sh(new THREE.DodecahedronGeometry(1), 'rock', 0, .3, 0, .3, .5, 0, 1.2, .9, 1), sh(
  new THREE.DodecahedronGeometry(.6), 'rock', 1, .1, .4
));
prop(
  'p_rot0', L('sinew', .35, .18, [0, 0, 0], [.2, 2, .1], 8), S('pale', .9, .2, 2.1, .1, 1.2, .4, 1.2),
  ...ringOf(5, a => [S('glowG', .1, .2 + ca(a) * .7, 1.95, .1 + sa(a) * .7)])
);
prop(
  'p_rot1',
  ...[-.8, -.3, .2, .7].flatMap(x => [
    L('bone', .14, .05, [x, 0, .8], [x + .1, 1.9, .2]), L('bone', .14, .05, [x, 0, -.8], [x + .1, 1.9, -.2]),
  ])
);
prop(
  'p_rot2', S('sinew', .7, 0, .2, 0, 1.2, .7, 1), S('glowG', .22, .3, .6, .2), S('glowG', .15, -.4, .5, -.1),
  C('rust', .15, .2, 1.4, -.3, .7, .5, .3)
);
prop('p_rot3', L('moss', .25, .05, [0, 0, 0], [.4, 2.6, 0]), L('moss', .1, .02, [.2, 1.4, 0], [1, 2, .5]), L(
  'moss', .1, .02, [.25, 1.7, 0], [-.5, 2.4, -.4]
));
prop('p_aether0', O('aether', .7, 0, 1, 0, .8, 2.2, .8), O('aether', .4, .7, .5, .3, .8, 1.8, .8), sh(
  new THREE.DodecahedronGeometry(.7), 'stone', 0, .1, 0
));
prop('p_aether1', sh(new THREE.CylinderGeometry(.4, .55, 2.6, 6), 'stone', 0, 1.2, 0, .1, 0, .16), B(
  'gold', 1.1, .12, 1.1, -.2, 2.2, 0, .1, 0, .16
));
prop('p_aether2', ...gear('silver', 1.4, 12, .2).map(s => (s.g.rotateZ(1.1).translate(0, .7, 0), s)));
prop(
  'p_aether3', B('slate', 2, 1.4, .4, 0, .6, 0, 0, .3, .08), B('gold', 1, .1, .42, 0, 1.2, .05, 0, .3, .08),
  sh(new THREE.DodecahedronGeometry(.5), 'stone', 1, .1, .5)
);
