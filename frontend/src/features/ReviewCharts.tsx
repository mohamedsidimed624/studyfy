import { useState, type ReactNode } from 'react';
import { RestBand, TickIcon, cn } from '../components/ui';
import { duration, shortDay } from '../lib/format';
import type { OutcomeCounts, ReviewDay, ReviewTime, TimeOfDay } from '../lib/types';

/**
 * Two small charts for the weekly review, drawn with plain HTML so every value is also text.
 * Colours: logged time in --color-chart-logged (a validated green), planned time as a light warm-grey bar whose
 * end is marked in --color-chart-marker. Each chart has a table view with the same numbers.
 * Margin (5.8) restyles the frame only: a ruled serif heading with the view switch on its rule, and a rest day the
 * chart marks as kept free drawn as the hatched rest band. The palette is unchanged.
 */

const TIME_LABEL: Record<TimeOfDay, string> = { MORNING: 'Morning', AFTERNOON: 'Afternoon', EVENING: 'Evening' };

/** The chart's title on Margin's 1.5 px ink rule, with its Chart / Table switch at the end of the same rule. */
function ChartHeading({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-b-[1.5px] border-ink pb-1.5">
      <h2 id={id} className="text-section leading-tight text-balance sm:text-2xl">{title}</h2>
      {children}
    </div>
  );
}

/** "2 done · 1 partly done · 1 didn't happen · 1 not logged". Not-logged blocks are unknown, never "missed". */
export function outcomeText(c: OutcomeCounts, skipDone = false): string {
  const parts: string[] = [];
  if (c.done && !skipDone) parts.push(`${c.done} done`);
  if (c.partial) parts.push(`${c.partial} partly done`);
  if (c.missed) parts.push(`${c.missed} didn't happen`);
  if (c.notLogged) parts.push(`${c.notLogged} not logged`);
  return parts.join(' · ');
}

/**
 * The Chart / Table switch: pressed buttons in a group, drawn like the Plan view tabs (44 px targets on phones). When
 * large text leaves no room for both on one line, the second wraps under the first, each as wide as the group. On
 * phones the group's radius is half its one-line height (27 px at normal text size, the same as rounded-full), so a
 * wrapped group keeps its corners around the pills.
 */
function ViewToggle({ table, onChange, label }: { table: boolean; onChange: (t: boolean) => void; label: string }) {
  return (
    <div role="group" aria-label={`Show ${label} as`} className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-[1.6875rem] border border-rule-strong bg-sheet p-1 sm:rounded-full">
      {[false, true].map((t) => (
        <button
          key={String(t)}
          type="button"
          aria-pressed={table === t}
          onClick={() => onChange(t)}
          className={cn(
            'inline-flex min-h-11 min-w-16 grow items-center justify-center gap-1.5 rounded-full border px-4 text-sm sm:min-h-8',
            // Chosen: the pencil wash, ink border and tick of every chosen answer (ChoiceGroup), not the ink fill.
            table === t
              ? 'border-ink bg-pencil-wash font-semibold text-ink shadow-[inset_0_0_0_0.5px_var(--color-ink)]'
              : 'border-transparent text-graphite hover:text-ink',
          )}
        >
          {table === t && <TickIcon size={14} className="shrink-0" />}
          {t ? 'Table' : 'Chart'}
        </button>
      ))}
    </div>
  );
}

function dayNote(d: ReviewDay): string | null {
  if (d.plannedMin > 0 || d.loggedMin > 0) return null;
  if (d.kind === 'REST_DAY') return 'Rest day · kept free';
  if (d.kind === 'OFF') return 'Not a study day';
  return 'Nothing planned';
}

