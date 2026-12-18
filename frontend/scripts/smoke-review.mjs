// Browser smoke test of the weekly review (6.2–6.5) against live servers: demo week -> Review (numbers, one
// suggestion, two charts with hover and table views, estimates) -> keep; a second demo account accepts and checks
// the plan update before it applies; a new account sees the empty state; mobile layout.
// Usage: node scripts/smoke-review.mjs <screenshotDir>
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const browser = await chromium.launch();
const results = [];
const errors = [];
const check = (name, ok) => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };
const seen = (loc, timeout = 8000) => loc.first().waitFor({ timeout }).then(() => true, () => false);

async function account(page, { demo }) {
  const api = async (method, path, token, body) => {
    const r = await page.request.fetch(`${base}${path}`, { method, data: body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!r.ok()) throw new Error(`${method} ${path} -> ${r.status()} ${await r.text()}`);
    return r.status() === 204 ? null : r.json();
  };
  const { token } = await api('POST', '/api/auth/register', null, { email: `review-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`, password: 'correct-horse-1', displayName: 'Review' });
  await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  if (demo) await api('POST', '/api/demo/seed', token);
  await page.context().addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
  return { token, api: (m, p, b) => api(m, p, token, b) };
}

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, timezoneId: tz });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return page;
}

// 1. The demo week, desktop
const page = await newPage({ width: 1280, height: 900 });
const a = await account(page, { demo: true });
await page.goto(`${base}/review`);
check('review heading', await seen(page.getByRole('heading', { name: 'Your last 7 days' })));
check('Review is in the main navigation', await seen(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Review' })));
const numbers = page.getByRole('region', { name: 'This week in numbers' });
check('logged vs planned (6 h 30 min of 8 h 40 min)', await seen(numbers.getByText('6 h 30 min')) && await seen(numbers.getByText('of 8 h 40 min planned')));
check('not-logged time counted as unknown', await seen(numbers.getByText('1 block · counted as unknown')));
check('rest day kept free: 1 of 1', await seen(numbers.getByText('1 of 1')));
check('daily limit kept every day', await seen(numbers.getByText('Kept every day')));
check('one suggestion: 35-minute blocks', await seen(page.getByRole('heading', { name: 'Try 35-minute study blocks?' })));
check('suggestion explains its evidence', await seen(page.getByText(/4 of 11 logged blocks were only partly done or felt too big/)));
check('planned/logged chart with a legend', await seen(page.getByRole('heading', { name: 'Planned and logged time, day by day' })) && await seen(page.getByRole('list', { name: 'Legend' })));
const dayRows = page.getByRole('listitem').filter({ has: page.locator('div.relative.h-5') });
check(`six study days drawn (${await dayRows.count()})`, (await dayRows.count()) === 6);
check('Sunday marked as rest day kept free', await seen(page.getByText('Rest day · kept free')));
await dayRows.nth(1).hover();
check('hover shows the day breakdown', await seen(page.getByText('1 done · 1 partly done', { exact: true })));
check('morning meter: 7 of 7 logged blocks done', (await page.getByRole('meter', { name: 'Morning: 7 of 7 logged blocks done' }).count()) === 1);
check('evening breakdown keeps not-logged separate', await seen(page.getByText("2 partly done · 1 didn't happen · 1 not logged")));
// The ratio in words since the UI/UX pass (2026-12-17): 1.15× is "about 15% longer than your estimate".
check('estimates: reading planned about 15% longer', await seen(page.getByText(/Studyfy now plans\s+reading about 15% longer than your estimate\./)) && await seen(page.getByText('about 15% longer than your estimate', { exact: true })));
await page.screenshot({ path: `${out}/review-desktop.png`, fullPage: true });

await page.getByRole('group', { name: 'Show planned and logged time as' }).getByRole('button', { name: 'Table' }).click();
const table = page.getByRole('table').filter({ hasText: 'Not logged' });
check('table view has 7 days', (await table.locator('tbody tr').count()) === 7);
await page.screenshot({ path: `${out}/review-table.png`, fullPage: true });
await page.getByRole('group', { name: 'Show planned and logged time as' }).getByRole('button', { name: 'Chart' }).click();

// keyboard: a day row can be focused and shows the same breakdown
await dayRows.first().focus();
check('focus shows the breakdown too', await seen(page.getByText('2 done', { exact: true })));

await page.getByRole('button', { name: 'Keep 50 minutes' }).click();
check('keeping says nothing changed', await seen(page.getByText('You kept 50-minute blocks.')));
const kept = await a.api('GET', '/api/profile');
check('profile unchanged after keeping', kept.sessionLengthMin === 50);
const plan = await a.api('GET', '/api/plan');
check('plan not out of date after keeping', plan.stale === false);

// 2. A second demo student accepts and checks the update before it applies
const page2 = await newPage({ width: 390, height: 860 });
const b = await account(page2, { demo: true });
await page2.goto(`${base}/review`);
check('mobile: suggestion visible', await seen(page2.getByRole('heading', { name: 'Try 35-minute study blocks?' })));
await page2.screenshot({ path: `${out}/review-mobile.png`, fullPage: true });
const before = (await b.api('GET', '/api/plan')).plan.version;
await page2.getByRole('button', { name: 'Use 35-minute blocks' }).click();
check('accepting confirms the choice', await seen(page2.getByText('You chose 35-minute blocks.')));
check('profile now 35 minutes', (await b.api('GET', '/api/profile')).sessionLengthMin === 35);
const after = await b.api('GET', '/api/plan');
check('plan unchanged until the update is accepted', after.plan.version === before && after.stale === true);
await page2.getByRole('button', { name: 'See the update' }).click();
const dialog = page2.getByRole('dialog');
check('update preview opens from the review', await seen(dialog.getByRole('button', { name: 'Use the updated plan' })));
await page2.screenshot({ path: `${out}/review-accept-preview.png` });
await dialog.getByRole('button', { name: 'Use the updated plan' }).click();
await dialog.waitFor({ state: 'hidden' });
const applied = await b.api('GET', '/api/plan');
const longest = Math.max(...applied.plan.blocks.filter((x) => x.kind !== 'BREAK').map((x) => x.minutes));
check(`applied: version ${applied.plan.version}, blocks at most 35 min (${longest})`, applied.plan.version === before + 1 && longest <= 35 && !applied.stale);

// 3. A new student with nothing logged
const page3 = await newPage({ width: 1280, height: 900 });
await account(page3, { demo: false });
await page3.goto(`${base}/review`);
check('empty state for a new student', await seen(page3.getByText('Nothing to review yet')));

check(`no console or page errors (${errors.length})`, errors.length === 0);
if (errors.length) console.log(errors.join('\n'));
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
