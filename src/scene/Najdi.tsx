import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { duneHeight, colliders } from './terrain';
import * as F from './fabrics';
import { facetRock, tuftGeo } from './rockGeo';
import { useGame } from '../store';

function usePBR(name: 'stucco' | 'brick', repeat: [number, number], tint: string) {
  const [map, normalMap, roughnessMap] = useTexture([`/textures/${name}_albedo.jpg`, `/textures/${name}_normal.jpg`, `/textures/${name}_rough.jpg`]);
  return useMemo(() => {
    for (const t of [map, normalMap, roughnessMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; }
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, color: tint, roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2) });
  }, [map, normalMap, roughnessMap, repeat, tint]);
}
type BoxC = (typeof colliders.boxes)[number];
type CircleC = (typeof colliders.circles)[number];
/** يسجّل مصدّات الحركة ويزيلها عند إزالة العنصر (لا تتراكم مع إعادة التحميل الساخن) */
function useColliders(make: () => { boxes?: BoxC[]; circles?: CircleC[] }, deps: unknown[]) {
  useEffect(() => {
    const c = make(); colliders.boxes.push(...(c.boxes ?? [])); colliders.circles.push(...(c.circles ?? []));
    return () => { for (const b of c.boxes ?? []) { const i = colliders.boxes.indexOf(b); if (i >= 0) colliders.boxes.splice(i, 1); } for (const b of c.circles ?? []) { const i = colliders.circles.indexOf(b); if (i >= 0) colliders.circles.splice(i, 1); } };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

const merlon = (() => { const g = new THREE.ConeGeometry(0.42, 0.8, 4); g.rotateY(Math.PI / 4); g.translate(0, 0.4, 0); return g; })();
const BATTER = 0.95; // الجدار الطيني يميل للداخل كلما ارتفع
const GYPSUM = new THREE.MeshStandardMaterial({ color: '#f1e6d0', roughness: 1 });
const BAR = new THREE.MeshStandardMaterial({ color: '#3a2414', roughness: 0.9 });
const GLOW = new THREE.MeshStandardMaterial({ color: '#1a0f08', emissive: '#ffb25a', emissiveIntensity: 0.5 });
const DARK = new THREE.MeshStandardMaterial({ color: '#2a1b12', roughness: 1 });
const TRI = (() => { const s = new THREE.Shape(); s.moveTo(-0.28, 0); s.lineTo(0.28, 0); s.lineTo(0, 0.7); return new THREE.ShapeGeometry(s); })();

/** مبنى طيني نجدي: جدران سميكة مائلة، شرفات مثلثة فوق شريط جصّ أبيض، نوافذ بإطارات جصّية، باب خشبي غائر، مرازيب خشبية */
export function NajdiHouse({ position, size = [10, 7, 8], rotation = 0, tint = '#d9b98a', towers = 0 }: { position: [number, number]; size?: [number, number, number]; rotation?: number; tint?: string; towers?: number }) {
  const [w, h, d] = size;
  const mat = usePBR('stucco', [Math.max(1, w / 3), Math.max(1, h / 3)], tint);
  const y = duneHeight(position[0], position[1]) - 0.3;
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: F.wood('#4b2c18'), roughness: 0.85 }), []);
  const plinth = useMemo(() => new THREE.MeshStandardMaterial({ map: mat.map, normalMap: mat.normalMap, color: new THREE.Color(tint).multiplyScalar(0.74), roughness: 1 }), [mat, tint]);
  const wall = useMemo(() => {
    const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * BATTER); p.setZ(i, p.getZ(i) * BATTER); }
    g.computeVertexNormals(); return g;
  }, [w, h, d]);
  const kAt = (yy: number) => 1 - (1 - BATTER) * (yy / h);          // معامل الميل عند ارتفاع
  const zf = (yy: number) => (d / 2) * kAt(yy);                       // موضع الواجهة الأمامية عند ارتفاع
  const mer = useMemo(() => {
    const m: THREE.Matrix4[] = [], o = new THREE.Object3D();
    for (let x = -w / 2 + 0.5; x <= w / 2 - 0.4; x += 1.0) for (const z of [d / 2 - 0.25, -d / 2 + 0.25]) { o.position.set(x * BATTER, h, z * BATTER); o.updateMatrix(); m.push(o.matrix.clone()); }
    for (let z = -d / 2 + 1.5; z <= d / 2 - 1.4; z += 1.0) for (const x of [w / 2 - 0.25, -w / 2 + 0.25]) { o.position.set(x * BATTER, h, z * BATTER); o.updateMatrix(); m.push(o.matrix.clone()); }
    return m;
  }, [w, h, d]);
  useColliders(() => {
    const c = Math.cos(rotation), s = Math.sin(rotation), hw = (Math.abs(w * c) + Math.abs(d * s)) / 2, hd = (Math.abs(w * s) + Math.abs(d * c)) / 2;
    return { boxes: [{ x0: position[0] - hw, x1: position[0] + hw, z0: position[1] - hd, z1: position[1] + hd }] };
  }, [position[0], position[1], rotation, w, d]);
  const nV = Math.max(2, Math.floor(w / 1.9));
  return (
    <group position={[position[0], y, position[1]]} rotation={[0, rotation, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow material={mat} geometry={wall} />
      {/* قاعدة أغمق (رطوبة الأرض) وشريط جصّ أبيض تحت الشرفات */}
      <mesh position={[0, 0.35, 0]} material={plinth} receiveShadow><boxGeometry args={[w + 0.14, 0.7, d + 0.14]} /></mesh>
      <mesh position={[0, h - 0.32, 0]} material={GYPSUM}><boxGeometry args={[w * kAt(h - 0.32) + 0.1, 0.2, d * kAt(h - 0.32) + 0.1]} /></mesh>
      <instancedMesh args={[merlon, mat, mer.length]} castShadow ref={(im) => { if (im) { mer.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; } }} />
      {/* واجهة: باب غائر بإطار جصّي ونوافذ مثلثية */}
      <mesh position={[0, 1.4, zf(1.4) - 0.02]} material={wood}><boxGeometry args={[1.8, 2.8, 0.14]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 1.02, 1.45, zf(1.45) + 0.03]} material={GYPSUM}><boxGeometry args={[0.16, 2.9, 0.26]} /></mesh>)}
      <mesh position={[0, 2.98, zf(2.98) + 0.03]} material={GYPSUM}><boxGeometry args={[2.36, 0.18, 0.26]} /></mesh>
      <mesh position={[0, 3.2, zf(3.2) + 0.02]} material={wood}><boxGeometry args={[2.5, 0.2, 0.3]} /></mesh>
      {Array.from({ length: nV }, (_, i) => <mesh key={i} geometry={TRI} material={DARK} position={[-w / 2 + 1.2 + (i * (w - 2.4)) / (nV - 1), h - 1.8, zf(h - 1.8) + 0.02]} />)}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (w / 2 - 1.8), 2.4, zf(2.4)]}>
          <mesh material={GYPSUM}><boxGeometry args={[1.24, 1.64, 0.14]} /></mesh>
          <mesh position={[0, 0, 0.03]} material={wood}><boxGeometry args={[1.0, 1.4, 0.14]} /></mesh>
          <mesh position={[0, 0, 0.105]} material={GLOW}><planeGeometry args={[0.8, 1.2]} /></mesh>
          <mesh position={[0, 0, 0.11]} material={BAR}><boxGeometry args={[0.05, 1.2, 0.02]} /></mesh>
          <mesh position={[0, 0.1, 0.11]} material={BAR}><boxGeometry args={[0.8, 0.05, 0.02]} /></mesh>
        </group>
      ))}
      {/* مرازيب خشبية */}
      {[-0.3, 0.3].map((k) => <mesh key={k} position={[k * w, h - 0.75, zf(h - 0.75) + 0.3]} rotation={[0.22, 0, 0]} material={wood} castShadow><boxGeometry args={[0.13, 0.11, 0.9]} /></mesh>)}
      {towers > 0 && (
        <group position={[w / 2 - 1.6, 0, -d / 2 + 1.6]}>
          <mesh position={[0, (h + 4) / 2, 0]} castShadow material={mat}><boxGeometry args={[3.4, h + 4, 3.4]} /></mesh>
          <mesh position={[0, h + 3.7, 0]} material={GYPSUM}><boxGeometry args={[3.5, 0.2, 3.5]} /></mesh>
          {[[-1.3, 1.3], [1.3, 1.3], [-1.3, -1.3], [1.3, -1.3], [0, 1.5], [0, -1.5], [1.5, 0], [-1.5, 0]].map(([x, z], i) => <mesh key={i} geometry={merlon} material={mat} position={[x, h + 4, z]} castShadow />)}
        </group>
      )}
    </group>
  );
}

