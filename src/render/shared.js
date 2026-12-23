// What several parts of the renderer need: noise, fog of war in shaders, colours and scratch objects
import * as THREE from 'three';

// Gradient noise (no visible grid) comes from a small tiling texture: far cheaper than computing it per pixel on integrated GPUs
export const NOISE = 'uniform sampler2D tNz;\nfloat vn(vec3 x){return texture2D(tNz,(x.xz+x.y*.371)/32.).r;}\n';
export const FOW = 'if(uFow>.5){gl_FragColor.rgb*=texture2D(tFow,vW.xz/uN).r;}';
export const M4 = THREE.Matrix4, V3 = THREE.Vector3;
export const col = new THREE.Color(), tm = new M4(), tm2 = new M4(), tq = new THREE.Quaternion(),
  tq2 = new THREE.Quaternion(), te = new THREE.Euler(), tp = new V3(), ts = new V3();
export const size = M => M.sc || 1.15;
export const FXCOL = { s: [1, .5, .12], m: [.55, 1, .15], r: [1, .24, .1], e: [.42, .78, 1], x: [.7, .4, 1] };
