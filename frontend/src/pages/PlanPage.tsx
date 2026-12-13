import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MarginColumn, NOTES_COLUMN_QUERY, NOTES_MIN_WIDTH, notesUsualWidth, useMediaQuery, useNotesRow } from '../components/MarginColumn';
import {
  Banner, Button, Chip, Dialog, EmptyState, MarginNote, RestBand, RoomLine, Skeleton, TabsContent, TabsList, TabsRoot, cn,
  roomLineWords,
} from '../components/ui';
import { ReplanDialog } from '../features/ReplanDialog';
import { duration, hhmm, longDay, parseDate, shortDay, todayIso } from '../lib/format';
import { goalTitleFor } from '../lib/goals';
import { DAY_SHORT, PREFERRED_TIME_LABEL } from '../lib/options';
import { firstUpcoming, openByDefault, planToday, weekFit, type WeekFit } from '../lib/plan';
import { useDemo, useGeneratePlan, useGoals, usePlan, useTasks } from '../lib/queries';
import type { DayLoad, Plan, PlanBlock } from '../lib/types';

/** Logged blocks show what happened; "not logged" is neutral and shown as nothing. */
const STATUS_TEXT: Record<PlanBlock['status'], string> = { PLANNED: '', NOT_LOGGED: '', DONE: 'done', PARTIAL: 'partly done', MISSED: "didn't happen" };

const weekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayNumFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

