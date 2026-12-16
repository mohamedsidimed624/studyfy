// Accessibility and responsive audit (7.4, 7.5) against live servers.
// For every screen and dialog of the main journey, at 1280, 768 and 360 px wide:
//   - axe-core WCAG 2.0/2.1/2.2 A and AA rules (no violations allowed);
//   - no sideways scroll (page wider than the viewport);
//   - axe best-practice rules (heading order, landmarks…) as advisories: listed in the report, not failures.
// Plus, on desktop: the skip link is the first Tab stop and moves focus to the content; every element reached by Tab
// shows a visible focus indicator; Escape closes a dialog and returns focus to the button that opened it; with
// "reduce motion" on, dialog animations are effectively off. Writes a JSON report and one screenshot per screen.
// Usage: node scripts/a11y-audit.mjs <outDir> [desktop|tablet|mobile]
// With a viewport name only that width is audited (the keyboard and reduced-motion checks run with desktop); this
// keeps memory low on a busy machine. Without one, all three run.
import { mkdirSync, writeFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { startOnStudyDay } from './demo-day.mjs';
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? '.';
const only = process.argv[3];
mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const tz = 'Europe/Paris';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 360, height: 800 },
];

const browser = await chromium.launch();
const scans = [];
const results = [];
const errors = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

async function api(page, method, path, token, body) {
  const r = await page.request.fetch(`${base}${path}`, { method, data: body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!r.ok()) throw new Error(`${method} ${path} -> ${r.status()} ${await r.text()}`);
  return r.status() === 204 ? null : r.json();
}

async function newContext(vp, extra = {}) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, timezoneId: tz, ...extra });
  const page = await context.newPage();
  page.setDefaultTimeout(15000); // a stuck step fails loudly instead of hanging the audit
  page.on('pageerror', (e) => errors.push(`${vp.name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${vp.name}: ${m.text()}`));
  return page;
}

async function account(page, { demo = false, onboarded = true } = {}) {
  const { token } = await api(page, 'POST', '/api/auth/register', null, {
    email: `a11y-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`, password: 'correct-horse-1', displayName: 'Sam',
  });
  if (onboarded) await api(page, 'PATCH', '/api/profile', token, { timezone: tz, consentData: true, onboardingCompleted: true });
  if (demo) await api(page, 'POST', '/api/demo/seed', token);
  await page.context().addInitScript((t) => localStorage.setItem('studyfy.token', t), token);
  return token;
}

/** Waits for loading skeletons to go, then runs axe and the overflow check. */
async function scan(page, vp, screen) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.locator('[aria-busy="true"]').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(250); // let dialog open animations settle
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const advice = await new AxeBuilder({ page }).withTags(['best-practice']).analyze();
  const advisories = advice.violations.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
  const overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const violations = axe.violations.map((v) => ({
    id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(' '), summary: n.failureSummary })),
  }));
  scans.push({ viewport: vp.name, screen, violations, advisories, overflowPx });
  for (const a of advisories) console.log(`  note  ${vp.name} · ${screen}: ${a.id} — ${a.nodes.join(', ')}`);
  const file = `${vp.name}-${screen.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;
  await page.screenshot({ path: `${out}/${file}`, fullPage: true });
  const ok = violations.length === 0 && overflowPx <= 0;
  check(`${vp.name} · ${screen}`, ok, ok ? '' : [
    ...violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target).join(', ')}`),
    overflowPx > 0 ? `sideways scroll ${overflowPx}px` : '',
  ].filter(Boolean).join(' | '));
}

/** Runs one part of the audit; a step that fails or times out is reported and the rest of the audit still runs. */
async function section(name, fn) {
  try {
    await fn();
  } catch (e) {
    check(`${name}: finished`, false, String(e.message).split('\n')[0]);
    for (const c of browser.contexts()) await c.close().catch(() => {});
  }
}

const closeDialog = async (page) => {
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
};

