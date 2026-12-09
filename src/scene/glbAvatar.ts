// شخصيات ثلاثية الأبعاد جاهزة (GLB بهيكل عظمي) تُحرَّك بالكود: مشي، جري، جلوس، تحيّات.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BuiltAvatar, EmoteName, Look } from './avatarBuilder';

const cache = new Map<string, Promise<THREE.Object3D>>();
const load = (g: 'm' | 'f', c = 0) => {
  const url = `/models/${g === 'f' ? 'woman' : 'man'}${c === 1 ? '2' : ''}.glb`; // c: رقم الشكل (0 أو 1)
  if (!cache.has(url)) cache.set(url, new GLTFLoader().loadAsync(url).then((r) => {
    r.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; const mat = m.material as THREE.MeshStandardMaterial; mat.metalness = 0; mat.roughness = Math.max(mat.roughness, 0.75); } });
    return r.scene;
  }));
  return cache.get(url)!;
};
export const preloadAvatars = () => { void load('m'); void load('f'); };

// أسماء العظام حسب الهيكل المولَّد
const NAMES = { hips: /^hips$/i, spine: /^spine0?2$/i, chest: /^spine$/i, head: /^head$/i, armL: /^leftarm$/i, armR: /^rightarm$/i, foreL: /^leftforearm$/i, foreR: /^rightforearm$/i, legL: /^leftupleg$/i, legR: /^rightupleg$/i, kneeL: /^leftleg$/i, kneeR: /^rightleg$/i };
type BoneKey = keyof typeof NAMES;
interface Rig { b: THREE.Object3D; q0: THREE.Quaternion; w0: THREE.Quaternion; w0i: THREE.Quaternion }

const E = new THREE.Euler(), Q = new THREE.Quaternion();
/** يدير العظمة بزوايا على محاور المجسم (لا محاور العظمة) انطلاقًا من وضع الراحة */
function turn(r: Rig | undefined, x: number, y: number, z: number) {
  if (!r) return;
  Q.setFromEuler(E.set(x, y, z, 'ZYX'));
  r.b.quaternion.copy(r.q0).multiply(r.w0i).multiply(Q).multiply(r.w0);
}

