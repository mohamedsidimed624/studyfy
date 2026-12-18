import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Banner, Card, Chip, Skeleton } from '../components/ui';
import { duration, ratioWords, shortDay } from '../lib/format';
import { PREFERRED_TIME_LABEL } from '../lib/options';
import { useNoticed } from '../lib/queries';
import { TASK_TYPE_LABEL, type Noticed, type TaskType, type TimeOfDay } from '../lib/types';

const TIME_PLURAL: Record<TimeOfDay, string> = { MORNING: 'mornings', AFTERNOON: 'afternoons', EVENING: 'evenings' };
const TYPE_PLURAL: Record<TaskType, string> = {
  READING: 'reading', WRITING: 'writing', PROBLEM_SET: 'problem sets', EXAM_PREP: 'exam prep', REVIEW: 'reviews', OTHER: 'other tasks',
};
const COLUMNS = 'md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1.7fr)]';
const notSet = <span className="text-graphite">Not set</span>;

/** "What Studyfy has noticed": what the student said next to what their logs show. Read-only by design. */
export function NoticedSection() {
  const noticed = useNoticed();
  const n = noticed.data;

  return (
    <section aria-labelledby="obs-h" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="obs-h" className="text-2xl">What Studyfy has noticed</h2>
        <Chip tone="sage">Observed</Chip>
      </div>

      {noticed.isPending && <Skeleton className="h-40" label="Loading what Studyfy has noticed" />}
      {noticed.isError && <Banner tone="error" role="alert">Could not load what Studyfy has noticed.</Banner>}

      {n && (
        <>
          <p className="max-w-3xl text-sm text-graphite">
            From what you logged over the last 4 weeks (<span className="whitespace-nowrap">{shortDay(n.from)}</span> –{' '}
            <span className="whitespace-nowrap">{shortDay(n.to)}</span>). Blocks you didn't log aren't counted. Studyfy
            never changes a setting from this on its own: changes are only suggested in your{' '}
            <Link to="/review" className="font-medium">weekly review</Link>, and only happen if you accept.
          </p>

          {n.hasData ? <Comparison n={n} /> : (
            <Card className="text-graphite">
              Nothing yet. After you log a few study sessions, this shows how long your sessions really are, when you tend to get things done
              and how much you study in a week, next to what you told Studyfy.
            </Card>
          )}

          <Estimates n={n} />
        </>
      )}
    </section>
  );
}

function Comparison({ n }: { n: Noticed }) {
  return (
    <Card className="flex flex-col">
      <div aria-hidden="true" className={`hidden gap-x-6 pb-3 text-xs text-graphite md:grid ${COLUMNS}`}>
        <span />
        <span className="flex items-center gap-2">You said <Chip tone="pencil">Self-reported</Chip></span>
        <span className="flex items-center gap-2">Your logs show <Chip tone="sage">Observed</Chip></span>
      </div>
      <Row first label="Session length" said={n.statedSessionMin != null ? `${duration(n.statedSessionMin)} blocks` : notSet} logs={sessionText(n)} />
      <Row label="Time of day" said={n.statedTime ? `Focus best in the ${TIME_PLURAL[n.statedTime]}` : notSet} logs={timeText(n)} />
      <Row label="Time each week" said={n.statedWeeklyHours != null ? `${n.statedWeeklyHours} h a week` : notSet} logs={weekText(n)} />
    </Card>
  );
}

function Row({ label, said, logs, first }: { label: string; said: ReactNode; logs: ReactNode; first?: boolean }) {
  // The first row has no divider on mobile, where the column header is hidden.
  const divider = first ? 'pb-3 md:border-t md:pt-3' : 'border-t py-3';
  return (
    <div className={`grid gap-x-6 gap-y-1 border-rule text-ui last:pb-0 ${divider} ${COLUMNS}`}>
      {/* break-words: with large text a long word can be wider than its column */}
      <h3 className="break-words font-semibold">{label}</h3>
      <p className="break-words"><span className="text-graphite md:sr-only">You said: </span>{said}</p>
      <p className="break-words"><span className="text-graphite md:sr-only">Your logs show: </span>{logs}</p>
    </div>
  );
}

function sessionText(n: Noticed): ReactNode {
  if (n.avgSessionMin == null) {
    return <Waiting>Not enough logged yet. This appears after 3 study sessions with time logged ({n.sessions} so far).</Waiting>;
  }
  return <>About <strong className="font-semibold">{duration(n.avgSessionMin)}</strong> a session, from {n.sessions} logged sessions.</>;
}

function timeText(n: Noticed): ReactNode {
  if (n.bestTime == null) {
    return <Waiting>Not enough logged yet. This appears once 3 blocks at the same time of day are logged.</Waiting>;
  }
  const label = PREFERRED_TIME_LABEL[n.bestTime];
  const share = `${n.bestTimeDone} of ${n.bestTimeLogged} logged blocks done`;
  if (n.timesCompared < 2) {
    return <>Only {TIME_PLURAL[n.bestTime]} have enough logs so far: {share}. Nothing to compare them with yet.</>;
  }
  return (
    <>
      <strong className="font-semibold">{label}</strong>: {share}. That's the highest share of the {n.timesCompared} times of day with 3 or
      more logged blocks.
    </>
  );
}

function weekText(n: Noticed): ReactNode {
  if (n.loggedMinPerWeek == null) {
    return <Waiting>Not enough yet. This appears after a full week ({n.daysCovered} of 7 days so far).</Waiting>;
  }
  const over = n.daysCovered >= 28 ? 'averaged over 4 weeks' : `averaged over the ${n.daysCovered} days since your first plan`;
  return <>About <strong className="font-semibold">{duration(n.loggedMinPerWeek)}</strong> a week logged, {over}.</>;
}

function Waiting({ children }: { children: ReactNode }) {
  return <span className="text-graphite">{children}</span>;
}

function Estimates({ n }: { n: Noticed }) {
  return (
    <Card className="flex flex-col gap-3">
      <h3 className="text-lg">How long your tasks take</h3>
      {n.estimates.length === 0 ? (
        <p className="text-sm text-graphite">
          No finished tasks with logged time yet. Once you finish one, this compares the time you logged with your estimate.
        </p>
      ) : (
        <>
          <p className="max-w-prose text-sm text-graphite">
            From every task you've finished, against your own estimate. Studyfy adjusts gradually: with only a few finished tasks it stays
            close to what you estimate.
          </p>
          <ul className="flex flex-col">
            {n.estimates.map((e) => (
              <li key={e.type} className="flex flex-col gap-1.5 border-t border-rule py-3 text-ui first:border-t-0 first:pt-0 last:pb-0">
                <p>
                  <strong className="font-semibold">{TASK_TYPE_LABEL[e.type]}</strong>
                  <span className="text-graphite"> · {e.tasks} finished {e.tasks === 1 ? 'task' : 'tasks'}</span>
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Chip tone="sage">Observed</Chip>
                  <span>{duration(e.actualMin)} logged against {duration(e.estimateMin)} estimated, {ratioWords(e.observedRatio, 'you estimated')}</span>
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Chip>System-estimated</Chip>
                  <span>
                    Studyfy plans {TYPE_PLURAL[e.type]} <strong className="font-semibold">{ratioWords(e.plannerRatio, 'your estimate')}</strong>
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
