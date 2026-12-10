// Screenshot local HTML files or URLs at desktop and mobile widths.
// Usage: node scripts/screenshot.mjs <outDir> <fileOrUrl>... [--mobile] [--full]
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve, basename } from 'node:path';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const mobile = args.includes('--mobile');
const full = args.includes('--full');
const [outDir, ...targets] = args.filter((a) => !a.startsWith('--'));
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const sizes = [{ name: 'desktop', width: 1440, height: 900 }, ...(mobile ? [{ name: 'mobile', width: 390, height: 844 }] : [])];
for (const target of targets) {
  const url = /^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href;
  for (const s of sizes) {
    const page = await browser.newPage({ viewport: { width: s.width, height: s.height } });
    await page.goto(url, { waitUntil: 'networkidle' });
    const file = resolve(outDir, `${basename(target).replace(/\.html$/, '')}-${s.name}.png`);
    await page.screenshot({ path: file, fullPage: full });
    console.log(file);
    await page.close();
  }
}
await browser.close();
