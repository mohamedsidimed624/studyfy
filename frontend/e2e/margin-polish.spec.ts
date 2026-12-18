import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
// Plain ES module shared with the smoke scripts
import { startOnStudyDay } from '../scripts/demo-day.mjs';

/**
 * Regression tests for the Margin UI/UX pass (2026-12-17) and step 5.10 (text sizes in rem). Each test uses a real
 * demo account on a study-day morning (scripts/demo-day.mjs), with the next morning a study day too.
 */
const tz = 'Europe/Paris';
test.use({ timezoneId: tz, viewport: { width: 1280, height: 900 } });

async function demoAccount(request: APIRequestContext, baseURL: string | undefined, opts: { days?: number } = {}) {
  const api = async (method: string, path: string, token?: string, data?: unknown) => {
    const r = await request.fetch(path, { method, data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    expect(r.ok(), `${method} ${path} -> ${r.status()}`).toBeTruthy();
    return r.status() === 204 ? null : r.json();
  };
  const { token } = await api('POST', '/api/auth/register', undefined, {
    email: `polish-${Date.now()}-${Math.round(Math.random() * 1e6)}@example.test`, password: 'correct-horse-1', displayName: 'Sam',
  });
  await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  await api('POST', '/api/demo/seed', token);
  await startOnStudyDay(request, baseURL, token, { min: 1, days: opts.days ?? 1 });
  const today = await api('GET', '/api/today', token);
  return { token: token as string, today: today as { items: Array<{ blockId: number; kind: string; status: string }> } };
}

const signIn = (page: Page, token: string) => page.context().addInitScript((t) => localStorage.setItem('studyfy.token', t), token);

/** A colour token as the browser computes it (rgb()), to compare with an element's computed style. */
const token = (page: Page, name: string) => page.evaluate((n) => {
  const probe = document.createElement('div');
  probe.style.background = `var(${n})`;
  document.body.append(probe);
  const c = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return c;
}, name);

test('"Skip for today" lasts through a reload and ends with the day; Save never sends an empty check-in', async ({ page, baseURL }) => {
  const { token: t } = await demoAccount(page.request, baseURL, { days: 2 });
  await signIn(page, t);
  const sent: string[] = [];
  page.on('request', (r) => r.url().includes('/api/checkins/') && r.method() === 'PUT' && sent.push(r.url()));
  await page.goto('/');
  const card = page.getByRole('group', { name: "How's today looking?" });
  await expect(card).toBeVisible();

  // Nothing chosen: Save stays enabled, says what is missing, sends nothing
  const save = card.getByRole('button', { name: 'Save check-in' });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(card.getByRole('alert')).toHaveText('Choose at least one answer');
  await expect(save).toHaveAttribute('aria-describedby', /.+/);
  expect(sent).toEqual([]);
  // Choosing an answer clears the message
  await card.getByRole('group', { name: 'Energy' }).getByText('OK', { exact: true }).click();
  await expect(card.getByRole('alert')).toHaveCount(0);

  // Skip: gone, and still gone after a reload
  await card.getByRole('button', { name: 'Skip for today' }).click();
  await expect(page.getByRole('heading', { name: "How's today looking?" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your steps' })).toBeVisible();
  await expect(page.getByRole('heading', { name: "How's today looking?" })).toHaveCount(0);
  expect(sent).toEqual([]);

  // The next (simulated) morning is a new day: the check-in is back
  await page.getByRole('region', { name: 'Demo controls' }).getByRole('button', { name: 'Next morning' }).click();
  await expect(page.getByRole('group', { name: "How's today looking?" })).toBeVisible();
});

test('a chosen answer is marked with pencil-wash and a tick, not filled like the Save action', async ({ page, baseURL }) => {
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  await page.goto('/');
  const card = page.getByRole('group', { name: "How's today looking?" });
  const energy = card.getByRole('group', { name: 'Energy' });
  await energy.getByText('Good', { exact: true }).click();
  const chosen = energy.locator('label').filter({ has: page.getByRole('radio', { checked: true }) });
  await expect(chosen).toHaveCount(1);
  await expect(chosen.locator('svg')).toHaveCount(1);
  await expect(energy.locator('label svg')).toHaveCount(1);
  const [wash, ink] = [await token(page, '--color-pencil-wash'), await token(page, '--color-ink')];
  await expect(chosen).toHaveCSS('background-color', wash);
  await expect(chosen).toHaveCSS('border-top-color', ink);
  await expect(card.getByRole('button', { name: 'Save check-in' })).toHaveCSS('background-color', ink);
});

test('Today names a reason shared by several steps once, above them', async ({ page, baseURL }) => {
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  await page.goto('/');
  const steps = page.getByRole('region', { name: 'Your steps' });
  const applies = steps.getByText(/^Applies to/);
  await expect(applies).toHaveCount(1);
  const shared = (await applies.locator('xpath=preceding-sibling::*[1]').textContent())!.trim();
  expect(shared.length).toBeGreaterThan(0);
  await expect(steps.getByText(shared, { exact: true })).toHaveCount(1);
});

test('the replan dialog puts the verdict and what stays true before the changes, two rows a group', async ({ page, baseURL }) => {
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  // How many blocks an update moves depends on the demo day. So that a group always has more than two rows, the real
  // preview gets three copies of its first change (titles marked "copy"); the dialog only renders them.
  await page.route('**/api/adapt/preview', async (route) => {
    const response = await route.fetch();
    const preview = await response.json();
    const first = preview.changes?.[0];
    if (first) preview.changes.push(...[1, 2, 3].map((n) => ({ ...first, title: `${first.title} (copy ${n})` })));
    await route.fulfill({ response, json: preview });
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Log / }).first().click();
  const log = page.getByRole('dialog', { name: 'How did it go?' });
  await log.getByText("Didn't happen", { exact: true }).click();
  await log.getByText('It felt too big', { exact: true }).click();
  await log.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'See the update' }).click();
  const dialog = page.getByRole('dialog', { name: 'Update your plan?' });
  await expect(dialog.getByRole('button', { name: 'Use the updated plan' })).toBeVisible();

  // Order: what changed, the verdict (when the week is still tight), what stays true, then the groups
  const h3 = await dialog.getByRole('heading', { level: 3 }).allTextContents();
  expect(h3[0]).toBe('Still true after this change');
  expect(h3.length).toBeGreaterThan(1);
  const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y;
  const changed = await y(dialog.getByText('What changed', { exact: true }));
  const kept = await y(dialog.getByRole('heading', { name: 'Still true after this change' }));
  const firstGroup = await y(dialog.getByRole('heading', { level: 3, name: h3[1] }));
  expect(changed).toBeLessThan(kept);
  expect(kept).toBeLessThan(firstGroup);
  const verdict = dialog.getByText(/^(Still tight|Still more work than time)$/);
  if (await verdict.count()) expect(await y(verdict)).toBeLessThan(kept);

  // A group of more than two: two rows, then "Show n more", which shows the rest and keeps focus
  const showMore = dialog.getByRole('button', { name: /^Show \d+ more$/ }).first();
  await expect(showMore).toBeVisible();
  const n = Number((await showMore.textContent())!.match(/\d+/)![0]);
  const listId = (await showMore.getAttribute('aria-controls'))!;
  // By what it controls: its name changes to "Show fewer"
  const more = dialog.locator(`button[aria-controls="${listId}"]`);
  const list = dialog.locator(`[id="${listId}"]`);
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(list.locator(':scope > li:visible')).toHaveCount(2);
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(more).toHaveText('Show fewer');
  await expect(more).toBeFocused();
  await expect(list.locator(':scope > li:visible')).toHaveCount(2 + n);
});

test('Plan at 1440 px: the week has the whole row and one protected-evening band', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  await page.goto('/plan');
  const grid = page.locator('.grid-cols-7').first();
  // A first visit builds the plan first: allow it the time (once in ten runs under load, more than 5 s)
  await expect(grid).toBeVisible({ timeout: 15_000 });
  expect((await grid.boundingBox())!.width).toBeGreaterThan(1000);
  await expect(page.getByRole('complementary', { name: 'Notes' })).toBeHidden();
  await expect(page.getByText(/^Free after \d\d:\d\d$/)).toHaveCount(1);
  await expect(page.getByText(/^Daily limit /)).toBeVisible();
  // "Ways to make room" folds under the verdict when there are any (closed at first)
  const ways = page.locator('summary', { hasText: 'Ways to make room' });
  if (await ways.count()) await expect(page.locator('details:has(> summary:text("Ways to make room"))')).not.toHaveAttribute('open', '');
  // "Why here?" still opens from a block
  await page.getByRole('button', { name: /Why here\?/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Why here?' })).toBeVisible();
});

test('dialogs: no empty description, an icon close button with a name', async ({ page, baseURL }) => {
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  await page.goto('/matters');
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  const add = page.getByRole('dialog', { name: 'Add a task' });
  await expect(add).toBeVisible();
  await expect(add).not.toHaveAttribute('aria-describedby', /.*/);
  const close = add.getByRole('button', { name: 'Close' });
  await expect(close.locator('svg')).toHaveCount(1);
  await expect(close).toHaveText('');
  await close.click();
  await expect(add).toBeHidden();
  // A dialog with a description still names it
  await page.goto('/plan');
  await page.getByRole('button', { name: /Why here\?/ }).first().click();
  const why = page.getByRole('dialog', { name: 'Why here?' });
  const described = await why.getAttribute('aria-describedby');
  expect(described).toBeTruthy();
  expect((await page.locator(`[id="${described}"]`).textContent())!.trim().length).toBeGreaterThan(0);
});

test('phones: one demo row with a "More" disclosure, and Sign out on Profile', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  await page.goto('/');
  const demo = page.getByRole('region', { name: 'Demo controls' });
  await expect(demo).toContainText('made-up data');
  await expect(demo.getByRole('button', { name: 'Next morning' })).toBeVisible();
  await expect(demo.getByRole('button', { name: '+3 hours' })).toBeHidden();
  const more = demo.getByRole('button', { name: 'More' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(demo.getByRole('button', { name: '+3 hours' })).toBeVisible();
  await expect(demo.getByRole('button', { name: 'Start over' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(more).toBeFocused();
  await expect(demo.getByRole('button', { name: '+3 hours' })).toBeHidden();
  // The phone top bar has no Sign out; Profile has it
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
  await page.getByRole('link', { name: 'Profile' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
});

/** The h1's font size and the sideways overflow of each screen, with the browser's default text size set to `font`. */
async function measure(browser: Browser, baseURL: string | undefined, t: string, paths: string[], font: number, width: number) {
  const ctx = await browser.newContext({ baseURL, viewport: { width, height: 800 }, timezoneId: tz });
  await ctx.addInitScript((tk) => localStorage.setItem('studyfy.token', tk), t);
  const page = await ctx.newPage();
  if (font !== 16) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Page.enable');
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: font, fixed: Math.round((font * 13) / 16) } });
  }
  const out: Array<{ path: string; h1: number; sideways: number }> = [];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    out.push({
      path,
      ...(await page.evaluate(() => ({
        h1: parseFloat(getComputedStyle(document.querySelector('h1')!).fontSize),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }))),
    });
  }
  await ctx.close();
  return out;
}

test('text at 32 px in the browser settings: every title doubles, and no screen scrolls sideways at 320 px', async ({ browser, page, baseURL }) => {
  const { token: t, today } = await demoAccount(page.request, baseURL);
  const block = today.items.find((i) => i.kind !== 'BREAK')!;
  const paths = ['/', '/plan', '/review', '/matters', '/profile', `/session/${block.blockId}`];
  const normal = await measure(browser, baseURL, t, paths, 16, 320);
  const large = await measure(browser, baseURL, t, paths, 32, 320);
  for (const [i, l] of large.entries()) {
    expect(l.h1, `${l.path}: h1 at 32 px`).toBeCloseTo(normal[i]!.h1 * 2, 1);
    expect(l.sideways, `${l.path}: sideways scroll at 32 px`).toBeLessThanOrEqual(0);
    expect(normal[i]!.sideways, `${l.path}: sideways scroll at 16 px`).toBeLessThanOrEqual(0);
  }
});

test('offline: a status line appears while the browser is offline, and goes when it is back', async ({ page, baseURL }) => {
  const { token: t } = await demoAccount(page.request, baseURL);
  await signIn(page, t);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your steps' })).toBeVisible();
  const note = page.getByRole('status').filter({ hasText: "You're offline." });
  await expect(note).toHaveCount(0);
  await page.context().setOffline(true);
  await expect(note).toBeVisible();
  await expect(note).toContainText('What you save now is sent when the connection is back');
  await page.context().setOffline(false);
  await expect(note).toHaveCount(0);
});
