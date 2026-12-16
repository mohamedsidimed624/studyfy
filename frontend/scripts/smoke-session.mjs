// Browser smoke test of the study session (6.6) with Playwright's fake clock: Today "Start" -> choose lengths ->
// focus timer, pause (time stops) -> focus ends -> break prompt -> back to Today shows "Resume" -> break ends ->
// "Log this block" with the minutes pre-filled -> logged on Today. Usage: node scripts/smoke-session.mjs <screenshotDir>
import { chromium } from '@playwright/test';
import { startOnStudyDay } from './demo-day.mjs';
import { chooseFocus } from './session-choices.mjs';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: tz });
const page = await context.newPage();
page.setDefaultTimeout(15000);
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

try {
  // A demo account at a simulated morning, so today has steps: the next morning, or the first study day after it
  // when that is the rest day (scripts/demo-day.mjs)
  const { token } = await api('POST', '/api/auth/register', null, { email: `session-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Sam' });
  await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  await api('POST', '/api/demo/seed', token);
  await startOnStudyDay(page.request, base, token, { min: 1 });
  await context.addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
  await page.clock.install();

  await page.goto(`${base}/`);
  const startBtn = page.getByRole('button', { name: /^Start a session: / }).first();
  check('Today offers a session on each step', await seen(startBtn));
  const title = (await startBtn.getAttribute('aria-label')).replace('Start a session: ', '');
  await startBtn.click();
  check('session page names the block', await seen(page.getByRole('heading', { level: 1, name: title })));
  check('focus length offers the planned length', await seen(page.getByRole('group', { name: 'Focus for' }).getByText(/as planned/)));
  check('break length is the student\'s choice, no "right" length claimed', await seen(page.getByText("There's no single right length")));
  // The 25 min choice by role and name: it reads "25 min (as planned)" when the step is planned at 25 min
  await chooseFocus(page, 25);
  await page.getByRole('group', { name: 'Then a break of' }).getByText('5 min', { exact: true }).click();
  await page.screenshot({ path: `${out}/session-setup.png`, fullPage: true });
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  const timer = page.getByRole('timer', { name: 'Focus time left' });
  check('focus timer starts at 25:00', (await timer.innerText()) === '25:00');
  await page.clock.runFor('10:00');
  check(`ten minutes later 15:00 is left (${await timer.innerText()})`, (await timer.innerText()) === '15:00');
  check('the tab title shows the time left', (await page.title()).startsWith('15:00 focus'));
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.clock.runFor('30:00');
  check('a pause stops the clock', (await timer.innerText()) === '15:00');
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.screenshot({ path: `${out}/session-focus.png`, fullPage: true });
  await page.clock.runFor('15:01');
  check('focus time up -> break prompt', await seen(page.getByRole('heading', { name: 'Time for a 5 min break' })));
  check('the break is announced politely', (await page.getByRole('status').filter({ hasText: 'Time for a 5 min break' }).count()) === 1);
  await page.screenshot({ path: `${out}/session-break.png`, fullPage: true });

  await page.getByRole('link', { name: 'Back to Today' }).click();
  check('Today offers to resume the session', await seen(page.getByRole('button', { name: `Resume a session: ${title}` })));
  await page.getByRole('button', { name: `Resume a session: ${title}` }).click();
  check('resuming keeps the break', await seen(page.getByRole('timer', { name: 'Break time left' })));
  await page.clock.runFor('05:01');
  check('break over', await seen(page.getByRole('heading', { name: "Break's over" })));

  await page.getByRole('button', { name: 'Log this block' }).click();
  const log = page.getByRole('dialog', { name: 'How did it go?' });
  await log.getByText('Partly', { exact: true }).click();
  check('the log is pre-filled with the 25 minutes of focus', (await log.getByLabel('Minutes you did').inputValue()) === '25');
  await log.getByText('Done', { exact: true }).click();
  await log.getByRole('button', { name: 'Save' }).click();
  check('saving returns to Today', await seen(page.getByRole('heading', { level: 1, name: 'Today' })));
  check('the block shows as done', await seen(page.getByRole('button', { name: `Change log for ${title}` })));
  check('the finished session is cleared', (await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('studyfy.session.')).length)) === 0);

  // Phone width
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /^Start a session: / }).first().click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  check('phone: no sideways scroll', (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  await page.screenshot({ path: `${out}/session-focus-mobile.png`, fullPage: true });
} catch (e) {
  check(`finished without an exception (${String(e.message).split('\n')[0]})`, false);
}

console.log('unexpected console/page errors:', errors.length ? errors : 'none');
const failed = results.filter(([, ok]) => !ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