const runDesktopExtras = !only || only === 'desktop';
for (const vp of VIEWPORTS.filter((v) => !only || v.name === only)) {
  // 1. Signed out
  await section(`${vp.name} · signed out`, async () => {
    const page = await newContext(vp);
    await page.goto(`${base}/login`);
    await page.getByRole('button', { name: 'Sign in' }).waitFor();
    await scan(page, vp, 'sign in');
    await page.getByRole('button', { name: 'Sign in' }).click(); // empty submit shows field errors
    await scan(page, vp, 'sign in, field errors');
    await page.goto(`${base}/register`);
    await page.getByRole('button', { name: 'Create account' }).waitFor();
    await scan(page, vp, 'create account');
    await page.context().close();
  });

  // 2. Onboarding, every step
  await section(`${vp.name} · onboarding`, async () => {
    const page = await newContext(vp);
    await account(page, { onboarded: false });
    await page.goto(`${base}/onboarding`);
    const cont = () => page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel(/I understand what Studyfy stores/).waitFor();
    await scan(page, vp, 'onboarding 1 consent');
    await page.getByLabel(/I understand what Studyfy stores/).check();
    await cont();
    await page.getByRole('heading', { name: 'About you' }).waitFor();
    await scan(page, vp, 'onboarding 2 about you');
    await page.getByText('Undergraduate', { exact: true }).click();
    await cont();
    await page.getByLabel('What matters most to you this term?').waitFor();
    await scan(page, vp, 'onboarding 3 what matters');
    await page.getByLabel('What matters most to you this term?').fill('Pass statistics with a solid grade');
    await cont();
    await page.getByLabel('Hours per week you can realistically study').waitFor();
    await scan(page, vp, 'onboarding 4 time and rest');
    await cont();
    await page.getByRole('group', { name: /What gets in the way/ }).waitFor();
    await scan(page, vp, 'onboarding 5 habits');
    await cont();
    await page.getByLabel('Task 1').waitFor();
    await scan(page, vp, 'onboarding 6 tasks');
    await page.getByLabel('Task 1').fill('Statistics problem set 5');
    await page.getByLabel('Estimate (minutes)').fill('180');
    await page.getByLabel('Due').fill(new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10));
    await page.getByRole('button', { name: 'Finish' }).click();
    await page.getByRole('heading', { name: "Here's what Studyfy will respect" }).waitFor();
    await scan(page, vp, 'onboarding summary');
    await page.context().close();
  });

  // 3. Empty states (onboarded, nothing planned yet)
  await section(`${vp.name} · empty states`, async () => {
    const page = await newContext(vp);
    await account(page);
    for (const [path, screen] of [['/', 'today, empty'], ['/plan', 'plan, empty'], ['/review', 'review, empty'], ['/matters', 'what matters, empty'], ['/profile', 'profile, empty']]) {
      await page.goto(`${base}${path}`);
      await page.getByRole('main').waitFor();
      await scan(page, vp, screen);
    }
    await page.context().close();
  });

  // 4. The demo week: every screen and dialog
  await section(`${vp.name} · demo week`, async () => {
    const page = await newContext(vp);
    const token = await account(page, { demo: true });
    // Today and the next morning pressed below must be study days: the rest day has no check-in, log or session to
    // scan (scripts/demo-day.mjs; the rest day itself is checked by scripts/smoke-restday.mjs).
    await startOnStudyDay(page.request, base, token, { days: 2 });
    await page.goto(`${base}/`);
    await page.getByRole('heading', { name: "How's today looking?" }).waitFor({ timeout: 8000 }).catch(() => {});
    await scan(page, vp, 'today with check-in');
    // The demo clock follows the real one, so late in the day there may be
    // nothing left to log; then the log dialog is scanned after "Next morning".
    const scanLogDialog = async () => {
      const logBtn = page.getByRole('button', { name: /^Log / }).first();
      if (!(await logBtn.count())) return false;
      await logBtn.click();
      await page.getByRole('dialog', { name: 'How did it go?' }).waitFor();
      await scan(page, vp, 'today, log dialog');
      await closeDialog(page);
      return true;
    };
    let logScanned = await scanLogDialog();
    await page.getByRole('button', { name: 'Next morning' }).click();
    const update = page.getByRole('button', { name: 'See the update' });
    if (await update.first().waitFor({ timeout: 8000 }).then(() => true, () => false)) {
      await update.first().click();
      await page.getByRole('dialog').waitFor();
      await scan(page, vp, 'replan preview dialog');
      await page.getByRole('dialog').getByRole('button', { name: 'Use the updated plan' }).click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' }).catch(() => {});
    }
    await scan(page, vp, 'today after update');
    if (!logScanned) logScanned = await scanLogDialog();
    if (!logScanned) check(`${vp.name} · today, log dialog`, false, 'no block to log, so it was not scanned');

    // Study session (6.6): setup, focus, break, finished
    const startSession = page.getByRole('button', { name: /^Start a session: / }).first();
    if (await startSession.count()) {
      await startSession.click();
      await page.getByRole('group', { name: 'Focus for' }).waitFor();
      await scan(page, vp, 'session setup');
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.getByRole('timer', { name: 'Focus time left' }).waitFor();
      await scan(page, vp, 'session focus');
      await page.getByRole('button', { name: 'Pause' }).click();
      await page.getByRole('button', { name: 'Resume' }).waitFor();
      await scan(page, vp, 'session paused');
      await page.getByRole('button', { name: 'Stop here and take the break' }).click();
      await page.getByRole('timer', { name: 'Break time left' }).waitFor();
      await scan(page, vp, 'session break');
      await page.getByRole('button', { name: 'End the break' }).click();
      await page.getByRole('heading', { name: "Break's over" }).waitFor();
      await scan(page, vp, 'session finished');
      await page.getByRole('link', { name: 'Back to Today' }).click();
      await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
    } else {
      check(`${vp.name} · session screens`, false, 'no block to start a session on, so they were not scanned');
    }

    await page.goto(`${base}/plan`);
    await page.getByRole('tab', { name: 'Week' }).waitFor();
    await scan(page, vp, 'plan, week');
    await page.getByRole('button', { name: /Why here\?/ }).first().click();
    await page.getByRole('dialog', { name: 'Why here?' }).waitFor();
    await scan(page, vp, 'plan, why here dialog');
    await closeDialog(page);
    await page.getByRole('tab', { name: 'Day' }).click();
    await scan(page, vp, 'plan, day');

    // Review: each chart has a Chart / Table switch, a group "Show … as" of two buttons with aria-pressed (not tabs).
    // Scan the charts, switch both to Table with those buttons and scan the tables, then switch back to Chart and scan
    // again. A missing switch or table fails here instead of skipping the scan.
    await page.goto(`${base}/review`);
    await page.getByRole('heading', { name: 'Your last 7 days' }).waitFor();
    const switches = ['Show planned and logged time as', 'Show blocks by time of day as'].map((name) => page.getByRole('group', { name, exact: true }));
    const tables = ['Planned and logged time for each of the last 7 days', 'Logged blocks by time of day'].map((name) => page.getByRole('table', { name, exact: true }));
    const showing = async (view) => {
      const pressed = [];
      for (const s of switches) {
        if (!(await s.count())) return false;
        pressed.push(await s.getByRole('button', { name: view, exact: true }).getAttribute('aria-pressed'));
        pressed.push(await s.getByRole('button', { name: view === 'Table' ? 'Chart' : 'Table', exact: true }).getAttribute('aria-pressed'));
      }
      const shown = await Promise.all(tables.map((t) => t.isVisible()));
      return JSON.stringify(pressed) === JSON.stringify(['true', 'false', 'true', 'false']) && shown.every((v) => v === (view === 'Table'));
    };
    const switchTo = async (view) => {
      for (const s of switches) if (await s.count()) await s.getByRole('button', { name: view, exact: true }).click();
      if (view === 'Table') await Promise.all(tables.map((t) => t.waitFor().catch(() => {})));
      return showing(view);
    };
    check(`${vp.name} · review: both charts shown, each with its Chart / Table switch`, await showing('Chart'));
    await scan(page, vp, 'review');
    check(`${vp.name} · review: the Table buttons show both tables`, await switchTo('Table'));
    await scan(page, vp, 'review, table views');
    check(`${vp.name} · review: the Chart buttons bring both charts back`, await switchTo('Chart'));
    await scan(page, vp, 'review, chart views again');

    await page.goto(`${base}/matters`);
    await page.getByRole('button', { name: 'Add task' }).first().waitFor();
    await scan(page, vp, 'what matters');
    await page.getByRole('button', { name: 'Add task' }).first().click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click(); // empty submit shows field errors
    await scan(page, vp, 'what matters, add task dialog with errors');
    await closeDialog(page);
    const split = page.getByRole('button', { name: 'Split', exact: true }).first();
    if (await split.count()) {
      await split.click();
      await page.getByRole('dialog').waitFor();
      await scan(page, vp, 'what matters, split dialog');
      await closeDialog(page);
    }

    await page.goto(`${base}/profile`);
    await page.getByRole('heading', { name: 'What Studyfy has noticed' }).waitFor();
    await scan(page, vp, 'profile');
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('dialog').waitFor();
    await scan(page, vp, 'profile, edit dialog');
    await closeDialog(page);
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.getByRole('dialog').waitFor();
    await scan(page, vp, 'profile, delete dialog');
    await closeDialog(page);
    await page.context().close();
  });
}

