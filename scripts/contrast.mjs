// WCAG 2.x contrast check for the design tokens. Usage: node scripts/contrast.mjs
// Text pairs must be >= 4.5:1; UI component boundaries (borders, meters, focus) >= 3:1.
const lum = (hex) => {
  const c = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const t = {
  paper: '#F7F4EE', surface: '#FFFDF9', ink: '#1F2A37', muted: '#59616E', line: '#E4DED3', lineStrong: '#8A8272',
  sage: '#3B6A51', sageSoft: '#E3EEE6', amber: '#7E5210', amberSoft: '#F6EAD3', accent: '#2B5A87', accentSoft: '#E6EEF6',
  danger: '#A3332A', dangerSoft: '#F8E4E1', onSage: '#FFFFFF', meterTrack: '#E4DED3',
};
const pairs = [
  ['ink', 'paper', 4.5], ['ink', 'surface', 4.5], ['muted', 'paper', 4.5], ['muted', 'surface', 4.5],
  ['sage', 'sageSoft', 4.5], ['sage', 'surface', 4.5], ['sage', 'paper', 4.5], ['amber', 'amberSoft', 4.5],
  ['amber', 'surface', 4.5], ['accent', 'surface', 4.5], ['accent', 'paper', 4.5], ['accent', 'accentSoft', 4.5],
  ['danger', 'surface', 4.5], ['danger', 'dangerSoft', 4.5], ['onSage', 'sage', 4.5], ['ink', 'sageSoft', 4.5],
  ['ink', 'amberSoft', 4.5], ['muted', 'sageSoft', 4.5],
  ['lineStrong', 'surface', 3], ['lineStrong', 'paper', 3], ['sage', 'meterTrack', 3], ['accent', 'paper', 3],
];
let fail = 0;
console.log('| Foreground | Background | Ratio | Needs | Result |\n|---|---|---|---|---|');
for (const [f, b, need] of pairs) {
  const r = ratio(t[f], t[b]);
  const ok = r >= need;
  if (!ok) fail++;
  console.log(`| ${f} ${t[f]} | ${b} ${t[b]} | ${r.toFixed(2)}:1 | ${need}:1 | ${ok ? 'pass' : 'FAIL'} |`);
}
process.exit(fail ? 1 : 0);
