// A cloud of particles in one draw call
import * as THREE from 'three';

export class Particles {
  constructor(scene, max, add) {
    this.max = max;
    this.n = 0;
    this.d = Array.from({ length: max }, () => ({}));
    const g = (this.g = new THREE.BufferGeometry());
    this.p = new Float32Array(max * 3);
    this.c = new Float32Array(max * 4);
    this.s = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('c', new THREE.BufferAttribute(this.c, 4));
    g.setAttribute('s', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uS: { value: innerHeight } }, transparent: true, depthWrite: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 c;attribute float s;uniform float uS;varying vec4 v;void main(){v=c;'
        + 'vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(400.,s*uS*1.45/-m.z);}',
      fragmentShader: add
        ? 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(v.rgb*(1.+a*a*1.6),a*a*v.a);}'
        : 'varying vec4 v;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float n=sin(q.x*13.+v.r*40.)*sin(q.y*11.)*.18;'
          + 'float a=smoothstep(1.,.1,d+n);gl_FragColor=vec4(v.rgb*(1.15-gl_PointCoord.y*.7),a*v.a);}',
    });
    const m = new THREE.Points(g, this.mat);
    m.frustumCulled = false;
    m.renderOrder = add ? 4 : 3;
    scene.add(m);
    this.m = m;
  }

  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = .8) {
    if (this.n >= this.max) return;
    Object.assign(this.d[this.n++], { x, y, z, vx, vy, vz, t: 0, life, s0, s1, r, g, b, a, grav, drag });
  }

  step(dt) {
    for (let i = 0; i < this.n; i++) {
      const q = this.d[i];
      q.t += dt;
      if (q.t >= q.life) {
        this.n--;
        this.d[i] = this.d[this.n];
        this.d[this.n] = q;
        i--;
        continue;
      }
      const f = Math.max(0, 1 - q.drag * dt), k = q.t / q.life;
      q.vy -= q.grav * dt;
      q.vx *= f;
      q.vz *= f;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      this.p[i * 3] = q.x;
      this.p[i * 3 + 1] = q.y;
      this.p[i * 3 + 2] = q.z;
      this.s[i] = q.s0 + (q.s1 - q.s0) * k;
      this.c[i * 4] = q.r;
      this.c[i * 4 + 1] = q.g;
      this.c[i * 4 + 2] = q.b;
      this.c[i * 4 + 3] = q.a * (1 - k) * Math.min(1, k * 12 + .4);
    }
    this.g.setDrawRange(0, this.n);
    for (const a of ['position', 'c', 's']) this.g.attributes[a].needsUpdate = true;
  }
}
