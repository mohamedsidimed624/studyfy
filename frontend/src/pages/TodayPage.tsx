import { useId, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MarginColumn } from '../components/MarginColumn';
import {
  Banner, Button, Chip, Dialog, EmptyState, Eyebrow, EYEBROW, Highlight, MarginNote, RestBand, RoomLine, SectionHeading, Skeleton,
  TickIcon, cn,
} from '../components/ui';
import { CheckInCard } from '../features/CheckInCard';
import { DemoTomorrowButton, TryDemoButton } from '../features/DemoBar';
import { LogDialog, OUTCOME_LABEL, REASON_LABEL } from '../features/LogDialog';
import { ReplanDialog } from '../features/ReplanDialog';
import { SplitDialog } from '../features/SplitDialog';
import { duration, hhmm, longDay, shortDay } from '../lib/format';
import { goalTitleFor } from '../lib/goals';
import { appliesTo, appliesToAll, ownReasons, sharedReason } from '../lib/notes';
import { todayRoom, type TodayRoom } from '../lib/room';
import { sessionInProgress } from '../lib/session';
import { useGoals, usePlan, useProfile, useTasks, useToday } from '../lib/queries';
import type { Outcome, TodayItem, TodayView } from '../lib/types';

export function TodayPage() {
  const today = useToday();
  const t = today.data;
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* The page's name stays its h1, but the one big figure of the screen is the room left (RoomLeft, below). */}
      <header className="flex flex-col gap-0.5">
        <Eyebrow>{t ? longDay(t.date) : 'Today'}</Eyebrow>
        <h1 className="text-lead leading-tight">Today</h1>
      </header>
      {today.isPending && <Skeleton className="h-64" label="Loading today" />}
      {today.isError && (
        <Banner tone="error" role="alert" title="Could not load today">
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => today.refetch()}>Try again</Button>
        </Banner>
      )}
      {t && <TodayBody t={t} />}
    </div>
  );
}

