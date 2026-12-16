// Picks the demo day for the browser scripts.
//
// A new demo starts at the real date and time. On the demo week's rest day (Sunday) Today has no check-in, no steps to
// log and no session to start, and late in a study day nothing is left to log. So a script that tests those controls
// first moves the demo clock with "Next morning" (09:00 the next day, the demo bar's button) until the day it tests is
// a study day, and prints the day it chose. It never moves further than that: on a study day before 15:00 most scripts
// start at the real time, as before. The rest day is tested on its own, on purpose, by scripts/smoke-restday.mjs.

const WEEK = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

/** The day of the week `ahead` days after `date` (YYYY-MM-DD). */
export function weekday(date, ahead = 0) {
  const [y, m, d] = date.split('-').map(Number);
  return WEEK[new Date(Date.UTC(y, m - 1, d + ahead)).getUTCDay()];
}

const studyDay = (profile, day) => profile.studyDays.includes(day) && !profile.restDays.includes(day);

/** "Mon 2026-12-14 09:00" for a demo time (YYYY-MM-DDTHH:mm…). */
export const dayLabel = (now) => `${weekday(now.slice(0, 10))[0]}${weekday(now.slice(0, 10)).slice(1, 3).toLowerCase()} ${now.slice(0, 10)} ${now.slice(11, 16)}`;

/**
 * How many "Next morning" moves a script needs from the demo time `now` (YYYY-MM-DDTHH:mm, the student's zone): at
 * least `min`; at least one when it is `lateHour` or later (no steps left today); then more until that day and the
 * `days - 1` days after it are all study days of `profile` (a script that later presses "Next morning" itself asks for
 * 2). Pure, so it can be checked for every day of the week.
 */
export function morningsToStudyDay(now, profile, { days = 1, min = 0, lateHour = 24 } = {}) {
  const date = now.slice(0, 10);
  let n = Math.max(min, Number(now.slice(11, 13)) >= lateHour ? 1 : 0);
  const fits = (start) => Array.from({ length: days }, (_, i) => studyDay(profile, weekday(date, start + i))).every(Boolean);
  while (!fits(n)) {
    n += 1;
    if (n > 7) throw new Error(`the profile has no ${days} study days in a row`);
  }
  return n;
}

/** How many "Next morning" moves reach the first rest day of `profile`: 0 when today already is one. */
export function morningsToRestDay(now, profile) {
  const date = now.slice(0, 10);
  for (let n = 0; n <= 7; n++) if (profile.restDays.includes(weekday(date, n))) return n;
  throw new Error('the profile has no rest day');
}

/** The demo account's simulated time and its study and rest days, read from the API. */
export async function readDemoDay(request, base, token) {
  const get = async (path) => {
    const r = await request.get(`${base}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok()) throw new Error(`GET ${path} -> ${r.status()} ${await r.text()}`);
    return r.json();
  };
  const [demo, profile] = await Promise.all([get('/api/demo'), get('/api/profile')]);
  return { now: demo.now, studyDays: profile.studyDays, restDays: profile.restDays };
}

/**
 * Moves the demo clock `mornings` times with "Next morning" and, if it moved, accepts the new day's update, as a
 * student would after "See the update". Prints the day it lands on; `why` says what the script needs it for. Returns
 * the demo day it lands on and `mornings`, so a page already open knows whether to reload.
 */
export async function moveDemoMornings(request, base, token, mornings, why) {
  const post = async (path, data) => {
    const r = await request.fetch(`${base}${path}`, { method: 'POST', data, headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok()) throw new Error(`POST ${path} -> ${r.status()} ${await r.text()}`);
    return r.status() === 204 ? null : r.json();
  };
  const from = await readDemoDay(request, base, token);
  for (let i = 0; i < mornings; i++) await post('/api/demo/clock', { advance: 'NEXT_MORNING' });
  if (mornings > 0) {
    const preview = await post('/api/adapt/preview');
    if (preview.proposalId) await post(`/api/adapt/${preview.proposalId}/apply`);
  }
  const to = mornings > 0 ? await readDemoDay(request, base, token) : from;
  console.log(`      demo day: ${dayLabel(to.now)} (${why}; started ${dayLabel(from.now)}, ${mornings} "Next morning" move${mornings === 1 ? '' : 's'}; rest days: ${from.restDays.join(', ') || 'none'})`);
  return { ...to, mornings };
}

/** Puts a demo account on a study day (see morningsToStudyDay for the options) and returns its demo time. */
export async function startOnStudyDay(request, base, token, opts = {}) {
  const day = await readDemoDay(request, base, token);
  const n = morningsToStudyDay(day.now, day, opts);
  return moveDemoMornings(request, base, token, n, `a study day${(opts.days ?? 1) > 1 ? `, then ${opts.days - 1} more` : ''}`);
}
