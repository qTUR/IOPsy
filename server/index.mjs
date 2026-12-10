// IOPsy — خادم الغرف: كود متغيّر لكل جلسة، حساب أدمن واحد، أدوار، مزامنة، صلاحيات الوسائط، العارض.
// كل الصلاحيات تُتحقَّق هنا في الخادم فقط. لا حسابات للمشاركين ولا قاعدة بيانات: كل شيء في الذاكرة.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { startLiveKit, livekitRunning, makeToken, updatePerms, muteSource, kickFromLK, closeLKRoom, proxyHttp, proxyUpgrade } from './livekit.mjs';
import { Chess } from 'chess.js';
import { newGames, snapshot as gamesSnapshot, handleSiga, handleHs, handleRace, playerGone, stopTimers, movementLocked } from './games.mjs';
import { newHack, handleHack, snapshot as hackSnap, teamZones, mayEnter, onJoin as hackJoin, onLeave as hackLeave, importRoster, exportCsv } from './hack.mjs';
import { handleUpload, fetchPdfFromLink, serveFile, dropRoomFiles, fileExists } from './files.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3002);
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS || 200); // مجرَّب بروبوتات حتى 180 (server/loadtest.mjs، tools/crowd.mjs)
const JOIN_RATE = Math.max(120, MAX_PLAYERS * 3); // حضور جهة كاملة قد يدخلون من عنوان واحد (شبكة مكتب)
const RESUME_GRACE_MS = 25_000;
const OWNER_GRACE_MS = 10 * 60_000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BOUND = 108;
const MEDIA = ['mic', 'cam', 'screen'];
// عند نشر الواجهة على نطاق آخر (Cloudflare Pages): ALLOWED_ORIGIN=https://iopsy.pages.dev (يمكن فصل عدة نطاقات بفاصلة)
const ORIGINS = (process.env.ALLOWED_ORIGIN || '').split(',').map((x) => x.trim()).filter(Boolean);
const originOk = (o) => !ORIGINS.length || !o || ORIGINS.includes(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);

// ---------- كلمة سر الأدمن (مُشفّرة، لا تظهر في كود الواجهة) ----------
const ADMIN_FILE = path.join(__dirname, 'admin.json');
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
function loadAdmin() {
  if (process.env.ADMIN_PASSWORD) { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: hashPw(process.env.ADMIN_PASSWORD, salt) }; }
  if (fs.existsSync(ADMIN_FILE)) return JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'));
  const pw = crypto.randomBytes(9).toString('base64url');
  const salt = crypto.randomBytes(16).toString('hex');
  const rec = { salt, hash: hashPw(pw, salt) };
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(rec));
  console.log('\n==================================================');
  console.log(' أول تشغيل: تم إنشاء كلمة سر الأدمن (تظهر مرة واحدة فقط):');
  console.log('   ' + pw);
  console.log(' لتغييرها: npm run admin:setpass -- <كلمة-السر-الجديدة>');
  console.log('==================================================\n');
  return rec;
}
const admin = loadAdmin();
function checkPassword(pw) {
  const a = Buffer.from(hashPw(String(pw || ''), admin.salt), 'hex'), b = Buffer.from(admin.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---------- تحديد المعدّل ----------
const buckets = new Map();
function hit(key, limit, windowMs) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || b.reset < now) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.n++; return b.n <= limit;
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k); }, 60_000).unref();