const HOUSES: { position: [number, number]; size: [number, number, number]; rotation: number; tint: string; towers?: number }[] = [
  { position: [-99, -99], size: [16, 9, 11], rotation: 0.7, towers: 1, tint: '#d6b384' },
  { position: [-125, -75], size: [11, 6.5, 9], rotation: 0.55, tint: '#e0c295' },
  { position: [-79, -125], size: [10, 7.5, 9], rotation: 0.85, tint: '#cfa874' },
  { position: [105, -95], size: [13, 8, 10], rotation: -0.7, tint: '#d9b98a', towers: 1 },
  { position: [133, -68], size: [10, 6, 8], rotation: -0.6, tint: '#e3c79c' },
  { position: [-125, 91], size: [12, 7, 9], rotation: 2.2, tint: '#d6b384' },
  // الحي النجدي شمال الخيمة: ثلاثة بيوت واجهتها على الساحة
  { position: [-20, -72], size: [12, 7, 9], rotation: 0.12, tint: '#e0c295' },
  { position: [0, -76], size: [15, 9, 10], rotation: 0, towers: 1, tint: '#d6b384' },
  { position: [21, -72], size: [11, 6.5, 9], rotation: -0.12, tint: '#cfa874' },
  // حي ثانٍ جنوب-غرب، واجهته على الساحة
  { position: [-72, 72], size: [14, 8.5, 10], rotation: 2.36, towers: 1, tint: '#d9b98a' },
  { position: [-90, 54], size: [10, 6.5, 8], rotation: 2.1, tint: '#e3c79c' },
  { position: [-54, 90], size: [11, 7, 9], rotation: 2.6, tint: '#cfa874' },
];
/** قلعة طينية على مشارف الواحة + بيوت متجاورة */
export function Village() {
  return <>{HOUSES.map((hh, i) => <NajdiHouse key={i} {...hh} />)}</>;
}