const EYEBROW = 'text-xs font-semibold uppercase tracking-[0.06em]';
/** Margin's section title: a serif H2 on a 1.5 px ink rule. */
const RULED_H2 = 'border-b-[1.5px] border-ink pb-1.5 text-[22px] leading-tight sm:text-2xl';
/** The week grid from here; below it, day rows (DESIGN_SYSTEM §4). */
const GRID_QUERY = '(min-width: 1024px)';
/** From here the Notes column always explains a block; between 1180 and 1439 only once one is picked. */
const NOTES_ALWAYS_QUERY = '(min-width: 1440px)';
/** A day off's grid column (rem): the band with its vertical label, and the date ("19 Dec") on one line above it. */
const OFF_COLUMN_REM = 2.75;
/** Around a grid title line: the column's px-1 on each side, and the block's px-1 and 1 px border. */
const TITLE_CHROME = 18;
/** Around a study column's other lines (the load words, "Lighter day"): the column's px-1 on each side. */
const COLUMN_PADDING = 8;
/** "Lighter day" is a Chip: 13 px medium text, px-2.5 on each side and a 1 px border. */
const CHIP_CHROME = 22;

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
        <p className={cn(EYEBROW, 'text-graphite')}>Your plan</p>
        <h1 className="text-[38px] leading-[1.05] lg:text-5xl">This week</h1>
        {p && (
          <p className="mt-1 text-[15px] text-graphite">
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

  // Desktop: the Notes column explains the picked (or hovered) block. From 1440 px it always shows one, the next
  // block still planned until the student picks another; between 1180 and 1439 it stays hidden until they pick one.
  const grid = useMediaQuery(GRID_QUERY);
  const notes = useMediaQuery(NOTES_COLUMN_QUERY);
  const notesAlways = useMediaQuery(NOTES_ALWAYS_QUERY);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const picked = plan.blocks.find((b) => b.id === pickedId) ?? null;
  const noted = notes && view === 'week' ? (picked ?? (notesAlways ? firstUpcoming(plan.blocks, today) : null)) : null;
  // A hover (a real mouse movement onto a block) only changes a column that is already showing: opening it would move
  // the grid under the pointer, and a click that starts on one block could end on another. Keyboard focus may open it
  // (nothing moves under a key).
  const pick = (b: PlanBlock, how: 'hover' | 'key') => {
    if (!notes || (how === 'hover' && noted === null)) return;
    setPickedId(b.id);
  };
  const open = (b: PlanBlock) => {
    setDay(b.date);
    if (notes) setPickedId(b.id);
    setWhy(b);
  };
  const whyGoal = why ? goalOf(why) : null;
  // Every title word stays whole in the grid: its columns are at least as wide as their widest word, the Notes column
  // narrows when it must, and a week that still can't fit uses the day rows (lib/plan weekFit).
  const fit = useWeekFit(plan, byDay, { open: noted !== null, possible: notes && view === 'week' });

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
          <TabsContent value="week">
            {grid && fit?.layout !== 'rows' ? (
              <WeekGrid plan={plan} byDay={byDay} today={today} fit={fit} notedId={noted?.id ?? null} onPick={pick} onWhy={open} onDay={setDay} />
            ) : (
              // A new plan, or a new day, starts again from today's three open days.
              <WeekRows key={`${plan.version}-${today}`} plan={plan} byDay={byDay} today={today} goalOf={goalOf} onWhy={open} onDay={setDay} />
            )}
          </TabsContent>
          <TabsContent value="day">
            <DayDetail plan={plan} date={day} today={today} onDate={setDay} blocks={byDay.get(day) ?? []} goalOf={goalOf} onWhy={setWhy} />
          </TabsContent>
        </TabsRoot>
      )}

      {noted && (
        <MarginColumn width={fit?.notesWidth}>
          <WhyNote block={noted} />
        </MarginColumn>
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

/** The feasibility verdict: a sheet with a 3 px rule on its left, sage when the week fits and amber otherwise. */
function Verdict({ plan }: { plan: Plan }) {
  const need = duration(plan.requiredMin);
  const have = duration(plan.availableMin);
  const checks = plan.checks.filter((c) => c.requiredMin > 0);
  const byDeadline = checks.length > 0 && (
    <details className="group mt-2 text-sm">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center gap-2 font-semibold before:inline-block before:text-graphite before:content-['›'] group-open:before:rotate-90 sm:min-h-8 [&::-webkit-details-marker]:hidden">
        By deadline
      </summary>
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
  if (plan.verdict === 'ON_TRACK') {
    return (
      <VerdictSheet tone="sage" title="This week fits">
        <p>Your work before its deadlines needs about {need}, and your limits give you {have}.</p>
        {byDeadline}
      </VerdictSheet>
    );
  }
  const options = plan.options.length > 0 && (
    <div className="text-[15px]">
      <p className="font-semibold">Ways to make room</p>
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
    </div>
  );
  if (plan.verdict === 'TIGHT') {
    return (
      <VerdictSheet tone="amber" title="This week is tight" side={options}>
        <p>It fits, with little room to spare: about {need} needed and {have} available.</p>
        {byDeadline}
      </VerdictSheet>
    );
  }
  // Week totals can hide the problem: time after the last deadline counts in "available" but can't help. Name the
  // first deadline that doesn't fit instead (checks are cumulative: everything due by that day).
  const short = checks.find((c) => c.verdict === 'OVERCOMMITTED');
  const lead = short ? (
    <>Work due by {shortDay(short.due)} needs about {duration(short.requiredMin)}, but your limits give {duration(short.availableMin)} before then.</>
  ) : (
    <>Your tasks need about {need} before their deadlines, but your limits give {have}.</>
  );
  return (
    <VerdictSheet tone="amber" title="More work than time this week" side={options}>
      <p>{lead} Nothing extra was squeezed in.</p>
      {byDeadline}
    </VerdictSheet>
  );
}

/** The verdict's sheet. With ways to make room, they sit beside the verdict once the sheet is 720 px wide. */
function VerdictSheet({ tone, title, side, children }: { tone: 'sage' | 'amber'; title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <div role="status" className="@container">
      <div
        className={cn(
          'flex flex-col gap-4 rounded-md border border-rule border-l-[3px] bg-sheet px-4 py-4 sm:px-5',
          tone === 'sage' ? 'border-l-sage' : 'border-l-amber',
          Boolean(side) && '@min-[720px]:grid @min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] @min-[720px]:gap-x-8',
        )}>
        <div className="flex flex-col gap-1.5 text-[15px] leading-[1.45]">
          <h2 className="text-2xl leading-tight lg:text-[26px]">{title}</h2>
          {children}
        </div>
        {side}
      </div>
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
 * its widest title word at 13 and at 14 px (plus the padding around it), or its widest other unbreakable piece (a
 * length such as "2 h 20 min" in the load words, the "Lighter day" chip) if wider. `null` until the shell's row is
 * measured (or outside the shell).
 */
function useWeekFit(plan: Plan, byDay: Map<string, PlanBlock[]>, notes: { open: boolean; possible: boolean }): WeekFit | null {
  const row = useNotesRow();
  const fonts = useFontsLoaded();
  const columns = useMemo(() => {
    void fonts;
    const family = getComputedStyle(document.body).fontFamily;
    const ctx = document.createElement('canvas').getContext('2d');
    // Rounded up, plus 1 px: canvas and layout may differ by a fraction.
    const width = (font: string, text: string) => {
      if (!ctx) return 0;
      ctx.font = `${font} ${family}`;
      return Math.ceil(ctx.measureText(text).width) + 1;
    };
    return plan.days.map((d) => {
      if (isDayOff(d)) return null;
      const words = studyOf(byDay.get(d.date) ?? []).flatMap((b) => b.title.split(/\s+/).filter(Boolean));
      const title = (px: number) => Math.max(0, ...words.map((w) => width(`600 ${px}px`, w))) + TITLE_CHROME;
      const pieces = roomLineWords(0, d.plannedMin, d.capacityMin, 'planned').split(LENGTH).flatMap((p, i) => (i % 2 ? [p] : p.split(/\s+/)));
      const other = Math.max(...pieces.map((p) => width('400 12px', p)), d.lowEnergy ? width('500 13px', 'Lighter day') + CHIP_CHROME : 0) + COLUMN_PADDING;
      return { px13: Math.max(title(13), other), px14: Math.max(title(14), other) };
    });
  }, [plan.days, byDay, fonts]);
  if (!row) return null;
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return weekFit({
    columns, offColumn: OFF_COLUMN_REM * rootPx, row: row.width, gap: row.gap,
    notes: { ...notes, usual: notesUsualWidth(), min: NOTES_MIN_WIDTH },
  });
}

/**
 * Desktop (from 1024 px): the week as seven ruled columns. Days off take a slim column with the band's label running
 * vertically, "Rest day — protected" in one unbroken line. A study column is never narrower than its widest title
 * word (`fit`), so titles wrap between whole words only; columns stay even when there is room, and when there isn't,
 * a column with a long word keeps its minimum and the others share the rest.
 */
function WeekGrid({ plan, byDay, today, fit, notedId, onPick, onWhy, onDay }: {
  plan: Plan;
  byDay: Map<string, PlanBlock[]>;
  today: string;
  fit: WeekFit | null;
  notedId: number | null;
  onPick: (b: PlanBlock, how: 'hover' | 'key') => void;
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
              <span className={cn('text-[13px]', isToday ? 'font-semibold text-ink' : 'text-graphite')}>{isToday ? 'Today' : h.date}</span>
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
                <DayRoom day={d} label={`${h.weekday} load`} wordsClass="text-xs" />
                {d.lowEnergy && <Chip tone="amber">Lighter day</Chip>}
                {study.length > 0 && (
                  <ul className="flex flex-col gap-1">
                    {study.map((b) => (
                      <li key={b.id}>
                        {/* The visible text is the button's name (WCAG 2.5.3), so speech users can say what they see. */}
                        {/* Hover means the mouse moved onto the block: scrolling, or the grid reflowing, under a resting
                            pointer reports no movement, so a picked block stays picked while the student scrolls. */}
                        <button type="button" onClick={() => onWhy(b)}
                          onPointerMove={(e) => e.pointerType === 'mouse' && (e.movementX !== 0 || e.movementY !== 0) && b.id !== notedId && onPick(b, 'hover')}
                          onFocus={(e) => e.currentTarget.matches(':focus-visible') && onPick(b, 'key')}
                          className={cn(
                            'flex w-full flex-col rounded-[4px] border px-1 py-1.5 text-left hover:border-pencil',
                            b.id === notedId ? 'border-pencil bg-pencil-wash' : 'border-transparent',
                            b.status === 'DONE' && 'text-graphite',
                          )}>
                          <span className="text-xs tabular-nums text-graphite">{hhmm(b.start)}</span>{' '}
                          {/* One size for the whole grid: 13 px when its columns are narrow (`fit`). Words wrap whole
                              (no hyphenation); the column is never narrower than its widest word. */}
                          <span className={cn('font-semibold leading-snug break-words', fit?.titlePx === 14 ? 'text-[14px]' : 'text-[13px]')}>{b.title}</span>{' '}
                          <span className="text-xs text-graphite">{blockMeta(b)}</span>
                          <span className="sr-only">. Why here?</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {study.length === 0 && <p className="text-sm text-graphite">Free</p>}
                {plan.limits.noStudyAfter && <RestBand className="mt-auto" label={`Free after ${hhmm(plan.limits.noStudyAfter)}`} />}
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
function WeekRows({ plan, byDay, today, goalOf, onWhy, onDay }: {
  plan: Plan;
  byDay: Map<string, PlanBlock[]>;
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
        const name = (
          <>
            <span className="font-serif text-[19px] font-semibold leading-tight">{h.weekday} {h.date}</span>
            {isToday && <span className="text-[13px] font-semibold text-ink">Today</span>}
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
              {d.status === 'STUDY' && <span className="text-[13px] text-graphite tabular-nums">{roomLineWords(0, d.plannedMin, d.capacityMin, 'planned')}</span>}
            </div>
            {d.status === 'REST_DAY' && <RestBand label="Rest day — protected" />}
            {d.status === 'NOT_A_STUDY_DAY' && <RestBand label="Not a study day" />}
            {d.status === 'NO_TIME_TODAY' && <p className="text-sm text-graphite">No study time left today</p>}
            {d.status === 'STUDY' && (
              <>
                <RoomLine size="compact" measure="planned" showText={false} done={0} planned={d.plannedMin} limit={d.capacityMin} label={`${h.weekday} load`} />
                {d.lowEnergy && <Chip tone="amber">Lighter day</Chip>}
                {study.length === 0 && <p className="text-sm text-graphite">Free</p>}
                {!foldable && plan.limits.noStudyAfter && <RestBand label={`Free after ${hhmm(plan.limits.noStudyAfter)}`} />}
                {foldable && (
                  <div id={listId} hidden={!isOpen} className="flex flex-col gap-2">
                    <ul className="flex flex-col">
                      {study.map((b) => {
                        const goal = goalOf(b);
                        return (
                          <li key={b.id} className="border-b border-rule last:border-b-0">
                            <button type="button" onClick={() => onWhy(b)}
                              className={cn('flex min-h-11 w-full items-baseline gap-x-3 py-2 text-left', b.status === 'DONE' && 'text-graphite')}>
                              <span className="w-[86px] shrink-0 text-[13px] tabular-nums text-graphite">{hhmm(b.start)}–{hhmm(b.end)}</span>{' '}
                              <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug break-words">{b.title}</span>{' '}
                              <span className="shrink-0 text-right text-[13px] text-graphite">{blockMeta(b)}</span>
                              <span className="sr-only">. Why here?</span>
                            </button>
                            {/* The goal it serves (C2): outside the button, so its name stays "‹title› … Why here?". */}
                            {goal && <p className="-mt-1 line-clamp-2 pb-2 pl-[98px] text-[13px] text-graphite">For: {goal}</p>}
                          </li>
                        );
                      })}
                    </ul>
                    {plan.limits.noStudyAfter && <RestBand label={`Free after ${hhmm(plan.limits.noStudyAfter)}`} />}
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

/** A day's room line in the week grid: "{planned} planned · limit {capacity}" above a compact bar. */
function DayRoom({ day, label, wordsClass }: { day: DayLoad; label: string; wordsClass?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className={cn('text-graphite tabular-nums', wordsClass)}><KeepTogether text={roomLineWords(0, day.plannedMin, day.capacityMin, 'planned')} /></p>
      <RoomLine size="compact" measure="planned" showText={false} done={0} planned={day.plannedMin} limit={day.capacityMin} label={label} />
    </div>
  );
}

/** A length such as "2 h 20 min", which never splits across lines. */
const LENGTH = /(\d+ h \d+ min|\d+ h|\d+ min)/;

/** Lets a narrow column wrap the words but never split a length such as "2 h 20 min" across lines. */
function KeepTogether({ text }: { text: string }) {
  return text.split(LENGTH).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}

/** The Notes column (desktop): the picked block and the first reason it is there, in Studyfy's voice. */
function WhyNote({ block }: { block: PlanBlock }) {
  const reason = block.reasons[0]?.text;
  return (
    <div className="flex flex-col gap-1.5">
      <p className={cn(EYEBROW, 'text-pencil')}>Why here?</p>
      <p className="font-semibold leading-snug">{block.title}</p>
      <p className="text-sm text-graphite tabular-nums">{shortDay(block.date)} · {hhmm(block.start)}–{hhmm(block.end)} · {duration(block.minutes)}</p>
      {reason && <MarginNote clamp={false}>{reason}</MarginNote>}
    </div>
  );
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
            <button key={d.date} type="button" aria-pressed={on} onClick={() => onDate(d.date)}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm tabular-nums sm:min-h-9',
                on ? 'border-ink bg-ink text-sheet' : 'border-rule-strong bg-sheet hover:bg-paper',
                d.date === today && !on && 'font-semibold',
              )}>
              {h.weekday} {h.date}
            </button>
          );
        })}
      </div>
      <section aria-labelledby="day-h" className="@container flex flex-col gap-3">
        <h2 id="day-h" className={RULED_H2}>{longDay(date)}</h2>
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
              <li key={b.id} className="flex items-center gap-3 py-2 text-[13px] text-graphite @min-[620px]:text-sm">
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
      <span className="hidden pt-0.5 text-[15px] tabular-nums text-graphite @min-[620px]:block">{time}</span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-x-3">
          <p className={cn('min-w-0 text-[17px] font-semibold leading-snug break-words', done && 'text-graphite')}>{b.title}</p>
          <span className="shrink-0 text-sm tabular-nums text-graphite @min-[620px]:hidden">{time}</span>
        </div>
        <p className="text-[13px] text-graphite tabular-nums @min-[620px]:text-sm">
          {duration(b.minutes)}{b.kind === 'REVIEW' ? ' · short spaced review' : ''}{STATUS_TEXT[b.status] ? ` · ${STATUS_TEXT[b.status]}` : ''}
        </p>
        {goal && <p className="line-clamp-2 text-[13px] text-graphite @min-[620px]:text-sm">For: {goal}</p>}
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
      <h2 id="shaped-h" className={RULED_H2}>How your profile shaped this plan</h2>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">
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
