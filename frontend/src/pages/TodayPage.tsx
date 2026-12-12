import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MarginColumn } from '../components/MarginColumn';
import {
  Banner, Button, Chip, Dialog, EmptyState, Highlight, MarginNote, RestBand, RoomLine, Skeleton, TickIcon, cn,
} from '../components/ui';
import { CheckInCard } from '../features/CheckInCard';
import { DemoTomorrowButton, TryDemoButton } from '../features/DemoBar';
import { LogDialog, OUTCOME_LABEL, REASON_LABEL } from '../features/LogDialog';
import { ReplanDialog } from '../features/ReplanDialog';
import { SplitDialog } from '../features/SplitDialog';
import { duration, hhmm, longDay, shortDay } from '../lib/format';
import { goalTitleFor } from '../lib/goals';
import { todayRoom, type TodayRoom } from '../lib/room';
import { sessionInProgress } from '../lib/session';
import { useGoals, usePlan, useProfile, useTasks, useToday } from '../lib/queries';
import type { Outcome, TodayItem, TodayView } from '../lib/types';

const EYEBROW = 'text-xs font-semibold uppercase tracking-[0.06em]';
/** A section title drawn as Margin's ruled eyebrow: small capitals on a 1.5 px ink rule. Still a real H2. */
const RULED_H2 = cn(EYEBROW, 'border-b-[1.5px] border-ink pb-1.5 font-sans leading-normal text-ink');

