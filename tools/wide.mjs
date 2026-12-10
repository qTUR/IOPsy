// لقطات تحقق: الخيمة الموسّعة من الأمام والداخل، ونظرة علوية على الجلسات
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/', URL = process.env.URL, PW = process.env.PW;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } }); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(URL, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 });
await page.click('.tabs button:nth-child(2)'); await page.fill('input:not([type=password])', 'المدير'); await page.fill('input[type=password]', PW); await page.click('.go'); await page.waitForSelector('.roombar');
const shot = async (n, x, z, yaw, pitch, dist) => { await page.evaluate(([x, z, yaw, pitch, dist]) => { window.__tp(x, z); Object.assign(window.__cam, { yaw, pitch, dist }); }, [x, z, yaw, pitch, dist]); await new Promise((r) => setTimeout(r, 1800)); await page.screenshot({ path: out + n + '.png' }); };
await shot('h_tent', 2, -12, -1.1, 0.12, 5);
await shot('h_tent2', 0, -9, 0, 0.15, 7);
await shot('h_south', 0, 86, 0, 0.3, 14);
await shot('h_sw', -58, 58, 0.78, 0.25, 14);
await shot('h_caravan', 84, -8, -1.57, 0.25, 12);
await shot('h_center', 0, 20, 0, 0.35, 22);
console.log('zones', await page.evaluate(() => window.__store.getState().voice.zones.length));
await browser.close();