export function PlannedVsLogged({ days, maxMinutesPerDay }: { days: ReviewDay[]; maxMinutesPerDay: number | null }) {
  const [table, setTable] = useState(false);
  const scale = Math.max(60, ...days.map((d) => Math.max(d.plannedMin, d.loggedMin)));
  const pct = (m: number) => `${(m / scale) * 100}%`;
  return (
    <figure aria-labelledby="pvl-h" className="m-0 flex flex-col gap-3">
      <ChartHeading id="pvl-h" title="Planned and logged time, day by day">
        <ViewToggle table={table} onChange={setTable} label="planned and logged time" />
      </ChartHeading>
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Planned and logged time for each of the last 7 days</caption>
            <thead className="text-graphite">
              <tr className="border-b border-rule">
                <th scope="col" className="py-2 pr-3 font-normal">Day</th>
                <th scope="col" className="py-2 pr-3 font-normal">Planned</th>
                <th scope="col" className="py-2 pr-3 font-normal">Logged</th>
                <th scope="col" className="py-2 pr-3 font-normal">Not logged</th>
                <th scope="col" className="py-2 font-normal">Blocks</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date} className="border-b border-rule last:border-0">
                  <th scope="row" className="py-2 pr-3 font-normal text-ink">{shortDay(d.date)}</th>
                  <td className="py-2 pr-3">{duration(d.plannedMin)}</td>
                  <td className="py-2 pr-3">{duration(d.loggedMin)}</td>
                  <td className="py-2 pr-3">{duration(d.notLoggedMin)}</td>
                  <td className="py-2 text-graphite">{dayNote(d) ?? outcomeText(d.counts)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <ul aria-label="Legend" className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-graphite">
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="relative inline-block h-3 w-6 rounded-r-[4px] bg-chart-planned">
                <span className="absolute right-0 top-0 h-3 w-0.5 bg-chart-marker" />
              </span>
              Planned
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="inline-block h-2 w-6 rounded-r-[4px] bg-chart-logged" />
              Logged
            </li>
          </ul>
          <ul className="flex flex-col">
            {days.map((d) => {
              const note = dayNote(d);
              const breakdown = outcomeText(d.counts) || 'Nothing logged';
              const summary = note
                ? `${shortDay(d.date)}: ${note}`
                : `${shortDay(d.date)}: ${duration(d.loggedMin)} logged of ${duration(d.plannedMin)} planned. ${breakdown}.`;
              const restBand = note !== null && d.kind === 'REST_DAY';
              return (
                <li
                  key={d.date}
                  tabIndex={note ? undefined : 0}
                  aria-label={summary}
                  className={cn(
                    'group relative items-center gap-x-3 gap-y-0.5 rounded px-1 py-2 hover:bg-paper focus:bg-paper',
                    // A row without bars (the rest band, "Nothing planned") wraps instead of using the grid: beside the
                    // day, its band or words start where the bars do; when large text leaves no room there, they move
                    // under the day (5.10: "Nothing planned" ran off a 320 px screen with text at 200%).
                    note !== null ? 'flex flex-wrap' : 'grid grid-cols-[5.5rem_1fr] sm:grid-cols-[6.5rem_1fr_12rem]',
                  )}
                >
                  <span className={cn('text-sm text-ink', note !== null && 'w-[5.5rem] shrink-0 sm:w-[6.5rem]')}>{shortDay(d.date)}</span>
                  {restBand ? (
                    // The rest day the chart marks as kept free: the same hatched band as on Today and Plan, its words
                    // on a sheet chip (balanced if a 320 px phone wraps them). Not a study day / nothing planned stay
                    // plain text.
                    <RestBand label={note} className="py-1! grow basis-0 [&>p]:text-balance" />
                  ) : note ? (
                    <span className="text-sm text-graphite">{note}</span>
                  ) : (
                    <>
                      <div aria-hidden="true" className="relative h-5">
                        {d.plannedMin > 0 && (
                          <>
                            <div className="absolute inset-y-0 left-0 rounded-r-[4px] bg-chart-planned" style={{ width: pct(d.plannedMin) }} />
                            {/* As wide as w-0.5 (0.125rem), so it ends at the planned point at any text size. */}
                            <div className="absolute inset-y-0 w-0.5 bg-chart-marker" style={{ left: `calc(${pct(d.plannedMin)} - 0.125rem)` }} />
                          </>
                        )}
                        {d.loggedMin > 0 && (
                          <div
                            className="absolute left-0 top-1.5 h-2 rounded-r-[4px] bg-chart-logged shadow-[0_0_0_2px_var(--color-sheet)]"
                            style={{ width: pct(d.loggedMin) }}
                          />
                        )}
                      </div>
                      <span aria-hidden="true" className="col-start-2 text-sm text-graphite sm:col-start-auto">
                        <strong className="font-semibold text-ink">{duration(d.loggedMin)}</strong> of {duration(d.plannedMin)}
                        {d.overMax && maxMinutesPerDay ? <span className="block text-xs text-amber">More than your {duration(maxMinutesPerDay)} daily limit</span> : null}
                      </span>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-6 left-24 z-10 hidden whitespace-nowrap rounded bg-ink px-2 py-1 text-xs text-sheet group-hover:block group-focus:block sm:left-28"
                      >
                        {breakdown}
                      </span>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <figcaption className="text-sm text-graphite">
        Planned time comes from the plan that applied at that moment. Blocks you didn't log count as not logged: Studyfy doesn't guess what happened.
      </figcaption>
    </figure>
  );
}

export function DoneByTimeOfDay({ byTime }: { byTime: ReviewTime[] }) {
  const [table, setTable] = useState(false);
  return (
    <figure aria-labelledby="tod-h" className="m-0 flex flex-col gap-3">
      <ChartHeading id="tod-h" title="Blocks done, by time of day">
        <ViewToggle table={table} onChange={setTable} label="blocks by time of day" />
      </ChartHeading>
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Logged blocks by time of day</caption>
            <thead className="text-graphite">
              <tr className="border-b border-rule">
                <th scope="col" className="py-2 pr-3 font-normal">Time</th>
                <th scope="col" className="py-2 pr-3 font-normal">Done</th>
                <th scope="col" className="py-2 pr-3 font-normal">Partly</th>
                <th scope="col" className="py-2 pr-3 font-normal">Didn't happen</th>
                <th scope="col" className="py-2 font-normal">Not logged</th>
              </tr>
            </thead>
            <tbody>
              {byTime.map((t) => (
                <tr key={t.time} className="border-b border-rule last:border-0">
                  <th scope="row" className="py-2 pr-3 font-normal text-ink">{TIME_LABEL[t.time]}</th>
                  <td className="py-2 pr-3">{t.counts.done}</td>
                  <td className="py-2 pr-3">{t.counts.partial}</td>
                  <td className="py-2 pr-3">{t.counts.missed}</td>
                  <td className="py-2">{t.counts.notLogged}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {byTime.map((t) => {
            const c = t.counts;
            const logged = c.done + c.partial + c.missed;
            const text = `${c.done} of ${logged} logged blocks done`;
            const rest = outcomeText(c, true);
            return (
              <li key={t.time} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-ink">{TIME_LABEL[t.time]}</span>
                  <span className="text-graphite">
                    {logged > 0 ? <><strong className="font-semibold text-ink">{c.done} of {logged}</strong> done</> : 'No logged blocks'}
                  </span>
                </div>
                {logged > 0 && (
                  <div
                    role="meter"
                    aria-label={`${TIME_LABEL[t.time]}: ${text}`}
                    aria-valuemin={0}
                    aria-valuemax={logged}
                    aria-valuenow={c.done}
                    aria-valuetext={text}
                    className="h-2 overflow-hidden rounded-full bg-chart-track"
                  >
                    <div className="h-full rounded-full bg-chart-logged" style={{ width: `${(c.done / logged) * 100}%` }} />
                  </div>
                )}
                {rest && <span className="text-xs text-graphite">{rest}</span>}
              </li>
            );
          })}
        </ul>
      )}
      <figcaption className="text-sm text-graphite">
        By each block's planned start: morning before 12:00, afternoon until 17:00, evening after. Only blocks you logged count toward “done”.
      </figcaption>
    </figure>
  );
}
