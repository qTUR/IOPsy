// لقطات تحقق: الخيمة الموسّعة من الأمام والداخل، ونظرة علوية على الجلسات
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/', URL = process.env.URL, PW = process.env.PW;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } }); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(URL, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 });
await page.click('.tabs button:nth-child(2)'); await page.fill('input:not([type=password])', 'المدير'); await page.fill('input[type=password]', PW); await page.click('.go'); await page.waitForSelector('.roombar');
const shot = async (n, x, z, yaw, pitch, dist) => { await page.evaluate(([x, z, yaw, pitch, dist]) => { window.__tp(x, z); Object.assign(window.__cam, { yaw, pitch, dist }); }, [x, z, yaw, pitch, dist]); await new Promise((r) => setTimeout(r, 1800)); await page.screenshot({ path: out + n + '.png' }); };
await shot('wide_front', 0, 2, 0, 0.22, 14);
await shot('wide_in', 0, -11.5, 0, 0.12, 5);
await shot('wide_inL', 7, -12.5, -1.2, 0.12, 4);
await shot('wide_top', 0, 2, 0, 1.45, 60);
for (const [n, x, z] of [['z3', -22, -2], ['z4', 15, -6], ['z5', -12, 20], ['z6', 12, 20.5], ['g2', 28, -22]]) await shot('wide_' + n, x, z + 4.5, 0, 0.45, 8);
console.log('zones', await page.evaluate(() => window.__store.getState().voice.zones.length));
await browser.close();
