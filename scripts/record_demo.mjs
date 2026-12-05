// Records docs/demo.mp4 source video against a running app (API on 5001, UI on 5174).
// Usage: npx -y playwright@latest install chromium && node scripts/record_demo.mjs [baseUrl] [outDir]
// Then convert the .webm with ffmpeg (see README > Demo).
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://localhost:5174';
const out = process.argv[3] || './video';
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: 1280, height: 800 } } });
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(base, { waitUntil: 'networkidle' });
await wait(4500);
await page.getByRole('button', { name: 'Estimate a fare' }).click();
await wait(2500);
await page.selectOption('#route', 'Delhi->Cochin'); await wait(1500);
await page.selectOption('#airline', 'Jet Airways'); await wait(900);
await page.selectOption('#stops', '1'); await wait(900);
await page.fill('#date', '2019-06-01'); await wait(900);
await page.selectOption('#dep', '18'); await wait(900);
await page.getByRole('button', { name: 'Estimate fare' }).click();
await page.getByTestId('fare').waitFor();
console.log('fare1', await page.getByTestId('fare').textContent());
await wait(4000);
await page.selectOption('#airline', 'IndiGo'); await wait(700);
await page.selectOption('#stops', '0'); await wait(700);
await page.getByRole('button', { name: 'Estimate fare' }).click();
await page.getByTestId('fare').waitFor();
console.log('fare2', await page.getByTestId('fare').textContent());
await wait(3500);
await page.selectOption('#route', 'Banglore->Delhi'); await wait(800);
await page.fill('#date', '2019-09-15'); await wait(600);
await page.getByRole('button', { name: 'Estimate fare' }).click();
await wait(3000);
await page.getByRole('button', { name: 'Model card' }).click();
await wait(5000);
await page.keyboard.press('Escape');
await wait(1500);
await 
const vpath = await page.video().path();
await ctx.close(); await browser.close();
console.log(vpath);
