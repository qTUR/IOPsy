// لقطات تحقق: الخيمة الموسّعة من الأمام والداخل، ونظرة علوية على الجلسات
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/', URL = process.env.URL, PW = process.env.PW;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } }); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(URL, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 });
await page.click('.tabs button:nth-child(2)'); await page.fill('input:not([type=password])', 'المدير'); await page.fill('input[type=password]', PW); await page.click('.go'); await page.waitForSelector('.roombar');
const shot = async (n, x, z, yaw, pitch, dist) => { await page.evaluate(([x, z, yaw, pitch, dist]) => { window.__tp(x, z); Object.assign(window.__cam, { yaw, pitch, dist }); }, [x, z, yaw, pitch, dist]); await new Promise((r) => setTimeout(r, 1800)); await page.screenshot({ path: out + n + '.png' }); };
await shot('big_top', 0, 0, 0, 1.5, 150);
await shot('big_oasis', 64, 12, 0, 0.3, 12);
await shot('big_samar', -62, 16, 0, 0.3, 13);
await shot('big_stage', 46, 38, Math.PI, 0.25, 9);
await shot('big_stage2', 46, 48.5, 0, 0.35, 9);
await shot('big_village', 0, -56, 0, 0.2, 13);
await shot('big_edge', 0, 80, 0, 0.3, 14);
await shot('big_g3', -60, 25, 0, 0.45, 9);
await shot('big_d9', -72, -2, 0, 0.45, 8);
console.log('zones', await page.evaluate(() => window.__store.getState().voice.zones.length));
await browser.close();
