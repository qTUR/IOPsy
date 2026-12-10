// IOPsy — وضع الهاكاثون: فرق ومساحاتها، حضور، جدول، إعلانات، تصويت، تسليم، تحكيم، سجل نشاط.
// كل شيء في الذاكرة ويُمحى بانتهاء الجلسة؛ المنظّم يصدّر CSV قبل الإنهاء. الصلاحيات تُتحقَّق هنا فقط.
import crypto from 'node:crypto';

// حيّا الفرق: شبكتان في أرض خالية (غرب وجنوب شرق). الواجهة تمنع النباتات فيهما (Najdi.tsx KEEP_OUT_BOXES).
const grid = (x0, z0, cols, rows) => Array.from({ length: cols * rows }, (_, i) => ({ x: x0 + (i % cols) * 6.2, z: z0 + Math.floor(i / cols) * 6.2 }));
export const SLOTS = [...grid(-63.4, 30.6, 5, 5), ...grid(43.6, -41.4, 5, 4)];
export const TEAM_H = 2.4;
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const int = (v, a, b, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

export const newHack = (on = false) => ({
  on, teams: [], nextTeam: 1, maxSize: 6, open: false, roster: {}, kinds: {},
  phases: [], cur: -1, endsAt: 0, ann: null, poll: null,
  criteria: [{ name: 'الابتكار', w: 3 }, { name: 'الأثر', w: 3 }, { name: 'التنفيذ', w: 2 }, { name: 'العرض', w: 2 }],
  scores: {}, published: false, att: new Map(), log: [],
});

export function logAct(room, who, what) { const l = room.hack.log; l.push({ ts: Date.now(), who, what }); if (l.length > 5000) l.shift(); }
export const teamOf = (room, p) => room.hack.teams.find((t) => t.id === p.team) ?? null;
export const teamZones = (room) => room.hack.teams.map((t) => ({ id: 'team' + t.id, kind: 'private', x: t.x, z: t.z, h: TEAM_H, cap: room.hack.maxSize + 4, team: t.id, label: t.name }));
/** مساحة الفريق لأعضائه فقط، ويدخلها المنظّمون والخبراء والمحكّمون */
export const mayEnter = (room, p, z) => !z.team || p.team === z.team || p.role !== 'user' || !!room.hack.kinds[p.id];

function addTeam(room, name) {
  const h = room.hack, used = new Set(h.teams.map((t) => t.slot));
  const slot = SLOTS.findIndex((_, i) => !used.has(i)); if (slot < 0) return null;
  let code; do { code = Array.from({ length: 4 }, () => CODE[crypto.randomInt(CODE.length)]).join(''); } while (h.teams.some((t) => t.code === code));
  const id = h.nextTeam++, nm = txt(name, 24) || `فريق ${id}`;
  const t = { id, name: h.teams.some((q) => q.name === nm) ? `${nm} ${id}` : nm, code, slot, ...SLOTS[slot], sub: null, points: 0, help: 0, note: '' };
  h.teams.push(t); return t;
}
const size = (room, id) => { let n = 0; for (const q of room.players.values()) if (q.team === id) n++; return n; };
function setTeam(room, p, t) { p.team = t ? t.id : null; if (t) room.hack.roster[p.name] = t.name; else delete room.hack.roster[p.name]; const a = room.hack.att.get(p.id); if (a) a.team = t?.name ?? ''; }

/** عند الدخول: كود الفريق في الرابط، أو اسم مستورد مسبقًا. يعيد نقطة ظهور عند مساحة الفريق. */
export function onJoin(room, p, code) {
  const h = room.hack; p.team = null;
  h.att.set(p.id, { name: p.name, team: '', in: Date.now(), out: 0 });
  const c = txt(code, 8).toUpperCase();
  const t = (c && h.teams.find((q) => q.code === c)) || h.teams.find((q) => q.name === h.roster[p.name]);
  logAct(room, p.name, 'دخل');
  if (!t || (p.role === 'user' && size(room, t.id) >= h.maxSize)) return null;
  setTeam(room, p, t); return { x: t.x, z: t.z + TEAM_H + 1.2 };
}
export function onLeave(room, p, reason) {
  const a = room.hack.att.get(p.id); if (a) a.out = Date.now();
  delete room.hack.kinds[p.id]; delete room.hack.scores[p.id];
  if (room.hack.poll) delete room.hack.poll.votes[p.id];
  logAct(room, p.name, reason === 'kicked' ? 'أُخرج' : 'خرج');
}

function results(room) {
  const h = room.hack, W = h.criteria.reduce((s, c) => s + c.w, 0) || 1;
  return h.teams.map((t) => {
    const per = Object.values(h.scores).map((s) => s[t.id]).filter(Boolean).map((v) => h.criteria.reduce((s, c, i) => s + (v[i] ?? 0) * c.w, 0) / W);
    return { team: t.id, name: t.name, judges: per.length, score: per.length ? +(per.reduce((a, b) => a + b, 0) / per.length).toFixed(2) : 0 };
  }).sort((a, b) => b.score - a.score);
}

/** لقطة الحالة لمشارك محدد: الأكواد والملاحظات والدرجات غير المنشورة لا تخرج لغير أصحابها */
export function snapshot(room, p) {
  const h = room.hack, staff = p.role !== 'user', kind = h.kinds[p.id] ?? '', insider = staff || !!kind;
  const mem = {}; for (const q of room.players.values()) if (q.team) (mem[q.team] ??= []).push(q.id);
  const poll = h.poll && { q: h.poll.q, opts: h.poll.opts, open: h.poll.open, counts: h.poll.opts.map((_, i) => Object.values(h.poll.votes).filter((v) => v === i).length), mine: h.poll.votes[p.id] ?? -1 };
  return {
    t: 'hk', now: Date.now(), on: h.on, maxSize: h.maxSize, open: h.open, kinds: h.kinds, myTeam: p.team ?? 0,
    teams: h.teams.map((t) => ({ id: t.id, name: t.name, x: t.x, z: t.z, members: mem[t.id] ?? [], sub: t.sub, points: t.points, help: insider || p.team === t.id ? t.help : 0, code: staff || p.team === t.id ? t.code : '', note: insider ? t.note : '' })),
    phases: h.phases, cur: h.cur, endsAt: h.endsAt, ann: h.ann, poll,
    criteria: h.criteria, published: h.published, results: h.published || staff ? results(room) : null,
    myScores: kind === 'judge' || p.role === 'owner' ? h.scores[p.id] ?? {} : null,
  };
}

/** io: { send(ws,m), toRoom(room,m), sync() يبث اللقطة والمناطق, tp(p,x,z) نقل لاعب } */
export function handleHack(room, p, m, io) {
  const h = room.hack, owner = p.role === 'owner', staff = p.role !== 'user', kind = h.kinds[p.id] ?? '';
  const deny = () => io.send(p.ws, { t: 'err', c: 'forbidden' });
  const team = h.teams.find((t) => t.id === Number(m.team));
  const target = room.players.get(String(m.id ?? ''));
  const toZone = (q, t) => io.tp(q, t.x + (Math.random() - 0.5) * 2, t.z + (Math.random() - 0.5) * 2);
  if (m.a === 'mode') { if (!owner) return deny(); h.on = !!m.v; logAct(room, p.name, h.on ? 'حوّل الجلسة إلى هاكاثون' : 'حوّل الجلسة إلى اجتماع'); return io.sync(); }
  if (!h.on) return deny(); // جلسة اجتماع: أدوات الهاكاثون مقفلة حتى يفعّلها المدير
  switch (m.a) {
    // ---- المنظّم ----
    case 'team_add': { if (!owner) return deny(); const t = addTeam(room, m.name); if (!t) return io.send(p.ws, { t: 'err', c: 'full' }); logAct(room, p.name, 'أنشأ فريق ' + t.name); return io.sync(); }
    case 'team_del': { if (!owner || !team) return deny(); h.teams = h.teams.filter((t) => t !== team); for (const q of room.players.values()) if (q.team === team.id) setTeam(room, q, null); for (const s of Object.values(h.scores)) delete s[team.id]; logAct(room, p.name, 'حذف فريق ' + team.name); return io.sync(); }
    case 'auto': { // إنشاء n فريقًا ثم توزيع غير المنتمين بالتساوي
      if (!owner) return deny();
      for (let n = int(m.n, 0, SLOTS.length, 0); h.teams.length < n;) if (!addTeam(room, '')) break;
      if (!h.teams.length) return;
      for (const q of room.players.values()) {
        if (q.team || q.role !== 'user' || h.kinds[q.id]) continue;
        const t = [...h.teams].sort((a, b) => size(room, a.id) - size(room, b.id))[0];
        if (size(room, t.id) < h.maxSize) setTeam(room, q, t);
      }
      logAct(room, p.name, 'وزّع المشاركين على الفرق'); return io.sync();
    }
    case 'assign': { if (!staff || !target) return deny(); if (team && size(room, team.id) >= h.maxSize) return io.send(p.ws, { t: 'err', c: 'full' }); setTeam(room, target, team ?? null); logAct(room, p.name, `نقل ${target.name} إلى ${team?.name ?? 'بلا فريق'}`); return io.sync(); }
    case 'maxsize': if (!owner) return deny(); h.maxSize = int(m.n, 1, 12, 6); return io.sync();
    case 'open': if (!owner) return deny(); h.open = !!m.v; return io.sync();
    case 'kind': { if (!owner || !target) return deny(); const v = m.v === 'judge' || m.v === 'mentor' ? m.v : ''; if (v) h.kinds[target.id] = v; else { delete h.kinds[target.id]; delete h.scores[target.id]; } logAct(room, p.name, `${target.name}: ${v || 'مشارك'}`); return io.sync(); }
    case 'phases': { if (!owner || !Array.isArray(m.list)) return deny(); h.phases = m.list.slice(0, 12).map((x) => ({ title: txt(x.title, 40), mins: int(x.mins, 1, 1440, 30) })).filter((x) => x.title); h.cur = -1; h.endsAt = 0; return io.sync(); }
    case 'phase': { if (!owner) return deny(); const i = int(m.i, -1, h.phases.length - 1, -1); h.cur = i; h.endsAt = i < 0 ? 0 : Date.now() + h.phases[i].mins * 60_000; if (i >= 0) { h.ann = { text: h.phases[i].title, ts: Date.now() }; logAct(room, p.name, 'بدأ مرحلة ' + h.phases[i].title); } return io.sync(); }
    case 'ann': { if (!staff) return deny(); const text = txt(m.text, 200); if (!text) return; h.ann = { text, ts: Date.now() }; logAct(room, p.name, 'إعلان: ' + text); return io.sync(); }
    case 'poll': { if (!staff) return deny(); const opts = (Array.isArray(m.opts) ? m.opts : []).map((o) => txt(o, 60)).filter(Boolean).slice(0, 6), q = txt(m.q, 120); if (!q || opts.length < 2) return; h.poll = { q, opts, votes: {}, open: true }; logAct(room, p.name, 'تصويت: ' + q); return io.sync(); }
    case 'poll_close': if (!staff || !h.poll) return deny(); if (m.clear) h.poll = null; else h.poll.open = false; return io.sync();
    case 'criteria': { if (!owner || !Array.isArray(m.list)) return deny(); const list = m.list.slice(0, 8).map((x) => ({ name: txt(x.name, 30), w: int(x.w, 1, 10, 1) })).filter((x) => x.name); if (!list.length) return; h.criteria = list; h.scores = {}; h.published = false; return io.sync(); }
    case 'publish': if (!owner) return deny(); h.published = !!m.v; if (h.published) { h.ann = { text: 'أُعلنت نتائج التحكيم', ts: Date.now() }; logAct(room, p.name, 'أعلن النتائج'); } return io.sync();
    case 'points': if (!staff || !team) return deny(); team.points = Math.max(0, Math.min(99999, team.points + int(m.d, -1000, 1000, 0))); logAct(room, p.name, `نقاط ${team.name}: ${team.points}`); return io.sync();
    case 'note': if (!(staff || kind) || !team) return deny(); team.note = txt(m.text, 300); return io.sync();
    case 'help_done': if (!(staff || kind) || !team) return deny(); team.help = 0; return io.sync();
    case 'move': { // نقل مشارك أو فريق كامل: إلى مساحة فريقه، المنصة، أو القاعة
      if (!staff) return deny();
      const who = team ? [...room.players.values()].filter((q) => q.team === team.id) : target ? [target] : [];
      for (const q of who) {
        const t = teamOf(room, q);
        if (m.to === 'stage') io.tp(q, 46 + (Math.random() - 0.5) * 8, 40 + Math.random() * 3);
        else if (m.to === 'hall') io.tp(q, (Math.random() - 0.5) * 8, 8 + Math.random() * 3);
        else if (t) toZone(q, t);
      }
      return;
    }
    // ---- الجميع ----
    case 'join_team': {
      if (p.role !== 'user' && !m.code) return;
      const c = txt(m.code, 8).toUpperCase(), t = c ? h.teams.find((q) => q.code === c) : h.open ? team : null;
      if (!t) return io.send(p.ws, { t: 'err', c: 'bad_code' });
      if (size(room, t.id) >= h.maxSize) return io.send(p.ws, { t: 'err', c: 'full' });
      setTeam(room, p, t); logAct(room, p.name, 'انضم إلى ' + t.name); return io.sync();
    }
    case 'goteam': { const t = teamOf(room, p) ?? (staff || kind ? team : null); if (t) toZone(p, t); return; }
    case 'submit': { const t = teamOf(room, p); if (!t) return deny(); const url = txt(m.url, 300); if (!/^https?:\/\/\S+$/.test(url)) return io.send(p.ws, { t: 'err', c: 'bad_url' }); t.sub = { title: txt(m.title, 60) || t.name, url, by: p.name, ts: Date.now() }; logAct(room, p.name, 'سلّم مشروع ' + t.name); return io.sync(); }
    case 'help': { const t = teamOf(room, p); if (!t) return deny(); t.help = m.v ? Date.now() : 0; if (m.v) logAct(room, p.name, 'طلب دعم: ' + t.name); return io.sync(); }
    case 'vote': { const pl = h.poll; if (!pl || !pl.open) return; const i = int(m.i, 0, pl.opts.length - 1, -1); if (i < 0) return; pl.votes[p.id] = i; return io.sync(); }
    case 'score': { // المحكّم يقيّم كل معيار من 0 إلى 10، مستقلًا عن غيره
      if (!(kind === 'judge' || owner) || !team || h.published || !Array.isArray(m.vals)) return deny();
      (h.scores[p.id] ??= {})[team.id] = h.criteria.map((_, i) => int(m.vals[i], 0, 10, 0)); return io.sync();
    }
  }
}

/** استيراد قائمة «الاسم، الفريق» (سطر لكل مشارك): ينشئ الفرق ويطبّق على الحاضرين ومن يدخل لاحقًا بالاسم نفسه */
export function importRoster(room, text) {
  let n = 0;
  for (const line of String(text).split(/\r?\n/).slice(0, 2000)) {
    const [a, b] = line.split(/[,،;\t]/), name = txt(a, 16), tn = txt(b, 24); if (!name || !tn) continue;
    const t = room.hack.teams.find((q) => q.name === tn) ?? addTeam(room, tn); if (!t) continue;
    room.hack.roster[name] = t.name; n++;
    for (const q of room.players.values()) if (q.name === name && q.role === 'user') setTeam(room, q, t);
  }
  return n;
}

const cell = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"' : s; }; // تحييد صيغ Excel
const csv = (rows) => '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
const iso = (ts) => (ts ? new Date(ts).toISOString().replace('T', ' ').slice(0, 19) : '');
export function exportCsv(room, kind) {
  const h = room.hack, now = Date.now();
  if (kind === 'attendance') return csv([['الاسم', 'الفريق', 'الدخول', 'الخروج', 'المدة بالدقائق'], ...[...h.att.values()].map((a) => [a.name, a.team, iso(a.in), iso(a.out), Math.round(((a.out || now) - a.in) / 60000)])]);
  if (kind === 'teams') return csv([['الفريق', 'الكود', 'الأعضاء', 'المشروع', 'الرابط', 'سلّمه', 'وقت التسليم', 'النقاط', 'ملاحظات'], ...h.teams.map((t) => [t.name, t.code, [...room.players.values()].filter((q) => q.team === t.id).map((q) => q.name).join(' | '), t.sub?.title, t.sub?.url, t.sub?.by, iso(t.sub?.ts), t.points, t.note])]);
  if (kind === 'results') return csv([['الترتيب', 'الفريق', 'الدرجة من 10', 'عدد المحكّمين', 'النقاط'], ...results(room).map((r, i) => [i + 1, r.name, r.score, r.judges, h.teams.find((t) => t.id === r.team)?.points ?? 0])]);
  if (kind === 'log') return csv([['الوقت', 'من', 'الحدث'], ...h.log.map((l) => [iso(l.ts), l.who, l.what])]);
  return null;
}
