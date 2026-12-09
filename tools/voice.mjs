// اختبار جلسات الصوت الخاصة ووضع الصوت: عضوية الخادم، السعة، تحكم المدير
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/';
const URL = process.env.URL || 'http://localhost:5180/', PW = process.env.PW || 'iopsy-test-1234';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (page, fn, arg, ms = 12000) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
const mk = async () => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, permissions: ['microphone', 'camera'] })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 }); return page;
};
const zoneOf = (pg) => pg.evaluate(() => { const s = window.__store.getState(); return s.voice.in[s.myId] ?? null; });
const tp = async (pg, x, z) => { await pg.evaluate(([x, z]) => window.__tp(x, z), [x, z]); await wait(500); };
const admin = await mk(), a = await mk(), b = await mk();
await admin.click('.tabs button:nth-child(2)'); await admin.fill('input:not([type=password])', 'المدير'); await admin.fill('input[type=password]', PW); await admin.click('.go');
await admin.waitForSelector('.roombar'); const code = (await admin.textContent('.rb-code b')).trim();
for (const [pg, nm] of [[a, 'سعد'], [b, 'ريم']]) { await pg.fill('input:not(.code)', nm); await pg.fill('input.code', code); await pg.click('.go'); await pg.waitForSelector('.roombar'); }
ok(await until(a, () => window.__store.getState().voice.zones.length === 4), 'الجلسات الأربع تصل للمشارك');
await tp(a, 9, 17); await tp(b, 9.5, 17.3);
ok(await until(admin, () => Object.values(window.__store.getState().voice.in).filter((v) => v === 'duo1').length === 2), 'اثنان داخل الجلسة الخاصة (عند الجميع)');
ok(await until(a, () => !!document.querySelector('.voicechip.in')), 'شريط «أنت في جلسة خاصة» يظهر');
await tp(admin, 8.6, 16.6);
ok((await zoneOf(admin)) === null, 'الثالث لا يدخل جلسة ممتلئة (سعة 2)');
await admin.evaluate(() => { window.__cam.yaw = 0; window.__cam.pitch = 0.5; window.__cam.dist = 8; }); await tp(admin, 9, 21); await wait(1200);
await admin.screenshot({ path: out + 'vz_duo.png' });
await tp(b, 0, 16);
ok(await until(a, () => Object.values(window.__store.getState().voice.in).length === 1), 'الخروج من المربع يُخرج من الجلسة');
// المدير: وضع الصوت وسعة القروب
await admin.click('.toolbar button[title="الإدارة"]'); await admin.waitForSelector('.manage');
await admin.click('.manage .seg.sm button:nth-child(2)');
ok(await until(a, () => window.__store.getState().voice.mode === 'near'), 'المدير يفعّل الصوت المحيطي للجميع');
ok(await until(b, () => !!document.querySelector('.voicechip')), 'شريط الصوت المحيطي يظهر للمشارك');
await admin.click('.manage .stepper button:last-child'); await admin.click('.manage .stepper button:last-child');
ok(await until(a, () => window.__store.getState().voice.zones.find((z) => z.id === 'group').cap === 8), 'المدير يغيّر عدد جلسة القروب (8)');
await admin.screenshot({ path: out + 'vz_manage.png' });
await admin.click('.dock .ph button').catch(() => {});
for (const [n, x, z] of [['group', -14, 3.5], ['table', 13, 15]]) { await tp(admin, x, z); await wait(1200); await admin.screenshot({ path: out + `vz_${n}.png` }); }
await tp(a, 13, 11); ok(await until(admin, () => Object.values(window.__store.getState().voice.in).includes('table')), 'الجلوس على طاولة الشطرنج يُسجَّل');
await browser.close(); console.log(fails ? `\n${fails} فشل` : '\nكل اختبارات الصوت نجحت'); process.exit(fails ? 1 : 0);
