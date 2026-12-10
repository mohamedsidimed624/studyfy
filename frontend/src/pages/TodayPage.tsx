import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner, Button, Card, Chip, Dialog, EmptyState, ProtectedBlock, Skeleton, cn } from '../components/ui';
import { CheckInCard } from '../features/CheckInCard';
import { DemoTomorrowButton, TryDemoButton } from '../features/DemoBar';
import { LogDialog, OUTCOME_LABEL, REASON_LABEL } from '../features/LogDialog';
import { ReplanDialog } from '../features/ReplanDialog';
import { SplitDialog } from '../features/SplitDialog';
import { duration, hhmm, longDay, shortDay } from '../lib/format';
import { sessionInProgress } from '../lib/session';
import { useTasks, useToday } from '../lib/queries';
import type { Outcome, TodayItem, TodayView } from '../lib/types';

export function TodayPage() {
  const today = useToday();
  const t = today.data;
  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted">{t ? longDay(t.date) : 'Today'}</p>
        <h1 className="text-3xl">Today</h1>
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
  const splitTask = tasks.data?.find((x) => x.id === splitTaskId) ?? null;

  if (!t.hasPlan) {
    return (
      <EmptyState title="No plan yet" action={
        <div className="flex flex-col items-center gap-4">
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
        <ProtectedBlock label="Rest day — protected">Nothing is planned today. Enjoy it.</ProtectedBlock>
      )}
      {t.dayStatus === 'NOT_A_STUDY_DAY' && (
        <ProtectedBlock label="Not one of your study days">Nothing is planned today.</ProtectedBlock>
      )}

      {!rest && <CheckInCard key={t.checkIn ? 'saved' : 'new'} day={t.date} current={t.checkIn} />}

      {!rest && t.plannedMin > 0 && <Progress done={t.doneMin} planned={t.plannedMin} />}

      {t.enough && (
        <Banner tone="positive" role="status" title="You've done enough for today">
          That's today's plan covered. Anything more is optional — rest counts too.
        </Banner>
      )}

      {!rest && t.planCoversToday && work.length === 0 && t.doneEarlier.length === 0 && (
        <Card>
          <p className="font-semibold">Nothing planned for the rest of today.</p>
          <p className="text-sm text-muted">Your limits for today are already met, or there's nothing due that needs today.</p>
          <DemoTomorrowButton />
        </Card>
      )}

      {t.items.length > 0 && (
        <section aria-labelledby="steps-h" className="flex flex-col gap-3">
          <h2 id="steps-h" className="text-xl">Your steps</h2>
          <ol className="flex flex-col gap-2">
            {t.items.map((i) => (
              <ItemRow key={i.blockId} item={i} onLog={setLogItem} onWhy={setWhy} onSplit={setSplitTaskId} />
            ))}
          </ol>
        </section>
      )}

      {t.later.length > 0 && (
        <details className="rounded-lg border border-line bg-surface p-4">
          <summary className="cursor-pointer font-semibold">More, if you want ({t.later.length})</summary>
          <p className="mt-1 text-sm text-muted">Optional. Your list above is already a full day.</p>
          <ol className="mt-3 flex flex-col gap-2">
            {t.later.map((i) => (
              <ItemRow key={i.blockId} item={i} onLog={setLogItem} onWhy={setWhy} onSplit={setSplitTaskId} />
            ))}
          </ol>
        </details>
      )}

      {t.doneEarlier.length > 0 && (
        <section aria-labelledby="earlier-h" className="flex flex-col gap-2">
          <h2 id="earlier-h" className="text-lg">Earlier today</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {t.doneEarlier.map((e, idx) => (
              <li key={idx} className="flex flex-wrap gap-2">
                <span className="font-medium">{e.title}</span>
                <span className="text-muted">{OUTCOME_LABEL[e.outcome]}{e.actualMin > 0 ? ` · ${duration(e.actualMin)}` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!rest && t.noStudyAfter && (
        <ProtectedBlock label={`From ${hhmm(t.noStudyAfter)} — protected`}>Your evening stays free.</ProtectedBlock>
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

function Progress({ done, planned }: { done: number; planned: number }) {
  const pct = Math.min(100, Math.round((done / planned) * 100));
  const text = `${duration(done)} of ${duration(planned)} done`;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm"><strong>{duration(done)}</strong> <span className="text-muted">of {duration(planned)} planned today</span></p>
      <div role="progressbar" aria-label="Today's progress" aria-valuemin={0} aria-valuemax={planned} aria-valuenow={Math.min(done, planned)}
        aria-valuetext={text} className="h-2.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-sage" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const STATUS_TONE: Record<Outcome, 'sage' | 'amber' | 'neutral'> = { DONE: 'sage', PARTIAL: 'amber', MISSED: 'neutral' };

function ItemRow({ item, onLog, onWhy, onSplit }: {
  item: TodayItem; onLog: (i: TodayItem) => void; onWhy: (i: TodayItem) => void; onSplit: (taskId: number) => void;
}) {
  const navigate = useNavigate();
  if (item.kind === 'BREAK') {
    return (
      <li className="flex items-center gap-3 px-1 text-sm text-muted">
        <span className="w-24 shrink-0 tabular-nums">{hhmm(item.start)}</span>
        <span className="flex-1 border-t border-dashed border-line-strong" aria-hidden="true" />
        <span>{duration(item.minutes)} break</span>
      </li>
    );
  }
  const logged = item.status === 'DONE' || item.status === 'PARTIAL' || item.status === 'MISSED';
  const outcome = logged ? (item.status as Outcome) : null;
  const resumable = !logged && sessionInProgress(item.blockId);
  return (
    <li className={cn('flex flex-col gap-2 rounded-lg border p-4', item.status === 'DONE' ? 'border-sage/30 bg-sage-soft/40' : 'border-line bg-surface')}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="w-24 shrink-0 text-sm tabular-nums text-muted">{hhmm(item.start)}–{hhmm(item.end)}</span>
        <span className={cn('min-w-0 flex-1 font-semibold max-sm:order-last max-sm:basis-full', item.status === 'DONE' && 'text-muted')}>{item.title}</span>
        <span className="text-sm text-muted">{duration(item.minutes)}{item.kind === 'REVIEW' ? ' · review' : ''}</span>
        {item.due && <Chip>due {shortDay(item.due)}</Chip>}
        {outcome && (
          <Chip tone={STATUS_TONE[outcome]}>
            {OUTCOME_LABEL[outcome]}
            {outcome === 'PARTIAL' && item.actualMin ? ` · ${duration(item.actualMin)}` : ''}
            {item.missReason ? ` · ${REASON_LABEL[item.missReason].toLowerCase()}` : ''}
          </Chip>
        )}
      </div>
      {item.firstStep && !logged && (
        <p className="text-sm sm:pl-27">
          <span className="font-semibold">{item.firstStepSuggested ? 'First step (10 min): ' : 'Your first step: '}</span>
          {item.firstStep}
        </p>
      )}
      {item.ifThenCue && !logged && <p className="text-sm text-muted sm:pl-27">Your cue: {item.ifThenCue}</p>}
      <div className="flex flex-wrap items-center gap-2 sm:pl-27">
        <Button size="sm" variant={logged ? 'secondary' : 'primary'} onClick={() => onLog(item)}
          aria-label={`${logged ? 'Change log for' : 'Log'} ${item.title}`}>
          {logged ? 'Change' : 'Log'}
        </Button>
        {!logged && (
          <Button size="sm" variant="secondary" onClick={() => navigate(`/session/${item.blockId}`)}
            aria-label={`${resumable ? 'Resume' : 'Start'} a session: ${item.title}`}>
            {resumable ? 'Resume' : 'Start'}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => onWhy(item)}>Why now?</Button>
        {item.suggestSplit && item.taskId !== null && !logged && (
          <Button size="sm" variant="ghost" onClick={() => onSplit(item.taskId!)}>Split into steps</Button>
        )}
      </div>
    </li>
  );
}