/** بئر ماء بجرّة ودلو */
export function Well({ position }: { position: [number, number] }) {
  const map = useTexture('/textures/brick_albedo.jpg'); const nm = useTexture('/textures/brick_normal.jpg');
  const mat = useMemo(() => { map.wrapS = map.wrapT = nm.wrapS = nm.wrapT = THREE.RepeatWrapping; map.repeat.set(4, 1); nm.repeat.set(4, 1); map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map, normalMap: nm, roughness: 1, color: '#d8c4a0' }); }, [map, nm]);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: F.wood('#5a3a22'), roughness: 0.9 }), []);
  useColliders(() => ({ circles: [{ x: position[0], z: position[1], r: 1.4 }] }), [position[0], position[1]]);
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow material={mat}><cylinderGeometry args={[1.15, 1.25, 1.1, 24, 1, true]} /></mesh>
      <mesh position={[0, 1.1, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat}><ringGeometry args={[0.95, 1.3, 24]} /></mesh>
      <mesh position={[0, 0.9, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.95, 20]} /><meshStandardMaterial color="#0b1a22" roughness={0.1} metalness={0.4} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 1.0, 1.7, 0]} rotation={[0, 0, s * -0.12]} castShadow material={wood}><boxGeometry args={[0.16, 3.2, 0.16]} /></mesh>)}
      <mesh position={[0, 3.2, 0]} rotation={[0, 0, Math.PI / 2]} castShadow material={wood}><cylinderGeometry args={[0.1, 0.1, 2.4, 10]} /></mesh>
      <mesh position={[0, 2.0, 0]} castShadow><cylinderGeometry args={[0.012, 0.012, 2.4, 5]} /><meshStandardMaterial color="#3a2a1a" /></mesh>
      <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.2, 0.15, 0.3, 12]} /><meshStandardMaterial color="#6a4a2a" roughness={0.8} /></mesh>
    </group>
  );
}

