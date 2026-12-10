// Builds the three direction mockups from the shared content and one stylesheet each.
import { readFileSync, writeFileSync } from 'node:fs';
const content = readFileSync(new URL('./content.html', import.meta.url), 'utf8');
const dirs = { 'a-calm-paper': 'A — Calm Paper', 'b-night-desk': 'B — Night Desk', 'c-clear-grid': 'C — Clear Grid' };
for (const [slug, name] of Object.entries(dirs)) {
  const css = readFileSync(new URL(`./${slug}.css`, import.meta.url), 'utf8');
  writeFileSync(new URL(`./${slug}.html`, import.meta.url),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Studyfy mockup ${name}</title><style>${css}</style></head><body>${content}</body></html>\n`);
}
console.log('built', Object.keys(dirs).join(', '));
