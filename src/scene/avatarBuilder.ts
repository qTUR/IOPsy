// شخصيات كرتونية سعودية ناعمة (ستايل أفلام الأنيميشن): رأس منحوت، شماغ/حجاب منحوتان، بشت وعباءة مفتوحة بتطريز.
// الأداء: كل عظمة (مجموعة متحركة) تُدمج أجزاؤها الثابتة في مش واحد لكل خامة، والأشكال المشتركة تُخزَّن على مستوى الملف.
import * as THREE from 'three';
import { handGeometry, fistGeometry, footGeometry, shemaghGeometry, hijabGeometry } from './bodyParts';
import { paintedHead, hairCapGeo, beardGeometry, EYE } from './faceSculpt';

export interface Look {
  g: 'm' | 'f';
  c: number;   // لون الثوب / العباءة
  h: number;   // غطاء الرأس
  s: number;   // لون البشرة
  b: number;   // لحية: 0 بدون، 1 سكسوكة، 2 كاملة، 3 شارب، 4 كثيفة
  bag: number; // 0 بدون، 1 كتف/توت، 2 يد
  hr: number;  // شعر (عند بدون غطاء)
  o: number;   // طبقة خارجية للرجال: 0 بدون، 1 بشت بني، 2 بشت أسود، 3 مشلح بيج
  gl: number;  // نظارة
  w: number;   // ساعة
  sc: number;  // لون الحجاب/الشيلة
  sh: number;  // حذاء: 0 سنيكرز، 1 نعال، 2 رسمي
}
export const THOBES = ['#f7f3ea', '#eadfc6', '#c9c6bd', '#33466a', '#6e5239', '#4a6a58'];
export const ABAYAS = ['#15110f', '#1f2c49', '#4b2230', '#2f3b2d'];
export const SHAYLAS = ['#15110f', '#f1e8d4', '#d28ba3', '#2a3b63'];
export const SKINS = ['#f3cfa6', '#e0b080', '#c08a58', '#92613a', '#654027'];
export const OUTERS = ['بدون', 'بشت بني', 'بشت أسود', 'مشلح بيج'];
export const OUTER_COLORS = ['', '#6b4a33', '#14110f', '#d8c7a3'];
export const HEADS_M = ['شماغ أحمر', 'غترة بيضاء', 'شماغ أسود', 'شماغ ملفوف', 'طاقية', 'بدون'];
export const HEADS_F = ['حجاب'];
export const BEARDS = ['بدون', 'سكسوكة', 'لحية كاملة', 'شارب', 'لحية كثيفة'];
export const HAIRS = ['قصير', 'غرّة', 'مجعّد'];
export const GLASSES = ['بدون', 'طبية', 'شمسية'];
export const BAGS = ['بدون', 'شنطة كتف', 'شنطة يد'];
export const SHOES = ['سنيكرز', 'نعال', 'رسمي'];
export const DEFAULT_LOOK: Look = { g: 'm', c: 0, h: 0, s: 1, b: 2, bag: 0, hr: 0, o: 2, gl: 0, w: 0, sc: 0, sh: 2 };
export const DEFAULT_LOOK_F: Look = { g: 'f', c: 0, h: 0, s: 1, b: 0, bag: 1, hr: 0, o: 0, gl: 0, w: 0, sc: 0, sh: 0 };

export type EmoteName = 'wave' | 'chest' | 'clap' | 'nose' | 'thumb';
export type Expression = 'smile' | 'surprise' | 'laugh';

const HIP = 0.98;
const EX = 1.2, EZ = 0.86; // مقطع الجذع بيضاوي: أعرض من العمق
const ellip = <T extends THREE.BufferGeometry>(g: T): T => { g.applyMatrix4(new THREE.Matrix4().makeScale(EX, 1, EZ)); return g; };
const GOLD = '#dcae4e'; // خيط الزري (قماشي لا معدني) ليندمج مع خامة القماش

// ---------- خامات مشتركة (لا تُنشأ خامة لكل شخصية) ----------
const texCache = new Map<string, THREE.CanvasTexture>();
/** نسيج شماغ: معيّنات بيضاء واضحة على أرضية حمراء/سوداء — يبقى أحمر من بعيد بدل أن يذوب إلى وردي */
function clothTex(kind: 'red' | 'black' | 'white') {
  if (texCache.has(kind)) return texCache.get(kind)!;
  const S = 512, N = 12, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!;
  if (kind === 'white') { x.fillStyle = '#fbf7f2'; x.fillRect(0, 0, S, S); }
  else {
    x.fillStyle = kind === 'red' ? '#b3121b' : '#1c1c20'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#fbf7f2'; const cs = S / N;
    const dia = (cx: number, cy: number, d: number) => { x.beginPath(); x.moveTo(cx, cy - d); x.lineTo(cx + d, cy); x.lineTo(cx, cy + d); x.lineTo(cx - d, cy); x.closePath(); x.fill(); };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { dia(i * cs + cs / 2, j * cs + cs / 2, cs * 0.34); dia(i * cs, j * cs, cs * 0.13); }
  }
  x.strokeStyle = 'rgba(0,0,0,.05)'; x.lineWidth = 2; for (let i = 0; i < S; i += 8) { x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  texCache.set(kind, t); return t;
}
function embroideryTex() {
  if (!texCache.has('emb')) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d')!;
    x.strokeStyle = '#e6c27a'; x.fillStyle = '#e6c27a'; x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const cx = 32 + i * 64;
      x.beginPath(); x.moveTo(cx, 22); x.lineTo(cx + 24, 64); x.lineTo(cx, 106); x.lineTo(cx - 24, 64); x.closePath(); x.stroke();
      x.beginPath(); x.moveTo(cx, 40); x.lineTo(cx + 12, 64); x.lineTo(cx, 88); x.lineTo(cx - 12, 64); x.closePath(); x.fill();
    }
    x.fillRect(0, 8, 256, 4); x.fillRect(0, 116, 256, 4);
    for (let i = 0; i < 32; i++) { x.beginPath(); x.moveTo(i * 8, 12); x.lineTo(i * 8 + 4, 20); x.lineTo(i * 8 + 8, 12); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texCache.set('emb', t);
  }
  return texCache.get('emb')!;
}
function weaveBump() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = '#808080'; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 4) { x.fillStyle = '#b4b4b4'; x.fillRect(i, 0, 2, 64); x.fillStyle = '#5a5a5a'; x.fillRect(0, i, 64, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 18); return t;
}
const BUMP = weaveBump();

const shared = new Map<string, THREE.Material>();
const mat = <T extends THREE.Material>(k: string, make: () => T) => { if (!shared.has(k)) shared.set(k, make()); return shared.get(k) as T; };
/** خامة القماش الموحّدة: اللون من ألوان الرؤوس، فيُرسم ثوب + بشت + زري + أزرار العظمة الواحدة بنداء رسم واحد */
const CLOTH = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.8, bumpMap: BUMP, bumpScale: 0.6, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#a8a29b') });
/** واصف لون: أي مش يُبنى به يُدمج في CLOTH بلون رؤوسه */
function C(color: string) { return mat('vc' + color, () => { const m = new THREE.MeshStandardMaterial({ color }); m.userData.vc = true; return m; }); }
const skinMat = (hex: string) => mat('skin' + hex, () => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.5, sheen: 0.25, sheenColor: new THREE.Color('#e9a590'), sheenRoughness: 0.7 }));
const FACE = () => mat('face', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color('#ffb59f'), sheenRoughness: 0.6 }));
const EYEM = () => mat('eye', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04 }));
const HL = () => mat('hl', () => new THREE.MeshBasicMaterial({ color: '#ffffff' }));
const EMB = () => mat('emb', () => new THREE.MeshStandardMaterial({ map: embroideryTex(), transparent: true, alphaTest: 0.4, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }));
const HAIR = () => mat('hair', () => new THREE.MeshStandardMaterial({ color: '#17110d', roughness: 0.78, side: THREE.DoubleSide }));