// ---------- مناطق مصمَّمة لا يُنثر فيها شيء (خيمة، مضمار، سيجة، نقطة الدخول، عناصر قائمة) ----------
const KEEP_OUT_BOXES: [number, number, number, number][] = [
  [-9, 9, -20.5, -7.5],   // الخيمة ومدخلها
  [-23, 23, 24, 50],      // مضمار الهجن
  [-17, -7, 4, 14],       // لوحة السيجة
  [-5, 5, 11, 23],        // نقطة الدخول وكاميرا شاشة البداية
  [-67, -35, 27, 59], [40, 72, -45, -19], // حيّا الفرق (server/hack.mjs SLOTS)
  [20, 24, -4, 0], [-24, -20, 14, 18], [-27.5, -20.5, -20.5, -13.5], [22, 26, 17, 21], // جلسات الصوت الخاصة
];
const KEEP_OUT_CIRCLES: [number, number, number][] = [
  [0, 72, 11], [-14, 82, 2.5], [15, 82, 4], [90, 22, 2.5], [-90, -30, 2.5], [88, -18, 2.8], [92, -11, 2.8], [95, -4, 2.8],
  [64, 1, 3], [72, -12, 2.8], [-62, 4, 11], [-50, -8, 2.8], [10, -56, 2.8], [46, 46, 9], [58, -8, 2.5], [70, 9, 2.5], [-72, -6, 2.5], [-14, -58, 2.5], [-60, 20, 4], [-22, -2, 2.5], [15, -6, 2.5], [-12, 20, 2.5], [12, 20.5, 2.5], [28, -22, 4],
  [8, 12.5, 2.2], [20, 14, 3], [16, 2, 2.8], [-17, 7, 2.8], [-24, -8, 2.8],                                   // البئر والجِمال
  ...([[26, -6], [30, 2], [24, 10], [34, -12], [29, 14], [37, 6], [22, -14], [33, 22], [40, -2], [-30, 12], [-34, 4], [-27, 20], [-38, 16], [-22, -26], [-30, -20], [56, -6], [61, 9], [68, -5], [73, 5], [59, 2], [-48, 18], [-70, 16], [-44, -44], [40, -50], [-30, 62], [60, 30], [-56, -30], [34, 66], [84, 30], [96, 12], [92, -34], [70, -66], [-84, -44], [-96, -12], [-92, 24], [-40, 92], [30, 96], [-8, 98], [52, 84], [86, 52], [-64, -74], [44, -88], [-20, 60], [24, 62]] as [number, number][]).map(([x, z]) => [x, z, 1.8] as [number, number, number]), // النخيل
  ...([[-32, 34], [16, -26], [-36, -8], [42, 18], [-20, -34], [76, -40], [-76, 34], [-48, -62], [60, 64], [-30, -86], [98, -30]] as [number, number][]).map(([x, z]) => [x, z, 2.2] as [number, number, number]), // السدر
  ...HOUSES.map((hh) => [hh.position[0], hh.position[1], Math.max(hh.size[0], hh.size[2]) * 0.72 + 1] as [number, number, number]),
];
const blocked = (x: number, z: number, pad = 0) => {
  if (Math.abs(Math.hypot(x, z - 3) - 11) < 1.2 + pad) return true; // حلقة أعمدة الإنارة
  for (const [x0, x1, z0, z1] of KEEP_OUT_BOXES) if (x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad) return true;
  for (const [cx, cz, r] of KEEP_OUT_CIRCLES) if (Math.hypot(x - cx, z - cz) < r + pad) return true;
  return false;
};

/** صخور ناعمة منخفضة وخصل شجيرات صحراوية موزّعة خارج المناطق المصمَّمة */
export function Scatter() {
  const shadows = useGame((s) => s.settings.gfx) === 'high';
  const { rocks, shrubs } = useMemo(() => {
    let s = 17; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const o = new THREE.Object3D();
    const rocks: THREE.Matrix4[][] = [[], [], []], shrubs: THREE.Matrix4[][] = [[], []];
    for (let i = 0; i < 80; i++) {
      const a = r() * Math.PI * 2, d = 24 + Math.pow(r(), 0.7) * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, sc = 0.25 + Math.pow(r(), 2) * 0.6, k = Math.floor(r() * 3), sx = 1 + r() * 0.4, sz = 1 + r() * 0.4, ry = r() * 6, tx = (r() - 0.5) * 0.5, tz = (r() - 0.5) * 0.5;
      if (blocked(x, z, sc * 1.6)) continue;
      o.position.set(x, duneHeight(x, z) + sc * 0.12, z); o.rotation.set(tx, ry, tz); o.scale.set(sc * sx, sc * 0.8, sc * sz); o.updateMatrix(); rocks[k].push(o.matrix.clone());
    }
    for (let i = 0; i < 46; i++) { // مجموعات من 1–3 شجيرات
      const a = r() * Math.PI * 2, d = 13 + r() * 92, cx = Math.cos(a) * d, cz = Math.sin(a) * d, n = 1 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const x = cx + (j ? (r() - 0.5) * 2.6 : 0), z = cz + (j ? (r() - 0.5) * 2.6 : 0), sc = (0.75 + r() * 0.85) * (j ? 0.7 : 1), ry = r() * 6, k = Math.floor(r() * 2), sy = 0.8 + r() * 0.4;
        if (blocked(x, z, 0.9)) continue;
        o.position.set(x, duneHeight(x, z) - 0.03, z); o.rotation.set(0, ry, 0); o.scale.set(sc, sc * sy, sc); o.updateMatrix(); shrubs[k].push(o.matrix.clone());
      }
    }
    return { rocks, shrubs };
  }, []);
  const set = (list: THREE.Matrix4[]) => (im: THREE.InstancedMesh | null) => { if (im) { list.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); } };
  const rockG = useMemo(() => [facetRock(2), facetRock(9), facetRock(23)], []);
  const bushG = useMemo(() => [tuftGeo(3, 11), tuftGeo(8, 9)], []);
  const rockM = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), []);
  const bushM = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), []);
  return (
    <>
      {rocks.map((list, k) => list.length > 0 && <instancedMesh key={'r' + k} args={[rockG[k], rockM, list.length]} castShadow={shadows} receiveShadow ref={set(list)} />)}
      {shrubs.map((list, k) => list.length > 0 && <instancedMesh key={'s' + k} args={[bushG[k], bushM, list.length]} castShadow={shadows} ref={set(list)} />)}
    </>
  );
}