// 5. Keyboard (desktop): skip link, visible focus on every Tab stop, Escape returns focus
if (runDesktopExtras) await section('keyboard', async () => {
  const page = await newContext(VIEWPORTS[0]);
  await account(page, { demo: true });
  await page.goto(`${base}/plan`);
  await page.getByRole('tab', { name: 'Week' }).waitFor();
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
  check('first Tab stop is "Skip to content"', first === 'Skip to content', `got "${first}"`);
  const skipVisible = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.width > 1 && r.height > 1; });
  check('skip link is visible when focused', skipVisible);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const inMain = await page.evaluate(() => !!document.activeElement?.closest('main'));
  check('after the skip link, Tab continues inside the main content', inMain);

  await page.goto(`${base}/plan`);
  await page.getByRole('tab', { name: 'Week' }).waitFor();
  const unfocusable = [];
  let stops = 0;
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1) || (s.boxShadow && s.boxShadow !== 'none');
      return { visible, name: `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)}"` };
    });
    if (!info) break;
    stops++;
    if (!info.visible) unfocusable.push(info.name);
  }
  check(`every Tab stop shows a focus indicator (${stops} stops on Plan)`, unfocusable.length === 0, unfocusable.join(', '));

  const why = page.getByRole('button', { name: /Why here\?/ }).first();
  await why.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Why here?' }).waitFor();
  const focusInDialog = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  check('opening a dialog moves focus into it', focusInDialog);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  const backOnTrigger = await page.evaluate(() => /Why here\?/.test(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? ''));
  check('Escape closes the dialog and returns focus to its button', backOnTrigger);
  await page.context().close();
});

