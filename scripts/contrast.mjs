// WCAG 2.x contrast check for the design tokens ("Margin"). Usage: node scripts/contrast.mjs
// Text pairs must be >= 4.5:1; UI component boundaries (borders, meters, focus) >= 3:1.
// Token values are read from the @theme block in frontend/src/index.css, so this check can't drift from the CSS.
// The pairs are those in docs/design/DESIGN_SYSTEM.md §2.3, plus the pairs today's components still use.
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../frontend/src/index.css', import.meta.url), 'utf8');
const theme = css.match(/@theme\s*{([\s\S]*?)\n}/)?.[1] ?? '';
const t = Object.fromEntries([...theme.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
// Colours used by components that are not theme tokens.
t.white = '#ffffff'; // text-white on bg-sage
t.skeleton = '#ece8df'; // DESIGN_SYSTEM §2.3 skeleton ground

const lum = (hex) => {
  const c = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const TEXT = 4.5, UI = 3, REF = 0; // REF rows are reported, not gated
const pairs = [
  // DESIGN_SYSTEM §2.3: text
  ['ink', 'paper', TEXT], ['ink', 'sheet', TEXT], ['graphite', 'paper', TEXT], ['graphite', 'sheet', TEXT],
  ['pencil', 'paper', TEXT], ['pencil', 'sheet', TEXT], ['pencil', 'pencil-wash', TEXT],
  ['sheet', 'ink', TEXT, 'primary button'], ['ink', 'highlight', TEXT], ['sage', 'sheet', TEXT], ['sage', 'sage-wash', TEXT],
  ['amber', 'sheet', TEXT], ['amber', 'amber-wash', TEXT], ['ink', 'amber-wash', TEXT], ['danger', 'sheet', TEXT],
  ['graphite', 'skeleton', TEXT],
  // DESIGN_SYSTEM §2.3: UI boundaries
  ['rule-strong', 'sheet', UI], ['rule-strong', 'paper', UI], ['sage', 'sheet', UI, 'sage border'],
  ['pencil', 'paper', UI, 'focus ring'],
  // Still used by the current components (carried over from the Calm Paper check)
  ['sage', 'paper', TEXT], ['danger', 'danger-soft', TEXT], ['white', 'sage', TEXT], ['ink', 'sage-wash', TEXT],
  ['graphite', 'sage-wash', TEXT], ['graphite', 'amber-wash', TEXT], ['graphite', 'pencil-wash', TEXT],
  ['sage', 'rule', UI, 'meter fill on its track'],
  // Reference only: why the focus ring is drawn 3 px outside the control
  ['pencil', 'ink', REF, 'focus ring against an ink button; the ring is offset, so never measured here'],
];

let fail = 0;
const count = { [TEXT]: 0, [UI]: 0 };
console.log('| Foreground | Background | Ratio | Needs | Result |\n|---|---|---|---|---|');
for (const [f, b, need, note] of pairs) {
  if (!t[f] || !t[b]) { console.log(`| ${f} | ${b} | — | — | FAIL (token missing) |`); fail++; continue; }
  const r = ratio(t[f], t[b]);
  const ok = need === REF || r >= need;
  if (!ok) fail++; else if (need !== REF) count[need]++;
  const label = need === REF ? 'reference' : ok ? 'pass' : 'FAIL';
  console.log(`| ${f} ${t[f]} | ${b} ${t[b]}${note ? ` (${note})` : ''} | ${r.toFixed(2)}:1 | ${need ? `${need}:1` : '—'} | ${label} |`);
}
console.log(`\n${count[TEXT]} text pairs ≥ 4.5:1, ${count[UI]} UI pairs ≥ 3:1, ${fail} failing.`);
process.exit(fail ? 1 : 0);