const SPAN = 12;
/** أعمدة فوانيس وحبال إضاءة حول الساحة */
export function LightPosts({ center = [0, 3] as [number, number], radius = 10 }) {
  // العمود السادس كان على محور مدخل الخيمة تمامًا → أُزيح جانبًا
  const posts = useMemo(() => Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + 0.3 + (i === 5 ? 0.6 : 0); return [center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius] as [number, number]; }), [center, radius]);
  const bulbs = useMemo(() => {
    const m: THREE.Matrix4[] = [], o = new THREE.Object3D();
    posts.forEach((p, i) => {
      const q = posts[(i + 1) % posts.length]; const a = new THREE.Vector3(p[0], 3.35, p[1]), b = new THREE.Vector3(q[0], 3.35, q[1]);
      for (let k = 1; k < SPAN; k++) { const t = k / SPAN; o.position.lerpVectors(a, b, t); o.position.y -= Math.sin(t * Math.PI) * 0.9 + 0.06; o.updateMatrix(); m.push(o.matrix.clone()); }
    });
    return m;
  }, [posts]);
  const lines = useMemo(() => posts.map((p, i) => {
    const q = posts[(i + 1) % posts.length]; const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= SPAN; k++) { const t = k / SPAN; pts.push(new THREE.Vector3(p[0] + (q[0] - p[0]) * t, 3.35 - Math.sin(t * Math.PI) * 0.9, p[1] + (q[1] - p[1]) * t)); }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }), [posts]);
  useEffect(() => () => lines.forEach((g) => g.dispose()), [lines]);
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a1d12', metalness: 0.7, roughness: 0.45 }), []);
  // لمبة صغيرة متوهّجة (لون ×1.6 يتجاوز عتبة التوهّج) تتدلّى من قاعدة داكنة على الحبل
  const bulbGeo = useMemo(() => new THREE.SphereGeometry(0.045, 8, 6), []);
  const sockGeo = useMemo(() => { const g = new THREE.CylinderGeometry(0.016, 0.022, 0.05, 6); g.translate(0, 0.055, 0); return g; }, []);
  const fill = (color: (i: number) => THREE.Color | null) => (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    bulbs.forEach((m, i) => { im.setMatrixAt(i, m); const c = color(i); if (c) im.setColorAt(i, c); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere();
  };
  return (
    <>
      {posts.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.75, 0]} castShadow material={metal}><cylinderGeometry args={[0.05, 0.09, 3.5, 10]} /></mesh>
          <mesh position={[0, 3.45, 0]}><cylinderGeometry args={[0.16, 0.22, 0.42, 8]} /><meshStandardMaterial color="#1a1008" emissive="#ffb35a" emissiveIntensity={3} /></mesh>
          <mesh position={[0, 3.75, 0]} material={metal}><coneGeometry args={[0.28, 0.26, 8]} /></mesh>
          {i % 2 === 0 && <pointLight position={[0, 3.4, 0]} color="#ffb468" intensity={26} distance={13} decay={2} />}
        </group>
      ))}
      {lines.map((g, i) => <line key={i}><primitive object={g} attach="geometry" /><lineBasicMaterial color="#1a120c" /></line>)}
      <instancedMesh args={[bulbGeo, undefined, bulbs.length]} ref={fill((i) => new THREE.Color('#ffd08a').offsetHSL((i % 3) * 0.012 - 0.012, 0, 0).multiplyScalar(1.6))}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh args={[sockGeo, undefined, bulbs.length]} ref={fill(() => null)}>
        <meshBasicMaterial color="#1a120c" />
      </instancedMesh>
    </>
  );
}