// ---------- الحالة ----------
/** @type {Map<string, any>} */ const rooms = new Map();
/** @type {Map<string, any>} */ const byToken = new Map();
let nextId = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'زائر';
const cleanLook = (l = {}) => {
  const n = (v, max) => clamp(Number.isInteger(v) ? v : 0, 0, max - 1);
  const g = l.g === 'f' ? 'f' : 'm';
  return { g, c: n(l.c, g === 'm' ? 6 : 4), h: n(l.h, g === 'm' ? 6 : 2), s: n(l.s, 5), b: n(l.b, 5), bag: n(l.bag, 3), hr: n(l.hr, 3), o: n(l.o, 4), gl: n(l.gl, 3), w: n(l.w, 2), sc: n(l.sc, 4), sh: n(l.sh, 3) };
};
function newCode() {
  for (let i = 0; i < 50; i++) {
    let c = ''; for (let k = 0; k < 6; k++) c += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(c)) return c;
  }
  throw new Error('code space exhausted');
}
// ===== جلسات الصوت الخاصة: الخادم مرجع العضوية (مربع على الخريطة، سعة محدودة) =====
// kind=private: لا يسمعهم أحد خارج المربع. kind=near: يسمعهم القريب فقط (طاولة لاعبَين).
const ZONES = [
  { id: 'duo1', kind: 'private', x: 22, z: -2, h: 1.5, cap: 2 },
  { id: 'duo2', kind: 'private', x: -22, z: 16, h: 1.5, cap: 2 },
  { id: 'group', kind: 'private', x: -24, z: -17, h: 3, cap: 6 },
  { id: 'table', kind: 'near', x: 24, z: 19, h: 1.5, cap: 2 },
  { id: 'duo3', kind: 'private', x: -22, z: -2, h: 1.5, cap: 2 },
  { id: 'duo4', kind: 'private', x: 15, z: -6, h: 1.5, cap: 2 },
  { id: 'duo5', kind: 'private', x: -12, z: 20, h: 1.5, cap: 2 },
  { id: 'duo6', kind: 'private', x: 12, z: 20.5, h: 1.5, cap: 2 },
  { id: 'duo7', kind: 'private', x: 58, z: -8, h: 1.5, cap: 2 },
  { id: 'duo8', kind: 'private', x: 70, z: 9, h: 1.5, cap: 2 },
  { id: 'duo9', kind: 'private', x: -72, z: -6, h: 1.5, cap: 2 },
  { id: 'duo10', kind: 'private', x: -14, z: -58, h: 1.5, cap: 2 },
  { id: 'group3', kind: 'private', x: -60, z: 20, h: 3, cap: 6 },
  { id: 'stage', kind: 'stage', x: 46, z: 48, h: 2, cap: 4 }, // المنصة: من عليها يسمعه الجميع ولو كان الصوت محيطيًا
  { id: 'duo11', kind: 'private', x: -14, z: 82, h: 1.5, cap: 2 },
  { id: 'duo12', kind: 'private', x: 90, z: 22, h: 1.5, cap: 2 },
  { id: 'duo13', kind: 'private', x: -90, z: -30, h: 1.5, cap: 2 },
  { id: 'group4', kind: 'private', x: 15, z: 82, h: 3, cap: 6 },
  { id: 'group2', kind: 'private', x: 28, z: -22, h: 3, cap: 6 }, // قروب ثانٍ بلا لوحة رسم (الرسم مربوط بـ group)
];
const zoneCap = (room, z) => (z.id.startsWith('group') ? room.groupCap : z.cap);
const allZones = (room) => [...ZONES, ...teamZones(room)];
const hackSync = (room) => { for (const q of room.players.values()) if (!q.gone) send(q.ws, hackSnap(room, q)); };
const hackIo = (room) => ({ send, toRoom, sync: () => { for (const q of room.players.values()) updateZone(room, q); toRoom(room, voiceMsg(room)); hackSync(room); }, tp: (q, x, z) => { q.x = x; q.z = z; q.dirty = true; updateZone(room, q); send(q.ws, { t: 'tp', x, z }); } });
function voiceMsg(room) {
  const inn = {}; for (const q of room.players.values()) if (q.zone) inn[q.id] = q.zone;
  const call = room.callAll ? [...room.players.values()].find((q) => q.role === 'owner')?.id ?? '' : ''; // نداء المدير: يلغي الجلسات الخاصة ويُسمع عند الكل
  return { t: 'voice', call, mode: room.voiceMode, zones: allZones(room).map((z) => ({ ...z, cap: zoneCap(room, z) })), in: inn };
}
function updateZone(room, p) {
  const z = allZones(room).find((z) => Math.abs(p.x - z.x) <= z.h && Math.abs(p.z - z.z) <= z.h);
  let id = z && mayEnter(room, p, z) ? z.id : null;
  if (id && p.zone !== id) { let n = 0; for (const q of room.players.values()) if (q.zone === id) n++; if (n >= zoneCap(room, z)) id = null; } // ممتلئة: يبقى خارجها
  if (id !== (p.zone ?? null)) {
    p.zone = id; toRoom(room, voiceMsg(room)); chessSeats(room);
    if (id === 'group') { // أول داخل يبدأ بلوحة نظيفة
      let n = 0; for (const q of room.players.values()) if (q.zone === 'group') n++;
      if (n === 1) room.draw = { strokes: [], by: null };
      send(p.ws, { t: 'draw', a: 'init', strokes: room.draw.strokes, by: room.draw.by });
    }
  }
}
// ===== شطرنج الطاولة: المقعدان لمن داخل مربع الطاولة (الأبيض أول جالس)، والقواعد من chess.js =====
function chessMsg(room) {
  const c = room.chess, g = c.game, moves = {};
  if (!g.isGameOver()) for (const m of g.moves({ verbose: true })) (moves[m.from] ??= []).push(m.to);
  return { t: 'chess', fen: g.fen(), w: c.w, b: c.b, moves, last: c.last, over: g.isCheckmate() ? 'mate' : g.isGameOver() ? 'draw' : '', check: g.isCheck() };
}
function chessSeats(room) {
  const c = room.chess, at = (q) => q && q.zone === 'table' && !q.gone; let ch = false;
  for (const s of ['w', 'b']) if (c[s] && !at(room.players.get(c[s]))) { c[s] = null; ch = true; }
  for (const q of room.players.values()) if (at(q) && c.w !== q.id && c.b !== q.id) { const s = !c.w ? 'w' : !c.b ? 'b' : null; if (s) { c[s] = q.id; ch = true; } }
  if (ch) toRoom(room, chessMsg(room));
}
function handleChess(room, p, m) {
  const c = room.chess, side = c.w === p.id ? 'w' : c.b === p.id ? 'b' : null; if (!side) return;
  if (m.a === 'reset') { if (!hit('chr:' + p.id, 3, 5000)) return; c.game = new Chess(); c.last = null; }
  else if (m.a === 'mv') {
    if (!c.w || !c.b || c.game.turn() !== side) return;
    // shortcut: الترقية دائمًا وزير، أضف اختيار القطعة إن طُلب
    try { const mv = c.game.move({ from: String(m.from), to: String(m.to), promotion: 'q' }); c.last = [mv.from, mv.to]; } catch { return; }
  } else return;
  toRoom(room, chessMsg(room));
}
// ===== لوحة الرسم لجلسة القروب: تُرسل لمن داخل الجلسة فقط، والكلمة للراسم وحده =====
const DRAW_WORDS = ['جمل', 'نخلة', 'خيمة', 'دلّة', 'صقر', 'سيارة', 'قمر', 'بيت', 'سمكة', 'طيارة', 'شمس', 'ساعة', 'كتاب', 'مفتاح', 'شجرة', 'قطة', 'كرة', 'نظارة', 'جوال', 'باب', 'حصان', 'سفينة', 'وردة', 'كرسي', 'علم', 'فنجال', 'بئر', 'نجمة', 'مظلة', 'دراجة'];
const DRAW_COLORS = ['#1a1a1a', '#c0392b', '#1f7a4d', '#1f5fa8', '#e3a52a', '#ffffff'];
function handleDraw(room, p, m) {
  if (p.zone !== 'group') return;
  const d = room.draw, toGroup = (msg) => { for (const q of room.players.values()) if (q.zone === 'group' && !q.gone) send(q.ws, msg); };
  if (m.a === 's') {
    const pts = m.pts;
    if (d.strokes.length >= 4000 || !hit('dr:' + p.id, 60, 2000)) return;
    if (!Array.isArray(pts) || pts.length < 2 || pts.length > 200 || pts.length % 2 || !pts.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) return;
    const s = { c: DRAW_COLORS.includes(m.c) ? m.c : DRAW_COLORS[0], w: clamp(Number(m.w) || 5, 2, 30), pts };
    d.strokes.push(s); return toGroup({ t: 'draw', a: 's', s });
  }
  if (!hit('drc:' + p.id, 6, 5000)) return;
  if (m.a === 'clear') { d.strokes = []; return toGroup({ t: 'draw', a: 'clear' }); }
  if (m.a === 'word') {
    d.strokes = []; d.by = p.id; toGroup({ t: 'draw', a: 'by', by: p.id });
    return send(p.ws, { t: 'draw', a: 'word', word: DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)] });
  }
}
const pub = (p) => ({ id: p.id, name: p.name, look: p.look, role: p.role, hand: !!p.hand, x: p.x, z: p.z, ry: p.ry, mv: p.mv, sit: p.sit, on: !p.gone, perm: effPerm(null, p) });
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
function toRoom(room, m, exceptId) { const s = JSON.stringify(m); for (const p of room.players.values()) if (!p.gone && p.id !== exceptId && p.ws?.readyState === 1) p.ws.send(s); }
const isStaff = (p) => p.role === 'owner' || p.role === 'mod';

