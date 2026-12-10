// اختبار الأعداد الكبيرة في المتصفح: خادم مؤقت + روبوتات تتحرك + صفحة Chrome حقيقية تقيس الإطارات
// node tools/crowd.mjs  → يقيس عند 50 و100 و179 روبوتًا
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import { chromium } from 'playwright-core';
const PORT = 3997, PW = 'crowd-pass-12345', out = 'C:/Users/it2rk/IOPsy/work/';
const srv = spawn('node', ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), ADMIN_PASSWORD: PW, NO_LIVEKIT: '1', MAX_PLAYERS: '200' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 });
await page.click('.tabs button:nth-child(2)'); await page.fill('input:not([type=password])', 'المدير'); await page.fill('input[type=password]', PW); await page.click('.go');
await page.waitForSelector('.roombar'); const code = (await page.textContent('.rb-code b')).trim();
const bots = [];
const add = (n) => Promise.all(Array.from({ length: n }, (_, k) => new Promise((res) => {
  const i = bots.length + k, ws = new WebSocket(`ws://localhost:${PORT}/ws`), b = { ws, a: Math.random() * 6.28, x: Math.random() * 170 - 85, z: Math.random() * 150 - 70 };
  ws.on('open', () => ws.send(JSON.stringify({ t: 'join', code, name: 'ضيف ' + i, look: { g: i % 2 ? 'f' : 'm', c: i % 4 > 1 ? 1 : 0 } })));
  ws.on('message', (d) => { if (JSON.parse(d).t === 'welcome') res(b); });
}))).then((l) => bots.push(...l));
setInterval(() => { for (const b of bots) { b.a += 0.05; b.x += Math.cos(b.a) * 0.25; b.z += Math.sin(b.a) * 0.25; b.ws.send(JSON.stringify({ t: 'm', x: b.x, z: b.z, ry: b.a, mv: 1, sit: 0 })); } }, 100);
const fps = () => page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 5000 ? requestAnimationFrame(f) : r(Math.round(n / 5)); }; requestAnimationFrame(f); }));
for (const target of [50, 100, 179]) {
  await add(target - bots.length); await new Promise((r) => setTimeout(r, 6000));
  const count = await page.evaluate(() => Object.keys(window.__store.getState().players).length);
  console.log(`${count} في الغرفة → ${await fps()} إطار/ث (جودة ${await page.evaluate(() => window.__store.getState().settings.gfx)})`);
  await page.evaluate(() => { window.__tp(0, 23); window.__cam.yaw = 0; window.__cam.pitch = 0.3; window.__cam.dist = 11; }); await new Promise((r) => setTimeout(r, 1500));
  await page.screenshot({ path: out + `crowd_${target}.png` });
}
await browser.close(); srv.kill(); process.exit(0);
