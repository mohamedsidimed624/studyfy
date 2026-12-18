/** "2 h 10 min", "45 min", "3 h". */
export function duration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const longFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** Parses an ISO date (yyyy-mm-dd) as a local calendar date, not UTC midnight. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function shortDay(iso: string): string {
  return dayFmt.format(parseDate(iso));
}

export function longDay(iso: string): string {
  return longFmt.format(parseDate(iso));
}

export function hhmm(time: string): string {
  return time.slice(0, 5);
}

export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function titleCase(s: string): string {
  return s.charAt(0) + s.slice(1).toLowerCase();
}

/**
 * A time ratio in words, against the student's estimate: "about 40% longer than you estimated", "about 10% shorter
 * than your estimate", "about twice as long as you estimated". Rounded to the nearest 5%; within 2.5% it is "close
 * to" the estimate. `base` is how the estimate is named: what the student estimated, or the estimate itself.
 */
export function ratioWords(ratio: number, base: 'you estimated' | 'your estimate'): string {
  const than = base === 'you estimated' ? 'what you estimated' : 'your estimate';
  if (!Number.isFinite(ratio) || ratio <= 0) return '';
  if (ratio >= 1.95) {
    const times = Math.round(ratio * 2) / 2;
    return `about ${times === 2 ? 'twice' : `${times} times`} as long as ${base}`;
  }
  const pct = Math.round(Math.abs(ratio - 1) * 20) * 5;
  if (pct === 0) return `close to ${than}`;
  return `about ${pct}% ${ratio > 1 ? 'longer' : 'shorter'} than ${base}`;
}
