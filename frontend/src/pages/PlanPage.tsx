import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMediaQuery, useNotesRow } from '../components/MarginColumn';
import {
  Banner, Button, Chip, Dialog, EmptyState, Eyebrow, MarginNote, RestBand, RoomLine, SectionHeading, Skeleton, TabsContent, TabsList,
  TabsRoot, TickIcon, cn,
} from '../components/ui';
import { ReplanDialog } from '../features/ReplanDialog';
import { duration, hhmm, longDay, parseDate, shortDay, todayIso } from '../lib/format';
import { goalTitleFor } from '../lib/goals';
import { DAY_SHORT, PREFERRED_TIME_LABEL } from '../lib/options';
import { dayLoads, openByDefault, planToday, weekFit, type DayLoadView, type WeekFit } from '../lib/plan';
import { useDemo, useGeneratePlan, useGoals, usePlan, useTasks } from '../lib/queries';
import type { DayLoad, Plan, PlanBlock } from '../lib/types';

/** Logged blocks show what happened; "not logged" is neutral and shown as nothing. */
const STATUS_TEXT: Record<PlanBlock['status'], string> = { PLANNED: '', NOT_LOGGED: '', DONE: 'done', PARTIAL: 'partly done', MISSED: "didn't happen" };

const weekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayNumFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** The week grid from here; below it, day rows (DESIGN_SYSTEM §4). */
const GRID_QUERY = '(min-width: 1024px)';
/** A day off's grid column (rem): the band with its vertical label, and the date ("19 Dec") on one line above it. */
const OFF_COLUMN_REM = 2.75;
// The padding around grid text, in px at a 16 px root (rem in the page, so it grows with the text), and the borders
// (px, which don't). useWeekFit scales the first by the root font size.
/** Around a grid title line: the column's px-1 on each side, and the block's px-1. Plus its 1 px border each side. */
const TITLE_PADDING = 16;
/** Around a study column's other lines (the load words, the chips): the column's px-1 on each side. */
const COLUMN_PADDING = 8;
/** A Chip ("Lighter day", "Near limit"): 13 px medium text with px-2.5 on each side. Plus its 1 px border each side. */
const CHIP_PADDING = 20;

export function PlanPage() {
  const plan = usePlan();
  const generate = useGeneratePlan();
  const envelope = plan.data;

  // The very first plan is made automatically (once); replacing an existing plan always needs a click.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (envelope && envelope.plan === null && !autoStarted.current) {
      autoStarted.current = true;
      generate.mutate();
    }
  }, [envelope, generate]);

  const p = envelope?.plan ?? null;
  const [replan, setReplan] = useState(false);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-1">
        <Eyebrow>Your plan</Eyebrow>
        <h1 className="text-title leading-[1.05] lg:text-5xl">This week</h1>
        {p && (
          <p className="mt-1 text-ui text-graphite">
            {shortDay(p.days[0]?.date ?? p.startDate)} – {shortDay(p.days[p.days.length - 1]?.date ?? p.startDate)} · built from your limits and tasks
          </p>
        )}
      </header>

      {(plan.isPending || (envelope?.plan === null && !generate.isError)) && <Skeleton className="h-64" label="Building your plan" />}
      {(plan.isError || generate.isError) && (
        <Banner tone="error" role="alert" title="Could not load your plan">
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => (plan.isError ? plan.refetch() : generate.mutate())}>Try again</Button>
        </Banner>
      )}

      {p && envelope?.stale && (
        <Banner tone="info" role="status" title="Something changed since this plan was made">
          <div className="flex flex-wrap items-center gap-3">
            <span>See what an update would change. Nothing moves until you accept it.</span>
            <Button size="sm" onClick={() => setReplan(true)}>See the update</Button>
          </div>
        </Banner>
      )}

      {p && <PlanBody plan={p} />}
      <ReplanDialog open={replan} onOpenChange={setReplan} />
    </div>
  );
}