const G = { sph: new THREE.SphereGeometry(1, 16, 12), sphLo: new THREE.SphereGeometry(1, 10, 7) };
const geos = new Map<string, THREE.BufferGeometry>();
const geo = <T extends THREE.BufferGeometry>(k: string, make: () => T) => { if (!geos.has(k)) geos.set(k, make()); return geos.get(k) as T; };
const uvMul = <T extends THREE.BufferGeometry>(g: T, rx: number, ry: number): T => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry); return g; };

type Prof = [number, number][];
const smoothCache = new Map<Prof, THREE.Vector2[]>();
/** مقطع جانبي ناعم (40 نقطة تكفي بعد التنعيم) */
const smooth = (pts: Prof) => { let s = smoothCache.get(pts); if (!s) { s = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(40).map((v) => new THREE.Vector2(Math.max(0.001, v.x), v.y)); smoothCache.set(pts, s); } return s; };
function foldify(g: THREE.BufferGeometry, amp: number, k1 = 9, k2 = 5) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), th = Math.atan2(z, x);
    const fade = THREE.MathUtils.smoothstep(1.35 - y, 0.0, 1.2);
    const d = (Math.sin(th * k1 + y * 2.2) * Math.sin(th * k2 - y * 1.3) * 0.7 + Math.sin(th * 3 + y * 6) * 0.3 + Math.sin(th * 7 + y * 4) * 0.25) * amp * fade;
    if (r > 0.01) { p.setX(i, x + (x / r) * d); p.setZ(i, z + (z / r) * d); }
  }
  g.computeVertexNormals(); return g;
}
/** ثوب مخروط مقسوم عند الورك (سفلي يتمدد عند الجلوس، علوي يتبع الجذع) — مخزَّن لكل مقطع */
function latheSplit(name: string, pts: Prof, seg = 40, amp = 0.012, phiStart = 0, phiLen = Math.PI * 2): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const k = `${name}|${seg}|${amp}|${phiStart.toFixed(3)}|${phiLen.toFixed(3)}`;
  if (!geos.has(k + 'lo')) {
    const sm = smooth(pts);
    let i = 0; while (i < sm.length - 1 && sm[i + 1].y < HIP) i++;
    const a = sm[i], b = sm[i + 1], t = (HIP - a.y) / (b.y - a.y || 1);
    const mid = new THREE.Vector2(a.x + (b.x - a.x) * t, HIP);
    const lo = [...sm.slice(0, i + 1), mid], hi = [mid, ...sm.slice(i + 1)];
    geos.set(k + 'lo', ellip(foldify(new THREE.LatheGeometry(lo, seg, phiStart, phiLen), amp)));
    geos.set(k + 'hi', ellip(foldify(new THREE.LatheGeometry(hi, seg, phiStart, phiLen), amp)));
  }
  return [geos.get(k + 'lo')!, geos.get(k + 'hi')!];
}
// حافة سفلية ملفوفة (بدل قرص مسطّح حاد) + كتفان مائلان
const THOBE_P: Prof = [[0.001, 0.112], [0.205, 0.104], [0.246, 0.098], [0.262, 0.115], [0.256, 0.15], [0.224, 0.55], [0.18, 0.98], [0.181, 1.15], [0.196, 1.3], [0.204, 1.375], [0.186, 1.425], [0.13, 1.465], [0.06, 1.495], [0.001, 1.5]];
const INNER_F_P: Prof = [[0.001, 0.112], [0.25, 0.104], [0.298, 0.098], [0.314, 0.115], [0.308, 0.15], [0.264, 0.55], [0.19, 0.98], [0.188, 1.15], [0.2, 1.3], [0.206, 1.375], [0.186, 1.425], [0.13, 1.465], [0.06, 1.495], [0.001, 1.5]];
const BISHT_P: Prof = [[0.001, 0.13], [0.27, 0.124], [0.312, 0.118], [0.326, 0.135], [0.318, 0.18], [0.264, 0.55], [0.216, 0.98], [0.218, 1.15], [0.234, 1.3], [0.24, 1.37], [0.22, 1.43], [0.16, 1.472], [0.08, 1.5], [0.001, 1.51]];
const ABAYA_P: Prof = [[0.001, 0.13], [0.38, 0.124], [0.428, 0.118], [0.442, 0.135], [0.434, 0.18], [0.348, 0.55], [0.238, 0.98], [0.228, 1.15], [0.238, 1.3], [0.242, 1.37], [0.22, 1.43], [0.16, 1.472], [0.08, 1.5], [0.001, 1.51]];
const PNAME = new Map<Prof, string>([[THOBE_P, 'thobe'], [INNER_F_P, 'innerF'], [BISHT_P, 'bisht'], [ABAYA_P, 'abaya']]);
/** فهرس أعرض نقطة عند الحافة السفلية — ما قبلها قرص القاع فلا يدخل في حساب نصف القطر */
const hemIdx = (pts: Prof) => { const sm = smooth(pts); let k = 0; for (let i = 0; i < sm.length; i++) if (sm[i].y < 0.3 && sm[i].x > sm[k].x) k = i; return k; };
const hemR = (pts: Prof) => smooth(pts)[hemIdx(pts)];
const radiusAt = (pts: Prof, y: number) => { const sm = smooth(pts); let best = 0.2, bd = 9; for (let i = hemIdx(pts); i < sm.length; i++) { const d = Math.abs(sm[i].y - y); if (d < bd) { bd = d; best = sm[i].x; } } return best; };

type MeshOpt = { s?: [number, number, number]; p?: [number, number, number]; r?: [number, number, number]; parent?: THREE.Object3D; shadow?: boolean; tint?: THREE.Color | string; dyn?: boolean; keep?: (x: number, y: number, z: number) => boolean };
function mesh(g: THREE.BufferGeometry, m: THREE.Material, o: MeshOpt = {}) {
  const x = new THREE.Mesh(g, m);
  if (o.s) x.scale.set(...o.s); if (o.p) x.position.set(...o.p); if (o.r) x.rotation.set(...o.r);
  if (o.tint) x.userData.tint = new THREE.Color(o.tint); if (o.dyn) x.userData.dyn = true; if (o.keep) x.userData.keep = o.keep;
  x.castShadow = o.shadow !== false; if (o.parent) o.parent.add(x); return x;
}
function capMaterial(base: THREE.MeshStandardMaterial, glslDiscard: string) {
  const m = base.clone();
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('void main() {', `void main() {\n  { float x = vObj.x, y = vObj.y, z = vObj.z; float ax = abs(x); ${glslDiscard} }`);
  };
  m.customProgramCacheKey = () => glslDiscard;
  return m;
}
const HAIR_CUT = 'float lim = mix(0.072, -0.045, smoothstep(0.03, -0.09, z)); lim = mix(lim, -0.01, smoothstep(0.11, 0.145, ax) * step(0.0, z)); if (y < lim) discard;';

