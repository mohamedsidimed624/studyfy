import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Step 5.10: every text size is in rem (the `--text-*` tokens in index.css, or Tailwind's own rem sizes), so a student
 * who sets a larger default font in the browser gets larger text everywhere. A fixed size in px would ignore that
 * setting. This guard reads the source and fails on any text size written in px:
 * - a Tailwind arbitrary size such as `text-[15px]`;
 * - a CSS `font-size` in px;
 * - a `fontSize` style or attribute given in px or as a bare number (React reads a number as px).
 */
const SRC = join(__dirname);
const FILES = /\.(tsx?|css)$/;
const RULES: Array<[string, RegExp]> = [
  ['Tailwind text size in px', /\btext-\[\s*\d+(\.\d+)?px\s*\]/g],
  ['CSS font-size in px', /font-size\s*:\s*\d+(\.\d+)?px/g],
  ['fontSize in px or as a number', /fontSize\s*[:=]\s*\{?\s*(['"`]\s*\d+(\.\d+)?px|\d)/g],
];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return FILES.test(name) && !name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('text sizes', () => {
  it('reads the source (the guard would pass on nothing otherwise)', () => {
    const files = sources(SRC).map((f) => relative(SRC, f).replace(/\\/g, '/'));
    expect(files).toContain('index.css');
    expect(files).toContain('pages/TodayPage.tsx');
  });

  it('has no text size in px anywhere in src', () => {
    const found: string[] = [];
    for (const file of sources(SRC)) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        for (const [what, rule] of RULES) {
          for (const m of line.matchAll(rule)) found.push(`${relative(SRC, file)}:${i + 1} ${what}: ${m[0]}`);
        }
      });
    }
    expect(found).toEqual([]);
  });

  it('catches the patterns it is meant to catch', () => {
    const hits = (s: string) => RULES.filter(([, r]) => [...s.matchAll(r)].length > 0).map(([w]) => w);
    expect(hits('className="text-[15px] font-semibold"')).toEqual(['Tailwind text size in px']);
    expect(hits('body { font-size: 16px; }')).toEqual(['CSS font-size in px']);
    expect(hits('style={{ fontSize: 14 }}')).toEqual(['fontSize in px or as a number']);
    expect(hits("style={{ fontSize: '13px' }}")).toEqual(['fontSize in px or as a number']);
    expect(hits('className="text-meta" style={{ fontSize: "1rem" }}')).toEqual([]);
    expect(hits('body { font-size: 1rem; }')).toEqual([]);
  });
});