export function TodayPage() {
  const today = useToday();
  const t = today.data;
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-1">
        <p className={cn(EYEBROW, 'text-graphite')}>{t ? longDay(t.date) : 'Today'}</p>
        <h1 className="text-[38px] leading-[1.05] lg:text-5xl">Today</h1>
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
  const row = (i: TodayItem) => (
    <StepRow key={i.blockId} item={i} current={i.blockId === nowId} goal={goalOf(i)}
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
          <CheckInCard key={t.checkIn ? 'saved' : 'new'} day={t.date} current={t.checkIn} />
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
          <h2 id="steps-h" className={RULED_H2}>Your steps</h2>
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
              <StepRow key={i.blockId} item={i} current={false} goal={goalOf(i)}
                onLog={setLogItem} onWhy={setWhy} onSplit={setSplitTaskId} />
            ))}
          </ol>
        </details>
      )}

      {t.doneEarlier.length > 0 && (
        <section aria-labelledby="earlier-h" className="flex flex-col">
          <h2 id="earlier-h" className={RULED_H2}>Earlier today</h2>
          <ul className="flex flex-col">
            {t.doneEarlier.map((e, idx) => (
              <li key={idx} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-rule py-2.5 text-[15px]">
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

/** Room left first (the big serif number), then the room line: done, planned and the day's limit. */
function RoomLeft({ room, hidden }: { room: TodayRoom; hidden: boolean }) {
  return (
    <div className={cn('flex flex-col gap-2', hidden && 'invisible')}>
      <p className="text-base sm:text-[17px]">
        <span className="font-serif text-[25px] font-semibold leading-tight tabular-nums sm:text-[28px]">{duration(room.left)}</span>
        {' '}left today
      </p>
      <RoomLine done={room.done} planned={room.planned} limit={room.limit} label="Today's time" />
    </div>
  );
}

const STATUS_TONE: Record<Outcome, 'sage' | 'amber' | 'neutral'> = { DONE: 'sage', PARTIAL: 'amber', MISSED: 'neutral' };


function StepRow({ item, current, goal, onLog, onWhy, onSplit }: {
  item: TodayItem;
  current: boolean;
  goal: string | null;
  onLog: (i: TodayItem) => void;
  onWhy: (i: TodayItem) => void;
  onSplit: (taskId: number) => void;
}) {
  const navigate = useNavigate();
  if (item.kind === 'BREAK') {
    return (
      <li className="flex items-center gap-3 py-2.5 text-[13px] text-graphite @min-[620px]:text-sm">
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
  const reason = item.reasons[0]?.text;

  // Meta line: duration · due, then the outcome chip once logged (its words unchanged).
  const meta: ReactNode[] = [<span key="d" className="tabular-nums">{duration(item.minutes)}{item.kind === 'REVIEW' ? ' · review' : ''}</span>];
  if (item.due) meta.push(<span key="due">due {shortDay(item.due)}</span>);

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
      <div className={cn('hidden flex-col gap-1.5 text-[15px] tabular-nums', '@min-[620px]:col-start-1 @min-[620px]:row-span-2 @min-[620px]:row-start-1 @min-[620px]:flex', current ? 'text-ink' : 'text-graphite')}>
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
            <p className={cn('min-w-0 font-serif text-[25px] font-medium leading-[1.2] break-words', '@min-[620px]:text-[30px]')}>
              <Highlight>{item.title}</Highlight>
            </p>
          ) : (
            <p className={cn('flex min-w-0 items-baseline gap-2 text-[17px] font-semibold leading-snug break-words', done && 'text-graphite')}>
              {done && <TickIcon size={16} className="shrink-0 self-center text-sage" />}
              <span className="min-w-0">{item.title}</span>
            </p>
          )}
          {!current && <span className={cn('shrink-0 text-sm tabular-nums text-graphite', '@min-[620px]:hidden')}>{time}</span>}
        </div>
        <div className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-graphite', '@min-[620px]:text-sm')}>
          {meta.flatMap((m, i) => (i === 0 ? [m] : [<span key={`s${i}`} aria-hidden="true">·</span>, m]))}
          {outcome && (
            <span className="ml-1">
              <Chip tone={STATUS_TONE[outcome]}>
                {OUTCOME_LABEL[outcome]}
                {outcome === 'PARTIAL' && item.actualMin ? ` · ${duration(item.actualMin)}` : ''}
                {item.missReason ? ` · ${REASON_LABEL[item.missReason].toLowerCase()}` : ''}
              </Chip>
            </span>
          )}
        </div>
        {/* The goal this step serves (C2): its own line, outside the title and every button; two lines at most. */}
        {goal && (current
          ? <span><Chip wrap><span className="line-clamp-2">For: {goal}</span></Chip></span>
          : <p className="line-clamp-2 text-[13px] text-graphite @min-[620px]:text-sm">For: {goal}</p>)}
        {item.firstStep && !logged && (
          <p className={cn(current ? 'mt-1 text-[15px]' : 'text-sm')}>
            <span className="font-semibold">{item.firstStepSuggested ? 'First step (10 min): ' : 'Your first step: '}</span>
            {item.firstStep}
          </p>
        )}
        {item.ifThenCue && !logged && <p className="text-sm text-graphite">Your cue: {item.ifThenCue}</p>}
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
          quieter outlines. */}
      <div
        className={cn(
          'items-center gap-2 @min-[620px]:col-start-2 @min-[620px]:row-start-2 @min-[620px]:flex @min-[620px]:flex-wrap @min-[620px]:self-start',
          current ? 'mt-1 grid grid-cols-2' : 'flex flex-wrap',
        )}
      >
        {!logged && (
          <Button size={current ? 'md' : 'sm'} variant={current ? 'primary' : 'secondary'}
            onClick={() => navigate(`/session/${item.blockId}`)}
            aria-label={`${resumable ? 'Resume' : 'Start'} a session: ${item.title}`}>
            {resumable ? 'Resume' : 'Start'}
          </Button>
        )}
        <Button size={current ? 'md' : 'sm'} variant="secondary"
          onClick={() => onLog(item)}
          aria-label={`${logged ? 'Change log for' : 'Log'} ${item.title}`}>
          {logged ? 'Change' : 'Log'}
        </Button>
        {item.suggestSplit && item.taskId !== null && !logged && (
          <span className="col-span-2">
            <Button size="sm" variant="ghost" onClick={() => onSplit(item.taskId!)}>Split into steps</Button>
          </span>
        )}
      </div>
    </li>
  );
}
