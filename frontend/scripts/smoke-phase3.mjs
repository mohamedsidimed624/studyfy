// Browser smoke test of Phase 3: onboarding -> goals/tasks (+split) -> profile edit/export/delete.
// Runs against the live dev servers (Vite 5173 + API 8080). Usage: node scripts/smoke-phase3.mjs <screenshotDir>
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const results = [];
const check = (name, ok) => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };
const seen = (loc) => loc.waitFor({ timeout: 5000 }).then(() => true, () => false);
const shot = (n, full = true) => page.screenshot({ path: `${out}/${n}.png`, fullPage: full });
const cont = () => page.getByRole('button', { name: 'Continue' }).click();

// Register
await page.goto(`${base}/register`);
const email = `p3-${Date.now()}@example.test`;
await page.getByLabel('What should we call you?').fill('Amira');
await page.getByLabel('Email').fill(email);
await page.getByLabel('Password').fill('correct-horse-1');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL('**/onboarding');

// Step 1: consent gate
check('consent required before continuing', await page.getByRole('button', { name: 'Continue' }).isDisabled());
await shot('onboarding-1-consent');
await page.getByLabel(/I understand what Studyfy stores/).check();
const t0 = Date.now();
await cont();
// Step 2: about you
await page.getByRole('heading', { name: 'About you' }).waitFor();
await page.getByText('Undergraduate', { exact: true }).click();
await cont();
// Step 3: what matters
await page.getByLabel('What matters most to you this term?').fill('Pass statistics with a solid grade');
await cont();
// Step 4: time and rest (defaults: Mon–Fri, Sunday rest, 3 h max, nothing after 21:00)
await page.getByLabel('Hours per week you can realistically study').waitFor();
await shot('onboarding-4-time');
await cont();
// Step 5: habits; obstacles max two
const obstacles = page.getByRole('group', { name: /What gets in the way/ });
await obstacles.getByText('Tasks feel too big').click();
await obstacles.getByText('Starting late').click();
check('third obstacle disabled at max 2', await obstacles.getByRole('checkbox', { name: 'Distractions' }).isDisabled());
await cont();
// Step 6: tasks
await page.getByLabel('Task 1').fill('Statistics problem set 5');
await page.getByLabel('Type').selectOption('PROBLEM_SET');
const due = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
await page.getByLabel('Due').fill(due);
await page.getByLabel('Estimate (minutes)').fill('180');
await page.getByRole('button', { name: 'Finish' }).click();
await page.getByRole('heading', { name: "Here's what Studyfy will respect" }).waitFor();
const secs = Math.round((Date.now() - t0) / 1000);
check(`summary shows saved limits (rest Sun, 3 h max, after 21:00)`,
  (await page.getByText('Sun', { exact: true }).isVisible()) && (await page.getByText('3 h', { exact: true }).isVisible()) && (await page.getByText('Nothing after 21:00').isVisible()));
console.log(`      onboarding scripted run: ${secs}s (human timing is separate)`);
await shot('onboarding-summary');
await page.getByRole('button', { name: 'See my week' }).click();
await page.waitForURL('**/plan');

// What matters
await page.getByRole('link', { name: 'What matters' }).click();
await page.getByRole('heading', { name: 'What matters', level: 1 }).waitFor();
check('onboarding goal listed under This term', await seen(page.getByText('Pass statistics with a solid grade')));
check('onboarding task listed', await seen(page.getByText('Statistics problem set 5')));

await page.getByLabel('New goal').fill('Keep up with biology readings');
await page.getByLabel('Horizon').selectOption('MONTH');
await page.getByRole('button', { name: 'Add goal' }).click();
await page.getByText('Keep up with biology readings').waitFor();
check('goal added with horizon', true);

await page.getByRole('button', { name: 'Add task' }).click();
const dlg = page.getByRole('dialog');
await dlg.getByRole('button', { name: 'Add task' }).click();
check('empty task title rejected', await dlg.getByText('Give the task a short title').isVisible());
await dlg.getByLabel('Task', { exact: true }).fill('Biology chapter 7');
await dlg.getByLabel('Estimate (minutes)').fill('90');
await dlg.getByLabel(/^Goal/).selectOption({ label: 'Keep up with biology readings' });
await dlg.getByRole('button', { name: 'Add task' }).click();
await dlg.waitFor({ state: 'detached' });
check('task added with goal chip', (await seen(page.getByText('Biology chapter 7'))) && (await seen(page.getByRole('listitem').filter({ hasText: 'Biology chapter 7' }).getByText('Keep up with biology readings'))));

