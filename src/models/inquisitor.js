// The Inquisitor of the Elites: a fighting machine that comes in six pieces, puts itself together and turns into an aircraft and back.
// One body for both: u.sg 0 stands on two legs, 1 flies. u.kit: how much of the delivery is still to be done, 1 all of it, 0 nothing
// On the way from one to the other every part has its turn: see the list at the top of anim. View.Units.cs (locks) adds sparks to it
import { C, L, S, T, B, R, X, pair, put, ringOf, ca, sa, fine } from '../shapes.js';
import { biped, spike, kick, sin, ss, twitch, nz } from './kit.js';

// upper arm, and a shoulder as broad as a door that flaps up when the arm folds away
const upper = s => [
  S('dark', .2, 0, 0, 0), L('under', .11, .1, [0, 0, 0], [0, -.46, 0]), T('shellw', [.2, .2], [.25, .24], .22, .02, -.25, s * .02),
  C('silver', .03, .03, .3, -.1, -.24, s * .1, 0, 0, 0, 12), C('dark', .13, .13, .3, 0, -.46, 0, 1.57, 0, 0, 18), C('gold', .065, .065, .32, 0, -.46, 0, 1.57, 0, 0, 14),
];
const pad = s => [
  T('shellw', [.46, .36], [.34, .22], .3, 0, .15, s * .09, s * .16), T('shelln', [.5, .4], [.48, .38], .09, 0, -.01, s * .09, s * .16), T('team', [.2, .2], [.14, .12], .025, 0, .31, s * .12, s * .16),
  ...fine(pair(q => B('gold', .035, .12, .2, q * .215, .13, s * .1, 0, 0, q * .2))), B('glowB', .26, .02, .03, 0, .02, s * .285, s * .16),
];
// A forearm as heavy as a hammer, and a fist with light in its knuckles that disappears in the sleeve
const fore = s => [
  T('shellw', [.34, .32], [.27, .26], .4, .01, -.27, 0), T('shelln', [.1, .2], [.08, .15], .36, .16, -.26, 0), T('shelln', [.2, .07], [.16, .05], .34, 0, -.27, s * .16), B('glowB', .014, .2, .035, .215, -.28, 0),
  C('silver', .03, .03, .36, -.15, -.25, 0, 0, 0, .04, 12), R('gold', .165, .016, 0, -.465, 0, 1.57), R('dark', .13, .03, 0, -.48, 0, 1.57),
];
const hand = s => [
  C('dark', .11, .12, .08, 0, 0, 0), X('dark', [0, -.11, 0], [.12, .075, .115], .035), ...[-.085, -.028, .028, .085].map(z => X('shelln', [.1, -.135, z], [.045, .06, .024], .012)),
  X('dark', [.03, -.09, s * -.13], [.07, .035, .03], .015), ...[-.085, -.028, .028, .085].map(z => S('glowB', .016, .03, -.19, z, 1.4, .6, 1)),
];
// Wings hang down the back like a cloak, the outer half folded over the inner one. s: side; length along z, edge in front along y
const wing = s => [
  C('dark', .09, .09, .2, 0, 0, 0, 1.57, 0, 0, 16), T('shellw', [.1, .78], [.072, .55], .63, 0, -.225, s * .408, s * 1.32), T('shelln', [.12, .5], [.085, .3], .56, 0, -.12, s * .37, s * 1.32),
  L('gold', .022, .017, [0, .25, s * .12], [0, .054, s * .713]), C('dark', .045, .045, .5, 0, -.13, s * .71, 0, 0, 0, 14), C('gold', .028, .028, .54, 0, -.13, s * .71, 0, 0, 0, 12),
  ...fine([-.3, -.05].map(y => B('silver', .1, .05, .07, 0, y, s * .66))),
];
const wingtip = s => [
  T('shellw', [.07, .55], [.045, .34], .52, 0, .065, s * .252, s * 1.32), T('team', [.078, .3], [.056, .24], .18, 0, -.06, s * .33, s * 1.32), L('gold', .017, .011, [0, .201, 0], [0, .027, s * .527]),
  T('shelln', [.3, .035], [.16, .025], .3, 0, -.173, s * .537), S('blinkB', .025, 0, .047, s * .537), ...fine([B('dark', .05, .02, .34, 0, -.14, s * .24)]),
];
// four missiles that come out of the wing, on the side that looks down in flight. The places of their tips are in arms.js
const RACK = [-.17, -.06, .05, .16];
const rack = s => [B('dark', .05, .26, .44, -.04, -.04, s * -.005), ...RACK.flatMap(z => [C('silver', .03, .03, .4, .03, -.03, s * z, 0, 0, 0, 12), L('gold', .032, .032, [.03, .1, s * z], [.03, .115, s * z]), S('glowR', .03, .03, .18, s * z, 1, 1.5, 1)])];
const mg = () => [...[-.032, .032].map(z => L('silver', .021, .019, [0, .1, z], [0, .52, z])), C('dark', .065, .065, .07, 0, .38, 0, 0, 0, 0, 14), C('dark', .05, .05, .05, 0, .5, 0, 0, 0, 0, 14), C('gold', .07, .07, .03, 0, .14, 0, 0, 0, 0, 14)];
const canard = s => [T('shellw', [.02, .2], [.015, .1], .26, 0, -.02, s * .15, s * 1.45), L('gold', .011, .007, [0, .09, s * .03], [0, .03, s * .28])];
// tail fins lie along the calves until they are needed
const fin = s => [C('dark', .05, .05, .07, 0, 0, 0, 1.57, 0, 0, 14), T('shellw', [.16, .025], [.3, .035], .44, 0, -.24, 0), T('shelln', [.05, .04], [.05, .045], .42, .11, -.23, 0, 0, 0, .14), B('team', .15, .07, .045, -.01, -.4, 0), S('blinkB', .018, -.08, -.455, 0)];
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
      T('shellw', [.16, .1], [.2, .14], .3, .27, .29, s * .27, 0, 0, -.2), B('glowB', .014, .02, .14, .36, .23, s * .2, 0, s * .1, 0),
      // what the doors hide
      B('dark', .03, .2, .28, .355, .62, s * .29), ...fine([.56, .62, .68].map(y => C('silver', .014, .014, .24, .375, y, s * .29, 1.57, 0, 0, 10))), B('runB', .014, .15, .03, .376, .62, s * .17),
      // air goes in beside the head, and behind it stand the barrels of two machine guns
      T('shelln', [.3, .2], [.26, .16], .2, -.06, .86, s * .33), B('dark', .2, .012, .12, -.06, .965, s * .33), ...fine([-.05, 0, .05].map(x => B('silver', .012, .016, .13, -.06 + x, .972, s * .33))),
      T('shelln', [.16, .14], [.13, .11], .36, -.3, .82, s * .33),
    ]),
    // the turbine in its chest
    C('dark', .215, .24, .1, .39, .44, 0, 0, 0, -1.5, 26), R('gold', .215, .022, .435, .443, 0, 0, 1.57, 0, 30), S('glowB', .165, .42, .443, 0, .25, 1, 1),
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
    foreL: ['armL', [0, -.46, 0], ...fore(-1)], foreR: ['armR', [0, -.46, 0], ...fore(1)], hndL: ['foreL', [0, -.49, 0], ...hand(-1)], hndR: ['foreR', [0, -.49, 0], ...hand(1)],
    padL: ['armL', [0, 0, 0], ...pad(-1)], padR: ['armR', [0, 0, 0], ...pad(1)],
    ...Object.fromEntries(['L', 'R'].map(n => ['ft' + n, [
      'shin' + n, [0, -.5, 0], S('dark', .1, 0, .01, 0), T('shellw', [.58, .33], [.3, .25], .14, .05, -.01, 0), T('shelln', [.16, .35], [.1, .27], .11, .3, -.03, 0), B('dark', .68, .04, .36, .05, -.075, 0), B('gold', .02, .025, .2, .385, -.02, 0),
    ]])),
    finL: ['shinL', [-.2, -.06, -.235], ...fin(-1)], finR: ['shinR', [-.2, -.06, .235], ...fin(1)],
    ...Object.fromEntries(pair(s => [['pl' + (s < 0 ? 'L' : 'R'), [ // doors on the chest, hinged at the outer edge
      'torso', [.36, .62, s * .46], T('shelln', [.1, .3], [.1, .36], .26, 0, 0, s * -.17, 0, s * -.14, .06), B('team', .02, .06, .2, .065, .04, s * -.16, 0, s * -.14, .06), C('gold', .03, .03, .2, 0, 0, 0, 0, 0, 0, 12),
    ]]])),
    // the turbine in its chest never stops
    fan: ['torso', [.44, .443, 0], ...ringOf(7, a => L('silver', .018, .012, [.022, ca(a) * .05, sa(a) * .05], [0, ca(a + .5) * .19, sa(a + .5) * .19])), S('mirror', .055, .02, 0, 0, .6, 1, 1)],
    mgL: ['torso', [-.3, .82, -.33], ...mg()], mgR: ['torso', [-.3, .82, .33], ...mg()],
    wingL: ['torso', [-.5, .74, -.2], ...wing(-1)], wingR: ['torso', [-.5, .74, .2], ...wing(1)], wtL: ['wingL', [0, -.147, -.713], ...wingtip(-1)], wtR: ['wingR', [0, -.147, .713], ...wingtip(1)],
    rkL: ['wingL', [.12, -.1, -.4], ...rack(-1)], rkR: ['wingR', [.12, -.1, .4], ...rack(1)],
    // the nose lies on the back, folded up like a telescope, and swings over the head
    nose: [
      'torso', [-.56, .2, 0], T('shellw', [.32, .44], [.25, .34], .5, 0, .1, 0), T('shelln', [.27, .37], [.24, .33], .07, 0, .36, 0), T('shelln', [.08, .3], [.07, .24], .4, .125, .12, 0), T('team', [.02, .14], [.02, .2], .2, -.165, -.02, 0),
      ...pair(s => C('dark', .04, .04, .06, 0, .18, s * .2, 1.57, 0, 0, 14)),
    ],
    tip: ['nose', [0, .35, 0], T('shellw', [.25, .34], [.05, .07], .6, .01, .3, 0), T('shelln', [.05, .2], [.03, .08], .5, .085, .28, 0, 0, 0, .1), spike(.03, [.01, .59, 0], [.01, .81, 0], 'gold'), R('gold', .1, .01, .01, .42, 0, 1.57)],
    can: ['nose', [-.13, .38, 0], S('mirror', .13, 0, 0, 0, .62, 2, .9), T('shelln', [.05, .24], [.06, .2], .1, -.01, -.2, 0), B('gold', .02, .3, .012, -.075, 0, 0)],
    cnL: ['nose', [0, .18, -.2], ...canard(-1)], cnR: ['nose', [0, .18, .2], ...canard(1)],
  },
  anim: (P, u) => {
    // From walker to aircraft, in this order: it ducks and leaps; doors and shoulders fly open; the head sinks, the arms swing out and fold
    // back without their hands; feet, calves and fins; the nose comes over the top while the body tips over; wings in two steps, missiles,
    // cockpit; and a roll to finish it. On the way back it has to stand on its feet again at .375, that is when it hits the ground
    const g = u.sg, on = 1 - ss(g, .02, .16), a = ss(g, .36, .54), b = ss(g, .5, .78), m = u.mv * on, crouch = ss(g, 0, .1) * (1 - ss(g, .13, .28)), doors = ss(g, .16, .3) * (1 - ss(g, .74, .86)),
      flare = ss(g, .2, .34) * (1 - ss(g, .58, .72)), spread = ss(g, .24, .4) * (1 - ss(g, .5, .66)), slim = ss(g, .5, .66), fists = ss(g, .34, .48), screw = ss(g, .42, .66), split = ss(g, .36, .47) * (1 - ss(g, .52, .64)),
      c = ss(g, .36, .62), tips = ss(g, .6, .78), racks = ss(g, .78, .9), fins = ss(g, .58, .76), lift = ss(g, .34, .52), over = ss(g, .48, .68), extend = ss(g, .66, .82), lid = ss(g, .8, .93), roll = ss(g, .74, 1),
      e = Math.max(u.engaged || 0, u.a < 1.2 ? 1 : 0) * on, z = u.a < .5 && g < .05 ? 1 : 0, hit = z * ss(u.a, 0, .1) * (1 - ss(u.a, .2, .46)), now = u.shots % 4, last = now === 0 && u.shots > 0 ? 1 : 0,
      // one, two, an uppercut, and a kick straight ahead: the knee comes up while the last blow is still on its way back, then the leg shoots out
      jab = now === 1 ? hit : 0, cross = now === 2 ? hit : 0, upper = now === 3 ? hit : 0, boot = last * z * ss(u.a, 0, .07) * (1 - ss(u.a, .22, .4)),
      knee = last * z * (1 - ss(u.a, .3, .5)) + (now === 3 ? e * ss(u.a, .34, .52) * (1 - ss(u.a, .75, 1)) : 0), bob = sin(u.t * 5.2) * e * (1 - u.mv), guard = e * (1 - m), fire = kick(u.a, .09) * b;
    P.legL.rz = P.legL.rz * on + guard * (.34 - knee * .42) + crouch * .9 + split * .5;
    P.shinL.rz = P.shinL.rz * on - guard * (.42 - knee * .22) - crouch * 1.5 - split * .9;
    P.legR.rz = P.legR.rz * on - guard * (1 - knee) * .22 + knee * 1.72 - boot * .3 + crouch * .4 - split * .35;
    P.shinR.rz = P.shinR.rz * on - guard * (1 - knee) * .3 - knee * 1.95 + boot * 1.9 - crouch * 1.2 - split * .5;
    P.ftL.rz = -a * 1.5 + guard * (.08 + knee * .04) + crouch * .6;
    P.ftR.rz = -a * 1.5 + guard * (1 - knee) * .5 + knee * .15 + boot * .05 + crouch * .8;
    // calves slide up into the thighs and lock like a screw
    P.shinL.y = P.shinR.y = screw * .15;
    P.shinL.ry = screw * 6.2832;
    P.shinR.ry = -screw * 6.2832;
    P.legL.z = -split * .1 + slim * .05;
    P.legR.z = split * .1 - slim * .05;
    P.finL.rz = P.finR.rz = -fins * 1.2;
    P.finL.rx = fins * .22;
    P.finR.rx = -fins * .22;
    P.hip.ry = P.hip.ry * on + boot * .3;
    P.hip.rx = P.hip.rx * on + sin(u.t * 1.3) * .05 * roll + roll * 6.2832;
    P.hip.z *= on;
    P.hip.x = boot * .22 - knee * .05;
    P.hip.rz = -1.48 * b + (u.mv * -.06 + fire * .012) * b + (knee * .06 + boot * .12) * (1 - b);
    P.hip.y = -b * .55 + sin(u.t * 1.9) * .06 * b + bob * .02;
    P.torso.rz = P.torso.rz * on - e * .12 + knee * .1 + boot * .24 + upper * .16;
    P.torso.ry = P.torso.ry * on + e * -.25 - jab * .35 + cross * .95 - upper * .5 - boot * .15;
    P.torso.rx = P.torso.rx * on;
    P.torso.y = split * .12;
    P.head.ry = P.head.ry * on + e * .2 + (1 - u.mv) * (1 - e) * on * twitch(u.t, 3, 2.1) * .3;
    P.head.rz = P.head.rz * on - boot * .2;
    P.head.y = -ss(g, .28, .44) * .62;
    P.plL.ry = doors * 1.9;
    P.plR.ry = -doors * 1.9;
    P.fan.rx = u.t * 6 + ss(g, .1, .9) * 25;
    // arms: swing while it walks, guard in front of the chin, folded to the body in flight
    P.armL.rz = (P.armL.rz * (1 - e) + e * .75) * on + jab * .85 + upper * 1.45 - cross * .2 + boot * .15 + crouch * -.5 + spread * .5;
    P.armR.rz = (P.armR.rz * (1 - e) + e * .55) * on + cross * 1.05 - jab * .1 - boot * .9 + crouch * -.5 + spread * .5;
    P.armL.rx = (.1 - e * .12) * on + spread * 1.1;
    P.armR.rx = -(.1 - e * .12) * on - spread * 1.1;
    P.armL.z = -spread * .16 + slim * .12;
    P.armR.z = spread * .16 - slim * .12;
    P.foreL.rz = (.28 + m * .7 + e * 1.35 + bob * .05) * on - jab * 1.55 - upper * .6 + spread * .7;
    P.foreR.rz = (.28 + m * .7 + e * 1.6 - bob * .05) * on - cross * 1.8 - boot * .5 + spread * .7;
    P.foreL.ry = screw * 3.1416;
    P.foreR.ry = -screw * 3.1416;
    P.hndL.y = P.hndR.y = fists * .25;
    P.hndL.ry = fists * 3.1416;
    P.hndR.ry = -fists * 3.1416;
    P.padL.rx = flare * 1.15 - slim * .2;
    P.padR.rx = -flare * 1.15 + slim * .2;
    P.padL.y = P.padR.y = flare * .08;
    // wings: a cloak on the ground, wide open in the air
    P.wingL.rx = -1.2 * (1 - c) - m * .1 + nz(u.t * .8, 1) * .03 - sin(c * 3.1416) * .25;
    P.wingR.rx = 1.2 * (1 - c) + m * .1 + nz(u.t * .8, 2) * .03 + sin(c * 3.1416) * .25;
    P.wingL.ry = -.3 * (1 - c);
    P.wingR.ry = .3 * (1 - c);
    P.wingL.rz = P.wingR.rz = m * -.18 + crouch * .2 + knee * .08;
    P.wtL.ry = (1 - tips) * 3.05;
    P.wtR.ry = (tips - 1) * 3.05;
    P.wtL.x = P.wtR.x = (tips - 1) * .05;
    P.rkL.x = P.rkR.x = (racks - 1) * .12;
    // machine guns slide out of the shoulders and kick back in turn
    P.mgL.y = -.3 + extend * .32 - (u.shots % 2 ? fire : 0) * .09;
    P.mgR.y = -.3 + extend * .32 - (u.shots % 2 ? 0 : fire) * .09;
    P.nose.x = over * .56 - sin(lift * 3.1416) * .1;
    P.nose.y = -.2 + lift * 1.02 + over * .06;
    P.nose.rz = (lift - over) * .55;
    P.tip.y = (extend - 1) * .5;
    P.can.y = (lid - 1) * .3;
    P.can.x = (1 - lid) * .09;
    P.cnL.rx = (extend - 1) * 1.5;
    P.cnR.rx = (1 - extend) * 1.5;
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
