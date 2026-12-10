import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner, Button, Card, EmptyState, Skeleton, useToast } from '../components/ui';
import { ReplanDialog } from '../features/ReplanDialog';
import { DoneByTimeOfDay, PlannedVsLogged } from '../features/ReviewCharts';
import { ApiError } from '../lib/api';
import { duration, parseDate, shortDay, todayIso } from '../lib/format';
import { useAnswerSuggestion, usePlan, useReview } from '../lib/queries';
import { TASK_TYPE_LABEL, type ReviewDecision, type ReviewSuggestion, type SuggestionKind, type TaskType, type WeekReview } from '../lib/types';

const TIME_WORD: Record<string, string> = { MORNING: 'morning', AFTERNOON: 'afternoon', EVENING: 'evening' };
const TYPE_PLURAL: Record<TaskType, string> = {
  READING: 'reading', WRITING: 'writing', PROBLEM_SET: 'problem sets', EXAM_PREP: 'exam prep', REVIEW: 'reviews', OTHER: 'other tasks',
};

function acceptLabel(s: ReviewSuggestion): string {
  if (s.kind === 'SESSION_LENGTH') return `Use ${s.toValue}-minute blocks`;
  if (s.kind === 'PREFERRED_TIME') return `Prefer the ${TIME_WORD[s.toValue]}`;
  return `Plan ${s.toValue} hours a week`;
}

function keepLabel(s: ReviewSuggestion): string {
  if (s.kind === 'SESSION_LENGTH') return `Keep ${s.fromValue} minutes`;
  if (s.kind === 'PREFERRED_TIME') return `Keep the ${TIME_WORD[s.fromValue]}`;
  return `Keep ${s.fromValue} hours`;
}

function settingText(kind: SuggestionKind, value: string | null): string {
  if (value == null) return '';
  if (kind === 'SESSION_LENGTH') return `${value}-minute blocks`;
  if (kind === 'PREFERRED_TIME') return `the ${TIME_WORD[value]} as your preferred time`;
  return `${value} hours a week`;
}

function nextDay(iso: string): string {
  const d = parseDate(iso);
  d.setDate(d.getDate() + 1);
  return todayIso(d);
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card className="flex flex-col gap-1 py-4">
      <span className="text-sm text-muted">{label}</span>
      <span className="font-serif text-xl font-semibold text-ink sm:text-2xl">{value}</span>
      <span className="text-sm text-muted">{sub}</span>
    </Card>
  );
}

function Stats({ r }: { r: WeekReview }) {
  const notLoggedBlocks = r.counts.notLogged;
  return (
    <section aria-label="This week in numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Logged" value={duration(r.loggedMin)} sub={`of ${duration(r.plannedMin)} planned`} />
      <Stat
        label="Not logged"
        value={duration(r.notLoggedMin)}
        sub={notLoggedBlocks ? `${notLoggedBlocks} ${notLoggedBlocks === 1 ? 'block' : 'blocks'} · counted as unknown` : 'Every past block has a log'}
      />
      <Stat
        label="Rest days kept free"
        value={r.restDays ? `${r.restDaysKept} of ${r.restDays}` : '—'}
        sub={r.restDays ? 'Nothing planned or logged on them' : 'No rest days set in your profile'}
      />
      <Stat
        label={r.maxMinutesPerDay ? `Your ${duration(r.maxMinutesPerDay)} daily limit` : 'Your daily limit'}
        value={r.daysOverMax === 0 ? 'Kept every day' : `${r.daysOverMax} ${r.daysOverMax === 1 ? 'day' : 'days'} above`}
        sub="From the time you logged"
      />
    </section>
  );
}

function DecisionNote({ d, onSeeUpdate, planStale }: { d: ReviewDecision; onSeeUpdate: () => void; planStale: boolean }) {
  if (d.decision === 'ACCEPTED') {
    return (
      <Banner tone="positive" role="status" title={`You chose ${settingText(d.kind, d.toValue)}.`}>
        <p>
          Your plan picks this up as an update you can check before anything moves. The next suggestion can come on{' '}
          {shortDay(d.nextSuggestionOn)}.
        </p>
        {planStale && (
          <Button size="sm" variant="secondary" className="mt-2" onClick={onSeeUpdate}>
            See the update
          </Button>
        )}
      </Banner>
    );
  }
  return (
    <Banner tone="info" role="status" title={`You kept ${settingText(d.kind, d.fromValue)}.`}>
      Nothing changed. Studyfy won't suggest another change before {shortDay(d.nextSuggestionOn)}.
    </Banner>
  );
}

