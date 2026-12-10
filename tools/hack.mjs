// تحقق واجهة الهاكاثون: المدير ينشئ الفرق، مشارك يدخل بكود فريقه، لقطات للوحة ولحيّ الفرق
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/', URL = process.env.URL, PW = process.env.PW;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const open = async () => { const page = await browser.newPage({ viewport: { width: 1280, height: 760 } }); page.on('pageerror', (e) => { console.log('PAGEERROR', e.message); fails++; }); return page; };
const ready = (page) => page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 });
const st = (page) => page.evaluate(() => { const s = window.__store.getState(); return { hack: s.hack, zones: s.voice.zones.length, inn: s.voice.in[s.myId], code: s.roomCode, chat: s.chat.length }; });
const a = await open(); await a.goto(URL, { waitUntil: 'load' }); await ready(a);
await a.click('.tabs button:nth-child(2)'); await a.fill('input:not([type=password])', 'المدير'); await a.fill('input[type=password]', PW); await a.click('.card .seg >> text=هاكاثون'); await a.click('.go'); await a.waitForSelector('.roombar');
await a.click('button[title="الهاكاثون"]'); await a.waitForSelector('.hack');
await a.click('.hk-tabs button:nth-child(4)'); await a.click('text=إنشاء الفرق وتوزيع المشاركين'); await a.waitForFunction(() => window.__store.getState().hack.teams.length === 2);
let s = await st(a); ok(s.zones === 21, 'مساحتا الفريقين ظهرتا في الخريطة: ' + s.zones);
const u = await open(); await u.goto(`${URL}?code=${s.code}&team=${s.hack.teams[0].code}`, { waitUntil: 'load' }); await ready(u);
await u.fill('input:not(.code)', 'سعد'); await u.click('.go'); await u.waitForSelector('.roombar');
let su = await st(u); ok(su.hack.myTeam === s.hack.teams[0].id, 'المشارك دخل فريقه من رابط الدعوة');
ok(await u.locator('button[title="الهاكاثون"]').count() === 1, 'زر الهاكاثون يظهر للمشارك بعد إنشاء الفرق');
await u.click('button[title="الهاكاثون"]'); await u.click('text=مساحة فريقي'); await u.waitForFunction(() => !!window.__store.getState().voice.in[window.__store.getState().myId], null, { timeout: 8000 }).catch(() => {});
su = await st(u); ok(su.inn === 'team' + su.hack.myTeam, 'زر «مساحة فريقي» ينقله إلى داخلها: ' + su.inn);
await u.evaluate(() => Object.assign(window.__cam, { yaw: 0.6, pitch: 0.45, dist: 13 })); await new Promise((r) => setTimeout(r, 2500)); await u.screenshot({ path: out + 'hk_user.png' });
// اليوم: جدول + إعلان + تصويت
await a.click('.hk-tabs button:nth-child(2)');
await a.fill('.hk-card:nth-of-type(1) textarea', 'العصف الذهني, 30\nالبناء, 120'); await a.click('.hk-card:nth-of-type(1) >> text=حفظ'); await a.click('text=ابدأ · 30د');
await a.fill('input[placeholder="السؤال"]', 'متى نبدأ العروض؟'); await a.fill('textarea[placeholder="خيار في كل سطر"]', 'الآن\nبعد ساعة'); await a.click('text=ابدأ التصويت');
await u.waitForFunction(() => !!window.__store.getState().hack.poll); await u.click('.hk-tabs button:nth-child(2)'); await u.click('.hk-opt:nth-of-type(1)').catch(() => u.click('.hk-opt'));
await a.waitForFunction(() => window.__store.getState().hack.poll.counts.reduce((x, y) => x + y, 0) === 1);
ok(await u.locator('.voicechip:has-text("العصف الذهني")').count() === 1, 'عدّاد المرحلة ظاهر للمشارك');
await new Promise((r) => setTimeout(r, 600)); await a.screenshot({ path: out + 'hk_day.png' });
// تحكيم
await a.click('.hk-tabs button:nth-child(3)'); await a.locator('.hk-range input').first().fill('8'); await a.click('text=حفظ التقييم >> nth=0');
await a.waitForFunction(() => window.__store.getState().hack.results?.[0]?.score > 0); await a.click('text=إعلان النتائج');
await u.waitForFunction(() => !!window.__store.getState().hack.results); ok(true, 'النتائج وصلت للمشارك بعد إعلانها');
await a.screenshot({ path: out + 'hk_judge.png' });
// شات الفريق
await u.click('button[title="الدردشة"]'); await u.selectOption('.dmsel', '#team'); await u.fill('.chatp .row input', 'رسالة للفريق'); await u.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 500));
ok((await st(u)).chat === 1 && (await st(a)).chat === 0, 'شات الفريق لا يصل لمن خارجه');
// تقرير
const csv = await a.evaluate(async () => (await fetch('/api/hack/export?kind=teams&k=' + encodeURIComponent(window.__store.getState().token))).text()); ok(csv.includes('سعد'), 'تقرير الفرق يحوي العضو');
// نظرة على حيّ الفرق مع فرق أكثر
await a.click('.hk-tabs button:nth-child(4)'); for (let i = 0; i < 10; i++) await a.click('.hk-card .stepper button[aria-label="+"] >> nth=0'); await a.click('text=إنشاء الفرق وتوزيع المشاركين'); await a.waitForFunction(() => window.__store.getState().hack.teams.length === 12);
await a.click('button[title="الهاكاثون"]');
await a.evaluate(() => { window.__tp(-50, 64); Object.assign(window.__cam, { yaw: 0, pitch: 0.5, dist: 20 }); }); await new Promise((r) => setTimeout(r, 2500)); await a.screenshot({ path: out + 'hk_quarter.png' });
await a.evaluate(() => { window.__tp(-51, 43); Object.assign(window.__cam, { yaw: 0.8, pitch: 0.12, dist: 6 }); }); await new Promise((r) => setTimeout(r, 2000)); await a.screenshot({ path: out + 'hk_eye.png' });
await browser.close(); console.log(fails ? fails + ' فشل' : 'كل الاختبارات نجحت'); process.exit(fails ? 1 : 0);
