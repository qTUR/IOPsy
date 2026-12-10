// اختبار أدوات الاجتماع: رفع اليد، هوية الجهة، خصوصية الجلسة من خادم الوسائط، التسجيل
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/';
const URL = process.env.URL || 'http://localhost:5180/', PW = process.env.PW || 'iopsy-test-1234';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-accept-this-tab-capture'] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (page, fn, arg, ms = 15000) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
const mk = async () => { const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, permissions: ['microphone', 'camera'], acceptDownloads: true })).newPage(); page.on('pageerror', (e) => console.log('PAGEERROR', e.message)); await page.goto(URL, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 }); return page; };
const tp = async (pg, x, z) => { await pg.evaluate(([x, z]) => window.__tp(x, z), [x, z]); await wait(500); };
const admin = await mk(), a = await mk(), b = await mk();
await admin.click('.tabs button:nth-child(2)'); await admin.fill('input:not([type=password])', 'المدير'); await admin.fill('input[type=password]', PW); await admin.click('.go');
await admin.waitForSelector('.roombar'); const code = (await admin.textContent('.rb-code b')).trim();
for (const [pg, nm] of [[a, 'سعد'], [b, 'ريم']]) { await pg.fill('input:not(.code)', nm); await pg.fill('input.code', code); await pg.click('.go'); await pg.waitForSelector('.roombar'); }
const idOf = (pg) => pg.evaluate(() => window.__store.getState().myId); const aId = await idOf(a);
// رفع اليد
await a.click('.toolbar button[title="رفع اليد"]');
ok(await until(admin, (id) => window.__store.getState().players[id]?.hand === true, aId), 'رفع اليد يوصل للمدير');
ok(await until(admin, () => document.querySelector('.toast')?.textContent.includes('رفع يده')), 'تنبيه للمدير برفع اليد');
await admin.click('.toolbar button[title="المشاركون"]'); await admin.click('.people button[title="إنزال اليد"]');
ok(await until(a, () => { const s = window.__store.getState(); return s.players[s.myId]?.hand === false; }), 'المدير يُنزل يد المشارك');
// هوية الجهة
await admin.click('.toolbar button[title="الإدارة"]'); await admin.waitForSelector('.manage');
await admin.fill('.brandsec .mg-in.wide', 'شركة التجربة'); await admin.click('.brandsec .bigbtn.gold');
ok(await until(a, () => window.__store.getState().brand?.name === 'شركة التجربة'), 'هوية الجهة توصل للمشاركين');
await a.evaluate(() => { window.__cam.yaw = Math.PI + 1.1; window.__cam.pitch = 0.2; window.__cam.dist = 6; }); await tp(a, 5, 15); await wait(1500); await a.screenshot({ path: out + 'brand_sign.png' });
// خصوصية الجلسة: مفروضة من خادم الوسائط
for (const pg of [a, b]) await pg.click('.toolbar button:first-child');
const perm = (pg, id) => pg.evaluate((id) => { const rp = window.__room()?.remoteParticipants.get(id); const pub = rp && [...rp.trackPublications.values()].find((p) => p.source === 'microphone'); return pub ? pub.permissionStatus : 'none'; }, id);
ok(await until(admin, (id) => { const rp = window.__room()?.remoteParticipants.get(id); return rp && [...rp.trackPublications.values()].some((p) => p.source === 'microphone'); }, aId), 'مايك المشارك منشور');
await tp(a, 22, -2); await tp(b, 22.5, -1.7); await wait(1500);
// عميل «معدَّل» يحاول الاشتراك بالقوة لثانيتين: يجب ألا يصله المسار أبدًا
const forced = await admin.evaluate(async (id) => { const pub = () => { const rp = window.__room()?.remoteParticipants.get(id); return rp && [...rp.trackPublications.values()].find((p) => p.source === 'microphone'); }; let got = false, st = ''; for (let i = 0; i < 40; i++) { const p = pub(); p.setSubscribed(true); await new Promise((r) => setTimeout(r, 50)); if (p.track) got = true; st = p.permissionStatus; } return { got, st }; }, aId);
console.log('forced', JSON.stringify(forced));
ok(!forced.got && forced.st === 'not_allowed', 'خادم الوسائط يمنع من خارج الجلسة من سماع من داخلها حتى لو حاول بالقوة');
ok((await perm(b, aId)) === 'allowed', 'ومن معه في الجلسة مسموح له');
await admin.click('.manage .seg.call button:nth-child(2)'); await wait(1500);
ok((await perm(admin, aId)) === 'allowed', 'إلغاء المدير للجلسات يرفع المنع');
await admin.click('.manage .seg.call button:nth-child(1)');
// التسجيل
await admin.click('.recbtn');
const recOn = await until(a, () => window.__store.getState().rec === true, null, 8000);
ok(recOn, 'بدء التسجيل يظهر تنبيهًا للجميع');
if (recOn) { await wait(2500); const [dl] = await Promise.all([admin.waitForEvent('download', { timeout: 10000 }).catch(() => null), admin.click('.recbtn')]); ok(!!dl && dl.suggestedFilename().endsWith('.webm'), 'إيقاف التسجيل ينزّل ملف webm'); ok(await until(a, () => window.__store.getState().rec === false), 'تنبيه التسجيل يختفي'); }
await browser.close(); console.log(fails ? `\n${fails} فشل` : '\nكل اختبارات أدوات الاجتماع نجحت'); process.exit(fails ? 1 : 0);
