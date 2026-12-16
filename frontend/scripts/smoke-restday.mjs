// Browser smoke test of Today on the demo week's rest day, on purpose: the other scripts move past it
// (scripts/demo-day.mjs). The demo clock goes to the next rest day with "Next morning" (today, if it already is one) and
// the new day's update is accepted. Today then shows the rest band and nothing to do: no check-in (also not in the
// Notes column), no steps, no session, no room line. Checked at 7 widths, with the keyboard on the phone tab bar and
// with axe. Usage: node scripts/smoke-restday.mjs <screenshotDir>
import { chromium } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { morningsToRestDay, moveDemoMornings, readDemoDay } from './demo-day.mjs';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const browser = await chromium.launch();
const errors = [];
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const WIDTHS = [
  { w: 1440, h: 900, notes: true }, { w: 1280, h: 900, notes: true }, { w: 1180, h: 820, notes: true },
  { w: 1024, h: 768 }, { w: 768, h: 1024, bar: true }, { w: 390, h: 844, bar: true }, { w: 320, h: 640, bar: true },
];

try {
  const setup = (await browser.newContext()).request;
  const api = async (method, path, token, body) => {
    const r = await setup.fetch(`${base}${path}`, { method, data: body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!r.ok()) throw new Error(`${method} ${path} -> ${r.status()} ${await r.text()}`);
    return r.status() === 204 ? null : r.json();
  };
  const { token } = await api('POST', '/api/auth/register', null, { email: `restday-${Date.now()}@example.test`, password: 'correct-horse-1', displayName: 'Sam' });
  await api('PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  await api('POST', '/api/demo/seed', token);
  const start = await readDemoDay(setup, base, token);
  await moveDemoMornings(setup, base, token, morningsToRestDay(start.now, start), 'the rest day');
  const today = await api('GET', '/api/today', token);
  check(`the API agrees: today is the rest day (${today.dayStatus}), no check-in, nothing planned`,
    today.dayStatus === 'REST_DAY' && !today.checkIn && today.items.filter((i) => i.kind !== 'BREAK').length === 0);

  for (const vp of WIDTHS) {
    const L = `${vp.w}px`;
    const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, timezoneId: tz });
    await context.addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => errors.push(`${L}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${L}: ${m.text()}`));
    await page.goto(`${base}/`);
    const main = page.getByRole('main');
    await main.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
    await main.getByText('Rest day — protected').waitFor().catch(() => {});
    await page.waitForLoadState('networkidle').catch(() => {});

    check(`${L}: the rest band says "Rest day — protected" and "Nothing is planned today. Enjoy it."`,
      await main.getByText('Rest day — protected').isVisible() && await main.getByText('Nothing is planned today. Enjoy it.').isVisible());
    const checkIn = {
      heading: await page.getByRole('heading', { name: "How's today looking?" }).count(),
      button: await page.getByRole('button', { name: /^Check in/ }).count(),
      choices: await page.getByRole('group', { name: 'Time for study today' }).count(),
      save: await page.getByRole('button', { name: 'Save check-in' }).count(),
    };
    check(`${L}: no check-in anywhere on the page${vp.notes ? ', the Notes column included' : ''}`, Object.values(checkIn).every((n) => n === 0), JSON.stringify(checkIn));
    const steps = {
      log: await page.getByRole('button', { name: /^Log / }).count(),
      session: await page.getByRole('button', { name: /^(Start|Resume) a session: / }).count() + await page.getByRole('link', { name: /^(Start|Resume) a session: / }).count(),
      stepsHeading: await page.getByRole('heading', { name: 'Your steps' }).count(),
      roomLine: await page.getByRole('meter', { name: "Today's time" }).count(),
    };
    check(`${L}: no steps, sessions or room line`, Object.values(steps).every((n) => n === 0), JSON.stringify(steps));
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${L}: no sideways scroll`, sideways <= 0, `${sideways}px`);

    if (vp.bar) {
      // Every Tab stop, the tab bar's own links aside, ends above the fixed tab bar once the browser scrolls to it.
      const stops = [];
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        const s = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const bar = [...document.querySelectorAll('nav[aria-label="Main"]')].find((n) => n.offsetHeight > 0 && getComputedStyle(n).position === 'fixed');
          const r = el.getBoundingClientRect();
          return { name: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), inBar: !!bar?.contains(el), inMain: !!el.closest('main'), under: !!bar && !bar.contains(el) && r.bottom > bar.getBoundingClientRect().top + 0.5 };
        });
        if (!s) continue;
        if (stops.length && stops[0].name === s.name && stops[0].inBar === s.inBar) break;
        stops.push(s);
      }
      const under = stops.filter((s) => s.under).map((s) => s.name);
      check(`${L}: focus never under the tab bar (${stops.length} stops, ${stops.filter((s) => s.inMain).length} in main: ${stops.filter((s) => s.inMain).map((s) => s.name).join(', ') || 'none'})`,
        stops.length > 0 && under.length === 0, under.join(' | '));
    }
    if (vp.w === 1280 || vp.w === 390) {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      check(`${L}: axe, 0 WCAG A/AA violations`, axe.violations.length === 0, axe.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', '));
    }
    if (vp.w === 1440 || vp.w === 390) await page.screenshot({ path: `${out}/today-rest-day-${vp.w}.png`, fullPage: true });
    await context.close();
  }
} catch (e) {
  check(`finished without an exception (${String(e.message).split('\n')[0]})`, false);
}

console.log('unexpected console/page errors:', errors.length ? errors : 'none');
const failed = results.filter(([, ok]) => !ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