function SuggestionCard({ s }: { s: ReviewSuggestion }) {
  const answer = useAnswerSuggestion();
  const toast = useToast();
  const review = useReview();
  const send = (choice: 'ACCEPT' | 'KEEP') =>
    answer.mutate(
      { kind: s.kind, toValue: s.toValue, choice },
      {
        onError: (e) => {
          if (e instanceof ApiError && e.status === 409) {
            toast('The suggestion changed since it was shown. Here is the current review.');
            void review.refetch();
          } else {
            toast(e instanceof Error ? e.message : 'Something went wrong.', 'error');
          }
        },
      },
    );
  const busy = answer.isPending;
  return (
    <Card className="flex flex-col gap-3 border-accent/40">
      <p className="text-xs uppercase tracking-widest text-muted">One suggestion · your choice</p>
      <h2 className="text-xl">{s.title}</h2>
      <p className="max-w-prose text-[15px] text-ink">{s.detail}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => send('ACCEPT')} loading={busy && answer.variables?.choice === 'ACCEPT'} disabled={busy}>
          {acceptLabel(s)}
        </Button>
        <Button variant="secondary" onClick={() => send('KEEP')} loading={busy && answer.variables?.choice === 'KEEP'} disabled={busy}>
          {keepLabel(s)}
        </Button>
      </div>
    </Card>
  );
}

function Estimates({ r }: { r: WeekReview }) {
  if (r.estimates.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-xl">How long your tasks took</h2>
      <p className="max-w-prose text-sm text-muted">
        From the tasks you finished, against your own estimates. Studyfy adjusts gradually: with only a few finished tasks it stays close to
        what you estimate.
      </p>
      <ul className="flex flex-col gap-2">
        {r.estimates.map((e) => (
          <li key={e.type} className="text-[15px]">
            <strong className="font-semibold">{TASK_TYPE_LABEL[e.type]}</strong>
            <span className="text-muted"> · {e.tasks} finished {e.tasks === 1 ? 'task' : 'tasks'}: </span>
            {duration(e.actualMin)} logged against {duration(e.estimateMin)} estimated ({e.observedRatio.toFixed(2)}×). Studyfy now plans{' '}
            {TYPE_PLURAL[e.type]} at <strong className="font-semibold">{e.plannerRatio.toFixed(2)}×</strong> your estimate.
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ReviewPage() {
  const review = useReview();
  const plan = usePlan();
  const [replan, setReplan] = useState(false);

  if (review.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (review.isError) {
    return (
      <Banner tone="error" role="alert" title="The review couldn't load.">
        <Button size="sm" variant="secondary" className="mt-2" onClick={() => review.refetch()}>
          Try again
        </Button>
      </Banner>
    );
  }

  const r = review.data;
  const today = nextDay(r.to);
  const recent = r.lastDecision && r.lastDecision.nextSuggestionOn > today ? r.lastDecision : null;
  const planStale = plan.data?.stale ?? false;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted">Weekly review</p>
        <h1 className="text-3xl">Your last 7 days</h1>
        <p className="mt-1 text-muted">
          {shortDay(r.from)} – {shortDay(r.to)} · from what you logged. Nothing here is a score.
        </p>
      </header>

      {!r.hasData ? (
        <EmptyState
          title="Nothing to review yet"
          action={
            <Link to="/" className="font-medium">
              Go to Today
            </Link>
          }
        >
          Your review fills in as you log blocks on Today. It always covers the 7 days before today.
        </EmptyState>
      ) : (
        <>
          <Stats r={r} />
          {recent ? (
            <DecisionNote d={recent} planStale={planStale} onSeeUpdate={() => setReplan(true)} />
          ) : r.suggestion ? (
            <SuggestionCard s={r.suggestion} />
          ) : (
            <Card className="text-[15px] text-muted">
              <strong className="font-semibold text-ink">Nothing to change this week.</strong> Studyfy suggests a change only when your logs show a
              clear pattern, and it never suggests more work.
            </Card>
          )}
          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <Card>
              <PlannedVsLogged days={r.days} maxMinutesPerDay={r.maxMinutesPerDay} />
            </Card>
            <Card>
              <DoneByTimeOfDay byTime={r.byTime} />
            </Card>
          </div>
          <Estimates r={r} />
        </>
      )}
      <ReplanDialog open={replan} onOpenChange={setReplan} />
    </div>
  );
}