export function buildGlbAvatar(look: Look): BuiltAvatar {
  const root = new THREE.Group();
  const rig: Partial<Record<BoneKey, Rig>> = {};
  let hipY = 0, ready = false, armDown = 0.6;
  void load(look.g, look.c).then((src) => {
    const model = clone(src);
    root.add(model); root.updateMatrixWorld(true);
    const rootQi = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    model.traverse((o) => {
      for (const key in NAMES) if (NAMES[key as BoneKey].test(o.name.replace(/[^a-z0-9]/gi, ''))) {
        const w0 = rootQi.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
        rig[key as BoneKey] = { b: o, q0: o.quaternion.clone(), w0, w0i: w0.clone().invert() };
      }
    });
    if (rig.hips) hipY = rig.hips.b.position.y;
    // زاوية إنزال الذراع من وضع A إلى جانب الجسم
    if (rig.armL && rig.foreL) { const a = rig.armL.b.getWorldPosition(new THREE.Vector3()), f = rig.foreL.b.getWorldPosition(new THREE.Vector3()).sub(a); armDown = Math.max(0, Math.atan2(Math.abs(f.x), -f.y) - 0.12); }
    ready = true;
  });

  const st = { phase: Math.random() * 6, blend: 0, run: 0, sit: 0, sitT: 0, t: Math.random() * 10, em: null as null | { n: EmoteName; t: number; d: number } };
  const lerp = THREE.MathUtils.lerp;
  return {
    group: root,
    get sitting() { return st.sitT > 0.5; },
    setSit(v) { st.sitT = v ? 1 : 0; },
    retain() { /* الأشكال مشتركة بين النسخ */ }, release() { /* */ }, setExpression() { /* الوجه مرسوم */ },
    emote(n) { st.em = { n, t: 0, d: n === 'clap' ? 3 : n === 'thumb' ? 2.2 : 2.4 }; },
    update(dt, moving, speed) {
      if (!ready) return;
      const run = speed > 1.2 && moving ? 1 : 0;
      st.blend += ((moving ? 1 : 0) - st.blend) * Math.min(1, dt * 9);
      st.run += (run - st.run) * Math.min(1, dt * 6);
      st.sit += (st.sitT - st.sit) * Math.min(1, dt * 7);
      st.phase += dt * (moving ? lerp(8.5, 12.5, st.run) : 0); st.t += dt;
      const w = Math.sin(st.phase), b = st.blend, sit = st.sit, breathe = Math.sin(st.t * 1.8) * (1 - b);
      let e = 0, en: EmoteName = 'wave';
      if (st.em) { st.em.t += dt; if (st.em.t >= st.em.d) st.em = null; else { e = Math.sin(Math.PI * Math.min(1, st.em.t / st.em.d)) ** 0.5; en = st.em.n; } }

      const h = rig.hips;
      if (h) {
        const s = h.b.parent ? h.b.parent.getWorldScale(new THREE.Vector3()).y / root.getWorldScale(new THREE.Vector3()).y : 1;
        h.b.position.y = hipY + (Math.abs(Math.cos(st.phase)) * lerp(0.025, 0.05, st.run) * b - sit * (hipY * s - 0.2)) / s;
        turn(h, 0, 0, w * 0.03 * b);
      }
      let bow = lerp(0.04, 0.16, st.run) * b + 0.05 * sit, headBow = 0;
      const swing = lerp(0.5, 0.95, st.run) * b;
      // [يسار, يمين]: x للأمام سالب، z إنزال الذراع، el ثني المرفق
      let ay = [0, 0], ax = [-w * swing, w * swing], az = [-armDown, armDown], el = [-0.15 - Math.max(0, w) * lerp(0.3, 1.3, st.run) * b, -0.15 - Math.max(0, -w) * lerp(0.3, 1.3, st.run) * b];
      ax = ax.map((v) => lerp(v, -0.5, sit)); el = el.map((v) => lerp(v, -0.7, sit));
      if (e > 0) {
        const R = 1; // اليد اليمنى للتحيّات
        if (en === 'wave') { az[R] = lerp(az[R], armDown - 2.3 + Math.sin(st.t * 14) * 0.15, e); ax[R] = lerp(ax[R], 0, e); el[R] = lerp(el[R], -0.4 + Math.sin(st.t * 14) * 0.4, e); }
        else if (en === 'chest') { ax[R] = lerp(ax[R], -0.7, e); az[R] = lerp(az[R], armDown - 0.35, e); el[R] = lerp(el[R], -2.0, e); headBow = 0.3 * e; bow += 0.12 * e; }
        else if (en === 'clap') { const c = Math.sin(st.t * 15) * 0.12; ax = ax.map((v) => lerp(v, -1.0, e)); az = [lerp(az[0], -armDown + 0.3 + c, e), lerp(az[1], armDown - 0.3 - c, e)]; el = el.map((v) => lerp(v, -1.1, e)); ay = [(-0.55 - c) * e, (0.55 + c) * e]; }
        else if (en === 'nose') { bow += 0.4 * e; headBow = 0.25 * e; ax[R] = lerp(ax[R], -0.4, e); el[R] = lerp(el[R], -1.6, e); }
        else if (en === 'thumb') { ax[R] = lerp(ax[R], -0.9, e); el[R] = lerp(el[R], -1.25 + Math.sin(st.t * 10) * 0.1, e); }
      }
      turn(rig.spine, bow * 0.6 + breathe * 0.01, 0, -w * 0.03 * b);
      turn(rig.chest, bow * 0.4, w * 0.08 * b, 0);
      turn(rig.head, headBow - 0.04 * b + Math.sin(st.t * 0.9) * 0.02 * (1 - b), Math.sin(st.t * 0.6) * 0.12 * (1 - b), 0);
      turn(rig.armL, ax[0], ay[0], az[0]); turn(rig.armR, ax[1], ay[1], az[1]);
      turn(rig.foreL, el[0], 0, 0); turn(rig.foreR, el[1], 0, 0);
      const stride = lerp(0.3, 0.6, st.run) * b;
      const thigh = [lerp(w * stride, -1.45, sit), lerp(-w * stride, -1.45, sit)], splay = 0.22 * sit;
      const knee = [lerp(Math.max(0, -Math.cos(st.phase)) * lerp(0.7, 1.3, st.run) * b, 1.25, sit), lerp(Math.max(0, Math.cos(st.phase)) * lerp(0.7, 1.3, st.run) * b, 1.25, sit)];
      turn(rig.legL, thigh[0], splay, 0); turn(rig.legR, thigh[1], -splay, 0);
      turn(rig.kneeL, knee[0], 0, 0); turn(rig.kneeR, knee[1], 0, 0);
    },
  };
}
