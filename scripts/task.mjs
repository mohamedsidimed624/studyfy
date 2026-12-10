// Update a task card and regenerate the board.
// Usage: node scripts/task.mjs <id> <status|-> [actualHours] [note]
//   status: Done | "In Progress" | "In Review" | Blocked | clear (derive Ready/Backlog) | - (unchanged)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'docs/board/tasks.json');
const [id, status, actual, ...noteParts] = process.argv.slice(2);
if (!id) {
  console.error('usage: node scripts/task.mjs <id> <status|-> [actual] [note]');
  process.exit(1);
}
const tasks = JSON.parse(readFileSync(file, 'utf8'));
const task = tasks.find((t) => t.id === id);
if (!task) {
  console.error(`unknown task ${id}`);
  process.exit(1);
}
if (status && status !== '-') {
  if (status === 'clear') delete task.status;
  else task.status = status;
}
if (actual && actual !== '-') task.actual = Number(actual);
if (noteParts.length) task.notes = noteParts.join(' ');

writeFileSync(file, '[\n' + tasks.map((t) => '  ' + JSON.stringify(t)).join(',\n') + '\n]\n');
execFileSync(process.execPath, [join(root, 'scripts/board.mjs')], { stdio: 'inherit' });
