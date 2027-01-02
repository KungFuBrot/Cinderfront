// View, part: the moving portrait and the icons
import * as THREE from 'three';
import { MODELS } from '../models.js';
import { still } from '../models/kit.js';
import { DEF, DT, FACTIONS } from '../data.js';
import { V3, col } from './shared.js';
import { Particles } from './particles.js';

export const portraits = {
  // ---------- moving portrait: the selected unit does up close what it does on the field ----------
  // The model is drawn into a corner of the main canvas and copied from there; the match is painted over it afterwards.
  portrait(cv, id, dt, e, talk = 0, o = null) { // o: {mode, yaw, pitch, zoom} for the codex, which has no living unit to look at
    const s = this.sim, d = DEF[id];
    const M = MODELS[id];
    if (!M || !dt) return;
    if (!this.pS) {
      const S = this.pS = new THREE.Scene();
      S.environment = this.env;
      S.environmentIntensity = .7;
      S.add(new THREE.HemisphereLight(0xb0b8d0, 0x402818, 1.3));
      const k = new THREE.DirectionalLight(0xffd0a0, 3.6), k2 = this.pRim = new THREE.DirectionalLight(0xffffff, 4);
      k.position.set(4, 5, 6);
      k2.position.set(-6, 3, -4);
      S.add(k, k2);
      this.pMat = this.unitMaterial();
      this.pB = new Map();
      this.pF = {};
      this.pCam = new THREE.PerspectiveCamera(30, 1, .1, 60);
      this.pU = new Map();
    }
    // half as often when the machine is busy
    let q = this.pU.get(cv);
    if (!q || q.id !== id || q.e !== e?.id) this.pU.set(cv, (q = {
      id, e: e?.id, t: Math.random() * 9, w: 0, mv: 0, wk: 0, sg: e?.sieged || d?.base ? 1 : 0, acc: 1, talk: 0,
    }));
    q.acc += dt;
    if (q.acc < (o ? .015 : this.avg > .03 ? .06 : .03)) return;
    dt = Math.min(.1, q.acc);
    q.acc = 0;
    q.t += dt * (!o && d?.kind === 'u' ? .35 + .4 * q.talk : d?.kind === 'u' && ['idle', 'tier2', 'tier3'].includes(o?.mode) ? .6 : 1); // up close every breath looks like shaking
    const idle = !e || (s.tick - (e.shotAt ?? -999)) * DT > 4,
      busy = o ? o.mode === 'work' : e ? (e.kind === 'b' ? !!e.q?.length : s.tick - (e.work || -99) < 4) : 0;
    const sg = e?.sieged || o?.mode === 'siege', wp = d?.w && (sg ? d.siege : d.w[0]),
      hit = o && wp && (o.mode === 'attack' || (sg && q.sg === 1));
    q.at = hit ? (q.at ?? 9) + dt : 9;
    if (hit && q.at > Math.max(.8, wp.cd)) { q.at = 0; q.shots = (q.shots || 0) + 1; }
    q.mv += ((e?.move || o?.mode === 'walk' ? 1 : 0) - q.mv) * Math.min(1, dt * 7);
    q.w += dt * (d?.sp || 0) * .85 * q.mv;
    q.wk += (busy - q.wk) * Math.min(1, dt * 6);
    q.sg = Math.max(0, Math.min(1, q.sg + (sg || d?.base || o?.mode === 'jet' ? dt : -dt) / 1.4));
    q.talk += (talk - q.talk) * Math.min(1, dt * 12);
    q.tier = (q.tier ?? 1) + ((o ? { tier2: 2, tier3: 3 }[o.mode] || 1 : e?.tier || 1) - (q.tier ?? 1)) * Math.min(1, dt * 3);
    const u = {
        t: q.t, w: q.w, mv: q.mv, a: hit ? q.at : !e || idle ? 9 : (s.tick + this.alpha - e.shotAt) * DT, wk: q.wk,
        sg: q.sg, tw: 0, aim: -.6, shots: e?.shots || q.shots || 0, belt: q.t * .2, brace: e?.brace > s.tick, eat: o?.mode === 'work',
        load: o
          ? (o.mode === 'work' ? (q.t * .12) % 1.25 : 1)
          : e?.arm ? Math.min(1, (s.tick - e.arm) / Math.max(1, (e.ab.sunfall || 0) - e.arm))
          : 0,
        cg: o?.mode === 'work' && d?.ab?.includes('dawn') ? (q.t * .3) % 1.15 % 1 : e?.mark?.to ? this.gather(e) : !wp?.charge ? 0 : hit ? Math.max(0, 1 - (wp.cd - q.at) / wp.charge) : (e?.charge || 0) / wp.charge, tier: q.tier,
        made: (q.t * .07) % 1, fire: q.fire || 0, hp: e ? e.hp / e.hpMax : 1, talk: q.talk,
      };
    if (d?.w?.[0].fx === 'flame') q.fire = Math.max(0, Math.min(
      1, (q.fire || 0) + (u.a < d.w[0].cd * 1.35 ? dt * 9 : -dt * 5)
    ));
    const was = [this.scene, this.batch, this.mat, this.uni.uFow.value], cam = this.pCam, r = this.r, pr = r.getPixelRatio();
    this.scene = this.pS;
    this.batch = this.pB;
    this.mat = this.pMat;
    this.uni.uFow.value = 0;
    const b = this.model(id), lod = this.gfx.models < 2 && !o ? 1 : 2;
    if (b.lod !== lod || b.shown !== this.lodGeo(b, lod)) { b.lod = lod; this.useLod(b, lod); }
    let F = this.pF[id];
    if (!F) { // frame the resting pose once
      const mats = this.solve(b, 0, 0, 0, -.65, 1, { ...u, t: 1.2, w: .4, mv: 0, a: 9, wk: 0, sg: 0, talk: 0 }),
        box = this.bounds(b, mats, b.shown);
      F = this.pF[id] = {
        calm: mats.map(m => m.elements.slice()),
        c: box.getCenter(new V3()), z: box.getSize(new V3()).length(), y: box.min.y,
        w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z),
      };
    }
    for (const o of this.pB.values()) for (const m of o.meshes) { m.count = o === b ? 1 : 0; m.castShadow = false; }
    b.n = 0;
    const own = e?.t === 'post' ? e.own : e?.pl,
      c = e && (e.kind !== 'n' || own >= 0) ? this.teamCol(own) : (col.set(FACTIONS[id[0]]?.color ?? 0x8090a0), [col.r, col.g, col.b]),
      mats = (still.calm = !o || ['idle', 'tier2', 'tier3'].includes(o.mode), this.solve(b, 0, 0, 0, -.65, 1, u));
    still.calm = false;
    if (!o && d?.kind === 'u') mats.forEach((m, i) => { // it lives, but it holds still
      const k = .25 + .4 * q.talk, A = F.calm[i];
      for (let j = 0; j < 16; j++) m.elements[j] = A[j] + (m.elements[j] - A[j]) * k;
    });
    this.put(b, mats, c, 999, e ? Math.max(0, 1 - (s.tick + this.alpha - (e.hurtAt ?? -99)) * .16) * .22 : 0, 0, .3);
    for (const m of b.meshes) m.instanceMatrix.needsUpdate = true;
    b.team.needsUpdate = b.fx.needsUpdate = true;
    this.pRim.color.setRGB(c[0] * .6 + .4, c[1] * .6 + .4, c[2] * .6 + .4);
    this.pS.background = (this.pBg ||= new THREE.Color()).setRGB(.012 + c[0] * .018, .012 + c[1] * .018, .014 + c[2] * .018);
    if (o && !this.pDisc) {
      this.pDisc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, .12, 64), new THREE.MeshStandardMaterial(
        { color: 0x2a231c, metalness: .7, roughness: .55, envMap: this.env }
      ));
      this.pS.add(this.pDisc);
    }
    if (this.pDisc) {
      this.pDisc.visible = !!o;
      const r = F.w * .54;
      this.pDisc.scale.set(r, 1, r);
      this.pDisc.position.set(F.c.x, F.y - .06 - (d?.air ? .5 : 0), F.c.z);
    }
    const un = d?.kind === 'u', D = o ? F.z * 1.75 * o.zoom : F.z * (un ? 1.08 : 1.6) * (1 + q.sg * .3),
      a = o ? o.yaw : 1.2, h = o ? o.pitch : .42;
    cam.position.set(F.c.x + Math.cos(a) * Math.cos(h) * D, F.c.y + Math.sin(h) * D, F.c.z + Math.sin(a) * Math.cos(h) * D);
    cam.lookAt(F.c.x, F.c.y + F.z * (un && !o ? .05 : 0) + q.sg * .1, F.c.z);
    const V = cv.width, W = Math.min(V * 2, this.canvas.width, this.canvas.height); // twice the size, for smooth edges
    if (M.nozzle) {
      const A = (this.pFire ||= new Particles(this.pS, 260, false));
      A.mat.uniforms.uS.value = W * 1.287;
      this.flamer(b, mats, q, dt, A);
      A.step(dt);
    }
    if (this.pFire) this.pFire.m.visible = !!M.nozzle;
    r.setRenderTarget(null);
    r.setViewport(0, 0, W / pr, W / pr);
    r.setScissor(0, 0, W / pr, W / pr);
    r.setScissorTest(true);
    r.render(this.pS, cam);
    r.setScissorTest(false);
    r.setViewport(0, 0, innerWidth, innerHeight);
    cv.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - W, W, W, 0, 0, V, V);
    [this.scene, this.batch, this.mat, this.uni.uFow.value] = was;
  },
  // ---------- icons: the models photograph themselves ----------
  icons(ids) {
    const out = {}, S = new THREE.Scene(), c2 = document.createElement('canvas'), W = 384, g2 = c2.getContext('2d');
    c2.width = c2.height = W / 2;
    S.add(new THREE.HemisphereLight(0xb0b8d0, 0x402818, 1.8));
    const k = new THREE.DirectionalLight(0xffc890, 4);
    k.position.set(4, 6, 5);
    S.add(k);
    const k2 = new THREE.DirectionalLight(0x6aa0ff, 2.4);
    k2.position.set(-5, 3, -4);
    S.add(k2);
    const cam = new THREE.PerspectiveCamera(30, 1, .1, 50), was = [this.scene, this.batch, this.uni.uFow.value];
    this.uni.uFow.value = 0;
    this.r.setPixelRatio(1);
    this.r.setSize(W, W, false);
    S.background = null;
    this.r.setClearColor(0x15110e, 1);
    for (const id of ids) {
      this.scene = S;
      this.batch = new Map();
      const b = this.model(id), M = b.M;
      const top = M.flesh ? 1 : 2;
      this.useLod(b, top);
      const gs2 = b.shown;
      const mats = this.solve(b, 0, 0, 0, -.65, 1, { t: 1.2, w: .4, mv: 0, a: 9, wk: 0, sg: 0, aim: -.6, shots: 0 }), f = FACTIONS[id[0]];
      col.set(f ? f.color : 0xb090ff);
      this.put(b, mats, [col.r, col.g, col.b]);
      const box = this.bounds(b, mats, gs2);
      const ctr = box.getCenter(new V3()), sz = box.getSize(new V3()).length();
      cam.position.set(ctr.x + sz * .5, ctr.y + sz * .75, ctr.z + sz * 1.35);
      cam.lookAt(ctr);
      for (const m of b.meshes) {
        m.count = 1;
        m.castShadow = false;
        m.instanceMatrix.needsUpdate = true;
      }
      this.r.render(S, cam);
      g2.drawImage(this.canvas, 0, 0, W / 2, W / 2);
      out[id] = c2.toDataURL('image/jpeg', .85);
      for (const m of b.meshes) { S.remove(m); m.dispose(); }
    }
    [this.scene, this.batch, this.uni.uFow.value] = was;
    this.resize();
    return out;
  },
};
