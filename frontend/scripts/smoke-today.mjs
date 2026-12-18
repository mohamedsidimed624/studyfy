// Browser smoke test of the Phase 5 loop against live servers: demo seed -> Today (check-in, steps, first step,
// log) -> low-energy check-in -> replan preview (lighter day) -> accept -> next morning -> "too big" miss ->
// shorter blocks -> keep / accept -> "enough for today". Usage: node scripts/smoke-today.mjs <screenshotDir>
import { chromium } from '@playwright/test';
import { startOnStudyDay } from './demo-day.mjs';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: tz });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const results = [];
const check = (name, ok) => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };
const seen = (loc, timeout = 8000) => loc.first().waitFor({ timeout }).then(() => true, () => false);
const api = async (method, path, token, body) => {
  const r = await page.request.fetch(`${base}${path}`, { method, data: body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!r.ok()) throw new Error(`${method} ${path} -> ${r.status()} ${await r.text()}`);
  return r.status() === 204 ? null : r.json();
};

// A fresh account with only a time zone; the demo week is loaded from the Today screen.
const { token } = await api('POST', '/api/auth/register', null, { email: `today-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Demo' });
await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
await context.addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
await page.goto(`${base}/`);
check('empty Today offers a plan and the demo week', await seen(page.getByRole('button', { name: 'Try it with a demo week' })));
await page.getByRole('button', { name: 'Try it with a demo week' }).click();
check('demo bar says the data is made up', await seen(page.getByRole('region', { name: 'Demo controls' }).getByText('made-up data')));

// Start on a study day with steps, and one whose next morning (pressed below) is a study day too: late in the day the
// demo moves to the next morning, and past the rest day (scripts/demo-day.mjs).
if ((await startOnStudyDay(page.request, base, token, { days: 2, lateHour: 15 })).mornings > 0) await page.reload();
check('check-in card shown', await seen(page.getByRole('heading', { name: "How's today looking?" })));
const steps = page.getByRole('list').filter({ has: page.getByRole('button', { name: /^Log / }) });
check('today lists steps with a Log button', await seen(steps.getByRole('button', { name: /^Log / })));
const logButtons = await page.getByRole('button', { name: /^Log / }).count();
check(`at most 5 steps shown (${logButtons})`, logButtons >= 1 && logButtons <= 5);
// Since the UI/UX pass (2026-12-17) a step that isn't the current one folds its goal, first step and cue behind
// "Details" (named "Details: ‹title›"): open them all, then look for the suggested first step.
for (const details of await page.getByRole('button', { name: /^Details: / }).all()) await details.click();
check('a suggested 10-minute first step on a hard task', await seen(page.getByText('First step (10 min):')));
check('protected evening shown', await seen(page.getByText('From 21:00 — protected')));
// The goal behind each step (C2, task 9.4): a "For: ‹goal›" line outside the title and the buttons. The demo's
// Chemistry lab report has no goal, so its step has no such line.
check('a demo step names its goal', await seen(steps.getByText('For: Pass Statistics 201 with a B+')));
const chemistry = steps.getByRole('listitem').filter({ hasText: 'Chemistry lab report' });
check('"Chemistry lab report" (no goal) has no goal line', (await chemistry.count()) >= 1 && (await chemistry.first().getByText(/^For: /).count()) === 0);
await page.screenshot({ path: `${out}/today-desktop.png`, fullPage: true });

// Low-energy check-in -> a lighter day, previewed and accepted
await page.getByRole('group', { name: 'Time for study today' }).getByText('1 h', { exact: true }).click();
await page.getByRole('group', { name: 'Energy' }).getByText('Low', { exact: true }).click();
await page.getByRole('group', { name: 'Focus' }).getByText('OK', { exact: true }).click();
await page.getByRole('button', { name: 'Save check-in' }).click();
check('check-in saved and summarised', await seen(page.getByText("Today's check-in:")));
check('update offered after the check-in', await seen(page.getByRole('button', { name: 'See the update' })));
await page.getByRole('button', { name: 'See the update' }).click();
const dialog = page.getByRole('dialog');
check('preview explains the trigger', await seen(dialog.getByText('You said today is a lower-energy day.')));
check('preview shows a lighter day', await seen(dialog.getByRole('heading', { name: 'Lighter day' })));
await page.screenshot({ path: `${out}/replan-lighter-day.png` });
await dialog.getByRole('button', { name: 'Use the updated plan' }).click();
await dialog.waitFor({ state: 'hidden' });
const plan = await api('GET', '/api/plan', token);
check(`accepted: plan version ${plan.plan.version}, not stale`, plan.plan.version >= 2 && plan.stale === false);
const todayMin = plan.plan.blocks.filter((b) => b.date === plan.plan.days[0].date && b.kind !== 'BREAK').reduce((a, b) => a + b.minutes, 0);
check(`today now fits the hour available (${todayMin} min)`, todayMin <= 60);

// Next morning: a block didn't happen because it felt too big
await page.getByRole('button', { name: 'Next morning' }).click();
check('new day offers an update', await seen(page.getByRole('button', { name: 'See the update' })));
await page.getByRole('button', { name: 'See the update' }).click();
await seen(dialog.getByText('A new day has started.'));
await dialog.getByRole('button', { name: 'Use the updated plan' }).click();
await dialog.waitFor({ state: 'hidden' });
await page.getByRole('button', { name: /^Log / }).first().click();
const log = page.getByRole('dialog', { name: 'How did it go?' });
await log.getByText("Didn't happen", { exact: true }).click();
check('reasons are optional and neutral', await seen(log.getByText('What got in the way?')));
await log.getByText('It felt too big', { exact: true }).click();
await page.screenshot({ path: `${out}/log-dialog.png` });
await log.getByRole('button', { name: 'Save' }).click();
await log.waitFor({ state: 'hidden' });
check('logged block shows its outcome', await seen(page.getByText(/Didn't happen · it felt too big/)));
await page.getByRole('button', { name: 'See the update' }).click();
check('preview: shorter blocks after "too big"', await seen(dialog.getByRole('heading', { name: 'Shorter blocks' })));
check('no guilt words in the preview', !(await dialog.innerText()).match(/missed|failed|behind|lazy/i));
await page.screenshot({ path: `${out}/replan-shorter-blocks.png` });
await dialog.getByRole('button', { name: 'Keep my current plan' }).click();
await dialog.waitFor({ state: 'hidden' });
const kept = await api('GET', '/api/plan', token);
check('keeping the plan is respected (not stale, same version)', kept.stale === false);

// Log every step as done -> "You've done enough for today"
for (let i = 0; i < 6; i++) {
  const next = page.getByRole('button', { name: /^Log / });
  if ((await next.count()) === 0) break;
  await next.first().click();
  await log.getByText('Done', { exact: true }).click();
  await log.getByRole('button', { name: 'Save' }).click();
  await log.waitFor({ state: 'hidden' });
}
const today = await api('GET', '/api/today', token);
check(`progress counted (${today.doneMin} of ${today.plannedMin} min)`, today.doneMin > 0);
if (today.enough) check('"enough for today" shown', await seen(page.getByText("You've done enough for today")));
await page.screenshot({ path: `${out}/today-after-logging.png`, fullPage: true });

// Mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: `${out}/today-mobile.png`, fullPage: true });

console.log('unexpected console/page errors:', errors.length ? errors : 'none');
const failed = results.filter(([, ok]) => !ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
