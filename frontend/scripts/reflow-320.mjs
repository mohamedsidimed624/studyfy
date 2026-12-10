// WCAG 1.4.10 reflow check: every main screen at 320 CSS px wide (= 1280 px at 400 % zoom) without sideways scroll.
// Reports the widest element that sticks out, if any.
// Usage: node scripts/reflow-320.mjs [pages|dialogs]  (no argument: both; one part at a time keeps memory low)
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 320, height: 720 }, timezoneId: tz });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const results = [];
const part = process.argv[2];

const r = await page.request.post(`${base}/api/auth/register`, {
  data: { email: `reflow-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Sam' },
});
const { token } = await r.json();
const auth = { Authorization: `Bearer ${token}` };
await page.request.fetch(`${base}/api/profile`, { method: 'PATCH', headers: auth, data: { timezone: tz, consentData: true, onboardingCompleted: true } });
await page.request.post(`${base}/api/demo/seed`, { headers: auth });
// The demo clock follows the real one: late in the day, today has no blocks to open "Why here?" or the log dialog
// on, so start from the next simulated morning.
const demo = await (await page.request.get(`${base}/api/demo`, { headers: auth })).json();
if (Number(demo.now.slice(11, 13)) >= 15) {
  await page.request.post(`${base}/api/demo/clock`, { headers: auth, data: { advance: 'NEXT_MORNING' } });
  const preview = await (await page.request.post(`${base}/api/adapt/preview`, { headers: auth })).json();
  if (preview.proposalId) await page.request.post(`${base}/api/adapt/${preview.proposalId}/apply`, { headers: auth });
}

async function measure(name) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(300);
  const res = await page.evaluate(() => {
    const over = document.documentElement.scrollWidth - window.innerWidth;
    let worst = null;
    if (over > 0) {
      for (const el of document.querySelectorAll('body *')) {
        const right = el.getBoundingClientRect().right;
        if (right > window.innerWidth + 1 && (!worst || right > worst.right)) {
          worst = { right: Math.round(right), tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), text: (el.textContent ?? '').trim().slice(0, 40) };
        }
      }
    }
    return { over, worst };
  });
  const ok = res.over <= 0;
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  320px · ${name}${ok ? '' : ` — ${res.over}px too wide; widest: ${JSON.stringify(res.worst)}`}`);
}

if (part !== 'dialogs') {
for (const [path, name] of [['/login', 'sign in'], ['/register', 'create account']]) {
  await page.goto(`${base}${path}`);
  await measure(name);
}
}
await context.addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
if (part !== 'dialogs') for (const [path, name] of [['/', 'today'], ['/plan', 'plan, week'], ['/review', 'review'], ['/matters', 'what matters'], ['/profile', 'profile']]) {
  await page.goto(`${base}${path}`);
  await page.getByRole('main').waitFor();
  await measure(name);
}
if (part !== 'dialogs') {
  // study session (6.6): setup, focus, break
  await page.goto(`${base}/`);
  await page.getByRole('button', { name: /^Start a session: / }).first().click();
  await page.getByRole('group', { name: 'Focus for' }).waitFor();
  await measure('session setup');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await measure('session focus');
  await page.getByRole('button', { name: 'Stop here and take the break' }).click();
  await page.getByRole('timer', { name: 'Break time left' }).waitFor();
  await measure('session break');
}
if (part !== 'pages') {
await page.goto(`${base}/plan`);
await page.getByRole('tab', { name: 'Day' }).click();
await measure('plan, day');
await page.getByRole('button', { name: /Why here\?/ }).first().click();
await page.getByRole('dialog').waitFor();
await measure('plan, why here dialog');
await page.keyboard.press('Escape');
await page.goto(`${base}/`);
await page.getByRole('button', { name: /^Log / }).first().click();
await page.getByRole('dialog').waitFor();
await measure('today, log dialog');
}

await browser.close();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
