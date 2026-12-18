// Browser smoke test of the Plan screen (task 4.9) against live servers.
// Seeds a student through the API, then checks the week/day views, "Why here?", protected time,
// the stale -> update flow and the overcommitted verdict. Usage: node scripts/smoke-plan.mjs <screenshotDir>
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, timezoneId: tz });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const results = [];
const check = (name, ok) => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };
const seen = (loc, timeout = 8000) => loc.first().waitFor({ timeout }).then(() => true, () => false);
const iso = (days) => new Date(Date.now() + days * 864e5).toLocaleDateString('en-CA', { timeZone: tz });

// Seed through the API
const api = async (method, path, token, body) => {
  const r = await page.request.fetch(`${base}${path}`, {
    method, data: body, headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!r.ok()) throw new Error(`${method} ${path} -> ${r.status()} ${await r.text()}`);
  return r.status() === 204 ? null : r.json();
};
const { token } = await api('POST', '/api/auth/register', null, { email: `plan-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Amira' });
await api('PATCH', '/api/profile', token, {
  weeklyHours: 12, studyDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'], restDays: ['SUNDAY'],
  maxMinutesPerDay: 180, noStudyAfter: '21:00', preferredTime: 'MORNING', sessionLengthMin: 50, timezone: tz,
  consentData: true, onboardingCompleted: true,
});
await api('POST', '/api/tasks', token, { title: 'Statistics problem set 5', type: 'PROBLEM_SET', dueDate: iso(4), estimateMin: 240, importance: 4 });
await api('POST', '/api/tasks', token, { title: 'Biology chapter 7', type: 'READING', dueDate: null, estimateMin: 120, importance: 3 });
await api('POST', '/api/tasks', token, { title: 'Essay outline', type: 'WRITING', dueDate: iso(6), estimateMin: 90, importance: 3 });
await context.addInitScript((t) => localStorage.setItem('studyfy.token', t), token);

// First visit: the first plan is made automatically
await page.goto(`${base}/plan`);
check('first plan generated automatically with a verdict', await seen(page.getByText('This week fits')));
// Since the UI/UX pass (2026-12-17) every study day states its load in words and only a day near its limit keeps the
// meter (the meters are checked against their limits below, once the week is full).
const columns = page.locator('section[aria-label]').filter({ hasText: /\d+ (h|min)( \d+ min)? planned/ });
check(`week shows study days with their planned load (${await columns.count()})`, (await columns.count()) >= 5);
check('the usual daily limit stated once', (await page.getByText(/^Daily limit \d/).count()) === 1);
check('rest day shown as protected', await seen(page.getByText('Rest day — protected')));
check('protected evening shown', await seen(page.getByText('Free after 21:00')));
check('profile-shaped panel present', await seen(page.getByRole('heading', { name: 'How your profile shaped this plan' })));
await page.screenshot({ path: `${out}/plan-week-desktop.png`, fullPage: true });

// Why here?
await page.getByRole('button', { name: /Statistics problem set 5.*Why here\?/ }).first().click();
const why = page.getByRole('dialog', { name: 'Why here?' });
const reasons = await why.locator('li').allInnerTexts();
check(`"Why here?" lists reasons (${reasons.length}): ${reasons[0] ?? ''}`, reasons.length >= 1 && reasons.every((r) => r.trim().length > 0));
await page.screenshot({ path: `${out}/plan-why.png` });
await page.keyboard.press('Escape');

// Day view
await page.getByRole('tab', { name: 'Day' }).click();
const firstStudyDay = page.getByRole('group', { name: 'Choose a day' }).getByRole('button');
check('day chooser lists 7 days', (await firstStudyDay.count()) === 7);
const dayWithWork = page.getByRole('tabpanel').getByRole('button', { name: 'Why here?' });
for (let i = 0; i < 7 && (await dayWithWork.count()) === 0; i++) await firstStudyDay.nth(i).click();
check('day view shows timed blocks with reasons', (await dayWithWork.count()) > 0);
await page.screenshot({ path: `${out}/plan-day-desktop.png`, fullPage: true });

// Mobile week
await page.getByRole('tab', { name: 'Week' }).click();
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: `${out}/plan-week-mobile.png`, fullPage: true });
await page.setViewportSize({ width: 1360, height: 900 });

// A new, impossible deadline: the plan goes stale, nothing moves until the student updates
await api('POST', '/api/tasks', token, { title: 'Exam prep: statistics', type: 'EXAM_PREP', dueDate: iso(1), estimateMin: 900, importance: 5 });
await page.reload();
check('stale banner offers an update', await seen(page.getByRole('button', { name: 'See the update' })));
await page.getByRole('button', { name: 'See the update' }).click();
const replan = page.getByRole('dialog');
check('replan preview lists what changed', await seen(replan.getByText('What changed')));
await page.screenshot({ path: `${out}/plan-replan-preview.png` });
await replan.getByRole('button', { name: 'Use the updated plan' }).click();
await replan.waitFor({ state: 'hidden' });
check('overcommitted verdict shown', await seen(page.getByText('More work than time this week')));
check('options offered', await seen(page.getByText('Ways to make room')));
check('overflow listed as not planned, not crammed', await seen(page.getByRole('heading', { name: 'Not planned this week' })));
const meters = await page.getByRole('meter').evaluateAll((els) => els.map((e) => [Number(e.getAttribute('aria-valuenow')), Number(e.getAttribute('aria-valuemax'))]));
check(`no day over its capacity (${meters.length} meters)`, meters.length > 0 && meters.every(([now, max]) => now <= max));
await page.screenshot({ path: `${out}/plan-overcommitted.png`, fullPage: true });

// The goal behind each block (C2, task 9.4), on the demo week: the day view names it under the block title, outside
// the "Why here?" button, and the dialog names it above the reasons. The demo's Chemistry lab report has no goal.
const demoUser = await api('POST', '/api/auth/register', null, { email: `plan-demo-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Demo' });
await api('PATCH', '/api/profile', demoUser.token, { timezone: tz, consentData: true, onboardingCompleted: true });
await api('POST', '/api/demo/seed', demoUser.token);
const demoContext = await browser.newContext({ viewport: { width: 1360, height: 900 }, timezoneId: tz });
await demoContext.addInitScript((t) => localStorage.setItem('studyfy.token', t), demoUser.token);
const demoPage = await demoContext.newPage();
demoPage.on('pageerror', (e) => errors.push(e.message));
demoPage.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await demoPage.goto(`${base}/plan`);
await demoPage.getByRole('tab', { name: 'Day' }).click();
const demoDays = demoPage.getByRole('group', { name: 'Choose a day' }).getByRole('button');
const rowFor = (title) => demoPage.getByRole('tabpanel').getByRole('listitem').filter({ hasText: title });
for (let i = 0; i < 7 && (await rowFor('Statistics problem set 5').count()) === 0; i++) await demoDays.nth(i).click();
check('a demo block names its goal', await seen(rowFor('Statistics problem set 5').getByText('For: Pass Statistics 201 with a B+')));
await rowFor('Statistics problem set 5').first().getByRole('button', { name: 'Why here?' }).click();
check('"Why here?" names the goal', await seen(demoPage.getByRole('dialog', { name: 'Why here?' }).getByText('For your goal: Pass Statistics 201 with a B+')));
await demoPage.keyboard.press('Escape');
for (let i = 0; i < 7 && (await rowFor('Chemistry lab report').count()) === 0; i++) await demoDays.nth(i).click();
const chemistryRow = rowFor('Chemistry lab report');
check('"Chemistry lab report" (no goal) has no goal line', (await chemistryRow.count()) >= 1 && (await chemistryRow.first().getByText(/^For: /).count()) === 0);
await demoPage.screenshot({ path: `${out}/plan-day-goals.png`, fullPage: true });
await demoContext.close();

console.log('unexpected console/page errors:', errors.length ? errors : 'none');
const failed = results.filter(([, ok]) => !ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
