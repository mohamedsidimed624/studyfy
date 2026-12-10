import { expect, test, type Page } from '@playwright/test';

/**
 * Task 7.3 — the main journey a student takes, through the real UI:
 * register → onboarding → first plan (verdict, "Why here?") → Today → a block didn't happen ("It felt too big")
 * → replan preview (the active plan is unchanged) → accept → shorter blocks in the new plan.
 *
 * Date-independent: the browser (and so the profile) uses a fixed-offset time zone where it is mid-morning now,
 * and today's weekday is made a study day during onboarding if it isn't one by default.
 */
function morningZone(): string {
  const h = new Date().getUTCHours();
  const offset = [10 - h, 10 - h + 24, 10 - h - 24].find((o) => o >= -12 && o <= 14) ?? 0;
  // POSIX-style names invert the sign: Etc/GMT-3 is UTC+3.
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}
const zone = morningZone();
test.use({ timezoneId: zone, viewport: { width: 1280, height: 900 } });

const dayShort = (tz: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: tz }).format(new Date());
const isoInZone = (days: number, tz: string) => new Date(Date.now() + days * 864e5).toLocaleDateString('en-CA', { timeZone: tz });

async function api<T>(page: Page, path: string): Promise<T> {
  const token = await page.evaluate(() => localStorage.getItem('studyfy.token'));
  const res = await page.request.get(path, { headers: { Authorization: `Bearer ${token}` } });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<T>;
}

test('register → onboard → plan → a block that did not happen → preview → accept', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Register
  await page.goto('/register');
  await page.getByLabel('What should we call you?').fill('Journey');
  await page.getByLabel('Email').fill(`e2e-${Date.now()}@example.test`);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/onboarding');

  // Onboarding: consent → about you → what matters → time and rest → habits → tasks
  const cont = () => page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await page.getByLabel(/I understand what Studyfy stores/).check();
  await cont();
  await page.getByText('Undergraduate', { exact: true }).click();
  await cont();
  await page.getByLabel('What matters most to you this term?').fill('Pass statistics with a solid grade');
  await cont();
  await page.getByLabel('Hours per week you can realistically study').waitFor();
  const today = dayShort(zone);
  if (today === 'Sat' || today === 'Sun') {
    if (today === 'Sun') await page.getByRole('group', { name: /Rest days/ }).getByText('Sun', { exact: true }).click();
    await page.getByRole('group', { name: 'Study days' }).getByText(today, { exact: true }).click();
  }
  await cont();
  await page.getByRole('group', { name: /What gets in the way/ }).getByText('Tasks feel too big').click();
  await cont();
  await page.getByLabel('Task 1').fill('Statistics problem set 5');
  await page.getByLabel('Type').selectOption('PROBLEM_SET');
  await page.getByLabel('Due').fill(isoInZone(3, zone));
  await page.getByLabel('Estimate (minutes)').fill('150');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: "Here's what Studyfy will respect" })).toBeVisible();
  await page.getByRole('button', { name: 'See my week' }).click();
  await page.waitForURL('**/plan');

  // First plan: made automatically, with a verdict and an explanation for every block
  await expect(page.getByText(/This week fits|This week is tight|More work than time this week/)).toBeVisible();
  await page.getByRole('button', { name: /Statistics problem set 5.*Why here\?/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Why here?' }).locator('li').first()).not.toBeEmpty();
  await page.keyboard.press('Escape');
  const v1 = await api<{ plan: { version: number } }>(page, '/api/plan');
  expect(v1.plan.version).toBe(1);

  // Today: a capped list of steps with a suggested first step
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { name: 'Your steps' })).toBeVisible();
  await expect(page.getByText('First step (10 min):')).toBeVisible();
  const logButtons = page.getByRole('button', { name: /^Log / });
  expect(await logButtons.count()).toBeLessThanOrEqual(5);

  // The first block didn't happen: it felt too big
  await logButtons.first().click();
  const log = page.getByRole('dialog', { name: 'How did it go?' });
  await log.getByText("Didn't happen", { exact: true }).click();
  await log.getByText('It felt too big', { exact: true }).click();
  await log.getByRole('button', { name: 'Save' }).click();
  await expect(log).toBeHidden();
  await expect(page.getByText("Didn't happen · it felt too big")).toBeVisible();

  // Preview: explained, and nothing changes until the student accepts
  await page.getByRole('button', { name: 'See the update' }).click();
  const preview = page.getByRole('dialog');
  await expect(preview.getByText("You told Studyfy a block didn't go as planned.")).toBeVisible();
  await expect(preview.getByRole('heading', { name: 'Shorter blocks' })).toBeVisible();
  expect(await preview.innerText()).not.toMatch(/missed|failed|behind/i);
  expect((await api<{ plan: { version: number } }>(page, '/api/plan')).plan.version).toBe(1);
  await preview.getByRole('button', { name: 'Use the updated plan' }).click();
  await expect(preview).toBeHidden();

  // Accepted: version 2, the task now planned in blocks of at most 25 minutes, nothing stale
  const v2 = await api<{ plan: { version: number; blocks: { title: string; kind: string; minutes: number; status: string }[] }; stale: boolean }>(page, '/api/plan');
  expect(v2.plan.version).toBe(2);
  expect(v2.stale).toBe(false);
  const work = v2.plan.blocks.filter((b) => b.kind !== 'BREAK' && b.title.startsWith('Statistics'));
  expect(work.length).toBeGreaterThan(0);
  for (const b of work) expect(b.minutes).toBeLessThanOrEqual(25);
  await expect(page.getByRole('button', { name: 'See the update' })).toBeHidden();

  expect(errors).toEqual([]);
});
