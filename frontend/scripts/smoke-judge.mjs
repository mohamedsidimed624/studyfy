// Browser smoke test of the judge path, through the UI only and timed: sign up -> consent -> "Explore a demo week"
// -> Today -> next morning -> a block that didn't happen ("too big") -> replan preview -> accept -> Plan "Why here?"
// -> Review -> Profile. Needs demo mode on (DEMO_ENABLED). Usage: node scripts/smoke-judge.mjs <screenshotDir>
import { chromium } from '@playwright/test';
import { dayLabel, morningsToStudyDay, readDemoDay } from './demo-day.mjs';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/Paris' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const results = [];
const check = (name, ok) => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };
const seen = (loc, timeout = 8000) => loc.first().waitFor({ timeout }).then(() => true, () => false);
const started = Date.now();
const elapsed = () => `${((Date.now() - started) / 1000).toFixed(1)} s`;
const dialog = page.getByRole('dialog');

try {
  // 1. Sign up, as a judge would
  await page.goto(`${base}/register`);
  await page.getByLabel(/What should we call you/).fill('Judge');
  await page.getByLabel('Email').fill(`judge-${Date.now()}@example.test`);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  check('sign-up leads to onboarding', await seen(page.getByRole('heading', { name: 'Before we start' })));

  // 2. Consent first, then the demo week
  const explore = page.getByRole('button', { name: 'Explore a demo week' });
  check('onboarding offers the demo week', await seen(explore));
  check('demo week waits for consent', await explore.isDisabled());
  await page.screenshot({ path: `${out}/judge-consent.png`, fullPage: true });
  await page.getByRole('checkbox').check();
  check('demo week available after consent', await explore.isEnabled());
  await explore.click();
  check('lands on Today with the demo bar', await seen(page.getByRole('region', { name: 'Demo controls' }).getByText('made-up data'), 15000));
  check('header says demo data', await seen(page.getByText('Demo data', { exact: true })));
  console.log(`      sign-up to demo Today: ${elapsed()}`);
  await page.screenshot({ path: `${out}/judge-today.png`, fullPage: true });

  // 3. Next morning: the plan catches up with the new day. Late in the real day Today is empty, and it offers
  //    the jump itself; otherwise the demo bar's "Next morning" does the same. When that morning is the demo's rest
  //    day (a Saturday start), the demo bar's "Next morning" goes on to the next study day before the checks that
  //    need steps (scripts/demo-day.mjs; the API is only read here).
  const token = await page.evaluate(() => localStorage.getItem('studyfy.token'));
  const start = await readDemoDay(page.request, base, token);
  const extra = morningsToStudyDay(start.now, start, { min: 1 }) - 1;
  const demoBar = page.getByRole('region', { name: 'Demo controls' });
  const moved = async (click) => {
    const before = await demoBar.innerText();
    await click();
    await page.waitForFunction((b) => document.querySelector('[aria-label="Demo controls"]')?.innerText !== b, before);
  };
  if (await page.getByText('Nothing planned for the rest of today.').isVisible()) {
    const tomorrow = page.getByRole('button', { name: 'Go to tomorrow morning' });
    check('empty demo Today offers tomorrow morning', await seen(tomorrow));
    await moved(() => tomorrow.click());
  } else {
    await moved(() => demoBar.getByRole('button', { name: 'Next morning' }).click());
  }
  for (let i = 0; i < extra; i++) await moved(() => demoBar.getByRole('button', { name: 'Next morning' }).click());
  const now = (await readDemoDay(page.request, base, token)).now;
  console.log(`      demo day: ${dayLabel(now)} (the next study morning; started ${dayLabel(start.now)}, ${1 + extra} "Next morning" move${extra ? 's' : ''}; rest days: ${start.restDays.join(', ')})`);
  const update = page.getByRole('button', { name: 'See the update' });
  if (await seen(update)) {
    await update.click();
    check('morning preview opens', await seen(dialog));
    await page.screenshot({ path: `${out}/judge-morning-preview.png` });
    await dialog.getByRole('button', { name: 'Use the updated plan' }).click();
    await dialog.waitFor({ state: 'hidden' });
  }
  check('Today has steps to log', await seen(page.getByRole('button', { name: /^Log / })));

  // 4. A block that didn't happen because it felt too big -> replan preview -> accept
  await page.getByRole('button', { name: /^Log / }).first().click();
  const log = page.getByRole('dialog', { name: 'How did it go?' });
  await log.getByText("Didn't happen", { exact: true }).click();
  await log.getByText('It felt too big', { exact: true }).click();
  await log.getByRole('button', { name: 'Save' }).click();
  await log.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'See the update' }).click();
  check('replan preview lists changes with reasons', await seen(dialog.getByRole('heading', { name: 'Shorter blocks' })));
  check('no guilt words in the preview', !(await dialog.innerText()).match(/missed|failed|behind|lazy/i));
  await page.screenshot({ path: `${out}/judge-replan.png` });
  await dialog.getByRole('button', { name: 'Use the updated plan' }).click();
  await dialog.waitFor({ state: 'hidden' });
  console.log(`      through the accepted replan: ${elapsed()}`);

  // 5. Plan, Review and Profile
  await page.getByRole('link', { name: 'Plan', exact: true }).click();
  await page.getByRole('button', { name: /Why here\?/ }).first().click();
  check('"Why here?" explains a block', await seen(page.getByRole('dialog', { name: 'Why here?' })));
  await page.screenshot({ path: `${out}/judge-why-here.png` });
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Review', exact: true }).click();
  check('weekly review shows the demo week', await seen(page.getByRole('heading', { name: 'Your last 7 days' })));
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  check('profile shows "What Studyfy has noticed"', await seen(page.getByRole('heading', { name: /What Studyfy has noticed/ })));
  console.log(`      whole tour: ${elapsed()}`);
} catch (e) {
  check(`finished without an exception (${String(e.message).split('\n')[0]})`, false);
}

console.log('unexpected console/page errors:', errors.length ? errors : 'none');
const failed = results.filter(([, ok]) => !ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