// ---------- دمج الأجزاء الثابتة لكل عظمة ----------
interface Part { g: THREE.BufferGeometry; n: number }
const parts = new Map<string, Part>();
const _v = new THREE.Vector3(), _n3 = new THREE.Matrix3();
interface Src { g: THREE.BufferGeometry; m: THREE.Matrix4; color: THREE.Color | null; keep?: (x: number, y: number, z: number) => boolean }
function mergeSrc(list: Src[], withColor: boolean) {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (const s of list) {
    const g = s.g, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, base = pos.length / 3;
    _n3.getNormalMatrix(s.m); const flip = s.m.determinant() < 0;
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(s.m); pos.push(_v.x, _v.y, _v.z);
      if (n) { _v.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); nrm.push(_v.x, _v.y, _v.z); } else nrm.push(0, 1, 0);
      if (u) uv.push(u.getX(i), u.getY(i)); else uv.push(0, 0);
      if (withColor) { if (s.color) col.push(s.color.r, s.color.g, s.color.b); else if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1); }
    }
    const ia = g.index ? g.index.array : null, cnt = ia ? ia.length : p.count;
    for (let t = 0; t < cnt; t += 3) {
      const a = ia ? ia[t] : t, b = ia ? ia[t + 1] : t + 1, d = ia ? ia[t + 2] : t + 2;
      if (s.keep && !s.keep((p.getX(a) + p.getX(b) + p.getX(d)) / 3, (p.getY(a) + p.getY(b) + p.getY(d)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(d)) / 3)) continue;
      if (flip) idx.push(base + a, base + d, base + b); else idx.push(base + a, base + b, base + d);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (withColor) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}
/** يجمع المشات الثابتة تحت العظمة (دون العظام الأبناء والمشات المتغيّرة) ويستبدلها بمش واحد لكل خامة */
function bake(bone: THREE.Object3D, key: string, used: [string, Part][]) {
  const buckets = new Map<THREE.Material, { src: Src[]; cast: boolean }>();
  const walk = (o: THREE.Object3D, m: THREE.Matrix4) => {
    for (const c of [...o.children]) {
      if (c.userData.bone || c.userData.dyn) continue;
      c.updateMatrix(); const cm = m.clone().multiply(c.matrix);
      if ((c as THREE.Mesh).isMesh) {
        const me = c as THREE.Mesh, sm = me.material as THREE.MeshStandardMaterial, vc = !!sm.userData.vc, target = vc ? CLOTH : sm;
        let b = buckets.get(target); if (!b) { b = { src: [], cast: false }; buckets.set(target, b); }
        b.src.push({ g: me.geometry, m: cm, color: vc ? sm.color : (me.userData.tint as THREE.Color | undefined) ?? null, keep: me.userData.keep });
        b.cast = b.cast || me.castShadow; o.remove(c);
      } else walk(c, cm);
    }
  };
  walk(bone, new THREE.Matrix4());
  let i = 0;
  for (const [target, b] of buckets) {
    const k = `${key}|${i++}`; let part = parts.get(k);
    if (!part) { part = { g: mergeSrc(b.src, !!(target as THREE.MeshStandardMaterial).vertexColors), n: 0 }; parts.set(k, part); }
    used.push([k, part]);
    const x = new THREE.Mesh(part.g, target); x.name = k; x.castShadow = b.cast; bone.add(x);
  }
}
/** عدد المثلثات ونداءات الرسم المرئية لشخصية (للقياس) */
export function avatarStats(root: THREE.Object3D) {
  let tris = 0, draws = 0; const list: string[] = [];
  const walk = (o: THREE.Object3D) => { if (!o.visible) return; const m = o as THREE.Mesh; if (m.isMesh) { draws++; const g = m.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t; list.push(`${m.name.split('|').slice(1).join('/') || 'dyn'}=${Math.round(t)}`); } o.children.forEach(walk); };
  walk(root); return { tris: Math.round(tris), draws, list: list.join(' ') };
}

export interface BuiltAvatar {
  group: THREE.Group;
  update(dt: number, moving: boolean, speed: number): void;
  emote(n: EmoteName): void;
  setSit(v: boolean): void;
  setExpression(e: Expression): void;
  /** يحجز/يفكّ الأشكال المدموجة الخاصة بهذا المظهر (تُحرَّر من الذاكرة عند آخر مستخدم) */
  retain(): void;
  release(): void;
  readonly sitting: boolean;
}

function makeShoe(kind: number, f: boolean, skin: THREE.Material): THREE.Group {
  const s = new THREE.Group();
  if (kind === 1) {
    mesh(footGeometry(), skin, { p: [0, 0.016, -0.02], parent: s });
    mesh(G.sphLo, C('#7a4a28'), { s: [0.052, 0.01, 0.14], p: [0, 0.009, 0.06], parent: s });
    mesh(geo('sandalStrap', () => new THREE.TorusGeometry(0.047, 0.0065, 6, 14, Math.PI)), C('#5a3318'), { p: [0, 0.018, 0.05], r: [0, Math.PI / 2, 0], parent: s, shadow: false });
    mesh(geo('sandalToe', () => new THREE.CapsuleGeometry(0.006, 0.07, 2, 6)), C('#5a3318'), { p: [0, 0.046, 0.14], r: [Math.PI / 2 - 0.4, 0, 0], parent: s, shadow: false });
  } else if (kind === 2) { // حذاء جلد بني داكن بمقدّمة مدوّرة ونعل وكعب مدوّرين
    const leather = C('#3a2a1e');
    mesh(geo('shoe2', () => new THREE.CapsuleGeometry(0.046, 0.16, 4, 10)), leather, { s: [1.04, 0.78, 1.02], p: [0, 0.05, 0.055], r: [Math.PI / 2, 0, 0], parent: s });
    mesh(G.sphLo, leather, { s: [0.04, 0.045, 0.045], p: [0, 0.072, -0.02], parent: s });
    mesh(G.sphLo, C('#17110d'), { s: [0.052, 0.013, 0.15], p: [0, 0.012, 0.058], parent: s, shadow: false });
    mesh(G.sphLo, C('#17110d'), { s: [0.044, 0.018, 0.034], p: [0, 0.014, -0.04], parent: s, shadow: false });
  } else {
    const white = C(f ? '#f6f2ea' : '#fbfbfb');
    mesh(geo('shoe0', () => new THREE.CapsuleGeometry(0.05, 0.15, 4, 10)), white, { s: [1, 0.78, 1], p: [0, 0.054, 0.05], r: [Math.PI / 2, 0, 0], parent: s });
    mesh(G.sphLo, C(f ? '#e6d9c4' : '#d62b27'), { s: [0.05, 0.034, 0.06], p: [0, 0.064, 0.105], parent: s });
    mesh(G.sphLo, C(f ? '#e8dcc6' : '#d62b27'), { s: [0.055, 0.014, 0.152], p: [0, 0.013, 0.052], parent: s, shadow: false });
    for (let i = 0; i < 3; i++) mesh(geo('lace', () => new THREE.CapsuleGeometry(0.003, 0.05, 2, 5)), C('#ffffff'), { p: [0, 0.1 - i * 0.002, 0.03 + i * 0.035], r: [0, 0, Math.PI / 2], parent: s, shadow: false });
    mesh(G.sphLo, white, { s: [0.04, 0.03, 0.025], p: [0, 0.082, -0.04], parent: s });
  }
  return s;
}

