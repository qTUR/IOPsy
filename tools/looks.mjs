// لقطات للشكلين الجديدين: شاشة الدخول ثم داخل المخيم (وقوف + جلوس)
import { chromium } from 'playwright-core';
const out = 'C:/Users/it2rk/IOPsy/work/', URL = process.env.URL || 'http://localhost:5180/', PW = process.env.PW || 'iopsy-test-1234';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const g of ['m', 'f']) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForFunction(() => document.querySelector('.loader.gone'), null, { timeout: 120000 });
  if (g === 'f') await page.click('.card-body > .seg:not(.tabs) button:nth-child(2)');
  await page.click('.looks button:nth-child(2)'); await page.waitForTimeout(3000); await page.screenshot({ path: out + `look2_join_${g}.png` });
  await page.click('.tabs button:nth-child(2)'); await page.fill('input:not([type=password])', 'تجربة'); await page.fill('input[type=password]', PW); await page.click('.go'); await page.waitForSelector('.roombar');
  await page.evaluate(() => { window.__cam.yaw = Math.PI; window.__cam.pitch = 0.25; window.__cam.dist = 4; }); await page.waitForTimeout(2500); await page.screenshot({ path: out + `look2_idle_${g}.png` });
  await page.keyboard.press('c'); await page.waitForTimeout(1500); await page.screenshot({ path: out + `look2_sit_${g}.png` });
  await page.close();
}
await browser.close();