// 6. Reduced motion: dialog animation effectively off
if (runDesktopExtras) await section('reduced motion', async () => {
  const page = await newContext(VIEWPORTS[0], { reducedMotion: 'reduce' });
  await account(page, { demo: true });
  await page.goto(`${base}/plan`);
  await page.getByRole('button', { name: /Why here\?/ }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Why here?' });
  await dlg.waitFor();
  const durations = await dlg.evaluate((el) => {
    const all = [el, ...el.querySelectorAll('*'), el.parentElement].filter(Boolean);
    return Math.max(...all.flatMap((e) => {
      const s = getComputedStyle(e);
      return [...s.animationDuration.split(','), ...s.transitionDuration.split(',')].map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000));
    }));
  });
  check('reduced motion: no animation or transition longer than 1 ms in a dialog', durations <= 1, `longest ${durations} ms`);
  await page.context().close();
});

check(`no page or console errors${errors.length ? `: ${errors.slice(0, 5).join(' | ')}` : ''}`, errors.length === 0);
await browser.close();
writeFileSync(`${out}/a11y-report${only ? `-${only}` : ''}.json`, JSON.stringify({ when: new Date().toISOString(), tags: TAGS, scans, results }, null, 2));
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed · ${scans.length} screens scanned · report: ${out}/a11y-report${only ? `-${only}` : ''}.json`);
process.exit(failed ? 1 : 0);