export function buildAvatar(look: Look): BuiltAvatar {
  const f = look.g === 'f';
  const lookKey = [look.g, look.c, look.h, look.s, look.b, look.bag, look.hr, look.o, look.gl, look.w, look.sc, look.sh].join(',');
  if (parts.size > 80) for (const [k, p] of parts) if (p.n <= 0) { p.g.dispose(); parts.delete(k); } // بقايا مظاهر لم تُستخدم
  const bones: [THREE.Object3D, string][] = [];
  const bone = <T extends THREE.Object3D>(g: T, name: string): T => { g.userData.bone = true; bones.push([g, name]); return g; };
  const root = bone(new THREE.Group(), 'root'); root.scale.setScalar(0.9);
  const body = bone(new THREE.Group(), 'body'); root.add(body);
  const lower = bone(new THREE.Group(), 'lower'); body.add(lower);
  const U = bone(new THREE.Group(), 'U'); U.position.y = HIP; body.add(U);
  const ub = bone(new THREE.Group(), 'ub'); ub.position.y = -HIP; U.add(ub);

  const skinHex = SKINS[look.s % SKINS.length];
  const skin = skinMat(skinHex);
  const outerOn = f || look.o > 0;
  const innerColor = f ? '#f2ede2' : THOBES[look.c % THOBES.length];
  const outerColor = f ? ABAYAS[look.c % ABAYAS.length] : OUTER_COLORS[look.o];
  const dress = C(innerColor);                // الثوب / الفستان الداخلي
  const outerMat = outerOn ? C(outerColor) : dress;
  const trimMat = C(look.o === 3 && !f ? '#a8843a' : GOLD);
  const stitch = C('#' + new THREE.Color(innerColor).multiplyScalar(0.72).getHexString());
  const INNER_P = f ? INNER_F_P : THOBE_P;
  const OP = f ? ABAYA_P : BISHT_P;
  const R = (y: number) => radiusAt(INNER_P, y) * EZ;
  const RX = (y: number) => radiusAt(INNER_P, y) * EX;
  const gap = f ? 0.78 : 0.9;

  // ---------- الثوب الداخلي (تحت البشت يُبنى الجزء العلوي كقوس أمامي فقط — الباقي مخفي) ----------
  const lowG = latheSplit(PNAME.get(INNER_P)!, INNER_P)[0];
  const upG = outerOn ? latheSplit(PNAME.get(INNER_P)!, INNER_P, 40, 0.012, -(gap / 2 + 0.7), gap + 1.4)[1] : latheSplit(PNAME.get(INNER_P)!, INNER_P)[1];
  mesh(lowG, dress, { parent: lower });
  mesh(upG, dress, { parent: ub });
  if (!f) {
    // ياقة كحلقة مصمتة (بدل أسطوانة مفتوحة بوجهين)
    mesh(geo('collar', () => new THREE.LatheGeometry([[0.06, 1.444], [0.076, 1.444], [0.071, 1.482], [0.06, 1.482], [0.06, 1.444]].map(([r, y]) => new THREE.Vector2(r, y)), 24)), dress, { p: [0, 0, 0.004], parent: ub });
    mesh(geo('collarSt', () => new THREE.TorusGeometry(0.066, 0.005, 5, 24)), stitch, { p: [0, 1.483, 0.004], r: [Math.PI / 2, 0, 0], parent: ub, shadow: false });
    mesh(geo('placket', () => new THREE.BoxGeometry(0.036, 0.3, 0.004)), stitch, { p: [0, 1.33, R(1.31) + 0.002], parent: ub, shadow: false });
    for (const y of [1.44, 1.37, 1.3]) mesh(G.sphLo, C('#e6dfcf'), { s: [0.0085, 0.0085, 0.0055], p: [0, y, R(y) + 0.005], parent: ub, shadow: false });
    mesh(geo('pen', () => new THREE.CylinderGeometry(0.006, 0.0045, 0.13, 6)), C('#b8b0a0'), { p: [0, 1.4, R(1.4) + 0.009], parent: ub, shadow: false });
    if (!outerOn) {
      const pocket = new THREE.Group(); pocket.position.set(RX(1.2) * 0.42, 1.2, R(1.2) * 0.9 + 0.002); pocket.rotation.y = 0.42; ub.add(pocket);
      mesh(geo('pocket', () => new THREE.BoxGeometry(0.066, 0.08, 0.005)), dress, { parent: pocket, shadow: false });
      for (const sx of [-1, 1]) mesh(geo('pocketS', () => new THREE.BoxGeometry(0.002, 0.08, 0.0065)), stitch, { p: [sx * 0.033, 0, 0], parent: pocket, shadow: false });
      mesh(geo('pocketT', () => new THREE.BoxGeometry(0.066, 0.002, 0.0065)), stitch, { p: [0, 0.04, 0], parent: pocket, shadow: false });
      for (const sx of [-1, 1]) mesh(geo('slit', () => new THREE.CapsuleGeometry(0.0022, 0.12, 2, 5)), C('#' + new THREE.Color(innerColor).multiplyScalar(0.55).getHexString()), { p: [sx * RX(0.78) * 0.72, 0.78, R(0.78) * 0.7], r: [0, sx * 0.75, sx * 0.3], parent: lower, shadow: false });
    }
  }

  // ---------- الطبقة الخارجية: بشت / عباءة مفتوحة بحواف مطرّزة ----------
  if (outerOn) {
    const on = PNAME.get(OP)!;
    const [oL, oU] = latheSplit(on, OP, 40, 0.016, gap / 2, Math.PI * 2 - gap);
    mesh(oL, outerMat, { parent: lower }); mesh(oU, outerMat, { parent: ub });
    for (const sgn of [-1, 1]) {
      const ang = sgn * (gap / 2);
      const mk = (y0: number, y1: number, par: THREE.Object3D) => {
        const g = geo(`edge${on}${sgn}${y0}`, () => {
          const pts: THREE.Vector3[] = [];
          for (let y = y0; y <= y1 + 1e-6; y += (y1 - y0) / 8) { const Rr = radiusAt(OP, y) + 0.004; pts.push(new THREE.Vector3(Rr * Math.sin(ang) * EX, y, Rr * Math.cos(ang) * EZ)); }
          return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0085, 5);
        });
        mesh(g, trimMat, { parent: par, shadow: false });
      };
      mk(0.15, 0.97, lower); mk(0.99, 1.44, ub);
      // شريط تطريز عريض بجوار الحافة
      const w = f ? 0.15 : 0.13;
      const a0 = sgn > 0 ? gap / 2 + 0.012 : -(gap / 2) - 0.012 - w;
      const strip = (y0: number, y1: number) => smooth(OP).slice(hemIdx(OP)).filter((v) => v.y > y0 && v.y < y1).map((v) => new THREE.Vector2(v.x + 0.007, v.y));
      mesh(geo(`stripL${on}${sgn}`, () => uvMul(ellip(new THREE.LatheGeometry(strip(0.15, 0.975), 8, a0, w)), 1, f ? 3.2 : 2.4)), EMB(), { parent: lower, shadow: false });
      mesh(geo(`stripU${on}${sgn}`, () => uvMul(ellip(new THREE.LatheGeometry(strip(0.985, 1.43), 8, a0, w)), 1, f ? 1.6 : 1.3)), EMB(), { parent: ub, shadow: false });
    }
    mesh(geo('neckTrim', () => ellip(new THREE.TorusGeometry(0.1, 0.012, 6, 24))), trimMat, { p: [0, 1.462, 0], r: [Math.PI / 2, 0, 0], parent: ub, shadow: false });
    const hem = hemR(OP);
    mesh(geo('hem' + on, () => { const t = new THREE.TorusGeometry(hem.x * 0.995, 0.007, 5, 44, Math.PI * 2 - gap); t.rotateX(Math.PI / 2); t.rotateY(Math.PI); return ellip(t); }), trimMat, { p: [0, hem.y, 0], parent: lower, shadow: false });
    if (!f) { // شرابات ذهبية معلّقة على الصدر
      for (const sx of [-1, 1]) {
        const tg = new THREE.Group(); tg.position.set(sx * 0.2, 1.3, radiusAt(BISHT_P, 1.3) * EZ + 0.045); tg.rotation.y = sx * 0.3; ub.add(tg);
        mesh(geo('tasCord', () => new THREE.CapsuleGeometry(0.004, 0.17, 2, 5)), trimMat, { p: [0, -0.1, 0], parent: tg, shadow: false });
        for (const y of [-0.1, -0.15]) mesh(G.sphLo, trimMat, { s: [0.014, 0.014, 0.014], p: [0, y, 0], parent: tg, shadow: false });
        mesh(geo('tasCone', () => new THREE.ConeGeometry(0.019, 0.07, 8)), trimMat, { p: [0, -0.215, 0], parent: tg, shadow: false });
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; mesh(geo('tasFr', () => new THREE.CapsuleGeometry(0.0022, 0.06, 1, 4)), trimMat, { p: [Math.cos(a) * 0.012, -0.275, Math.sin(a) * 0.012], parent: tg, shadow: false }); }
      }
    }
  }

  // رقبة أقصر (الرأس أنزل 2.5 سم)
  mesh(geo('neck', () => new THREE.CylinderGeometry(0.05, 0.058, 0.15, 14)), skin, { p: [0, 1.49, 0], parent: ub });

  // ---------- الرأس ----------
  const head = bone(new THREE.Group(), 'head'); head.position.set(0, 1.665, 0); ub.add(head);
  const covered = !f && look.h <= 2;
  const bare = look.hr === 9; // وضع الاختبار: رأس عاري
  // تحت الشماغ/الحجاب لا يُرى إلا الوجه: تُحذف مثلثات القفا والجمجمة المخفية
  const hidden = bare ? undefined : covered ? (_x: number, _y: number, z: number) => z > -0.02 : f ? (_x: number, _y: number, z: number) => z > 0 : undefined;
  mesh(paintedHead(f, skinHex), FACE(), { parent: head, keep: hidden });

  // ---------- عيون ثلاثية الأبعاد: كرة + قزحية + جفنان حقيقيان + رموش ----------
  const ER = EYE.R * (f ? 1.07 : 1);
  const irisGeo = geo('iris' + f, () => {
    const g = new THREE.SphereGeometry(ER * 1.004, 28, 10, 0, Math.PI * 2, 0, 0.66); g.rotateX(Math.PI / 2);
    // تدرّج القزحية بألوان الرؤوس: بؤبؤ ← حلقة لونية ← حافة داكنة
    const p = g.attributes.position, cl = new Float32Array(p.count * 3), cc = new THREE.Color();
    const pup = new THREE.Color('#050302'), inner = new THREE.Color('#d08a44'), mid = new THREE.Color('#78421c'), edge = new THREE.Color('#1a0c05');
    for (let i = 0; i < p.count; i++) {
      const th = Math.acos(Math.min(1, p.getZ(i) / (ER * 1.004)));
      if (th < 0.2) cc.copy(pup); else if (th < 0.27) cc.copy(pup).lerp(inner, (th - 0.2) / 0.07); else if (th < 0.5) cc.copy(inner).lerp(mid, (th - 0.27) / 0.23); else cc.copy(mid).lerp(edge, (th - 0.5) / 0.16);
      cl[i * 3] = cc.r; cl[i * 3 + 1] = cc.g; cl[i * 3 + 2] = cc.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g;
  });
  // الجفون تسدّ المحجر (نصف قطرها لا يُصغَّر وإلا ظهرت فجوة)، لكن بلون أغمق وأدفأ من البشرة فتُقرأ كجفن لا كـ«حلقة نظارة» فاتحة
  const LR = ER * 1.075, lidCol = new THREE.Color(skinHex).lerp(new THREE.Color('#9c5f4a'), 0.28), lashCol = f ? '#0c0706' : '#140d09';
  const upperLids: THREE.Group[] = [];
  const LIDL = 1.08;
  for (const sx of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(sx * EYE.x, EYE.y, EYE.z); eg.rotation.z = sx * 0.07; eg.rotation.y = sx * 0.05; head.add(eg);
    mesh(geo('sclera' + f, () => new THREE.SphereGeometry(ER, 24, 16)), EYEM(), { parent: eg, shadow: false, tint: '#fbf7f3' });
    mesh(irisGeo, EYEM(), { parent: eg, shadow: false });
    mesh(G.sphLo, HL(), { s: [ER * 0.2, ER * 0.2, ER * 0.2], p: [sx * -0.0035 + 0.009, 0.0105, ER * 1.02], parent: eg, shadow: false });
    mesh(G.sphLo, HL(), { s: [ER * 0.085, ER * 0.085, ER * 0.085], p: [sx * -0.0035 - 0.0075, -0.0105, ER * 1.015], parent: eg, shadow: false });
    // الجفن العلوي (غطاء كروي) على محور يدور للرمش
    const up = bone(new THREE.Group(), sx < 0 ? 'lidL' : 'lidR'); eg.add(up); upperLids.push(up);
    mesh(geo('lidU' + f, () => new THREE.SphereGeometry(LR, 28, 12, 0, Math.PI * 2, 0, LIDL)), FACE(), { parent: up, shadow: false, tint: lidCol });
    // حافة الجفن (خط الرموش) — قوس يتبع حافة الغطاء
    mesh(geo('lash' + f, () => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 16; k++) { const a = -1.35 + (k / 16) * 2.7; const wing = f && k > 12 ? (k - 12) * 0.0035 : 0; pts.push(new THREE.Vector3(Math.sin(a) * LR * Math.sin(LIDL) * (1 + wing * 5), Math.cos(LIDL) * LR + wing, Math.cos(a) * LR * Math.sin(LIDL))); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, f ? 0.0033 : 0.0024, 5);
    }), FACE(), { parent: up, shadow: false, tint: lashCol, s: [sx, 1, 1] });
    if (f) for (let k = 3; k <= 15; k += 3) { const a = -1.2 + (k / 16) * 2.4; const base = new THREE.Vector3(Math.sin(a) * LR * Math.sin(LIDL), Math.cos(LIDL) * LR, Math.cos(a) * LR * Math.sin(LIDL)); const dir = base.clone().normalize().add(new THREE.Vector3(Math.sign(a) * 0.15, 0.55, 0.4)).normalize(); mesh(geo('lashHair', () => new THREE.CapsuleGeometry(0.0013, 0.012, 1, 4)), FACE(), { p: [base.x + dir.x * 0.006, base.y + dir.y * 0.006, base.z + dir.z * 0.006], r: [dir.z * 0.9, 0, -dir.x * 1.3], parent: up, shadow: false, tint: lashCol }); }
    // الجفن السفلي ثابت
    mesh(geo('lidD' + f, () => new THREE.SphereGeometry(ER * 1.07, 24, 10, 0, Math.PI * 2, Math.PI - 1.12, 1.12)), FACE(), { parent: eg, shadow: false, tint: lidCol });
  }
  const mouth = new THREE.Group(); mouth.position.set(0, -0.073, 0.128); head.add(mouth);
  const openM = mesh(G.sph, mat('mouthIn', () => new THREE.MeshStandardMaterial({ color: '#3a0b10', roughness: 0.5 })), { s: [0.026, 0.026, 0.01], p: [0, 0, -0.002], parent: mouth, shadow: false, dyn: true }); openM.visible = false;
  const teeth = mesh(geo('teeth', () => new THREE.BoxGeometry(0.038, 0.008, 0.004)), mat('teeth', () => new THREE.MeshStandardMaterial({ color: '#fbfbf5', roughness: 0.6 })), { p: [0, 0.007, 0.003], parent: mouth, shadow: false, dyn: true }); teeth.visible = false;

  // ---------- الشعر واللحية ----------
  const hairMat = HAIR();
  if (!f) {
    if (!covered && !bare) mesh(hairCapGeo(), mat('hairCap', () => capMaterial(hairMat, HAIR_CUT)), { s: [1.05, 1.04, 1.05], p: [0, 0.006, -0.004], parent: head });
    if (look.h === 5) {
      if (look.hr === 1) mesh(G.sph, hairMat, { s: [0.085, 0.034, 0.055], p: [0.045, 0.158, 0.098], r: [0.5, 0, -0.55], parent: head, shadow: false });
      if (look.hr === 2) for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.022; mesh(G.sphLo, hairMat, { s: [0.047, 0.047, 0.047], p: [Math.cos(a) * r, 0.1 + (i % 5) * 0.024, Math.sin(a) * r - 0.025], parent: head }); }
    }
    if (look.b > 0) mesh(beardGeometry(look.b), hairMat, { parent: head });
  }

  // ---------- غطاء الرأس ----------
  const tail = bone(new THREE.Group(), 'tail'); tail.visible = false; head.add(tail);
  if (f) {
    const col = SHAYLAS[look.sc % SHAYLAS.length];
    if (!bare) mesh(hijabGeometry(), mat('hijab' + col, () => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.4), bumpMap: BUMP, bumpScale: 0.4, side: THREE.DoubleSide })), { parent: head });
  } else if (look.h <= 2) {
    const kind = look.h === 0 ? 'red' : look.h === 1 ? 'white' : 'black';
    mesh(shemaghGeometry(), mat('shemagh' + kind, () => new THREE.MeshStandardMaterial({ map: clothTex(kind), roughness: 0.92, side: THREE.DoubleSide })), { parent: head });
    for (const [y, rr] of [[0.108, 0.148], [0.146, 0.138]] as [number, number][]) mesh(geo('agal' + rr, () => new THREE.TorusGeometry(rr, 0.02, 8, 32)), C('#0d0b0c'), { p: [0, y, -0.012], r: [Math.PI / 2 - 0.1, 0, 0], s: [1.0, 1.06, 1], parent: head });
  } else if (look.h === 3) {
    const clothMat = mat('wrapRed', () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: clothTex('red'), roughness: 0.9 }));
    for (const [Rr, t, y, tilt] of [[0.158, 0.05, 0.128, 0.1], [0.138, 0.048, 0.185, -0.1], [0.105, 0.046, 0.232, 0.12]] as [number, number, number, number][]) {
      mesh(geo('wrap' + Rr, () => new THREE.TorusGeometry(Rr, t, 10, 28)), clothMat, { p: [0, y, -0.005], r: [Math.PI / 2 + tilt, 0, 0], s: [1, 1.03, 1], parent: head });
    }
    mesh(G.sph, clothMat, { s: [0.125, 0.08, 0.125], p: [0, 0.262, -0.01], parent: head });
    tail.position.set(0.12, 0.12, 0.03); tail.visible = true;
    mesh(geo('wrapTail', () => new THREE.BoxGeometry(0.085, 0.4, 0.016, 2, 6, 1)), clothMat, { p: [0, -0.2, 0], r: [0.05, 0, 0.04], parent: tail });
  } else if (look.h === 4) {
    mesh(geo('taqiyah', () => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, 1.2)), C('#fdfbf5'), { s: [0.158, 0.185, 0.165], p: [0, 0.02, -0.008], parent: head });
    mesh(geo('taqiyahRim', () => new THREE.TorusGeometry(0.152, 0.007, 5, 32)), C('#d7ccb4'), { p: [0, 0.095, -0.01], r: [Math.PI / 2 - 0.05, 0, 0], parent: head, shadow: false });
  }

  if (look.gl > 0) {
    const fr = C('#15110f');
    for (const sx of [-1, 1]) {
      if (look.gl === 1) { mesh(geo('glRim', () => new THREE.TorusGeometry(0.052, 0.0035, 6, 28)), fr, { p: [sx * 0.062, 0.006, 0.152], parent: head, shadow: false }); mesh(geo('glLens', () => new THREE.CircleGeometry(0.052, 24)), mat('lens', () => new THREE.MeshPhysicalMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.1, roughness: 0.05, clearcoat: 1, depthWrite: false })), { p: [sx * 0.062, 0.006, 0.152], parent: head, shadow: false }); }
      else mesh(geo('glSun', () => new THREE.CylinderGeometry(0.054, 0.054, 0.006, 24)), mat('sunLens', () => new THREE.MeshPhysicalMaterial({ color: '#0b0b10', roughness: 0.08, metalness: 0.3, clearcoat: 1 })), { p: [sx * 0.062, 0.006, 0.154], r: [Math.PI / 2, 0, 0], parent: head, shadow: false });
    }
    mesh(geo('glBridge', () => new THREE.TorusGeometry(0.014, 0.0032, 5, 10, Math.PI)), fr, { p: [0, 0.014, 0.152], parent: head, shadow: false });
    for (const sx of [-1, 1]) mesh(geo('glArm', () => new THREE.CapsuleGeometry(0.0032, 0.14, 2, 5)), fr, { p: [sx * 0.114, 0.01, 0.082], r: [Math.PI / 2, 0, 0], parent: head, shadow: false });
  }

  // ---------- الذراعان (كتف مدوّر مائل + يدان ظاهرتان خارج الثوب) ----------
  const arms: { sh: THREE.Group; el: THREE.Group }[] = [];
  const hands: { open: THREE.Mesh; fist: THREE.Mesh }[] = [];
  const upperR = f ? 0.052 : outerOn ? 0.06 : 0.047, innerR = f ? 0.04 : 0.044;
  const restZ = f ? 0.27 : outerOn ? 0.2 : 0.12; // إبعاد الذراع عن الجسم حتى لا تغوص اليد في الثوب الواسع
  const cyl = (rt: number, rb: number, h: number, seg: number, open = false) => geo(`cyl${rt.toFixed(4)}|${rb.toFixed(4)}|${h}|${seg}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  const tor = (r: number, t: number, seg: number) => geo(`tor${r.toFixed(4)}|${t}|${seg}`, () => new THREE.TorusGeometry(r, t, 5, seg));
  for (const sx of [-1, 1]) {
    const sh = bone(new THREE.Group(), sx < 0 ? 'shL' : 'shR'); sh.position.set(sx * 0.245, 1.385, 0); ub.add(sh);
    mesh(G.sph, outerMat, { s: [upperR * 1.32, upperR * 1.12, upperR * 1.26], p: [0, 0.004, 0], parent: sh });
    mesh(cyl(upperR * 1.08, upperR * (outerOn ? 1.55 : 1.0), 0.34, 16), outerMat, { p: [0, -0.17, 0], parent: sh });
    const el = bone(new THREE.Group(), sx < 0 ? 'elL' : 'elR'); el.position.set(0, -0.33, 0); sh.add(el);
    mesh(G.sph, outerOn ? outerMat : dress, { s: [upperR * 1.1, upperR * 1.1, upperR * 1.1], parent: el });
    if (outerOn) {
      // كم داخلي أبيض يظهر عند المعصم + كم خارجي واسع بشريط تطريز
      mesh(cyl(innerR * 1.02, innerR * 0.9, 0.33, 14), dress, { p: [0, -0.165, 0], parent: el });
      mesh(tor(innerR * 0.92, 0.009, 14), stitch, { p: [0, -0.3, 0], r: [Math.PI / 2, 0, 0], parent: el, shadow: false });
      mesh(cyl(upperR * 1.5, upperR * 1.95, 0.22, 18), outerMat, { p: [0, -0.115, 0], parent: el });
      mesh(geo('cuffEmb' + upperR, () => uvMul(new THREE.CylinderGeometry(upperR * 1.96, upperR * 1.98, 0.075, 18, 1, true), 2, 1)), EMB(), { p: [0, -0.2, 0], parent: el, shadow: false });
      mesh(tor(upperR * 1.97, 0.008, 18), trimMat, { p: [0, -0.228, 0], r: [Math.PI / 2, 0, 0], parent: el, shadow: false });
    } else {
      mesh(cyl(innerR * 1.02, innerR * 0.9, 0.3, 16), dress, { p: [0, -0.15, 0], parent: el });
      mesh(tor(innerR * 0.93, 0.011, 16), stitch, { p: [0, -0.295, 0], r: [Math.PI / 2, 0, 0], parent: el, shadow: false });
      mesh(tor(innerR * 0.93, 0.008, 16), dress, { p: [0, -0.27, 0], r: [Math.PI / 2, 0, 0], parent: el, shadow: false });
    }
    const hand = new THREE.Group(); hand.position.set(0, -0.325, 0.004); el.add(hand);
    const open = mesh(handGeometry(), skin, { parent: hand, dyn: true });
    const fist = mesh(fistGeometry(), skin, { parent: hand, dyn: true }); fist.visible = false;
    if (sx < 0) { open.scale.x = -1; fist.scale.x = -1; }
    hands.push({ open, fist });
    arms.push({ sh, el });
  }
  if (look.w) {
    const el = arms[1].el;
    mesh(tor(0.047, 0.008, 16), C('#15110f'), { p: [0, -0.31, 0], r: [Math.PI / 2, 0, 0], parent: el, shadow: false });
    mesh(cyl(0.026, 0.026, 0.01, 16), C('#d9b45a'), { p: [0.052, -0.31, 0], r: [0, 0, Math.PI / 2], parent: el, shadow: false });
  }

  // ---------- الأحذية + أرجل الجلوس ----------
  const shoes: THREE.Group[] = [];
  for (const sx of [-1, 1]) { const s = bone(makeShoe(look.sh, f, skin), sx < 0 ? 'shoeL' : 'shoeR'); s.position.set(sx * 0.09, 0, 0.03); root.add(s); shoes.push(s); }
  const legs = bone(new THREE.Group(), 'legs'); legs.visible = false; body.add(legs);
  for (const sx of [-1, 1]) {
    mesh(cyl(0.09, 0.075, 0.42, 14), outerOn && f ? outerMat : dress, { p: [sx * 0.2, 0.2, 0.2], r: [Math.PI / 2 - 0.1, 0, sx * 0.35], parent: legs });
    mesh(G.sph, outerOn && f ? outerMat : dress, { s: [0.095, 0.085, 0.095], p: [sx * 0.29, 0.2, 0.38], parent: legs });
  }

  // ---------- الشنطة ----------
  const leather = C('#c07a3a');
  if (look.bag === 1 && f) { // شنطة توت على الكتف
    const bagG = new THREE.Group(); bagG.position.set(0.34, 0.86, 0.03); ub.add(bagG);
    mesh(geo('tote', () => new THREE.BoxGeometry(0.2, 0.26, 0.08)), leather, { parent: bagG });
    mesh(geo('toteTop', () => new THREE.BoxGeometry(0.2, 0.012, 0.082)), C('#a8642a'), { p: [0, 0.126, 0], parent: bagG, shadow: false });
    mesh(geo('toteBtn', () => new THREE.CylinderGeometry(0.01, 0.01, 0.004, 10)), C('#e6c27a'), { p: [0, 0.085, 0.042], r: [Math.PI / 2, 0, 0], parent: bagG, shadow: false });
    mesh(geo('toteTag', () => new THREE.BoxGeometry(0.05, 0.03, 0.004)), C('#e6c27a'), { p: [0, -0.02, 0.042], parent: bagG, shadow: false });
    for (const z of [-0.025, 0.025]) mesh(geo('toteStrap' + z, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.05, 0.13, z), new THREE.Vector3(-0.07, 0.3, z * 0.6), new THREE.Vector3(-0.08, 0.52, 0.0), new THREE.Vector3(0.0, 0.58, 0.0), new THREE.Vector3(0.04, 0.3, z * 0.6), new THREE.Vector3(0.05, 0.13, z)]), 16, 0.0085, 5)), C('#a8642a'), { parent: bagG, shadow: false });
  } else if (look.bag === 1) {
    const bagG = new THREE.Group(); bagG.position.set(0.33, 0.9, 0.05); ub.add(bagG);
    mesh(cyl(0.1, 0.085, 0.24, 14), leather, { parent: bagG });
    mesh(tor(0.1, 0.01, 16), C('#8a4a14'), { p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0], parent: bagG, shadow: false });
    mesh(geo('bagStrap', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.2, 1.44, 0.02), new THREE.Vector3(-0.11, 1.3, 0.17), new THREE.Vector3(0.1, 1.13, 0.2), new THREE.Vector3(0.27, 1.03, 0.13), new THREE.Vector3(0.33, 1.02, 0.05)]), 18, 0.014, 5)), C('#8a4a14'), { parent: ub, shadow: false });
  } else if (look.bag === 2) {
    const bg = new THREE.Group(); bg.position.set(0, -0.34, 0.1); arms[0].el.add(bg);
    mesh(geo('handbag', () => new THREE.BoxGeometry(0.22, 0.17, 0.09)), f ? C('#f1e8d4') : leather, { p: [0, -0.1, 0.02], parent: bg });
    mesh(geo('handbagH', () => new THREE.TorusGeometry(0.07, 0.008, 5, 14, Math.PI)), C(GOLD), { p: [0, -0.02, 0.02], parent: bg, shadow: false });
  }

  // ---------- دمج كل عظمة في مش واحد لكل خامة ----------
  const used: [string, Part][] = [];
  for (const [b, name] of bones) bake(b, `${lookKey}|${name}`, used);
  let held = false;

  // ---------- الحركة ----------
  const st = { phase: Math.random() * 6, blend: 0, run: 0, sit: 0, sitT: 0, blink: 2 + Math.random() * 3, blinkT: 0, t: Math.random() * 10, em: null as null | { n: EmoteName; t: number; d: number }, expr: 'smile' as Expression, exprT: 0 };
  const lerp = THREE.MathUtils.lerp;
  const applyExpr = () => {
    openM.visible = st.expr !== 'smile'; teeth.visible = st.expr === 'laugh';
    openM.scale.set(st.expr === 'surprise' ? 0.014 : 0.027, st.expr === 'surprise' ? 0.02 : 0.016, 0.01);
  };
  applyExpr();

  const api: BuiltAvatar = {
    group: root,
    get sitting() { return st.sitT > 0.5; },
    setSit(v) { st.sitT = v ? 1 : 0; },
    retain() { if (held) return; held = true; for (const [k, p] of used) { p.n++; parts.set(k, p); } },
    release() { if (!held) return; held = false; for (const [k, p] of used) if (--p.n <= 0) { p.g.dispose(); if (parts.get(k) === p) parts.delete(k); } },
    setExpression(e) { st.expr = e; st.exprT = 2.5; applyExpr(); },
    emote(n) {
      st.em = { n, t: 0, d: n === 'clap' ? 3 : n === 'thumb' ? 2.2 : 2.4 };
      api.setExpression(n === 'clap' || n === 'wave' ? 'laugh' : 'smile');
    },
    update(dt, moving, speed) {
      const run = speed > 1.2 ? 1 : 0;
      st.blend += ((moving ? 1 : 0) - st.blend) * Math.min(1, dt * 9);
      st.run += (run * (moving ? 1 : 0) - st.run) * Math.min(1, dt * 6);
      st.sit += (st.sitT - st.sit) * Math.min(1, dt * 7);
      st.phase += dt * (moving ? lerp(8.5, 12.5, st.run) : 0);
      st.t += dt;
      if (st.exprT > 0 && (st.exprT -= dt) <= 0) { st.expr = 'smile'; applyExpr(); }
      const w = Math.sin(st.phase), b = st.blend, sit = st.sit;
      const breathe = Math.sin(st.t * 1.8) * (1 - b);
      let e = 0, en: EmoteName = 'wave';
      if (st.em) { st.em.t += dt; if (st.em.t >= st.em.d) st.em = null; else { e = Math.sin(Math.PI * Math.min(1, st.em.t / st.em.d)) ** 0.5; en = st.em.n; } }

      body.position.y = Math.abs(Math.cos(st.phase)) * lerp(0.03, 0.06, st.run) * b + breathe * 0.004;
      body.rotation.z = w * 0.02 * b;
      lower.scale.set(1 + 0.45 * sit, 1 - 0.74 * sit, 1 + 0.45 * sit);
      U.position.y = lerp(HIP, 0.27, sit) + breathe * 0.003;
      legs.visible = sit > 0.35; legs.scale.setScalar(Math.max(0.01, sit));
      U.rotation.x = lerp(0.05, 0.2, st.run) * b + 0.08 * sit;
      head.rotation.y = Math.sin(st.t * 0.6) * 0.12 * (1 - b); head.rotation.x = -0.04 * b + Math.sin(st.t * 0.9) * 0.02 * (1 - b);
      head.rotation.z = -w * 0.02 * b;
      const swing = lerp(0.65, 1.1, st.run) * b;
      let r0x = w * swing - 0.05 * (1 - b), r1x = -w * swing - 0.05 * (1 - b), r0z = -restZ, r1z = restZ;
      let e0 = -0.2 - Math.max(0, -w) * lerp(0.4, 1.5, st.run) * b, e1 = -0.2 - Math.max(0, w) * lerp(0.4, 1.5, st.run) * b;
      r0x = lerp(r0x, -0.75, sit); r1x = lerp(r1x, -0.75, sit); e0 = lerp(e0, -0.55, sit); e1 = lerp(e1, -0.55, sit);
      let bow = 0, headBow = 0;
      if (e > 0) {
        if (en === 'wave') { r1z = lerp(r1z, -2.55 + Math.sin(st.t * 14) * 0.18, e); r1x = lerp(r1x, 0, e); e1 = lerp(e1, -0.35 + Math.sin(st.t * 14) * 0.5, e); }
        else if (en === 'chest') { r1x = lerp(r1x, -0.55, e); r1z = lerp(r1z, 0.25, e); e1 = lerp(e1, -2.1, e); headBow = 0.3 * e; bow = 0.12 * e; }
        else if (en === 'clap') { const c = Math.sin(st.t * 15); r0x = lerp(r0x, -1.05, e); r1x = lerp(r1x, -1.05, e); r0z = lerp(r0z, -0.18 + c * 0.1, e); r1z = lerp(r1z, 0.18 - c * 0.1, e); e0 = lerp(e0, -1.0, e); e1 = lerp(e1, -1.0, e); }
        else if (en === 'nose') { bow = 0.4 * e; headBow = 0.25 * e; r1x = lerp(r1x, -0.4, e); e1 = lerp(e1, -1.6, e); }
        else if (en === 'thumb') { r1x = lerp(r1x, -0.9, e); r1z = lerp(r1z, -0.15, e); e1 = lerp(e1, -1.25 + Math.sin(st.t * 10) * 0.1, e); }
      }
      U.rotation.x += bow; head.rotation.x += headBow;
      arms[0].sh.rotation.x = r0x; arms[1].sh.rotation.x = r1x; arms[0].sh.rotation.z = r0z; arms[1].sh.rotation.z = r1z; arms[0].el.rotation.x = e0; arms[1].el.rotation.x = e1;
      const fistOn = e > 0.15 && en === 'thumb'; hands[1].open.visible = !fistOn; hands[1].fist.visible = fistOn;
      const lift = (v: number) => Math.max(0, v) * lerp(0.09, 0.16, st.run) * b;
      const stride = lerp(0.15, 0.24, st.run);
      for (let i = 0; i < 2; i++) {
        const sgn = i === 0 ? 1 : -1;
        shoes[i].position.z = lerp(0.03 + sgn * w * stride * b, 0.46, sit);
        shoes[i].position.x = lerp((i === 0 ? -1 : 1) * 0.09, (i === 0 ? -1 : 1) * 0.1, sit);
        shoes[i].position.y = lerp(lift(sgn * Math.cos(st.phase)), 0.02, sit);
        shoes[i].rotation.y = (i === 0 ? -1 : 1) * 0.35 * sit;
      }
      tail.rotation.z = 0.04 + Math.sin(st.t * 2 + st.phase) * 0.05 + b * 0.12; tail.rotation.x = b * 0.15;
      st.blink -= dt; if (st.blink <= 0) { st.blinkT = 0.14; st.blink = 2.5 + Math.random() * 3.5; }
      let closed = 0;
      if (st.blinkT > 0) { st.blinkT -= dt; closed = Math.sin((1 - st.blinkT / 0.14) * Math.PI); }
      const lidOpen = st.expr === 'surprise' ? -0.3 : st.expr === 'laugh' ? 0.28 : 0;
      const lidRot = lerp(lidOpen, 0.78, closed);
      upperLids.forEach((u) => { u.rotation.x = lidRot; });
    },
  };
  return api;
}