// ----- الصلاحيات: p.perm (فردية) و room.gperm (عامة)، كل منها {mic,cam,screen} و*By = من قيّدها -----
const defaultPerm = (role) => ({ mic: true, cam: true, screen: role !== 'user' });
let roomForEff = null;
function effPerm(room, p) {
  const r = room || roomForEff || rooms.get(p.room);
  if (p.role === 'owner') return { mic: true, cam: true, screen: true };
  const g = r?.gperm || { mic: true, cam: true, screen: true };
  return { mic: g.mic && p.perm.mic, cam: g.cam && p.perm.cam, screen: (p.role === 'mod' ? true : g.screen) && p.perm.screen };
}
async function applyPerms(room, p, notifyStopped = true) {
  const eff = effPerm(room, p);
  send(p.ws, { t: 'perm', id: p.id, perm: eff });
  toRoom(room, { t: 'perm', id: p.id, perm: eff }, p.id);
  await updatePerms(room.code, p.id, eff);
  if (notifyStopped) for (const w of MEDIA) if (!eff[w] && (await muteSource(room.code, p.id, w))) send(p.ws, { t: 'forced', what: w });
}

// دائرة الدخول تتّسع مع عدد الحضور حتى لا يتكدّسوا عند المدخل (180 شخصًا ≈ نصف قطر 15م)
function spawnPos(n = 0) { const a = Math.random() * Math.PI * 2, r = 2 + Math.sqrt(Math.random()) * (3 + Math.sqrt(n) * 0.8); return { x: Math.cos(a) * r, z: 14 + Math.sin(a) * r * 0.6 }; }

