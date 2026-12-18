// Browser smoke test of "What Studyfy has noticed" on the profile (6.4) against live servers: the demo week shows
// what the student said next to what their logs show, with source tags and estimates; editing a setting updates the
// comparison in place; a new account sees the empty state; the mobile layout has no sideways scroll.
// Usage: node scripts/smoke-profile.mjs <screenshotDir>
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
  const { token } = await api('POST', '/api/auth/register', null, { email: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`, password: 'correct-horse-1', displayName: 'Profile' });
  await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  if (demo) await api('POST', '/api/demo/seed', token);
  await page.context().addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
  return { token };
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
await account(page, { demo: true });
await page.goto(`${base}/profile`);
const noticed = page.getByRole('region', { name: 'What Studyfy has noticed' });
check('noticed heading', await seen(noticed.getByRole('heading', { name: 'What Studyfy has noticed' })));
check('window stated (last 4 weeks)', await seen(noticed.getByText(/From what you logged over the last 4 weeks/)));
check('never changes a setting on its own; links to the weekly review', await seen(noticed.getByText(/never changes a setting from this on its own/)) && await seen(noticed.getByRole('link', { name: 'weekly review' })));
check('column tags: Self-reported and Observed', await seen(noticed.getByText('Self-reported')) && (await noticed.getByText('Observed', { exact: true }).count()) >= 2);
check('session length: said 50 min', await seen(noticed.getByText('50 min blocks')));
check('session length: logs 39 min from 10 sessions', await seen(noticed.getByText(/About\s*39 min\s*a session, from 10 logged sessions/)));
check('time of day: said mornings', await seen(noticed.getByText('Focus best in the mornings')));
check('time of day: 7 of 7, compared across 2 times', await seen(noticed.getByText(/7 of 7 logged blocks done\. That's the highest share of the 2 times of day/)));
check('weekly: said 14 h', await seen(noticed.getByText('14 h a week')));
check('weekly: 6 h 30 min over 7 days', await seen(noticed.getByText(/About\s*6 h 30 min\s*a week logged, averaged over the 7 days since your first plan/)));
const est = noticed.getByRole('listitem').filter({ hasText: 'Reading' });
check('estimates: reading with observed and system-estimated tags', await seen(est.getByText('System-estimated')) && await seen(est.getByText('Observed')));
// The ratio in words since the UI/UX pass (2026-12-17): 1.15× is "about 15% longer than your estimate".
check('estimates: reading planned about 15% longer', await seen(est.getByText('about 15% longer than your estimate', { exact: true })));
await page.screenshot({ path: `${out}/profile-noticed-desktop.png`, fullPage: true });

// 2. Editing a setting updates the comparison in place (profile update invalidates it)
await page.getByRole('button', { name: 'Edit' }).click();
const dialog = page.getByRole('dialog');
await dialog.getByText('25 min', { exact: true }).click();
await dialog.getByRole('button', { name: 'Save changes' }).click();
await dialog.waitFor({ state: 'hidden' }).catch(() => {});
check('after editing, "You said" shows 25 min', await seen(noticed.getByText('25 min blocks')));
check('observed value unchanged by the edit', await seen(noticed.getByText(/About\s*39 min\s*a session/)));
await page.context().close();

// 3. A new account: empty state, no invented numbers
const fresh = await newPage({ width: 1280, height: 900 });
await account(fresh, { demo: false });
await fresh.goto(`${base}/profile`);
const fn = fresh.getByRole('region', { name: 'What Studyfy has noticed' });
check('new account: "Nothing yet" card', await seen(fn.getByText(/Nothing yet\. After you log a few study sessions/)));
check('new account: no finished tasks yet', await seen(fn.getByText(/No finished tasks with logged time yet/)));
check('new account: no comparison rows', (await fn.getByText('Your logs show').count()) === 0);
await fresh.context().close();

// 4. Mobile 360 px
const mobile = await newPage({ width: 360, height: 800 });
await account(mobile, { demo: true });
await mobile.goto(`${base}/profile`);
const mn = mobile.getByRole('region', { name: 'What Studyfy has noticed' });
check('mobile: inline "You said" / "Your logs show" labels visible', await seen(mn.getByText('You said:').locator('visible=true')) && await seen(mn.getByText('Your logs show:').locator('visible=true')));
check('mobile: no sideways scroll', await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await mn.scrollIntoViewIfNeeded();
await mobile.screenshot({ path: `${out}/profile-noticed-mobile.png`, fullPage: true });
await mobile.context().close();

check(`no page or console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`, errors.length === 0);
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
