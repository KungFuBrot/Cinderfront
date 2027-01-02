// The Inquisitor of the Elites: a fighting machine that comes in six pieces, puts itself together and turns into an aircraft and back.
// One body for both: u.sg 0 stands on two legs, 1 flies. u.kit: how much of the delivery is still to be done, 1 all of it, 0 nothing
import { C, D, L, S, T, B, R, X, pair, put, ringOf, ca, sa, fine } from '../shapes.js';
import { biped, spike, kick, sin, abs, ss, swing, twitch, nz } from './kit.js';

// upper arm with a shoulder as broad as a door
const upper = s => [
  S('dark', .2, 0, 0, 0), T('shellw', [.46, .36], [.34, .22], .3, 0, .15, s * .09, s * .16), T('shelln', [.5, .4], [.48, .38], .09, 0, -.01, s * .09, s * .16), T('team', [.2, .2], [.14, .12], .025, 0, .31, s * .12, s * .16),
  ...fine(pair(q => B('gold', .035, .12, .2, q * .215, .13, s * .1, 0, 0, q * .2))), L('under', .11, .1, [0, 0, 0], [0, -.46, 0]), T('shellw', [.2, .2], [.25, .24], .22, .02, -.25, s * .02),
  C('dark', .13, .13, .3, 0, -.46, 0, 1.57, 0, 0, 18), C('gold', .065, .065, .32, 0, -.46, 0, 1.57, 0, 0, 14),
];
// A forearm as heavy as a hammer, and a fist with light in its knuckles
const fore = s => [
  T('shellw', [.34, .32], [.27, .26], .4, .01, -.27, 0), T('shelln', [.1, .2], [.08, .15], .36, .16, -.26, 0), T('shelln', [.2, .07], [.16, .05], .34, 0, -.27, s * .16), B('glowB', .014, .2, .035, .215, -.28, 0),
  C('silver', .03, .03, .36, -.15, -.25, 0, 0, 0, .04, 12), R('gold', .165, .016, 0, -.465, 0, 1.57), C('dark', .11, .12, .08, 0, -.49, 0),
  X('dark', [0, -.6, 0], [.12, .075, .115], .035), ...[-.085, -.028, .028, .085].map(z => X('shelln', [.1, -.625, z], [.045, .06, .024], .012)), X('dark', [.03, -.58, s * -.13], [.07, .035, .03], .015),
  ...[-.085, -.028, .028, .085].map(z => S('glowB', .016, .03, -.68, z, 1.4, .6, 1)),
];
// Wings hang down the back like a cloak. s: side; length along z, edge in front along y
const wing = s => [
  C('dark', .09, .09, .2, 0, 0, 0, 1.57, 0, 0, 16), T('shellw', [.1, .78], [.05, .36], 1.15, 0, -.16, s * .66, s * 1.32), T('shelln', [.12, .5], [.07, .24], .7, .0, -.1, s * .42, s * 1.32), T('team', [.055, .3], [.045, .25], .2, -.022, -.235, s * 1.05, s * 1.32),
  L('gold', .022, .012, [0, .25, s * .12], [0, -.12, s * 1.24]), T('shelln', [.3, .035], [.16, .025], .3, 0, -.32, s * 1.25, 0), S('blinkB', .025, 0, -.1, s * 1.25),
  // four missiles on the side that looks down in flight
  T('shelln', [.1, .34], [.08, .3], .34, .09, -.1, s * .62), ...[-.11, -.037, .037, .11].map(z => [C('silver', .03, .03, .46, .15, -.06, s * .62 + z, 0, 0, 0, 12), S('glowR', .03, .15, .18, s * .62 + z, 1, 1.5, 1)]).flat(),
];
const inquisitor = id => biped(id, {
  k: 2.2, wide: .135, aw: .37, ay: .335, hy: .47, hx: .05, hold: 1, pace: 4.4,
  hip: [
    T('shelln', [.44, .46], [.52, .58], .26, 0, .03, 0), T('shellw', [.1, .2], [.13, .32], .34, .27, -.07, 0, 0, 0, .12), T('shellw', [.1, .2], [.12, .32], .3, -.27, -.05, 0, 0, 0, -.12),
    C('gold', .06, .06, .03, .35, .0, 0, 0, 0, 1.69, 18), S('glowB', .034, .365, .0, 0, .5, 1, 1), ...pair(s => [C('dark', .16, .16, .12, 0, 0, s * .28, 1.57, 0, 0, 18), T('shellw', [.3, .05], [.24, .07], .26, 0, .0, s * .4, s * -.16)]),
  ],
  leg: [
    C('dark', .155, .155, .28, 0, 0, 0, 1.57, 0, 0, 18), L('under', .12, .1, [0, 0, 0], [0, -.55, 0]), T('shellw', [.27, .26], [.36, .33], .36, .02, -.24, 0), T('shelln', [.07, .18], [.09, .22], .32, .2, -.21, 0), B('glowB', .012, .12, .03, .246, -.2, 0),
    C('silver', .028, .028, .42, -.16, -.28, 0, 0, 0, .08, 12), C('dark', .125, .125, .33, 0, -.55, 0, 1.57, 0, 0, 18), C('gold', .06, .06, .36, 0, -.55, 0, 1.57, 0, 0, 14),
  ],
  shin: [
    L('under', .1, .09, [0, 0, 0], [0, -.48, 0]), T('shellw', [.42, .37], [.31, .28], .4, -.02, -.25, 0), T('shelln', [.1, .28], [.1, .16], .26, .2, -.3, 0), T('shelln', [.09, .24], [.13, .18], .24, .2, .0, 0, 0, 0, -.12), S('gold', .04, .275, .01, 0, .5, 1, 1),
    // what carries it: a drive in each calf
    C('shelln', .12, .135, .3, -.24, -.22, 0, 0, 0, 0, 18), S('shellw', .12, -.24, -.07, 0, 1, .6, 1), C('dark', .1, .125, .09, -.24, -.4, 0, 0, 0, 0, 18), S('glowB', .095, -.24, -.435, 0, 1, .4, 1), R('gold', .125, .012, -.24, -.35, 0, 1.57),
    ...pair(s => [T('shelln', [.16, .03], [.26, .035], .32, -.17, -.2, s * .2), T('team', [.1, .034], [.13, .036], .1, -.18, -.28, s * .2)]),
  ],
  torso: [
    C('under', .24, .27, .26, 0, .07, 0, 0, 0, 0, 18), ...[.01, .09, .17].map(y => R('shelln', .255, .028, 0, y, 0, 1.57)), T('shellw', [.54, .68], [.76, 1.04], .4, .02, .42, 0), T('shellw', [.76, 1.04], [.54, .8], .2, .02, .72, 0),
    ...pair(s => [
      T('shelln', [.1, .3], [.1, .36], .26, .36, .62, s * .29, 0, s * -.14, .06), B('team', .02, .06, .2, .425, .66, s * .3, 0, s * -.14, .06), T('shellw', [.16, .1], [.2, .14], .3, .27, .29, s * .27, 0, 0, -.2), B('glowB', .014, .02, .14, .36, .23, s * .2, 0, s * .1, 0),
      // air goes in beside the head, and behind it stand the barrels of two machine guns
      T('shelln', [.3, .2], [.26, .16], .2, -.06, .86, s * .33), B('dark', .2, .012, .12, -.06, .965, s * .33), ...fine([-.05, 0, .05].map(x => B('silver', .012, .016, .13, -.06 + x, .972, s * .33))),
      T('shelln', [.16, .14], [.13, .11], .36, -.3, .82, s * .33), ...[-.032, .032].map(z => L('silver', .021, .019, [-.3, .95, s * .33 + z], [-.3, 1.34, s * .33 + z])), C('dark', .065, .065, .07, -.3, 1.2, s * .33, 0, 0, 0, 14),
    ]),
    // the turbine in its chest
    C('dark', .215, .24, .1, .39, .44, 0, 0, 0, -1.5, 26), R('gold', .215, .022, .435, .443, 0, 0, 1.57, 0, 30), S('glowB', .165, .42, .443, 0, .25, 1, 1), ...ringOf(7, a => L('silver', .018, .012, [.462, .443 + ca(a) * .05, sa(a) * .05], [.44, .443 + ca(a + .5) * .19, sa(a + .5) * .19])), S('mirror', .055, .46, .443, 0, .6, 1, 1),
    C('shelln', .25, .32, .16, .04, .86, 0, 0, 0, 0, 22), R('gold', .25, .017, .04, .94, 0, 1.57), C('dark', .16, .16, 1.28, 0, .73, 0, 1.57, 0, 0, 18), T('shelln', [.24, .5], [.2, .42], .6, -.38, .5, 0), B('runB', .014, .34, .06, -.5, .5, .15), B('runB', .014, .34, .06, -.5, .5, -.15),
  ],
  head: put([
    // a knight without a face: a cross of light, and a crest of gold
    T('shellw', [.25, .24], [.2, .18], .2, 0, .1, 0), S('shellw', .13, -.01, .2, 0, 1.02, .62, .9), T('dark', [.03, .17], [.03, .19], .17, .122, .1, 0), B('glowB', .03, .032, .165, .132, .125, 0), B('glowB', .03, .15, .03, .134, .095, 0),
    T('shellw', [.08, .1], [.05, .16], .07, .11, .0, 0, 0, 0, .15), ...pair(s => [T('shelln', [.16, .04], [.1, .03], .22, -.02, .13, s * .135), L('gold', .018, .004, [.12, .2, s * .012], [.06, .4, s * .17]), C('gold', .035, .035, .025, 0, .1, s * .16, 1.57, 0, 0, 14)]),
    T('team', [.2, .03], [.1, .02], .09, -.01, .285, 0), T('gold', [.02, .05], [.01, .03], .07, .135, .2, 0), L('silver', .007, .003, [-.08, .2, .1], [-.16, .48, .13]),
    C('dark', .075, .1, .26, 0, -.08, 0, 0, 0, 0, 16),
  ], 0, -.02, 0, 1.32),
  armL: upper(-1), armR: upper(1),
  extra: {
    foreL: ['armL', [0, -.46, 0], ...fore(-1)], foreR: ['armR', [0, -.46, 0], ...fore(1)],
    ...Object.fromEntries(['L', 'R'].map(n => ['ft' + n, [
      'shin' + n, [0, -.5, 0], S('dark', .1, 0, .01, 0), T('shellw', [.58, .33], [.3, .25], .14, .05, -.01, 0), T('shelln', [.16, .35], [.1, .27], .11, .3, -.03, 0), B('dark', .68, .04, .36, .05, -.075, 0), B('gold', .02, .025, .2, .385, -.02, 0),
    ]])),
    wingL: ['torso', [-.5, .74, -.2], ...wing(-1)], wingR: ['torso', [-.5, .74, .2], ...wing(1)],
    // the nose with the cockpit lies on the back, and slides over the head
    nose: [
      'torso', [-.56, .2, 0], T('shellw', [.32, .44], [.25, .34], .5, 0, .1, 0), T('shellw', [.25, .34], [.05, .07], .6, .01, .65, 0), T('shelln', [.1, .3], [.06, .14], .7, .1, .36, 0), spike(.03, [.01, .94, 0], [.01, 1.16, 0], 'gold'),
      S('mirror', .13, -.13, .38, 0, .62, 2, .9), T('team', [.02, .14], [.02, .2], .2, -.165, -.02, 0),
    ],
  },
  anim: (P, u) => {
    const g = u.sg, a = ss(g, 0, .4), b = ss(g, .15, .8), c = ss(g, .3, .9), n = ss(g, .6, 1), m = u.mv * (1 - a), on = 1 - a, crouch = ss(g, 0, .1) * (1 - ss(g, .12, .4)),
      e = Math.max(u.engaged || 0, u.a < 1.2 ? 1 : 0) * on, z = u.a < .5 && g < .05 ? 1 : 0, hit = z * ss(u.a, 0, .1) * (1 - ss(u.a, .2, .46)), now = u.shots % 4,
      // one, two, an uppercut, and then it turns on its heel and the boot arrives
      jab = now === 1 ? hit : 0, cross = now === 2 ? hit : 0, upper = now === 3 ? hit : 0, spin = now === 0 && u.shots > 0 ? z * ss(u.a, 0, .3) : 0, boot = now === 0 && u.shots > 0 ? z * ss(u.a, .1, .22) * (1 - ss(u.a, .32, .49)) : 0, bob = sin(u.t * 5.2) * e * (1 - u.mv);
    P.legL.rz = P.legL.rz * on + e * (1 - m) * (.34 - boot * .2) + crouch * .9;
    P.shinL.rz = P.shinL.rz * on - e * (1 - m) * (.42 - boot * .2) - crouch * 1.5;
    P.legR.rz = P.legR.rz * on - e * (1 - m) * (1 - boot) * .22 + boot * 1.5 + crouch * .4;
    P.shinR.rz = P.shinR.rz * on - e * (1 - m) * (1 - boot) * .3 - crouch * 1.2;
    P.legR.rx = -boot * .25;
    P.ftL.rz = -a * 1.5 + e * (1 - m) * .08 + crouch * .6;
    P.ftR.rz = -a * 1.5 + e * (1 - m) * (1 - boot) * .5 + crouch * .8;
    P.hip.ry = P.hip.ry * on - spin * 6.2832;
    P.hip.rx = P.hip.rx * on + sin(u.t * 1.3) * .05 * b;
    P.hip.z *= on;
    P.hip.rz = -1.48 * b + (u.mv * -.06 + kick(u.a, .1) * .02) * b;
    P.hip.y = -b * .55 + sin(u.t * 1.9) * .06 * b + bob * .02;
    P.torso.rz = P.torso.rz * on - e * .12 + boot * .5 + upper * .16;
    P.torso.ry = P.torso.ry * on + e * (1 - boot) * -.25 - jab * .35 + cross * .95 - upper * .5;
    P.torso.rx = P.torso.rx * on;
    P.head.ry = P.head.ry * on + e * .2 + (1 - u.mv) * (1 - e) * on * twitch(u.t, 3, 2.1) * .3;
    P.head.y = -ss(g, .25, .7) * .62;
    // arms: swing while it walks, guard in front of the chin, folded to the body in flight
    P.armL.rz = (P.armL.rz * (1 - e) + e * .75) * on + jab * .85 + upper * 1.45 - cross * .2 + crouch * -.5;
    P.armR.rz = (P.armR.rz * (1 - e) + e * .55) * on + cross * 1.05 - jab * .1 + crouch * -.5;
    P.armL.rx = (.1 - e * .12) * on - .02 * a;
    P.armR.rx = -(.1 - e * .12) * on + .02 * a;
    P.foreL.rz = (.28 + m * .7 + e * 1.35 + bob * .05) * on - jab * 1.55 - upper * .6;
    P.foreR.rz = (.28 + m * .7 + e * 1.6 - bob * .05) * on - cross * 1.8;
    // wings: a cloak on the ground, wide open in the air
    P.wingL.rx = -1.2 * (1 - c) - m * .1 + nz(u.t * .8, 1) * .03;
    P.wingR.rx = 1.2 * (1 - c) + m * .1 + nz(u.t * .8, 2) * .03;
    P.wingL.ry = -.3 * (1 - c) - spin * (1 - spin) * 1.6;
    P.wingR.ry = .3 * (1 - c) + spin * (1 - spin) * 1.6;
    P.wingL.rz = P.wingR.rz = m * -.18 + crouch * .2;
    P.nose.x = n * .56;
    P.nose.y = -.2 * (1 - n) + n * .68;
    if (u.kit) { // six boxes stand in a ring. Hips first, then the legs, the chest, both arms, and at last it stretches
      const k = 1 - u.kit, h = ss(k, .22, .33), r = ss(k, .33, .45), l = ss(k, .4, .52), t = ss(k, .52, .65), q = ss(k, .64, .75), w = ss(k, .7, .81), up = ss(k, .8, .87) * (1 - ss(k, .93, 1)),
        hx = (1 - h) * 2, hy = (1 - h) * -.7 + sin(h * 3.14) * .25, tx = (1 - t) * -2 - hx * (1 - t), ty = (1 - t) * (-.92 - hy) + sin(t * 3.14) * .55;
      P.hip.x = hx;
      P.hip.y += hy;
      P.legR.x = (1 - r) * (1 - hx);
      P.legL.x = (1 - l) * (1 - hx);
      P.legR.y = -(1 - r) * hy;
      P.legL.y = -(1 - l) * hy;
      P.legR.z = (1 - r) * 1.435;
      P.legL.z = (1 - l) * -1.435;
      P.torso.x = tx;
      P.torso.y = ty;
      P.armR.x = (1 - q) * (-1 - tx);
      P.armL.x = (1 - w) * (-1 - tx);
      P.armR.y = (1 - q) * (-1.05 - ty - hy) + sin(q * 3.14) * .4;
      P.armL.y = (1 - w) * (-1.05 - ty - hy) + sin(w * 3.14) * .4;
      P.armR.z = (1 - q) * .92;
      P.armL.z = (1 - w) * -.92;
      P.armR.ry = (1 - q) * 6.28;
      P.armL.ry = (1 - w) * -6.28;
      P.head.y = -.34 * (1 - ss(k, .8, .86));
      P.wingL.rx += up * 1.1;
      P.wingR.rx -= up * 1.1;
      P.armL.rz += up * .5;
      P.armR.rz += up * .5;
      P.armL.rx += up * .9;
      P.armR.rx -= up * .9;
      P.foreL.rz += up * 1.2;
      P.foreR.rz += up * 1.2;
      P.torso.rz += up * .14;
    }
  },
  opt: { h: 2.75, muzzle: [.95, 1.5, .2] },
});
inquisitor('e_inq');