function addPlayer(room, ws, name, look, role) {
  const id = String(nextId++), token = crypto.randomBytes(18).toString('base64url');
  const names = [...room.players.values()].map((p) => p.name);
  let nm = cleanName(name), k = 2; while (names.includes(nm)) nm = cleanName(name).slice(0, 13) + ' ' + k++;
  const sp = spawnPos(room.players.size);
  const p = { id, token, ws, name: nm, look: cleanLook(look), role, x: sp.x, z: sp.z, ry: Math.PI, mv: 0, sit: 0, room: room.code, lastChat: 0, gone: 0, dirty: true, perm: defaultPerm(role), permBy: {} };
  room.players.set(id, p); byToken.set(token, p); ws._p = p; return p;
}
function projStop(room) { if (room.focus) { room.focus = false; toRoom(room, { t: 'focus', v: false }); } room.proj = { mode: 'idle', pdf: null, page: 1, screenBy: null, video: null }; toRoom(room, { t: 'proj', proj: room.proj, now: Date.now() }); }
function removePlayer(room, p, reason) {
  room.players.delete(p.id); byToken.delete(p.token); chessSeats(room);
  playerGone(room, p.id, (m) => toRoom(room, m));
  hackLeave(room, p, reason); hackSync(room);
  toRoom(room, { t: 'left', id: p.id, reason });
  if (room.proj.mode === 'screen' && room.proj.screenBy === p.id) projStop(room);
  void kickFromLK(room.code, p.id);
}
function endRoom(room, why = 'ended') {
  toRoom(room, { t: 'ended', why });
  for (const p of room.players.values()) { byToken.delete(p.token); try { p.ws?.close(4000, why); } catch { /* */ } }
  stopTimers(room); rooms.delete(room.code); dropRoomFiles(room.code); void closeLKRoom(room.code);
}
async function welcome(room, p) {
  const lk = livekitRunning() ? { token: await makeToken(room.code, p, effPerm(room, p)) } : null;
  return { t: 'welcome', id: p.id, token: p.token, code: room.code, role: p.role, locked: room.locked, focus: !!room.focus, rec: !!room.rec, brand: room.brand ?? null, players: [...room.players.values()].map(pub), max: MAX_PLAYERS, gperm: room.gperm, proj: room.proj, voice: voiceMsg(room), hack: hackSnap(room, p), chess: chessMsg(room), lk, now: Date.now(), games: gamesSnapshot(room) };
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.mjs': 'text/javascript' };
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
const ownerFromReq = (req) => { const p = byToken.get(String(req.headers['x-token'] || '')); return p && p.role === 'owner' && rooms.get(p.room) ? p : null; };
const readJson = (req, max = 4096) => new Promise((resolve, reject) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > max) { reject(new Error('too_large')); req.destroy(); } }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { reject(new Error('bad_json')); } }); });

