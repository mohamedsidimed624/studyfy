// Browser smoke test of the auth flow against the running dev servers.
// Usage: node scripts/smoke-auth.mjs <screenshotDir>
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto(`${base}/dev/kit`);
await page.screenshot({ path: `${out}/kit-desktop.png`, fullPage: true });

await page.goto(base);
await page.waitForURL('**/login');
console.log('signed-out user redirected to', new URL(page.url()).pathname);
await page.getByRole('button', { name: 'Sign in' }).click();
console.log('empty submit shows errors:', await page.getByText('Email is required').isVisible());
await page.screenshot({ path: `${out}/login-errors.png` });

await page.getByRole('link', { name: 'Create an account' }).click();
const email = `smoke-${Date.now()}@example.test`;
await page.getByLabel('What should we call you?').fill('Amira');
await page.getByLabel('Email').fill(email);
await page.getByLabel('Password').fill('short');
await page.getByRole('button', { name: 'Create account' }).click();
console.log('short password rejected:', await page.getByText('Use at least 8 characters').isVisible());
await page.getByLabel('Password').fill('correct-horse-1');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL('**/onboarding');
console.log('after register ->', new URL(page.url()).pathname);

await page.evaluate(() => localStorage.removeItem('studyfy.token'));
await page.goto(`${base}/login`);
await page.getByLabel('Email').fill(email);
await page.getByLabel('Password').fill('wrong-password');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.getByRole('alert').waitFor();
console.log('wrong password message:', await page.getByRole('alert').innerText());
await page.getByLabel('Password').fill('correct-horse-1');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL((u) => !u.pathname.endsWith('/login'));
console.log('after login ->', new URL(page.url()).pathname);
console.log('console/page errors:', errors.length ? errors : 'none');
await browser.close();
