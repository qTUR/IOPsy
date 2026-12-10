import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { colliders, duneHeight } from './terrain';
import { useGame } from '../store';

/** سعفة نخيل حقيقية: عرق مركزي + وريقات على الجانبين بانحناء وتدلٍّ */
function frondGeometry(len: number, droop: number) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const SEG = 34;
  const P = (t: number) => new THREE.Vector3(0, t * 0.9 * len * 0.25 - droop * t * t * 0.55 * len * 0.25, t * len);
  const dark = new THREE.Color('#3f6a22'), mid = new THREE.Color('#6f9a34'), tip = new THREE.Color('#a5b94a'), c = new THREE.Color();
  let v = 0;
  const quad = (a: THREE.Vector3, b: THREE.Vector3, w: THREE.Vector3, ca: THREE.Color, cb: THREE.Color) => {
    const p = [a.clone().addScaledVector(w, -1), a.clone().addScaledVector(w, 1), b.clone().addScaledVector(w, 0.35), b.clone().addScaledVector(w, -0.35)];
    for (const q of p) pos.push(q.x, q.y, q.z);
    col.push(ca.r, ca.g, ca.b, ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cb.r, cb.g, cb.b);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
  };
  for (let k = 0; k < SEG; k++) {
    const t = k / SEG, p0 = P(t), p1 = P(t + 1 / SEG);
    const ll = (0.12 + 0.62 * Math.sin(Math.PI * Math.min(1, Math.pow(t * 1.05 + 0.05, 0.8)))) * len * 0.34;
    for (const s of [-1, 1]) {
      const ang = 0.95 - t * 0.35;
      const D = new THREE.Vector3(s * Math.cos(ang) * 0.95, -0.28, Math.sin(ang)).normalize();
      const end = p0.clone().addScaledVector(D, ll); end.y -= ll * 0.22;
      const w = new THREE.Vector3(0, 0, 1).cross(D).normalize().multiplyScalar(0.03 + 0.012 * (1 - t));
      c.copy(dark).lerp(mid, t * 1.3); const ca = c.clone();
      c.copy(mid).lerp(tip, 0.35 + t * 0.4); const cb = c.clone();
      quad(p0, end, w, ca, cb);
    }
    // العرق المركزي
    const rc = new THREE.Color('#7a7a3a');
    quad(p0.clone(), p1.clone(), new THREE.Vector3(0.02, 0, 0), rc, rc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

function trunkTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d')!;
  x.fillStyle = '#6b5236'; x.fillRect(0, 0, 128, 256);
  let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 6; i++) {
    const px = i * 22 + (j % 2) * 11, py = j * 16;
    x.fillStyle = `rgba(${40 + r() * 30},${28 + r() * 20},${16},.65)`;
    x.beginPath(); x.moveTo(px, py + 8); x.lineTo(px + 11, py); x.lineTo(px + 22, py + 8); x.lineTo(px + 11, py + 16); x.closePath(); x.fill();
    x.fillStyle = 'rgba(190,150,100,.25)'; x.fillRect(px + 8, py + 4, 6, 2);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

let shared: { fronds: THREE.BufferGeometry[]; date: THREE.BufferGeometry; leaf: THREE.Material; wood: THREE.Material; dateMat: THREE.Material } | null = null;
function assets() {
  if (!shared) {
    const tex = trunkTexture();
    shared = {
      fronds: [frondGeometry(4.6, 1.6), frondGeometry(4.2, 1.9), frondGeometry(5.0, 1.3)],
      date: new THREE.SphereGeometry(0.07, 8, 6),
      leaf: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }),
      wood: new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.2, roughness: 0.95 }),
      dateMat: new THREE.MeshStandardMaterial({ color: '#8a4a1a', roughness: 0.5 }),
    };
  }
  return shared;
}

const SPOTS: [number, number][] = [[26, -6], [30, 2], [24, 10], [34, -12], [29, 14], [37, 6], [22, -14], [33, 22], [40, -2], [-30, 12], [-34, 4], [-27, 20], [-38, 16], [-22, -26], [-30, -20], [56, -6], [61, 9], [68, -5], [73, 5], [59, 2], [-48, 18], [-70, 16], [-44, -44], [40, -50], [-30, 62], [60, 30], [-56, -30], [34, 66], [84, 30], [96, 12], [92, -34], [70, -66], [-84, -44], [-96, -12], [-92, 24], [-40, 92], [30, 96], [-8, 98], [52, 84], [86, 52], [-64, -74], [44, -88], [-20, 60], [24, 62]];
const FRONDS = { high: 30, low: 16, min: 10 };

