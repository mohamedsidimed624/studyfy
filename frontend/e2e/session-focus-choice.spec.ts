import { expect, test, type Page } from '@playwright/test';
// Plain ES modules shared with the smoke scripts
import { startOnStudyDay } from '../scripts/demo-day.mjs';
import { chooseFocus, focusChoice, focusChoiceName } from '../scripts/session-choices.mjs';

/**
 * Regression test for 5.9's finding 14: smoke-session picked the 25 min focus length by its exact text, "25 min".
 * When the block is planned at exactly 25 min, that choice reads "25 min (as planned)" and the script timed out.
 * The scripts now find the choice by role and name (scripts/session-choices.mjs). This test renders the real
 * session page in both label states and checks the helper finds that one radio, and only it, in each.
 *
 * The only thing changed is the block's planned length in the browser's copy of /api/today (40 min, then 25 min),
 * which is what decides the label. The account is a real demo account on a study-day morning (scripts/demo-day.mjs).
 */
const tz = 'Europe/Paris';
test.use({ timezoneId: tz, viewport: { width: 1280, height: 900 } });

interface Item { blockId: number; kind: string; status: string; title: string; start: string; end: string; minutes: number }

/** "11:45:00" plus `minutes`, in the same form. */
const later = (hms: string, minutes: number) => {
  const [h, m] = hms.split(':').map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:00`;
};

/** Opens the session page of `item` with its planned length shown as `minutes`. */
async function openSession(page: Page, item: Item, minutes: number) {
  await page.unroute('**/api/today');
  await page.route('**/api/today', async (route) => {
    const response = await route.fetch();
    const today = await response.json();
    for (const x of today.items as Item[]) {
      if (x.blockId !== item.blockId) continue;
      x.minutes = minutes;
      x.end = later(x.start, minutes);
    }
    await route.fulfill({ response, json: today });
  });
  await page.goto(`/session/${item.blockId}`);
  await expect(page.getByRole('heading', { level: 1, name: item.title })).toBeVisible();
}

const radioNames = (page: Page) =>
  page.getByRole('group', { name: 'Focus for', exact: true }).getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')!.textContent!.trim()));

test('the 25 min focus choice is found as "25 min" and as "25 min (as planned)"', async ({ page, baseURL }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // The name pattern on its own: both label states, nothing else
  const name = focusChoiceName(25);
  for (const s of ['25 min', '25 min (as planned)']) expect(s, s).toMatch(name);
  for (const s of ['45 min', '125 min', '2 h 25 min', '25 min planned', '25 min (as planned) ', '25 minutes']) expect(s, s).not.toMatch(name);

  // A demo account on a study-day morning, so today has steps
  const api = async (method: string, path: string, token?: string, data?: unknown) => {
    const r = await page.request.fetch(path, { method, data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    expect(r.ok(), `${method} ${path} -> ${r.status()}`).toBeTruthy();
    return r.status() === 204 ? null : r.json();
  };
  const { token } = await api('POST', '/api/auth/register', undefined, { email: `focus-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Sam' });
  await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  await api('POST', '/api/demo/seed', token);
  await startOnStudyDay(page.request, baseURL, token, { min: 1 });
  const today = await api('GET', '/api/today', token);
  const item: Item = today.items.find((x: Item) => x.kind !== 'BREAK' && x.status === 'PLANNED');
  expect(item, 'today has a planned step').toBeTruthy();
  await page.context().addInitScript((t) => localStorage.setItem('studyfy.token', t), token);

  // 1. Planned at 40 min: the choice reads "25 min"
  await openSession(page, item, 40);
  expect(await radioNames(page)).toEqual(['25 min', '40 min (as planned)', '45 min', '50 min']);
  await expect(focusChoice(page, 25)).toHaveCount(1);
  await expect(focusChoice(page, 25)).toHaveAccessibleName('25 min');
  await expect(focusChoice(page, 25)).not.toBeChecked();
  await chooseFocus(page, 25);
  await expect(focusChoice(page, 25)).toBeChecked();
  await expect(page.getByRole('radio', { name: '40 min (as planned)', exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('timer', { name: 'Focus time left' })).toHaveText('25:00');
  await page.evaluate(() => sessionStorage.clear());

  // 2. Planned at exactly 25 min: the same choice reads "25 min (as planned)", and the old exact-text match finds nothing
  await openSession(page, item, 25);
  expect(await radioNames(page)).toEqual(['25 min (as planned)', '45 min', '50 min']);
  await expect(page.getByRole('group', { name: 'Focus for', exact: true }).getByText('25 min', { exact: true })).toHaveCount(0);
  await expect(focusChoice(page, 25)).toHaveCount(1);
  await expect(focusChoice(page, 25)).toHaveAccessibleName('25 min (as planned)');
  await expect(focusChoice(page, 25)).toBeChecked(); // the planned length is the default
  await chooseFocus(page, 45);
  await expect(page.getByRole('radio', { name: '45 min', exact: true })).toBeChecked();
  await chooseFocus(page, 25);
  await expect(focusChoice(page, 25)).toBeChecked();
  await expect(page.getByRole('radio', { name: '45 min', exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('timer', { name: 'Focus time left' })).toHaveText('25:00');

  expect(errors).toEqual([]);
});