const server = http.createServer(async (req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  const origin = req.headers.origin;
  if (origin && ORIGINS.length && originOk(origin)) { res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'origin'); res.setHeader('access-control-allow-headers', 'x-token, content-type'); res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS'); }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (url.startsWith('/lk/') || url === '/lk') return proxyHttp(req, res);
  if (url === '/api/health') return json(res, 200, { ok: true, livekit: livekitRunning(), rooms: rooms.size });
  if (url.startsWith('/api/file/')) {
    const [, , , code, fname] = url.split('/');
    const p = byToken.get(String(req.headers['x-token'] || new URL(req.url, 'http://x').searchParams.get('k') || ''));
    if (!p || p.room !== code || !fileExists(code, fname)) { res.writeHead(404); return res.end(); }
    return serveFile(req, res, code, fname);
  }
  if (url === '/api/upload' && req.method === 'POST') {
    const owner = ownerFromReq(req); if (!owner) return json(res, 403, { error: 'forbidden' });
    if (!hit('up:' + owner.id, 20, 60_000)) return json(res, 429, { error: 'rate' });
    try { const q = new URL(req.url, 'http://x').searchParams; return json(res, 200, await handleUpload(req, owner.room, q.get('kind'), q.get('name'))); }
    catch (e) { return json(res, 400, { error: e.message || 'failed' }); }
  }
  if (url === '/api/brand' && req.method === 'POST') { // هوية الجهة: اسم + لون + شعار صغير (data URL)
    const owner = ownerFromReq(req); if (!owner) return json(res, 403, { error: 'forbidden' });
    if (!hit('br:' + owner.id, 10, 60_000)) return json(res, 429, { error: 'rate' });
    try {
      const b = await readJson(req, 300_000), room = rooms.get(owner.room);
      const name = String(b.name || '').trim().slice(0, 40), color = /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#e3b45a';
      const logo = typeof b.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(b.logo) ? b.logo : '';
      room.brand = name ? { name, color, logo } : null; toRoom(room, { t: 'brand', brand: room.brand }); return json(res, 200, { ok: true });
    } catch (e) { return json(res, 400, { error: e.message || 'failed' }); }
  }
  if (url === '/api/hack/roster' && req.method === 'POST') { // استيراد «الاسم، الفريق»
    const owner = ownerFromReq(req); if (!owner) return json(res, 403, { error: 'forbidden' });
    if (!hit('ros:' + owner.id, 10, 60_000)) return json(res, 429, { error: 'rate' });
    try { const b = await readJson(req, 200_000), room = rooms.get(owner.room); const n = importRoster(room, b.text); hackIo(room).sync(); return json(res, 200, { n }); }
    catch (e) { return json(res, 400, { error: e.message || 'failed' }); }
  }
  if (url === '/api/hack/export') { // تقارير CSV للمدير والمشرفين
    const q = new URL(req.url, 'http://x').searchParams, p = byToken.get(String(q.get('k') || '')), room = p && rooms.get(p.room);
    const out = room && isStaff(p) ? exportCsv(room, q.get('kind')) : null;
    if (!out) { res.writeHead(403); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="iopsy-${q.get('kind')}-${room.code}.csv"`, 'cache-control': 'no-store' }); return res.end(out);
  }
  if (url === '/api/pdf-link' && req.method === 'POST') {
    const owner = ownerFromReq(req); if (!owner) return json(res, 403, { error: 'forbidden' });
    if (!hit('lnk:' + owner.id, 12, 60_000)) return json(res, 429, { error: 'rate' });
    try { const b = await readJson(req); return json(res, 200, await fetchPdfFromLink(owner.room, b.url)); }
    catch (e) { return json(res, 400, { error: e.message || 'failed' }); }
  }
  if (!fs.existsSync(DIST)) { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('IOPsy server — شغّل npm run build لخدمة الواجهة، أو npm run dev للتطوير'); }
  let u = url === '/' ? '/index.html' : url;
  const file = path.normalize(path.join(DIST, u));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('404'); }
  return serveStatic(req, res, file, u);
});

// ---------- ملفات الواجهة: ضغط (brotli/gzip) مخزَّن في الذاكرة + ETag + تخزين دائم للملفات ذات البصمة ----------
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.glb']);
const packed = new Map(); // `${file}|${etag}|${enc}` → Promise<Buffer>
function pack(file, etag, enc, size) {
  const k = `${file}|${etag}|${enc}`;
  if (!packed.has(k)) {
    for (const old of packed.keys()) if (old.startsWith(file + '|') && !old.startsWith(`${file}|${etag}|`)) packed.delete(old);
    const p = fs.promises.readFile(file).then((buf) => new Promise((ok, no) => (enc === 'br'
      ? zlib.brotliCompress(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: size > 3e6 ? 5 : 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: size } }, (e, b) => (e ? no(e) : ok(b)))
      : zlib.gzip(buf, { level: 6 }, (e, b) => (e ? no(e) : ok(b))))));
    p.catch(() => packed.delete(k));
    packed.set(k, p);
  }
  return packed.get(k);
}
async function serveStatic(req, res, file, u) {
  const st = fs.statSync(file), ext = path.extname(file);
  const etag = `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const head = {
    'content-type': MIME[ext] || 'application/octet-stream', etag, 'last-modified': st.mtime.toUTCString(),
    // /assets/* تحمل بصمة المحتوى في الاسم؛ الصفحة وعامل الخدمة يُتحقق منهما كل مرة؛ البقية ساعة ثم تحقق بـ ETag
    'cache-control': u.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : (u === '/index.html' || u === '/sw.js') ? 'no-cache' : 'public, max-age=3600',
  };
  const since = req.headers['if-modified-since'];
  if (req.headers['if-none-match'] === etag || (!req.headers['if-none-match'] && since && Date.parse(since) >= Math.floor(st.mtimeMs / 1000) * 1000)) { res.writeHead(304, head); return res.end(); }
  if (COMPRESSIBLE.has(ext) && st.size > 1024) {
    res.setHeader('vary', [res.getHeader('vary'), 'accept-encoding'].filter(Boolean).join(', '));
    const ae = String(req.headers['accept-encoding'] || ''), enc = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : '';
    if (enc) {
      try { const buf = await pack(file, etag, enc, st.size); res.writeHead(200, { ...head, 'content-encoding': enc, 'content-length': buf.length }); return res.end(req.method === 'HEAD' ? undefined : buf); }
      catch { /* نرسل الملف كما هو */ }
    }
  } else {
    head['accept-ranges'] = 'bytes'; // الصوت على iOS يحتاج طلبات النطاق
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
    if (m && (m[1] || m[2])) {
      const start = m[1] ? Number(m[1]) : Math.max(0, st.size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
      if (start > end || start >= st.size) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${st.size}`, 'content-length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
  }
  res.writeHead(200, { ...head, 'content-length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

// ---------- WebSocket ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on('upgrade', (req, socket, head) => {
  const p = (req.url || '').split('?')[0];
  if (!originOk(req.headers.origin)) { socket.destroy(); return; }
  if (p === '/ws') wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  else if (p.startsWith('/lk/') || p === '/lk') proxyUpgrade(req, socket, head);
  else socket.destroy();
});
const ipOf = (req) => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
const newRoom = (code, hack = false) => ({ code, locked: false, voiceMode: 'global', groupCap: 6, draw: { strokes: [], by: null }, chess: { game: new Chess(), w: null, b: null, last: null }, players: new Map(), created: Date.now(), ownerTimer: null, gperm: { mic: true, cam: true, screen: true }, gBy: {}, proj: { mode: 'idle', pdf: null, page: 1, screenBy: null, video: null }, games: newGames(), hack: newHack(hack) });

/** هل يحق للمنفّذ تعديل صلاحيات الهدف؟ المشرف: على المشاركين فقط، ولا يتجاوز قيود المدير */
const canTouch = (actor, target) => actor.role === 'owner' ? target.role !== 'owner' : actor.role === 'mod' && target.role === 'user';

async function handleAct(room, p, m) {
  const ws = p.ws;
  const target = room.players.get(String(m.id || ''));
  const owner = p.role === 'owner', staff = isStaff(p);
  const deny = () => send(ws, { t: 'err', c: 'forbidden' });
  switch (m.a) {
    // وضع التركيز: الكل يتوقف عن الحركة ويشاهد العارض بملء الشاشة (مدير أو مشرف)
    case 'focus': if (!staff) return deny(); room.focus = !!m.v; return toRoom(room, { t: 'focus', v: room.focus });
    // ---- للمدير فقط ----
    case 'lock': case 'unlock': if (!owner) return deny(); room.locked = m.a === 'lock'; return toRoom(room, { t: 'locked', v: room.locked });
    case 'voice': if (!owner) return deny(); room.voiceMode = m.v === 'near' ? 'near' : 'global'; return toRoom(room, voiceMsg(room));
    case 'callall': if (!owner) return deny(); room.callAll = !!m.v; return toRoom(room, voiceMsg(room));
    case 'rec': if (!owner) return deny(); room.rec = !!m.v; return toRoom(room, { t: 'rec', v: room.rec }); // إعلام الجميع بأن الجلسة تُسجَّل
    case 'groupcap': if (!owner) return deny(); room.groupCap = clamp(parseInt(m.n, 10) || 6, 2, 12); return toRoom(room, voiceMsg(room));
    case 'end': if (!owner) return deny(); return endRoom(room, 'ended');
    case 'promote': case 'demote': {
      if (!owner) return deny(); if (!target || target.role === 'owner') return;
      target.role = m.a === 'promote' ? 'mod' : 'user';
      target.perm.screen = target.role !== 'user' ? true : false; target.permBy = {};
      toRoom(room, { t: 'role', id: target.id, role: target.role });
      return applyPerms(room, target, true);
    }
    case 'kick': {
      if (!owner) return deny(); if (!target || target.role === 'owner') return;
      send(target.ws, { t: 'kicked' }); try { target.ws?.close(4001, 'kicked'); } catch { /* */ } return removePlayer(room, target, 'kicked');
    }
    // ---- للمدير والمشرف ----
    case 'mute': {
      if (!staff) return deny(); if (!target || !canTouch(p, target)) return deny();
      if (await muteSource(room.code, target.id, 'mic')) send(target.ws, { t: 'forced', what: 'mic' }); else send(target.ws, { t: 'forced', what: 'mic' });
      return;
    }
    case 'muteall': {
      if (!staff) return deny();
      for (const t of room.players.values()) if (canTouch(p, t)) { void muteSource(room.code, t.id, 'mic'); send(t.ws, { t: 'forced', what: 'mic' }); }
      return;
    }
    case 'stop': {
      if (!staff || !MEDIA.includes(m.what)) return deny(); if (!target || !canTouch(p, target)) return deny();
      await muteSource(room.code, target.id, m.what); send(target.ws, { t: 'forced', what: m.what });
      if (m.what === 'screen' && room.proj.mode === 'screen' && room.proj.screenBy === target.id) projStop(room);
      return;
    }
    case 'perm': { // تقييد/السماح: فردي أو للجميع (id='all')
      if (!staff || !MEDIA.includes(m.what) || typeof m.v !== 'boolean') return deny();
      if (m.id === 'all') {
        if (room.gBy[m.what] === 'owner' && !owner) return deny();
        room.gperm[m.what] = m.v; room.gBy[m.what] = m.v ? null : (owner ? 'owner' : 'mod');
        toRoom(room, { t: 'gperm', gperm: room.gperm });
        for (const t of room.players.values()) await applyPerms(room, t, true);
        return;
      }
      if (!target || !canTouch(p, target)) return deny();
      if (target.permBy[m.what] === 'owner' && !owner) return deny();   // المشرف لا يتجاوز قيد المدير
      target.perm[m.what] = m.v; target.permBy[m.what] = m.v ? null : (owner ? 'owner' : 'mod');
      return applyPerms(room, target, true);
    }
  }
}

function handleProj(room, p, m) {
  const owner = p.role === 'owner', pr = room.proj;
  const deny = () => send(p.ws, { t: 'err', c: 'forbidden' });
  const upd = () => toRoom(room, { t: 'proj', proj: room.proj, now: Date.now() });
  switch (m.a) {
    case 'pdf': {
      if (!owner) return deny();
      const id = String(m.id || ''); if (!fileExists(room.code, id + '.pdf')) return send(p.ws, { t: 'err', c: 'nofile' });
      room.proj = { mode: 'pdf', pdf: { id, url: `/api/file/${room.code}/${id}.pdf`, name: String(m.name || 'ملف PDF').slice(0, 80), pages: clamp(parseInt(m.pages, 10) || 1, 1, 2000) }, page: 1, screenBy: null, video: null }; return upd();
    }
    case 'page': if (!owner || pr.mode !== 'pdf') return deny(); pr.page = clamp(parseInt(m.page, 10) || 1, 1, pr.pdf.pages); return upd();
    case 'video': {
      if (!owner) return deny();
      let src = null, name = String(m.name || 'فيديو').slice(0, 80);
      if (m.id) { const f = ['mp4', 'webm'].find((e) => fileExists(room.code, `${m.id}.${e}`)); if (!f) return send(p.ws, { t: 'err', c: 'nofile' }); src = `/api/file/${room.code}/${m.id}.${f}`; }
      else if (/^https:\/\//i.test(String(m.url || ''))) src = String(m.url).slice(0, 500);
      if (!src) return send(p.ws, { t: 'err', c: 'bad_url' });
      room.proj = { mode: 'video', pdf: null, page: 1, screenBy: null, video: { src, name, playing: false, pos: 0, at: Date.now() } }; return upd();
    }
    case 'vctl': {
      if (!owner || pr.mode !== 'video') return deny();
      const v = pr.video, now = Date.now(); const cur = v.pos + (v.playing ? (now - v.at) / 1000 : 0);
      v.pos = Number.isFinite(m.pos) ? Math.max(0, m.pos) : cur; v.playing = typeof m.playing === 'boolean' ? m.playing : v.playing; v.at = now; return upd();
    }
    case 'screen': { // المدير يعرض شاشة مشارك محدد (أو شاشته)
      if (!owner) return deny(); const t = room.players.get(String(m.id || p.id)); if (!t || !effPerm(room, t).screen) return send(p.ws, { t: 'err', c: 'forbidden' });
      room.proj = { mode: 'screen', pdf: null, page: 1, screenBy: t.id, video: null }; return upd();
    }
    case 'screen_self': { // مشارك مخوّل يعرض شاشته إن كان العارض فارغًا (مصدر واحد في كل مرة)
      if (!effPerm(room, p).screen) return deny();
      if (pr.mode !== 'idle' && !(pr.mode === 'screen' && pr.screenBy === p.id) && !owner) return send(p.ws, { t: 'err', c: 'busy' });
      room.proj = { mode: 'screen', pdf: null, page: 1, screenBy: p.id, video: null }; return upd();
    }
    case 'screen_end': if (pr.mode === 'screen' && (pr.screenBy === p.id || owner)) projStop(room); return;
    case 'stop': if (!owner) return deny(); return projStop(room);
  }
}

wss.on('connection', (ws, req) => {
  const ip = ipOf(req);
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
  if (!hit('conn:' + ip, JOIN_RATE, 60_000)) { ws.close(4429, 'rate'); return; }

  ws.on('message', async (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const p = ws._p;

    if (!p) {
      if (m.t === 'admin_start') {
        // نحدّ المحاولات الفاشلة فقط (تخمين كلمة السر): 6 محاولات خاطئة كل 10 دقائق لكل عنوان
        const fb = buckets.get('admfail:' + ip);
        if (fb && fb.n >= 6 && fb.reset > Date.now()) return send(ws, { t: 'err', c: 'rate' });
        if (!checkPassword(m.password)) { hit('admfail:' + ip, 6, 10 * 60_000); return send(ws, { t: 'err', c: 'bad_password' }); }
        const code = newCode(); const room = newRoom(code, m.kind === 'hack'); rooms.set(code, room);
        const me = addPlayer(room, ws, m.name || 'المدير', m.look, 'owner'); hackJoin(room, me);
        return send(ws, await welcome(room, me));
      }
      if (m.t === 'join') {
        if (!hit('join:' + ip, JOIN_RATE, 60_000)) return send(ws, { t: 'err', c: 'rate' });
        const code = String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        const room = rooms.get(code);
        if (!room) return send(ws, hit('bad:' + ip, 10, 60_000) ? { t: 'err', c: 'bad_code' } : { t: 'err', c: 'rate' });
        if (room.locked) return send(ws, { t: 'err', c: 'locked' });
        if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'err', c: 'full' });
        const me = addPlayer(room, ws, m.name, m.look, 'user');
        const sp = hackJoin(room, me, m.team); if (sp) { me.x = sp.x; me.z = sp.z; } // يظهر عند مساحة فريقه
        send(ws, await welcome(room, me));
        toRoom(room, { t: 'joined', p: pub(me) }, me.id);
        if (me.team) { toRoom(room, voiceMsg(room)); hackSync(room); }
        return;
      }
      if (m.t === 'resume') {
        if (!hit('res:' + ip, 20, 60_000)) return send(ws, { t: 'err', c: 'rate' });
        const old = byToken.get(String(m.token || '')); const room = old && rooms.get(old.room);
        if (!old || !room) return send(ws, { t: 'err', c: 'gone' });
        clearTimeout(old.timer); old.gone = 0; old.ws = ws; ws._p = old;
        if (old.role === 'owner') { clearTimeout(room.ownerTimer); room.ownerTimer = null; }
        send(ws, await welcome(room, old));
        return toRoom(room, { t: 'back', id: old.id }, old.id);
      }
      return;
    }
    const room = rooms.get(p.room); if (!room) return;

    switch (m.t) {
      case 'm': {
        if (![m.x, m.z, m.ry].every(Number.isFinite)) return;
        if (movementLocked(room, p.id) || room.focus) return;
        const d = Math.hypot(m.x, m.z); const k = d > BOUND ? BOUND / d : 1;
        p.x = m.x * k; p.z = m.z * k; p.ry = m.ry; p.mv = m.mv ? 1 : 0; p.sit = m.sit ? 1 : 0; p.dirty = true; updateZone(room, p); return;
      }
      case 'chat': {
        const now = Date.now(); if (now - p.lastChat < 500) return; p.lastChat = now;
        const text = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300); if (!text) return;
        if (m.team && p.team) { const s = JSON.stringify({ t: 'chat', id: p.id, name: p.name, text, ts: now, team: 1 }); for (const q of room.players.values()) if (q.team === p.team && !q.gone && q.ws?.readyState === 1) q.ws.send(s); return; } // شات الفريق: لأعضائه فقط
        return toRoom(room, { t: 'chat', id: p.id, name: p.name, text, ts: now });
      }
      case 'dm': { // رسالة خاصة: لا يقرؤها المدير ولا غيره
        const to = room.players.get(String(m.to || '')); if (!to || to.id === p.id) return;
        const now = Date.now(); if (now - p.lastChat < 400) return; p.lastChat = now;
        const text = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300); if (!text) return;
        const msg = { t: 'dm', from: p.id, fromName: p.name, to: to.id, toName: to.name, text, ts: now };
        send(ws, msg); return send(to.ws, msg);
      }
      case 'emote': {
        if (!['wave', 'chest', 'clap', 'nose', 'thumb'].includes(m.n) || !hit('em:' + p.id, 8, 5000)) return;
        return toRoom(room, { t: 'emote', id: p.id, n: m.n });
      }
      case 'g': {
        const bc = (msg) => toRoom(room, msg);
        const r = m.g === 'siga' ? handleSiga(room, p, m, bc) : m.g === 'hs' ? handleHs(room, p, m, bc) : m.g === 'race' ? handleRace(room, p, m, bc) : null;
        if (r && r.err) send(ws, { t: 'err', c: r.err });
        return;
      }
      case 'hand': { // رفع اليد: لنفسه، والمشرف يُنزل يد غيره
        const tg = m.id && m.id !== p.id ? room.players.get(String(m.id)) : p;
        if (!tg || (tg !== p && (!isStaff(p) || m.v)) || !hit('hd:' + p.id, 10, 5000)) return;
        tg.hand = !!m.v; return toRoom(room, { t: 'hand', id: tg.id, v: tg.hand });
      }
      case 'hk': if (!hit('hk:' + p.id, 30, 5000)) return; return handleHack(room, p, m, hackIo(room));
      case 'draw': return handleDraw(room, p, m);
      case 'chess': return handleChess(room, p, m);
      case 'act': return handleAct(room, p, m);
      case 'proj': return handleProj(room, p, m);
      case 'lk_refresh': return send(ws, { t: 'lk', token: livekitRunning() ? await makeToken(room.code, p, effPerm(room, p)) : null });
      case 'leave': {
        removePlayer(room, p, 'left'); ws._p = null; try { ws.close(1000); } catch { /* */ }
        if (p.role === 'owner') endRoom(room, 'owner_left'); return;
      }
    }
  });

  ws.on('close', () => {
    const p = ws._p; if (!p || p.ws !== ws) return;
    const room = rooms.get(p.room); if (!room) return;
    p.gone = Date.now(); toRoom(room, { t: 'away', id: p.id }, p.id);
    if (p.role === 'owner') room.ownerTimer = setTimeout(() => { if (rooms.get(room.code) === room) endRoom(room, 'owner_gone'); }, OWNER_GRACE_MS);
    p.timer = setTimeout(() => { if (p.gone && rooms.get(room.code) === room && room.players.has(p.id) && p.role !== 'owner') removePlayer(room, p, 'timeout'); }, RESUME_GRACE_MS);
  });
});

setInterval(() => {
  for (const room of rooms.values()) {
    const list = [];
    for (const p of room.players.values()) if (p.dirty) { p.dirty = false; list.push([p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.ry.toFixed(2), p.mv, p.sit]); }
    if (list.length) toRoom(room, { t: 's', p: list });
  }
}, 80);
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch { /* */ } } }, 25_000).unref();

startLiveKit();
server.listen(PORT, () => console.log(`IOPsy server: http://localhost:${PORT}  (ws /ws, livekit proxy /lk)`));
export { rooms };
void roomForEff;