/** واحة نخيل: كل النخيل في 5 رسمات (جذوع مدموجة + 3 أشكال سعف + تمر) بدل ~700 */
export function PalmGrove() {
  const gfx = useGame((s) => s.settings.gfx);
  const group = useMemo(() => {
    const A = assets(), nF = FRONDS[gfx], root = new THREE.Group();
    const trunks: THREE.BufferGeometry[] = [], frondM: THREE.Matrix4[][] = [[], [], []], dateM: THREE.Matrix4[] = [];
    const o = new THREE.Object3D(), base = new THREE.Matrix4();
    SPOTS.forEach(([x, z], i) => {
      const height = 6 + (i % 4) * 1.1, seed = i + 3, lean = 0.05 + (seed % 3) * 0.04, y = duneHeight(x, z);
      let s = seed * 9301 + 49297; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const g = new THREE.CylinderGeometry(0.2, 0.34, height, 18, 28);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const t = p.getY(k) / height + 0.5;
        p.setX(k, p.getX(k) + Math.sin(t * 2.4) * lean * height * 0.5);
        const ring = 1 + Math.sin(t * height * 9) * 0.02;
        p.setZ(k, p.getZ(k) * ring); p.setX(k, p.getX(k) * ring);
      }
      g.computeVertexNormals(); g.translate(x, y + height / 2, z); trunks.push(g);
      base.makeTranslation(x + Math.sin(2.4) * lean * height * 0.5, y + height, z);
      for (let k = 0; k < nF; k++) {
        const layer = k / nF, ring = k % 3;
        const gi = Math.floor(r() * 3), ry = k * 2.399 + r() * 0.3, rx = -(0.75 - layer * 1.9) + r() * 0.2, sc = 0.9 + r() * 0.35 + (ring === 0 ? 0.1 : 0);
        o.position.set(0, 0, 0); o.rotation.set(rx, ry, 0, 'YXZ'); o.scale.setScalar(sc); o.updateMatrix();
        frondM[gi].push(base.clone().multiply(o.matrix));
      }
      if (gfx === 'high') for (let k = 0; k < 16; k++) { o.position.set((r() - 0.5) * 0.7, -0.15 - r() * 0.5, (r() - 0.5) * 0.7); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); dateM.push(base.clone().multiply(o.matrix)); }
    });
    const trunk = new THREE.Mesh(mergeGeometries(trunks), A.wood); trunk.castShadow = trunk.receiveShadow = true; root.add(trunk);
    trunks.forEach((g) => g.dispose());
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[], shadow: boolean) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((mx, k) => im.setMatrixAt(k, mx));
      im.castShadow = shadow; im.computeBoundingSphere(); root.add(im);
    };
    A.fronds.forEach((g, k) => inst(g, A.leaf, frondM[k], true));
    inst(A.date, A.dateMat, dateM, false);
    root.traverse((c) => { c.matrixAutoUpdate = false; c.updateMatrix(); });
    return root;
  }, [gfx]);
  useEffect(() => () => { (group.children[0] as THREE.Mesh).geometry.dispose(); group.children.forEach((c) => (c as THREE.InstancedMesh).isInstancedMesh && (c as THREE.InstancedMesh).dispose()); }, [group]);
  useEffect(() => {
    const list = SPOTS.map(([x, z]) => ({ x, z, r: 0.5 })); colliders.circles.push(...list);
    return () => { for (const c of list) { const i = colliders.circles.indexOf(c); if (i >= 0) colliders.circles.splice(i, 1); } };
  }, []);
  return <primitive object={group} />;
}

/** سدر وسمر (شجر صحراوي بمظلة مسطحة) */
export function AcaciaTrees() {
  const A = useMemo(() => ({
    mat: new THREE.MeshStandardMaterial({ color: '#5d7a35', roughness: 0.9 }), bark: new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 1 }),
    trunk: new THREE.CylinderGeometry(0.12, 0.22, 2.8, 8), crown: new THREE.IcosahedronGeometry(1, 2),
  }), []);
  useEffect(() => () => { A.mat.dispose(); A.bark.dispose(); A.trunk.dispose(); A.crown.dispose(); }, [A]);
  const spots: [number, number, number][] = [[-32, 34, 1], [16, -26, 1.2], [-36, -8, 0.9], [42, 18, 1.1], [-20, -34, 1], [76, -40, 1.1], [-76, 34, 1], [-48, -62, 1.2], [60, 64, 0.9], [-30, -86, 1.1], [98, -30, 1]];
  return (
    <>{spots.map(([x, z, s], i) => (
      <group key={i} position={[x, duneHeight(x, z), z]} scale={s}>
        <mesh castShadow position={[0, 1.4, 0]} rotation={[0, 0, 0.1]} geometry={A.trunk} material={A.bark} />
        {[0, 1, 2, 3, 4].map((k) => <mesh key={k} castShadow position={[Math.cos(k * 1.9) * 1.1, 3.0 + (k % 2) * 0.3, Math.sin(k * 1.9) * 1.1]} scale={[1.5, 0.55, 1.5]} geometry={A.crown} material={A.mat} />)}
      </group>
    ))}</>
  );
}
