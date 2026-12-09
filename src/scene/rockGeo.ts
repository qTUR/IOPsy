import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cache = new Map<string, THREE.BufferGeometry>();
const field = (seed: number) => (x: number, y: number, z: number) => Math.sin(x * 2.3 + seed) * Math.cos(y * 2.9 + seed * 1.7) + Math.sin(z * 3.7 + seed * 0.6) * 0.6 + Math.sin((x + y + z) * 6.1) * 0.18;

/** حجر ناعم بتشوّه عضوي (بدون وجوه مسطّحة) — مخزَّن حسب المعاملات */
export function organicGeo(seed: number, rough = 0.28, detail = 4, squash = 1) {
  const k = `o${seed}|${rough}|${detail}|${squash}`;
  if (cache.has(k)) return cache.get(k)!;
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position; const v = new THREE.Vector3(), f = field(seed);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const d = 1 + f(v.x, v.y, v.z) * rough;
    p.setXYZ(i, v.x * d, v.y * d * squash, v.z * d);
  }
  g.computeVertexNormals(); cache.set(k, g); return g;
}

/** صخرة ناعمة خفيفة (320 مثلثًا) وتدرّج لوني: قمة فاتحة تلتقط الشمس وقاعدة داكنة مدفونة في الرمل */
export function facetRock(seed: number, top = '#b08a62', base = '#6e5038') {
  const k = `r${seed}${top}${base}`;
  if (cache.has(k)) return cache.get(k)!;
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = new THREE.Vector3(), f = field(seed), col = new Float32Array(p.count * 3);
  const a = new THREE.Color(top), b = new THREE.Color(base), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const d = 1 + f(v.x, v.y, v.z) * 0.3;
    p.setXYZ(i, v.x * d, v.y * d * 0.72, v.z * d);
    c.copy(b).lerp(a, THREE.MathUtils.smoothstep(v.y, -0.5, 0.7)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); cache.set(k, g); return g;
}

/** شجيرة صحراوية (رمث/عرفج): خصلة أعواد مخروطية رفيعة منفرجة من مركز واحد — 4 مثلثات لكل عود */
export function tuftGeo(seed: number, blades = 10, tip = '#9c9a5c', base = '#55532f') {
  const k = `t${seed}|${blades}${tip}${base}`;
  if (cache.has(k)) return cache.get(k)!;
  let s = seed * 7919 + 13; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pos: number[] = [], nrm: number[] = [], col: number[] = [];
  const a = new THREE.Color(base), b = new THREE.Color(tip), m = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (let i = 0; i < blades; i++) {
    const h = 0.5 + r() * 0.5, cone = new THREE.ConeGeometry(0.05 + r() * 0.03, h, 4, 1, true).toNonIndexed(); cone.translate(0, h / 2, 0);
    e.set(0.3 + r() * 0.75, (i / blades) * Math.PI * 2 + r() * 0.5, 0, 'YXZ'); m.makeRotationFromEuler(e); nm.getNormalMatrix(m);
    const p = cone.attributes.position, q = cone.attributes.normal, t = 0.75 + r() * 0.35;
    for (let j = 0; j < p.count; j++) {
      const y = p.getY(j) / h; v.fromBufferAttribute(p, j).applyMatrix4(m); n.fromBufferAttribute(q, j).applyMatrix3(nm).normalize();
      pos.push(v.x, v.y, v.z); nrm.push(n.x, n.y, n.z); col.push((a.r + (b.r - a.r) * y) * t, (a.g + (b.g - a.g) * y) * t, (a.b + (b.b - a.b) * y) * t);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cache.set(k, g); return g;
}
