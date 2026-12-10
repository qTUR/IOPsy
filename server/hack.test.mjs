// اختبار وضع الهاكاثون: node server/hack.test.mjs  (خادم مؤقت على المنفذ 3998)
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
const PW = 'test-pass-12345', B = 'http://localhost:3998';
const srv = spawn('node', ['server/index.mjs'], { env: { ...process.env, PORT: '3998', ADMIN_PASSWORD: PW, NO_LIVEKIT: '1' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const client = () => new Promise((res) => { const ws = new WebSocket('ws://localhost:3998/ws'); ws.msgs = []; ws.on('message', (d) => ws.msgs.push(JSON.parse(d))); ws.on('open', () => res(ws)); });
const next = async (ws, t, ms = 1500) => { const e = Date.now() + ms; while (Date.now() < e) { const i = ws.msgs.findIndex((m) => m.t === t); if (i >= 0) return ws.msgs.splice(i, 1)[0]; await wait(20); } return null; };
const last = async (ws, t) => { await wait(250); const all = ws.msgs.filter((m) => m.t === t); ws.msgs = ws.msgs.filter((m) => m.t !== t); return all.at(-1) ?? null; };
const hk = (ws, a, x = {}) => ws.send(JSON.stringify({ t: 'hk', a, ...x }));
const join = async (code, name, team) => { const ws = await client(); ws.send(JSON.stringify({ t: 'join', code, name, team })); ws.w = await next(ws, 'welcome'); return ws; };

const a = await client(); a.send(JSON.stringify({ t: 'admin_start', password: PW, name: 'المدير' })); const w = await next(a, 'welcome');
ok(w.hack && w.hack.on === false && w.hack.teams.length === 0, 'الجلسة تبدأ اجتماعًا بلا فرق');
hk(a, 'team_add', { name: 'x' }); ok((await next(a, 'err'))?.c === 'forbidden', 'أدوات الهاكاثون مقفلة في جلسة الاجتماع');
hk(a, 'mode', { v: 1 }); ok((await last(a, 'hk')).on === true, 'المدير يحوّل الجلسة إلى هاكاثون');
const m2 = await client(); m2.send(JSON.stringify({ t: 'admin_start', password: PW, name: 'مدير2', kind: 'hack' })); ok((await next(m2, 'welcome')).hack.on === true, 'المدير يبدأ الجلسة هاكاثونًا من شاشة الدخول'); m2.close();
const u1 = await join(w.code, 'سعد'), u2 = await join(w.code, 'نورة'), u3 = await join(w.code, 'فهد');
hk(u1, 'team_add', { name: 'x' }); ok((await next(u1, 'err'))?.c === 'forbidden', 'المشارك لا ينشئ فريقًا');
hk(a, 'auto', { n: 2 }); let s = await last(a, 'hk');
ok(s.teams.length === 2 && s.teams.reduce((n, t) => n + t.members.length, 0) === 3, 'توزيع تلقائي على فريقين');
ok(s.teams.every((t) => t.code.length === 4), 'المنظّم يرى أكواد الفرق');
let s1 = await last(u1, 'hk'); const mine = s1.teams.find((t) => t.id === s1.myTeam), other = s1.teams.find((t) => t.id !== s1.myTeam);
ok(mine.code && !other.code, 'المشارك يرى كود فريقه فقط');
const v = await last(u1, 'voice'); ok(v.zones.some((z) => z.team === mine.id), 'مساحة الفريق ضمن مناطق الصوت');
// منع دخول مساحة فريق آخر
u1.send(JSON.stringify({ t: 'm', x: other.x, z: other.z, ry: 0, mv: 0, sit: 0 })); await wait(200);
u1.send(JSON.stringify({ t: 'm', x: mine.x, z: mine.z, ry: 0, mv: 0, sit: 0 })); const vv = await last(a, 'voice');
ok(vv.in[u1.w.id] === 'team' + mine.id, 'العضو يدخل مساحة فريقه ولا تُحسب له مساحة غيره');
u1.send(JSON.stringify({ t: 'm', x: other.x, z: other.z, ry: 0, mv: 0, sit: 0 })); const v3 = await last(a, 'voice'); ok(v3 && !v3.in[u1.w.id], 'مساحة الفريق الآخر مغلقة أمامه');
// دخول بكود الفريق يظهر عند مساحته
const u4 = await join(w.code, 'ريم', other.code === '' ? s.teams.find((t) => t.id === other.id).code : other.code);
const me4 = u4.w.players.find((p) => p.id === u4.w.id); ok(u4.w.hack.myTeam === other.id && Math.hypot(me4.x - other.x, me4.z - other.z) < 5, 'الدخول بكود الفريق: عضوية وظهور عند المساحة');
// شات الفريق
for (const c of [a, u1, u2, u3, u4]) c.msgs = [];
u1.send(JSON.stringify({ t: 'chat', text: 'سر الفريق', team: 1 })); await wait(300);
const got = [u1, u2, u3, u4].filter((c) => c.msgs.some((m) => m.t === 'chat' && m.team)); const mates = mine.members.length;
ok(got.length === mates && !a.msgs.some((m) => m.t === 'chat'), `شات الفريق يصل لأعضائه فقط (${got.length}/${mates})`);
// نقل
hk(u1, 'goteam'); const tp = await next(u1, 'tp'); ok(tp && Math.hypot(tp.x - mine.x, tp.z - mine.z) < 2, 'الانتقال المباشر إلى مساحة الفريق');
// تسليم ودعم
hk(u1, 'submit', { title: 'مشروعنا', url: 'javascript:alert(1)' }); ok((await next(u1, 'err'))?.c === 'bad_url', 'رابط غير http يُرفض');
hk(u1, 'submit', { title: 'مشروعنا', url: 'https://example.com/p' }); hk(u1, 'help', { v: 1 }); s = await last(a, 'hk');
ok(s.teams.find((t) => t.id === mine.id).sub?.url === 'https://example.com/p' && s.teams.find((t) => t.id === mine.id).help > 0, 'تسليم المشروع وطلب الدعم يصلان للمنظّم');
// تصويت
hk(a, 'poll', { q: 'أي وقت؟', opts: ['صباح', 'مساء'] }); await wait(100); hk(u1, 'vote', { i: 1 }); hk(u2, 'vote', { i: 1 }); hk(u3, 'vote', { i: 0 }); hk(u3, 'vote', { i: 1 }); s = await last(a, 'hk');
ok(s.poll.counts.join() === '0,3', 'التصويت: صوت واحد لكل مشارك ويمكن تغييره');
// جدول
hk(a, 'phases', { list: [{ title: 'العصف', mins: 30 }, { title: 'البناء', mins: 120 }] }); hk(a, 'phase', { i: 0 }); s = await last(u2, 'hk');
ok(s.cur === 0 && s.endsAt - s.now > 29 * 60000 && s.ann.text === 'العصف', 'بدء المرحلة يضبط العدّاد ويعلنها');
// تحكيم
hk(u2, 'score', { team: mine.id, vals: [10, 10, 10, 10] }); ok((await next(u2, 'err'))?.c === 'forbidden', 'غير المحكّم لا يقيّم');
hk(a, 'kind', { id: u2.w.id, v: 'judge' }); hk(a, 'kind', { id: u3.w.id, v: 'judge' }); await wait(150);
hk(u2, 'score', { team: mine.id, vals: [10, 10, 10, 10] }); hk(u3, 'score', { team: mine.id, vals: [6, 6, 6, 6] }); hk(u2, 'score', { team: other.id, vals: [10, 0, 0, 0] });
s = await last(a, 'hk'); s1 = await last(u1, 'hk');
ok(s.results[0].team === mine.id && s.results[0].score === 8 && s.results[1].score === 3, 'الدرجة: متوسط المحكّمين بأوزان المعايير');
ok(s1.results === null && s1.myScores === null, 'النتائج مخفية قبل الإعلان');
hk(a, 'publish', { v: 1 }); s1 = await last(u1, 'hk'); ok(s1.results?.[0].score === 8, 'النتائج تظهر للجميع بعد الإعلان');
// استيراد وتصدير
let r = await fetch(B + '/api/hack/roster', { method: 'POST', headers: { 'x-token': u1.w.token, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x,y' }) }); ok(r.status === 403, 'المشارك لا يستورد');
r = await fetch(B + '/api/hack/roster', { method: 'POST', headers: { 'x-token': w.token, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'سارة، الصقور\nخالد, الصقور\n' }) }); ok((await r.json()).n === 2, 'استيراد القائمة');
const u5 = await join(w.code, 'سارة'); ok(u5.w.hack.teams.find((t) => t.id === u5.w.hack.myTeam)?.name === 'الصقور', 'المستورَد يدخل فريقه بالاسم');
r = await fetch(B + '/api/hack/export?kind=attendance&k=' + u1.w.token); ok(r.status === 403, 'المشارك لا يصدّر');
const att = await (await fetch(B + '/api/hack/export?kind=attendance&k=' + w.token)).text(); ok(att.includes('سعد') && att.split('\r\n').length === 7, 'تقرير الحضور CSV');
const res = await (await fetch(B + '/api/hack/export?kind=results&k=' + w.token)).text(); ok(res.includes(',8,2,'), 'تقرير النتائج CSV');
const lg = await (await fetch(B + '/api/hack/export?kind=log&k=' + w.token)).text(); ok(lg.includes('أعلن النتائج'), 'سجل النشاط CSV');
hk(a, 'team_del', { team: mine.id }); s1 = await last(u1, 'hk'); ok(s1.myTeam === 0 && s1.teams.length === 2, 'حذف الفريق يخرج أعضاءه');
srv.kill(); console.log(fails ? `\n${fails} فشل` : '\nكل الاختبارات نجحت'); process.exit(fails ? 1 : 0);