function TodayBody({ t }: { t: TodayView }) {
  const [replan, setReplan] = useState(false);
  const [logItem, setLogItem] = useState<TodayItem | null>(null);
  const [why, setWhy] = useState<TodayItem | null>(null);
  const [splitTaskId, setSplitTaskId] = useState<number | null>(null);
  const tasks = useTasks();
  const goals = useGoals();
  const plan = usePlan();
  const profile = useProfile();
  const splitTask = tasks.data?.find((x) => x.id === splitTaskId) ?? null;

  if (!t.hasPlan) {
    return (
      <EmptyState title="No plan yet" action={
        <div className="flex flex-col items-start gap-4">
          <Link to="/plan" className="font-semibold">Make your plan</Link>
          {(tasks.data?.length ?? 1) === 0 && <TryDemoButton />}
        </div>
      }>
        Once you have a plan, today's steps show up here — a short list that fits your limits.
      </EmptyState>
    );
  }

  const rest = t.dayStatus === 'REST_DAY' || t.dayStatus === 'NOT_A_STUDY_DAY';
  const work = t.items.filter((i) => i.kind !== 'BREAK');
  const needsUpdate = t.stale || !t.planCoversToday;
  // Room line numbers: the day's limit is today's capacity in the plan, else the profile's daily limit, else none (no
  // tick). `todayRoom` keeps planned, done and the limit on one footing after a mid-day update (see lib/room.ts).
  const room = todayRoom(t, plan.data?.plan?.days.find((d) => d.date === t.date)?.capacityMin, profile.data?.maxMinutesPerDay);
  // Until both are known the line keeps its place but stays hidden, so its scale and tick don't jump on load.
  const roomReady = !plan.isPending && !profile.isPending;
  // "Now": the first step still planned, by start time. It alone gets the sheet and the highlighter.
  const nowId = work
    .filter((i) => i.status === 'PLANNED')
    .sort((a, b) => a.start.localeCompare(b.start))[0]?.blockId;
  // "For: ‹goal›" from the task and goal lists the page can already read; nothing while they load or if they fail.
  const goalOf = (i: TodayItem) => goalTitleFor(i.taskId, tasks.data, goals.data);
  // A reason that two or more steps give ("Placed again because…") is said once, above the steps; each step keeps its
  // own. "Why now?" still lists every reason of a step.
  const stepReasons = work.map((i) => ({ title: i.title, reasons: i.reasons.map((r) => r.text) }));
  const shared = sharedReason(stepReasons.map((i) => i.reasons));
  const row = (i: TodayItem) => (
    <StepRow key={i.blockId} item={i} current={i.blockId === nowId} goal={goalOf(i)} shared={shared}
      onLog={setLogItem} onWhy={setWhy} onSplit={setSplitTaskId} />
  );

  return (
    <>
      {needsUpdate && (
        <Banner tone="info" role="status" title={t.planCoversToday ? 'Your plan can be updated' : 'Your plan was made for other days'}>
          <div className="flex flex-wrap items-center gap-3">
            <span>See what would change before anything moves.</span>
            <Button size="sm" onClick={() => setReplan(true)}>See the update</Button>
          </div>
        </Banner>
      )}

      {t.dayStatus === 'REST_DAY' && (
        <RestBand label="Rest day — protected">Nothing is planned today. Enjoy it.</RestBand>
      )}
      {t.dayStatus === 'NOT_A_STUDY_DAY' && (
        <RestBand label="Not one of your study days">Nothing is planned today.</RestBand>
      )}

      {!rest && t.plannedMin > 0 && <RoomLeft room={room} hidden={!roomReady} />}

      {/* From 1180 px the check-in sits in the Notes column; below that it stays here, in the reading order. */}
      {!rest && (
        <MarginColumn>
          {/* Keyed by day too: a new day (real or simulated) starts a fresh card, skip included. */}
          <CheckInCard key={`${t.date}-${t.checkIn ? 'saved' : 'new'}`} day={t.date} current={t.checkIn} />
        </MarginColumn>
      )}

      {t.enough && (
        <Banner tone="positive" role="status" title="You've done enough for today">
          That's today's plan covered. Anything more is optional — rest counts too.
        </Banner>
      )}

      {!rest && t.planCoversToday && work.length === 0 && t.doneEarlier.length === 0 && (
        <EmptyState title="Nothing planned for the rest of today." action={<DemoTomorrowButton />}>
          Your limits for today are already met, or there's nothing due that needs today.
        </EmptyState>
      )}

      {t.items.length > 0 && (
        <section aria-labelledby="steps-h" className="@container flex flex-col">
          <SectionHeading id="steps-h" variant="eyebrow">Your steps</SectionHeading>
          {shared && (
            <div className="flex flex-col gap-1 border-b border-rule py-3">
              <MarginNote clamp={false}>{shared}</MarginNote>
              <p className="pl-[calc(0.625rem+1.5px)] text-meta text-graphite @min-[620px]:text-sm">{appliesToAll(stepReasons, shared) ? 'Applies to all your steps below.' : `Applies to: ${appliesTo(stepReasons, shared)}`}</p>
            </div>
          )}
          <ol className="flex flex-col">{t.items.map(row)}</ol>
        </section>
      )}

      {t.later.length > 0 && (
        <details className="group @container border-t border-rule pt-1">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold before:inline-block before:text-graphite before:content-['›'] group-open:before:rotate-90 sm:min-h-9 [&::-webkit-details-marker]:hidden">
            More, if you want ({t.later.length})
          </summary>
          <p className="text-sm text-graphite">Optional. Your list above is already a full day.</p>
          <ol className="mt-1 flex flex-col">
            {t.later.map((i) => (
              <StepRow key={i.blockId} item={i} current={false} goal={goalOf(i)} shared={null}
                onLog={setLogItem} onWhy={setWhy} onSplit={setSplitTaskId} />
            ))}
          </ol>
        </details>
      )}

      {t.doneEarlier.length > 0 && (
        <section aria-labelledby="earlier-h" className="flex flex-col">
          <SectionHeading id="earlier-h" variant="eyebrow">Earlier today</SectionHeading>
          <ul className="flex flex-col">
            {t.doneEarlier.map((e, idx) => (
              <li key={idx} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-rule py-2.5 text-ui">
                {e.outcome === 'DONE' && <TickIcon size={16} className="shrink-0 text-sage" />}
                <span className="font-semibold text-graphite">{e.title}</span>
                <span className="text-sm text-graphite tabular-nums">{OUTCOME_LABEL[e.outcome]}{e.actualMin > 0 ? ` · ${duration(e.actualMin)}` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!rest && t.noStudyAfter && (
        <RestBand label={`From ${hhmm(t.noStudyAfter)} — protected`}>Your evening stays free.</RestBand>
      )}

      <LogDialog item={logItem} open={logItem !== null} onOpenChange={(o) => !o && setLogItem(null)} />
      <ReplanDialog open={replan} onOpenChange={setReplan} />
      {splitTask && <SplitDialog task={splitTask} open onOpenChange={(o) => !o && setSplitTaskId(null)} />}
      <Dialog open={why !== null} onOpenChange={(o) => !o && setWhy(null)} title="Why this, now?"
        description={why ? `${why.title} · ${hhmm(why.start)}–${hhmm(why.end)}` : undefined}>
        {why && (
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {why.reasons.map((r, i) => <li key={i}>{r.text}</li>)}
          </ul>
        )}
      </Dialog>
    </>
  );
}

/**
 * Room left first: the screen's one big number (the hero, larger than the page title), then the room line: done,
 * planned and the day's limit.
 */
function RoomLeft({ room, hidden }: { room: TodayRoom; hidden: boolean }) {
  return (
    <div className={cn('flex flex-col gap-2', hidden && 'invisible')}>
      <p className="text-base leading-tight sm:text-item">
        <span className="font-serif text-title font-semibold leading-none tabular-nums sm:text-hero">{duration(room.left)}</span>
        {' '}left today
      </p>
      <RoomLine done={room.done} planned={room.planned} limit={room.limit} label="Today's time" />
    </div>
  );
}

const STATUS_TONE: Record<Outcome, 'sage' | 'amber' | 'neutral'> = { DONE: 'sage', PARTIAL: 'amber', MISSED: 'neutral' };


function StepRow({ item, current, goal, shared, onLog, onWhy, onSplit }: {
  item: TodayItem;
  current: boolean;
  goal: string | null;
  /** The reason said once above the list, if any: this row then shows its next own reason instead. */
  shared: string | null;
  onLog: (i: TodayItem) => void;
  onWhy: (i: TodayItem) => void;
  onSplit: (taskId: number) => void;
}) {
  const navigate = useNavigate();
  const detailsId = useId();
  const [details, setDetails] = useState(false);
  if (item.kind === 'BREAK') {
    return (
      <li className="flex items-center gap-3 py-2.5 text-meta text-graphite @min-[620px]:text-sm">
        <span className="shrink-0 tabular-nums @min-[620px]:w-24">{hhmm(item.start)}</span>
        <span className="flex-1 border-t border-dashed border-rule-strong" aria-hidden="true" />
        <span>{duration(item.minutes)} break</span>
      </li>
    );
  }
  const logged = item.status === 'DONE' || item.status === 'PARTIAL' || item.status === 'MISSED';
  const outcome = logged ? (item.status as Outcome) : null;
  const resumable = !logged && sessionInProgress(item.blockId);
  const done = item.status === 'DONE';
  const time = `${hhmm(item.start)}–${hhmm(item.end)}`;
  const reason = ownReasons(item.reasons.map((r) => r.text), shared)[0];

  // Meta line: duration · due, then the outcome chip once logged (its words unchanged).
  const meta: ReactNode[] = [<span key="d" className="tabular-nums">{duration(item.minutes)}{item.kind === 'REVIEW' ? ' · review' : ''}</span>];
  if (item.due) meta.push(<span key="due">due {shortDay(item.due)}</span>);

  // The goal, the first step and the cue: always shown on the current step; on the others, one "Details" away, so the
  // list reads as titles, lengths and due dates (nothing is removed: it is the same text, folded).
  const goalLine = goal && (current
    ? <span><Chip wrap><span className="line-clamp-2">For: {goal}</span></Chip></span>
    : <p className="line-clamp-2 text-meta text-graphite @min-[620px]:text-sm">For: {goal}</p>);
  const firstStep = item.firstStep && !logged && (
    <p className={cn(current ? 'mt-1 text-ui' : 'text-sm')}>
      <span className="font-semibold">{item.firstStepSuggested ? 'First step (10 min): ' : 'Your first step: '}</span>
      {item.firstStep}
    </p>
  );
  const cue = item.ifThenCue && !logged && <p className="text-sm text-graphite">Your cue: {item.ifThenCue}</p>;
  const hasDetails = Boolean(goalLine || firstStep || cue);

  // Rows follow the list's own width (a container query), not the window's: the main column is narrower when the
  // Notes column is open. From 620 px: time column · step · margin note. 620, not 600, because the current step's
  // 16–20 px bleed needs a 24 px gutter or more; with the 16 px phone gutter the list is at most 607 px wide.
  return (
    <li
      className={cn(
        'flex flex-col gap-2',
        '@min-[620px]:grid @min-[620px]:grid-cols-[96px_minmax(0,1fr)_minmax(0,240px)] @min-[620px]:grid-rows-[auto_1fr] @min-[620px]:gap-x-4 @min-[620px]:gap-y-2.5',
        current
          ? '-mx-2 my-3 rounded-md bg-sheet px-3.5 py-4 shadow-[0_0_0_1px_var(--color-rule)] @min-[620px]:-mx-4 @min-[620px]:px-4 @min-[620px]:py-[22px] lg:@min-[620px]:-mx-5 lg:@min-[620px]:px-5'
          : 'border-b border-rule py-3.5 @min-[620px]:py-[18px]',
      )}
    >
      {/* Desktop: the time column ("Now" above the time on the current step). */}
      <div className={cn('hidden flex-col gap-1.5 text-ui tabular-nums', '@min-[620px]:col-start-1 @min-[620px]:row-span-2 @min-[620px]:row-start-1 @min-[620px]:flex', current ? 'text-ink' : 'text-graphite')}>
        {current && <span className={cn(EYEBROW, 'text-ink')}>Now</span>}
        <span>{time}</span>
      </div>

      <div className={cn('flex min-w-0 flex-col', current ? 'gap-2' : 'gap-1', '@min-[620px]:col-start-2 @min-[620px]:row-start-1')}>
        {current && (
          <p className={cn('flex flex-wrap items-baseline justify-between gap-x-3', '@min-[620px]:hidden')}>
            <span className={cn(EYEBROW, 'text-ink')}>Now</span>
            <span className="text-sm tabular-nums">{time}</span>
          </p>
        )}
        <div className="flex items-baseline justify-between gap-x-3">
          {current ? (
            <p className={cn('min-w-0 font-serif text-step font-medium leading-[1.2] break-words', '@min-[620px]:text-now')}>
              <Highlight>{item.title}</Highlight>
            </p>
          ) : (
            <p className={cn('flex min-w-0 items-baseline gap-2 text-item font-semibold leading-snug break-words', done && 'text-graphite')}>
              {done && <TickIcon size={16} className="shrink-0 self-center text-sage" />}
              <span className="min-w-0">{item.title}</span>
            </p>
          )}
          {!current && <span className={cn('shrink-0 text-sm tabular-nums text-graphite', '@min-[620px]:hidden')}>{time}</span>}
        </div>
        <div className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-1 text-meta text-graphite', '@min-[620px]:text-sm')}>
          {meta.flatMap((m, i) => (i === 0 ? [m] : [<span key={`s${i}`} aria-hidden="true">·</span>, m]))}
          {outcome && (
            // wrap: with large text on a phone the outcome ("Didn't happen · it felt too big") wraps inside its chip.
            <span className="ml-1 min-w-0 max-w-full">
              <Chip tone={STATUS_TONE[outcome]} wrap>
                {OUTCOME_LABEL[outcome]}
                {outcome === 'PARTIAL' && item.actualMin ? ` · ${duration(item.actualMin)}` : ''}
                {item.missReason ? ` · ${REASON_LABEL[item.missReason].toLowerCase()}` : ''}
              </Chip>
            </span>
          )}
        </div>
        {/* The goal this step serves (C2), the first step and the cue: in full on the current step, folded on the others. */}
        {current ? (
          <>
            {goalLine}
            {firstStep}
            {cue}
          </>
        ) : (
          hasDetails && (
            <div id={detailsId} hidden={!details} className="flex flex-col gap-1 pt-0.5">
              {goalLine}
              {firstStep}
              {cue}
            </div>
          )
        )}
      </div>

      {/* The reason in Studyfy's voice, with the existing "Why now?": under the title on phones, in the row's right part on desktop. */}
      <div className="@min-[620px]:col-start-3 @min-[620px]:row-span-2 @min-[620px]:row-start-1">
        {reason ? (
          <MarginNote action={<Button size="sm" variant="ghost" className="-ml-3" onClick={() => onWhy(item)}>Why now?</Button>}>
            {reason}
          </MarginNote>
        ) : (
          <Button size="sm" variant="ghost" className="-ml-3" onClick={() => onWhy(item)}>Why now?</Button>
        )}
      </div>

      {/* The current step: Start (ink) and Log side by side, the same width on phones (two grid columns). Other rows:
          light outlines, so the one ink button on the screen is the current step's Start. */}
      <div
        className={cn(
          'items-center gap-2 @min-[620px]:col-start-2 @min-[620px]:row-start-2 @min-[620px]:flex @min-[620px]:flex-wrap @min-[620px]:self-start',
          current ? 'mt-1 grid grid-cols-2' : 'flex flex-wrap',
        )}
      >
        {!logged && (
          <Button size={current ? 'md' : 'sm'} variant={current ? 'primary' : 'quiet'}
            onClick={() => navigate(`/session/${item.blockId}`)}
            aria-label={`${resumable ? 'Resume' : 'Start'} a session: ${item.title}`}>
            {resumable ? 'Resume' : 'Start'}
          </Button>
        )}
        <Button size={current ? 'md' : 'sm'} variant={current ? 'secondary' : 'quiet'}
          onClick={() => onLog(item)}
          aria-label={`${logged ? 'Change log for' : 'Log'} ${item.title}`}>
          {logged ? 'Change' : 'Log'}
        </Button>
        {item.suggestSplit && item.taskId !== null && !logged && (
          <span className="col-span-2">
            <Button size="sm" variant="ghost" onClick={() => onSplit(item.taskId!)}>Split into steps</Button>
          </span>
        )}
        {!current && hasDetails && (
          <Button size="sm" variant="ghost" aria-expanded={details} aria-controls={detailsId}
            aria-label={`Details: ${item.title}`} onClick={() => setDetails((d) => !d)}>
            <span aria-hidden="true" className={cn('inline-block transition-transform', details && 'rotate-90')}>›</span>
            Details
          </Button>
        )}
      </div>
    </li>
  );
}