function PlanBody({ plan }: { plan: Plan }) {
  const [why, setWhy] = useState<PlanBlock | null>(null);
  const demo = useDemo();
  const today = planToday(demo.data, todayIso());
  // The Day view shows today (or the plan's first day) until the student picks a day or a block.
  const [dayPick, setDay] = useState<string | null>(null);
  const day = dayPick ?? plan.days.find((d) => d.date === today)?.date ?? plan.days[0]?.date ?? plan.startDate;
  const [view, setView] = useState('week');
  const byDay = useMemo(() => {
    const m = new Map<string, PlanBlock[]>();
    plan.blocks.forEach((b) => m.set(b.date, [...(m.get(b.date) ?? []), b]));
    return m;
  }, [plan.blocks]);
  const nothingToPlan = plan.blocks.length === 0 && plan.unscheduled.length === 0;
  const noRoom = plan.unscheduled.filter((u) => u.reason !== 'ESTIMATE_USED_UP');
  const usedUp = plan.unscheduled.filter((u) => u.reason === 'ESTIMATE_USED_UP');

  // "For: ‹goal›" from the task and goal lists the page can already read (C2); nothing while they load or fail.
  const tasks = useTasks();
  const goals = useGoals();
  const goalOf = (b: PlanBlock) => goalTitleFor(b.taskId, tasks.data, goals.data);

  // The week has the page's whole width (no Notes column on Plan): a block's reasons open in the "Why here?" dialog,
  // and the block stays marked in the grid afterwards, so the student keeps their place.
  const grid = useMediaQuery(GRID_QUERY);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const open = (b: PlanBlock) => {
    setDay(b.date);
    setPickedId(b.id);
    setWhy(b);
  };
  const whyGoal = why ? goalOf(why) : null;
  const loads = useMemo(() => dayLoads(plan.days), [plan.days]);
  // Every title word stays whole in the grid: its columns are at least as wide as their widest word, and a week that
  // can't fit that way uses the day rows (lib/plan weekFit).
  const fit = useWeekFit(plan, byDay, loads.byDate, !loads.allNear);

  return (
    <>
      <Verdict plan={plan} />

      {nothingToPlan ? (
        <EmptyState title="Nothing to plan yet" action={<Link to="/matters" className="font-semibold">Add a task in What matters</Link>}>
          Add what you need to do and Studyfy will check it fits your week before planning it.
        </EmptyState>
      ) : (
        <TabsRoot value={view} onValueChange={setView} className="flex flex-col gap-4">
          <TabsList label="Plan view" tabs={[{ value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} />
          <TabsContent value="week" className="flex flex-col gap-3">
            {loads.usualLimit !== null && (
              <p className="text-sm text-graphite">
                Daily limit {duration(loads.usualLimit)}.{' '}
                {loads.allNear ? 'Every day with work planned is at or near its limit.' : 'A day close to its limit is marked “Near limit”.'}
              </p>
            )}
            {grid && fit?.layout !== 'rows' ? (
              <WeekGrid plan={plan} byDay={byDay} loads={loads.byDate} chips={!loads.allNear} today={today} fit={fit} pickedId={pickedId} onWhy={open} onDay={setDay} />
            ) : (
              // A new plan, or a new day, starts again from today's three open days.
              <WeekRows key={`${plan.version}-${today}`} plan={plan} byDay={byDay} loads={loads.byDate} chips={!loads.allNear} today={today} goalOf={goalOf} onWhy={open} onDay={setDay} />
            )}
            {/* The protected evening once for the whole week, not on every day. */}
            {plan.limits.noStudyAfter && plan.days.some((d) => d.status === 'STUDY') && (
              <RestBand label={`Free after ${hhmm(plan.limits.noStudyAfter)}`}>Every study evening stays free.</RestBand>
            )}
          </TabsContent>
          <TabsContent value="day">
            <DayDetail plan={plan} date={day} today={today} onDate={setDay} blocks={byDay.get(day) ?? []} goalOf={goalOf} onWhy={setWhy} />
          </TabsContent>
        </TabsRoot>
      )}

      {noRoom.length > 0 && (
        <section aria-labelledby="later-h" className="flex flex-col gap-1.5 rounded-md border-[1.5px] border-dashed border-rule-strong px-3.5 py-3 sm:px-4">
          <h2 id="later-h" className="font-sans text-base font-bold leading-normal tracking-normal">Not planned this week</h2>
          <p className="text-sm text-graphite">Studyfy didn't squeeze these in, so your limits stay intact.</p>
          <ul className="flex flex-col">
            {noRoom.map((u) => (
              <li key={u.taskId} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-rule py-2.5 first:mt-1">
                <span className="font-semibold">{u.title}</span>
                <span className="text-sm text-graphite tabular-nums">· {duration(u.minutes)}</span>
                <span className="basis-full text-sm">{u.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {usedUp.length > 0 && (
        <section aria-labelledby="used-up-h" className="flex flex-col gap-1.5 rounded-md border-[1.5px] border-dashed border-rule-strong px-3.5 py-3 sm:px-4">
          <h2 id="used-up-h" className="font-sans text-base font-bold leading-normal tracking-normal">Estimate used up</h2>
          <p className="text-sm text-graphite">
            You've logged the time these were expected to take, so no more is planned for them. Tick them off if they're finished, or give them a bigger estimate, in <Link to="/matters">What matters</Link>.
          </p>
          <ul className="flex flex-col">
            {usedUp.map((u) => (
              <li key={u.taskId} className="border-t border-rule py-2.5 font-semibold first:mt-1">{u.title}</li>
            ))}
          </ul>
        </section>
      )}

      <ProfileShaped plan={plan} />

      <Dialog open={why !== null} onOpenChange={(o) => !o && setWhy(null)} title="Why here?"
        description={why ? `${why.title} · ${longDay(why.date)}, ${hhmm(why.start)}–${hhmm(why.end)}` : undefined}>
        {why && (
          <div className="flex flex-col gap-3">
            {/* The goal this block serves (C2): a line of its own, not part of the description or the reasons list. */}
            {whyGoal && <p className="text-sm text-graphite">For your goal: {whyGoal}</p>}
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
              {why.reasons.map((r, i) => <li key={i}>{r.text}</li>)}
            </ul>
          </div>
        )}
      </Dialog>
    </>
  );
}

/** A folding line inside the verdict sheet ("By deadline", "Ways to make room"): closed until the student opens it. */
const FOLD_SUMMARY =
  "flex min-h-11 w-fit cursor-pointer items-center gap-2 font-semibold before:inline-block before:text-graphite before:content-['›'] group-open:before:rotate-90 sm:min-h-8 [&::-webkit-details-marker]:hidden";

/**
 * The feasibility verdict: a sheet with a 3 px rule on its left, sage when the week fits and amber otherwise. A title
 * and one sentence; the numbers per deadline and the ways to make room fold beneath it.
 */
function Verdict({ plan }: { plan: Plan }) {
  const need = duration(plan.requiredMin);
  const have = duration(plan.availableMin);
  const checks = plan.checks.filter((c) => c.requiredMin > 0);
  const byDeadline = checks.length > 0 && (
    <details className="group text-sm">
      <summary className={FOLD_SUMMARY}>By deadline</summary>
      <ul className="flex flex-col">
        {checks.map((c) => (
          <li key={c.due} className="border-b border-rule py-1.5 tabular-nums last:border-b-0">
            Due {shortDay(c.due)}: needs {duration(c.requiredMin)}, {duration(c.availableMin)} available
            {c.verdict === 'OVERCOMMITTED' ? ' — more than fits' : c.verdict === 'TIGHT' ? ' — tight' : ''}
          </li>
        ))}
      </ul>
    </details>
  );
  const options = plan.verdict !== 'ON_TRACK' && plan.options.length > 0 && (
    <details className="group text-ui">
      <summary className={FOLD_SUMMARY}>Ways to make room</summary>
      <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
        {plan.options.map((o, i) => (
          <li key={i}>
            {o.text}
            {o.minutesFreed > 0 && <span className="text-graphite"> (frees about {duration(o.minutesFreed)})</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-graphite">
        You can change due dates, scope or importance in <Link to="/matters">What matters</Link>, then update the plan.
      </p>
    </details>
  );
  // Week totals can hide the problem: time after the last deadline counts in "available" but can't help. Name the
  // first deadline that doesn't fit instead (checks are cumulative: everything due by that day).
  const short = checks.find((c) => c.verdict === 'OVERCOMMITTED');
  const [title, sentence] =
    plan.verdict === 'ON_TRACK' ? ['This week fits', `About ${need} of work before its deadlines, and ${have} within your limits.`]
    : plan.verdict === 'TIGHT' ? ['This week is tight', `It fits, with little to spare: about ${need} needed and ${have} available.`]
    : ['More work than time this week', short
      ? `Work due by ${shortDay(short.due)} needs about ${duration(short.requiredMin)}; your limits give ${duration(short.availableMin)} before then.`
      : `Your tasks need about ${need} before their deadlines; your limits give ${have}.`];
  return (
    <div role="status"
      className={cn('flex flex-col gap-1.5 rounded-md border border-rule border-l-[3px] bg-sheet px-4 py-4 sm:px-5', plan.verdict === 'ON_TRACK' ? 'border-l-sage' : 'border-l-amber')}>
      <h2 className="text-2xl leading-tight lg:text-lead">{title}</h2>
      <p className="max-w-prose text-ui leading-[1.45]">{sentence}</p>
      {(byDeadline || options) && <div className="flex flex-col gap-0.5">{byDeadline}{options}</div>}
    </div>
  );
}

function dayHeading(date: string) {
  const d = parseDate(date);
  return { weekday: weekdayFmt.format(d), date: dayNumFmt.format(d) };
}

const studyOf = (blocks: PlanBlock[]) => blocks.filter((b) => b.kind !== 'BREAK');
/** "40 min · review · done": the block's length, then what kind it is and what happened, if anything. */
const blockMeta = (b: PlanBlock) => `${duration(b.minutes)}${b.kind === 'REVIEW' ? ' · review' : ''}${STATUS_TEXT[b.status] ? ` · ${STATUS_TEXT[b.status]}` : ''}`;

/** A rest day or a day that isn't a study day: nothing is ever planned on it. */
const isDayOff = (d: DayLoad) => d.status === 'REST_DAY' || d.status === 'NOT_A_STUDY_DAY';

/**
 * The page's fonts change text widths: a number that moves each time they finish loading, so widths are measured
 * again in the real font.
 */
function useFontsLoaded(): number {
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    let live = true;
    const again = () => live && setLoaded((n) => n + 1);
    const family = getComputedStyle(document.body).fontFamily;
    Promise.all(['600 13px', '600 14px', '400 12px', '500 13px'].map((f) => document.fonts.load(`${f} ${family}`))).then(again, again);
    document.fonts.addEventListener('loadingdone', again);
    return () => {
      live = false;
      document.fonts.removeEventListener('loadingdone', again);
    };
  }, []);
  return loaded;
}

/**
 * How the desktop week fits (lib/plan weekFit), from text widths measured in the page's own font: for each study day,
 * its widest title word at the meta and caption sizes (plus the padding around it), or its widest other unbreakable
 * piece (a length such as "2 h 20 min" in the load words, a chip) if wider. Sizes and padding follow the root font
 * size, so larger text in the browser's settings gets wider columns (or the day rows). `null` until the shell's row is
 * measured (or outside the shell).
 */
function useWeekFit(plan: Plan, byDay: Map<string, PlanBlock[]>, loads: Map<string, DayLoadView>, chips: boolean): WeekFit | null {
  const row = useNotesRow();
  const fonts = useFontsLoaded();
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const scale = rootPx / 16;
  const columns = useMemo(() => {
    void fonts;
    const family = getComputedStyle(document.body).fontFamily;
    const ctx = document.createElement('canvas').getContext('2d');
    // Rounded up, plus 1 px: canvas and layout may differ by a fraction.
    const width = (weight: number, px: number, text: string) => {
      if (!ctx) return 0;
      ctx.font = `${weight} ${px * scale}px ${family}`;
      return Math.ceil(ctx.measureText(text).width) + 1;
    };
    const chip = (text: string) => width(500, 13, text) + CHIP_PADDING * scale + 2;
    return plan.days.map((d) => {
      if (isDayOff(d)) return null;
      const words = studyOf(byDay.get(d.date) ?? []).flatMap((b) => b.title.split(/\s+/).filter(Boolean));
      const title = (px: number) => Math.max(0, ...words.map((w) => width(600, px, w))) + TITLE_PADDING * scale + 2;
      const load = loads.get(d.date);
      const pieces = (load?.words ?? '').split(LENGTH).flatMap((p, i) => (i % 2 ? [p] : p.split(/\s+/)));
      const other = Math.max(
        0, ...pieces.map((p) => width(400, 12, p)), d.lowEnergy ? chip('Lighter day') : 0, chips && load?.near ? chip('Near limit') : 0,
      ) + COLUMN_PADDING * scale;
      return { px13: Math.max(title(13), other), px14: Math.max(title(14), other) };
    });
  }, [plan.days, byDay, loads, chips, fonts, scale]);
  if (!row) return null;
  return weekFit({
    columns, offColumn: OFF_COLUMN_REM * rootPx, row: row.width, gap: row.gap,
    notes: { open: false, possible: false, usual: 0, min: 0 }, scale,
  });
}

/**
 * Desktop (from 1024 px): the week as seven ruled columns. Days off take a slim column with the band's label running
 * vertically, "Rest day — protected" in one unbroken line. A study column is never narrower than its widest title
 * word (`fit`), so titles wrap between whole words only; columns stay even when there is room, and when there isn't,
 * a column with a long word keeps its minimum and the others share the rest.
 */
function WeekGrid({ plan, byDay, loads, chips, today, fit, pickedId, onWhy, onDay }: {
  plan: Plan;
  byDay: Map<string, PlanBlock[]>;
  loads: Map<string, DayLoadView>;
  /** "Near limit" chips on the days near their limit; off in a full week (said once above the grid). */
  chips: boolean;
  today: string;
  fit: WeekFit | null;
  pickedId: number | null;
  onWhy: (b: PlanBlock) => void;
  onDay: (date: string) => void;
}) {
  return (
    <div className="grid grid-cols-7 border-t-[1.5px] border-ink"
      style={{ gridTemplateColumns: plan.days.map((d, i) => (isDayOff(d) ? `${OFF_COLUMN_REM}rem` : `minmax(${fit?.columns[i] ?? 0}px,1fr)`)).join(' ') }}>
      {plan.days.map((d, i) => {
        const h = dayHeading(d.date);
        const isToday = d.date === today;
        const study = studyOf(byDay.get(d.date) ?? []);
        return (
          <section key={d.date} aria-label={`${h.weekday} ${h.date}`} onFocus={() => onDay(d.date)}
            className={cn('flex min-w-0 flex-col gap-2 pb-4 pt-2.5', isDayOff(d) ? 'px-0.5' : 'px-1', i > 0 && 'border-l border-rule', isToday && 'bg-sheet')}>
            <p className="flex flex-col">
              <span className="font-serif text-lg font-semibold leading-tight">{h.weekday}</span>
              <span className={cn('text-meta', isToday ? 'font-semibold text-ink' : 'text-graphite')}>{isToday ? 'Today' : h.date}</span>
            </p>
            {/* The label runs bottom to top in one line, so no width breaks it; it is the same text as elsewhere. Its
                chip keeps 1 px at the sides so the slim band still shows the hatch either side of it. */}
            {isDayOff(d) && (
              <RestBand className="min-h-40 flex-1 items-center! px-[3px]! py-2! [&>p]:px-px"
                label={<span className="inline-block rotate-180 whitespace-nowrap py-1 align-top [writing-mode:vertical-rl]">
                  {d.status === 'REST_DAY' ? 'Rest day — protected' : 'Not a study day'}
                </span>} />
            )}
            {d.status === 'NO_TIME_TODAY' && <p className="text-sm text-graphite">No study time left today</p>}
            {d.status === 'STUDY' && (
              <>
                <DayRoom day={d} load={loads.get(d.date)} chip={chips} label={`${h.weekday} load`} wordsClass="text-xs" />
                {d.lowEnergy && <Chip tone="amber">Lighter day</Chip>}
                {study.length > 0 && (
                  <ul className="flex flex-col gap-1">
                    {study.map((b) => (
                      <li key={b.id}>
                        {/* The visible text is the button's name (WCAG 2.5.3), so speech users can say what they see. */}
                        <button type="button" onClick={() => onWhy(b)}
                          className={cn(
                            'flex w-full flex-col rounded-[4px] border px-1 py-1.5 text-left hover:border-pencil',
                            b.id === pickedId ? 'border-pencil bg-pencil-wash' : 'border-transparent',
                            b.status === 'DONE' && 'text-graphite',
                          )}>
                          <span className="text-xs tabular-nums text-graphite">{hhmm(b.start)}</span>{' '}
                          {/* One size for the whole grid: 13 px when its columns are narrow (`fit`). Words wrap whole
                              (no hyphenation); the column is never narrower than its widest word. */}
                          <span className={cn('font-semibold leading-snug break-words', fit?.titlePx === 14 ? 'text-caption' : 'text-meta')}>{b.title}</span>{' '}
                          <span className="text-xs text-graphite">{blockMeta(b)}</span>
                          <span className="sr-only">. Why here?</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {study.length === 0 && <p className="text-sm text-graphite">Free</p>}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

/**
 * Phones and tablets (below 1024 px), and a desktop week whose words can't stay whole in seven columns: one ruled row
 * per day. Today and the next two days start open.
 */
function WeekRows({ plan, byDay, loads, chips, today, goalOf, onWhy, onDay }: {
  plan: Plan;
  byDay: Map<string, PlanBlock[]>;
  loads: Map<string, DayLoadView>;
  chips: boolean;
  today: string;
  goalOf: (b: PlanBlock) => string | null;
  onWhy: (b: PlanBlock) => void;
  onDay: (date: string) => void;
}) {
  const [open, setOpen] = useState(() => openByDefault(plan.days, today));
  const toggle = (date: string) => setOpen((s) => {
    const next = new Set(s);
    if (!next.delete(date)) next.add(date);
    return next;
  });
  const ids = useId();
  return (
    <div className="flex flex-col border-t-[1.5px] border-ink">
      {plan.days.map((d) => {
        const h = dayHeading(d.date);
        const isToday = d.date === today;
        const study = studyOf(byDay.get(d.date) ?? []);
        const foldable = d.status === 'STUDY' && study.length > 0;
        const isOpen = !foldable || open.has(d.date);
        const listId = `${ids}-${d.date}`;
        const load = loads.get(d.date);
        const name = (
          <>
            <span className="font-serif text-day font-semibold leading-tight">{h.weekday} {h.date}</span>
            {isToday && <span className="text-meta font-semibold text-ink">Today</span>}
          </>
        );
        return (
          <section key={d.date} aria-label={`${h.weekday} ${h.date}`} onFocus={() => onDay(d.date)} className="flex flex-col gap-2 border-b border-rule py-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              {foldable ? (
                <button type="button" aria-expanded={isOpen} aria-controls={listId} onClick={() => toggle(d.date)}
                  className="-mx-1 flex min-h-11 grow items-center gap-2 rounded-md px-1 text-left">
                  <span aria-hidden="true" className={cn('inline-block w-3 text-graphite transition-transform', isOpen && 'rotate-90')}>›</span>
                  {name}
                </button>
              ) : (
                <p className="flex min-h-11 items-center gap-2">{name}</p>
              )}
              {d.status === 'STUDY' && load?.words && <span className="text-meta text-graphite tabular-nums">{load.words}</span>}
            </div>
            {d.status === 'REST_DAY' && <RestBand label="Rest day — protected" />}
            {d.status === 'NOT_A_STUDY_DAY' && <RestBand label="Not a study day" />}
            {d.status === 'NO_TIME_TODAY' && <p className="text-sm text-graphite">No study time left today</p>}
            {d.status === 'STUDY' && (
              <>
                {load?.near && <NearLimit day={d} chip={chips} label={`${h.weekday} load`} />}
                {d.lowEnergy && <Chip tone="amber">Lighter day</Chip>}
                {study.length === 0 && <p className="text-sm text-graphite">Free</p>}
                {foldable && (
                  <div id={listId} hidden={!isOpen} className="flex flex-col gap-2">
                    <ul className="flex flex-col">
                      {study.map((b) => {
                        const goal = goalOf(b);
                        return (
                          <li key={b.id} className="border-b border-rule last:border-b-0">
                            <button type="button" onClick={() => onWhy(b)}
                              className={cn('flex min-h-11 w-full flex-wrap items-baseline gap-x-3 py-2 text-left', b.status === 'DONE' && 'text-graphite')}>
                              <span className="w-[86px] shrink-0 text-meta tabular-nums text-graphite">{hhmm(b.start)}–{hhmm(b.end)}</span>{' '}
                              <span className="min-w-0 flex-1 text-ui font-semibold leading-snug break-words">{b.title}</span>{' '}
                              {/* Beside the title; under it, to the right, when large text leaves no room (5.10). */}
                              <span className="ml-auto shrink-0 text-right text-meta text-graphite">{blockMeta(b)}</span>
                              <span className="sr-only">. Why here?</span>
                            </button>
                            {/* The goal it serves (C2): outside the button, so its name stays "‹title› … Why here?". */}
                            {goal && <p className="-mt-1 line-clamp-2 pb-2 pl-[98px] text-meta text-graphite">For: {goal}</p>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** A day's load in the week grid: "{planned} planned" (and its own limit, if it differs), the bar only near the limit. */
function DayRoom({ day, load, chip, label, wordsClass }: { day: DayLoad; load: DayLoadView | undefined; chip: boolean; label: string; wordsClass?: string }) {
  if (!load?.words) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className={cn('text-graphite tabular-nums', wordsClass)}><KeepTogether text={load.words} /></p>
      {load.near && <NearLimit day={day} chip={chip} label={label} />}
    </div>
  );
}

/**
 * A day at 95 % of its limit or more: the compact bar (a meter, its numbers spoken), under an amber "Near limit" chip
 * unless the whole week is full (`chip` false).
 */
function NearLimit({ day, chip, label }: { day: DayLoad; chip: boolean; label: string }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      {chip && <Chip tone="amber">Near limit</Chip>}
      <div className="w-full">
        <RoomLine size="compact" measure="planned" showText={false} done={0} planned={day.plannedMin} limit={day.capacityMin} label={label} />
      </div>
    </div>
  );
}

/** A length such as "2 h 20 min", which never splits across lines. */
const LENGTH = /(\d+ h \d+ min|\d+ h|\d+ min)/;

/** Lets a narrow column wrap the words but never split a length such as "2 h 20 min" across lines. */
function KeepTogether({ text }: { text: string }) {
  return text.split(LENGTH).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}

function DayDetail({ plan, date, today, onDate, blocks, goalOf, onWhy }: {
  plan: Plan;
  date: string;
  today: string;
  onDate: (d: string) => void;
  blocks: PlanBlock[];
  goalOf: (b: PlanBlock) => string | null;
  onWhy: (b: PlanBlock) => void;
}) {
  const day = plan.days.find((d) => d.date === date);
  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Choose a day" className="flex flex-wrap gap-2">
        {plan.days.map((d) => {
          const h = dayHeading(d.date);
          const on = d.date === date;
          return (
            // Chosen: pencil-wash with an ink border and a tick, as every choice in Margin (solid ink is for actions).
            <button key={d.date} type="button" aria-pressed={on} onClick={() => onDate(d.date)}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm tabular-nums sm:min-h-9',
                on ? 'border-ink bg-pencil-wash font-semibold text-ink shadow-[inset_0_0_0_0.5px_var(--color-ink)]' : 'border-rule-strong bg-sheet hover:bg-paper',
                d.date === today && !on && 'font-semibold',
              )}>
              {on && <TickIcon size={14} />}
              {h.weekday} {h.date}
            </button>
          );
        })}
      </div>
      <section aria-labelledby="day-h" className="@container flex flex-col gap-3">
        <SectionHeading id="day-h" variant="serif">{longDay(date)}</SectionHeading>
        {day?.status === 'STUDY' && (
          <RoomLine measure="planned" done={0} planned={day.plannedMin} limit={day.capacityMin} label="Planned load" />
        )}
        {day?.status === 'REST_DAY' && <RestBand label="Rest day — protected">Nothing is ever planned on your rest days.</RestBand>}
        {day?.status === 'NOT_A_STUDY_DAY' && <RestBand label="Not one of your study days" />}
        {day?.status === 'NO_TIME_TODAY' && <p className="text-graphite">No study time left today within your limits.</p>}
        {day?.status === 'STUDY' && blocks.length === 0 && <p className="text-graphite">Nothing planned — this day is free.</p>}
        {blocks.length > 0 && (
          <ol className="flex flex-col">
            {blocks.map((b) => (b.kind === 'BREAK' ? (
              <li key={b.id} className="flex items-center gap-3 py-2 text-meta text-graphite @min-[620px]:text-sm">
                <span className="shrink-0 tabular-nums @min-[620px]:w-24">{hhmm(b.start)}</span>
                <span className="flex-1 border-t border-dashed border-rule-strong" aria-hidden="true" />
                <span>{duration(b.minutes)} break</span>
              </li>
            ) : (
              <DayBlockRow key={b.id} block={b} goal={goalOf(b)} onWhy={onWhy} />
            )))}
          </ol>
        )}
        {day?.status === 'STUDY' && plan.limits.noStudyAfter && (
          <RestBand label={`From ${hhmm(plan.limits.noStudyAfter)} — protected`}>Your evening stays free.</RestBand>
        )}
      </section>
    </div>
  );
}

/** One block in the day view: time, title, length (and goal), then the first reason with the existing "Why here?". */
function DayBlockRow({ block: b, goal, onWhy }: { block: PlanBlock; goal: string | null; onWhy: (b: PlanBlock) => void }) {
  const time = `${hhmm(b.start)}–${hhmm(b.end)}`;
  const reason = b.reasons[0]?.text;
  const done = b.status === 'DONE';
  const whyButton = <Button size="sm" variant="ghost" className="-ml-3" onClick={() => onWhy(b)}>Why here?</Button>;
  return (
    <li className={cn(
      'flex flex-col gap-1.5 border-b border-rule py-3.5',
      '@min-[620px]:grid @min-[620px]:grid-cols-[96px_minmax(0,1fr)_minmax(0,240px)] @min-[620px]:gap-x-4',
      b.kind === 'REVIEW' && 'bg-pencil-wash/40',
    )}>
      <span className="hidden pt-0.5 text-ui tabular-nums text-graphite @min-[620px]:block">{time}</span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-x-3">
          <p className={cn('min-w-0 text-item font-semibold leading-snug break-words', done && 'text-graphite')}>{b.title}</p>
          <span className="shrink-0 text-sm tabular-nums text-graphite @min-[620px]:hidden">{time}</span>
        </div>
        <p className="text-meta text-graphite tabular-nums @min-[620px]:text-sm">
          {duration(b.minutes)}{b.kind === 'REVIEW' ? ' · short spaced review' : ''}{STATUS_TEXT[b.status] ? ` · ${STATUS_TEXT[b.status]}` : ''}
        </p>
        {goal && <p className="line-clamp-2 text-meta text-graphite @min-[620px]:text-sm">For: {goal}</p>}
      </div>
      <div>
        {reason ? <MarginNote action={whyButton}>{reason}</MarginNote> : whyButton}
      </div>
    </li>
  );
}

function ProfileShaped({ plan }: { plan: Plan }) {
  const l = plan.limits;
  const calibrated = Object.entries(plan.ratios).filter(([, r]) => r !== undefined && Math.abs(r - 1) >= 0.05);
  return (
    <section aria-labelledby="shaped-h" className="flex flex-col gap-2.5">
      <SectionHeading id="shaped-h" variant="serif">How your profile shaped this plan</SectionHeading>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-ui">
        <li>At most {duration(l.maxMinutesPerDay)} on any day, and about {duration(l.weeklyMinutes)} across the week.</li>
        <li>{l.restDays.length ? `${l.restDays.map((d) => DAY_SHORT[d]).join(', ')} kept free as rest.` : 'No rest days set — you can add them on your profile.'}</li>
        {l.noStudyAfter && <li>Nothing after {hhmm(l.noStudyAfter)}.</li>}
        <li>Blocks of up to {duration(l.sessionLengthMin)}, placed in the {PREFERRED_TIME_LABEL[l.preferredWindow].toLowerCase()} where possible.</li>
        {calibrated.length === 0 && <li>Estimates are used as you gave them until Studyfy has seen how long your tasks really take.</li>}
      </ul>
      <p className="text-sm"><Link to="/profile">Change these on your profile</Link></p>
    </section>
  );
}