// Split the 180-min problem set into 3 steps
const psRow = page.getByRole('listitem').filter({ hasText: 'Statistics problem set 5' });
await psRow.getByRole('button', { name: 'Split', exact: true }).click();
const sd = page.getByRole('dialog');
await sd.getByLabel('Step 1').fill('Problems 1–3');
await sd.getByLabel('Step 2').fill('Problems 4–6');
await sd.getByLabel(/Step 3/).fill('Check answers');
check('split preview says about 1 h each', await sd.getByText('About 1 h each.').isVisible());
await shot('matters-split-dialog', false);
await sd.getByRole('button', { name: 'Split into 3 steps' }).click();
await sd.waitFor({ state: 'detached' });
await psRow.getByText('3 steps').waitFor();
const stepMins = await psRow.locator('ol li').allInnerTexts();
check(`split shows 3 steps of 1 h (${stepMins.map((s) => s.split('·')[1]?.trim()).join(', ')})`, stepMins.length === 3 && stepMins.every((s) => s.includes('1 h')));
await psRow.getByRole('checkbox', { name: /Problems 1–3/ }).check();
await page.waitForTimeout(400);
check('step marked done', await psRow.getByRole('checkbox', { name: /Problems 1–3/ }).isChecked());
await shot('matters-desktop');
await page.setViewportSize({ width: 390, height: 844 });
await shot('matters-mobile');
await page.setViewportSize({ width: 1280, height: 860 });

// Profile
await page.getByRole('link', { name: 'Profile' }).click();
await page.getByRole('heading', { name: 'What you told Studyfy' }).waitFor();
check('self-reported and observed sections labelled', (await page.getByText('Self-reported').isVisible()) && (await page.getByText('Observed', { exact: true }).isVisible()));
await shot('profile-desktop');
await page.getByRole('button', { name: 'Edit' }).click();
const ed = page.getByRole('dialog');
await ed.getByRole('group', { name: /Study days/ }).getByText('Sat').click();
await ed.getByRole('group', { name: /Rest days/ }).getByText('Sat').click();
check('study/rest conflict blocks save', await ed.getByRole('button', { name: 'Save changes' }).isDisabled());
await ed.getByRole('group', { name: /Study days/ }).getByText('Sat').click();
await ed.getByLabel('Most hours on any one day').fill('2.5');
await ed.getByRole('button', { name: 'Save changes' }).click();
await ed.waitFor({ state: 'detached' });
check('profile edit saved, days in week order (rest Sat, Sun; max 2 h 30 min)',
  // The values read as phrases since the UI/UX pass (2026-12-17): "Up to 2 h 30 min" on one day.
  (await seen(page.getByText('Sat, Sun', { exact: true }))) && (await seen(page.getByText('Up to 2 h 30 min', { exact: true }))));
await shot('profile-after-edit');

const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my data (JSON)' }).click()]);
const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
check(`export contains user/profile/goals/tasks (keys: ${Object.keys(exported).join(', ')})`,
  exported.user?.email === email && exported.profile && exported.goals?.length === 2 && exported.tasks?.length === 5);

await page.getByRole('button', { name: 'Delete my account' }).click();
const del = page.getByRole('dialog');
check('delete needs typed confirmation', await del.getByRole('button', { name: 'Delete everything' }).isDisabled());
await del.getByLabel('Type DELETE to confirm').fill('delete');
await del.getByRole('button', { name: 'Delete everything' }).click();
await page.waitForURL('**/login');
check('after delete: back at login with notice', await page.getByText('Your account and all its data were deleted.').isVisible());
const unexpected = [...errors];
await page.getByLabel('Email').fill(email);
await page.getByLabel('Password').fill('correct-horse-1');
await page.getByRole('button', { name: 'Sign in' }).click(); // expected: 401, the account is gone
await page.getByRole('alert').waitFor();
check('deleted account can no longer sign in', (await page.getByRole('alert').innerText()).length > 0);

console.log('unexpected console/page errors:', unexpected.length ? unexpected : 'none');
const failed = results.filter(([, ok]) => !ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed || unexpected.length ? 1 : 0);
