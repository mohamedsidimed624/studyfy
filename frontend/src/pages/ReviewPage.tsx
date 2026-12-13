import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MarginColumn } from '../components/MarginColumn';
import { Banner, Button, Card, EmptyState, Skeleton, TickIcon, cn, useToast } from '../components/ui';
import { ReplanDialog } from '../features/ReplanDialog';
import { DoneByTimeOfDay, PlannedVsLogged } from '../features/ReviewCharts';
import { ApiError } from '../lib/api';
import { duration, parseDate, shortDay, todayIso } from '../lib/format';
import { useAnswerSuggestion, usePlan, useReview } from '../lib/queries';
import { TASK_TYPE_LABEL, type ReviewDecision, type ReviewSuggestion, type SuggestionKind, type TaskType, type WeekReview } from '../lib/types';

const EYEBROW = 'text-xs font-semibold uppercase tracking-[0.06em]';
/** Margin's section title: a serif H2 on a 1.5 px ink rule. */
const RULED_H2 = 'border-b-[1.5px] border-ink pb-1.5 text-[22px] leading-tight sm:text-2xl';
/** A sheet below 1180 px; in the Notes column (which has its own pencil rule) its content sits on the margin itself. */
const SHEET_IN_NOTES = 'min-[1180px]:rounded-none min-[1180px]:border-0 min-[1180px]:bg-transparent min-[1180px]:p-0';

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

/** A label whose hyphenated words ("35-minute") never break at the hyphen; the text, and so the button's name, is unchanged. */
function KeepHyphenated({ text }: { text: string }) {
  return text.split(/(\S+-\S+)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}

function nextDay(iso: string): string {
  const d = parseDate(iso);
  d.setDate(d.getDate() + 1);
  return todayIso(d);
}

/**
 * One number as a ruled row: label, value, then what it means. A limit that was fully kept gets a sage tick beside
 * its value; the value's words still say it, so the tick is never the only signal. Nothing else gets a mark.
 */
function Stat({ label, value, sub, kept = false }: { label: string; value: string; sub: string; kept?: boolean }) {
  return (
    <li className="row-span-3 grid grid-rows-subgrid gap-y-0.5 border-b border-rule py-3">
      <span className="text-sm text-graphite">{label}</span>
      <span className="flex items-start gap-1.5 font-serif text-[22px] font-medium leading-tight text-ink tabular-nums">
        {kept && <TickIcon size={18} className="mt-[0.2em] shrink-0 text-sage" />}
        <span>{value}</span>
      </span>
      <span className="text-sm text-graphite">{sub}</span>
    </li>
  );
}

function Stats({ r }: { r: WeekReview }) {
  const notLoggedBlocks = r.counts.notLogged;
  return (
    // One number a row on the narrowest phones, two from a 352 px page column, four from 736 px: "Kept every day" and
    // its tick need 162 px, so they stay on one line with a little room to spare. The rows share a grid, so labels,
    // values and meanings line up across a row when a label wraps.
    <section aria-label="This week in numbers" className="@container">
      <ul className="grid grid-cols-1 gap-x-5 border-t border-rule @min-[22rem]:grid-cols-2 @min-[46rem]:grid-cols-4 @min-[46rem]:gap-x-6">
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
          kept={r.restDays > 0 && r.restDaysKept === r.restDays}
        />
        <Stat
          label={r.maxMinutesPerDay ? `Your ${duration(r.maxMinutesPerDay)} daily limit` : 'Your daily limit'}
          value={r.daysOverMax === 0 ? 'Kept every day' : `${r.daysOverMax} ${r.daysOverMax === 1 ? 'day' : 'days'} above`}
          sub="From the time you logged"
          kept={r.daysOverMax === 0}
        />
      </ul>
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
    // A sheet with a 3 px pencil rule (Studyfy's voice). The two choices sit side by side with the same width, the
    // wider label setting both, from 256 px of sheet width; below that (320 px phones) they stack, full width, so no
    // label takes three lines. (min-[640px], not sm: a px breakpoint, so the Notes column's p-0 is ordered after it.)
    <div className={cn('@container flex flex-col gap-3 rounded-md border border-rule border-l-[3px] border-l-pencil bg-sheet p-4 min-[640px]:px-5', SHEET_IN_NOTES)}>
      <p className={cn(EYEBROW, 'text-pencil')}>One suggestion · your choice</p>
      <h2 className="text-[21px] leading-snug sm:text-[22px]">{s.title}</h2>
      <p className="max-w-prose text-[15px] text-ink">{s.detail}</p>
      <div className="grid w-full grid-cols-1 gap-2 @min-[16rem]:w-fit @min-[16rem]:max-w-full @min-[16rem]:grid-cols-2">
        <Button className="text-center" onClick={() => send('ACCEPT')} loading={busy && answer.variables?.choice === 'ACCEPT'} disabled={busy}>
          <span><KeepHyphenated text={acceptLabel(s)} /></span>
        </Button>
        <Button
          variant="secondary"
          className="text-center"
          onClick={() => send('KEEP')}
          loading={busy && answer.variables?.choice === 'KEEP'}
          disabled={busy}>
          <span><KeepHyphenated text={keepLabel(s)} /></span>
        </Button>
      </div>
    </div>
  );
}

function Estimates({ r }: { r: WeekReview }) {
  if (r.estimates.length === 0) return null;
  return (
    <section aria-labelledby="estimates-h" className="flex flex-col gap-2.5">
      <h2 id="estimates-h" className={RULED_H2}>How long your tasks took</h2>
      <p className="max-w-prose text-sm text-graphite">
        From the tasks you finished, against your own estimates. Studyfy adjusts gradually: with only a few finished tasks it stays close to
        what you estimate.
      </p>
      <ul className="flex flex-col">
        {r.estimates.map((e) => (
          <li key={e.type} className="border-b border-rule py-2.5 text-[15px] last:border-b-0">
            <strong className="font-semibold">{TASK_TYPE_LABEL[e.type]}</strong>
            <span className="text-graphite"> · {e.tasks} finished {e.tasks === 1 ? 'task' : 'tasks'}: </span>
            {duration(e.actualMin)} logged against {duration(e.estimateMin)} estimated ({e.observedRatio.toFixed(2)}×). Studyfy now plans{' '}
            {TYPE_PLURAL[e.type]} at <strong className="font-semibold">{e.plannerRatio.toFixed(2)}×</strong> your estimate.
          </li>
        ))}
      </ul>
    </section>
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
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-1">
        <p className={cn(EYEBROW, 'text-graphite')}>Weekly review</p>
        <h1 className="text-[38px] leading-[1.05] lg:text-5xl">Your last 7 days</h1>
        <p className="mt-1 text-[15px] text-graphite">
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
          {/* The charts on sheets, one under the other: beside the Notes column the page column is too narrow for two. */}
          <Card className="sm:p-5">
            <PlannedVsLogged days={r.days} maxMinutesPerDay={r.maxMinutesPerDay} />
          </Card>
          <Card className="sm:p-5">
            <DoneByTimeOfDay byTime={r.byTime} />
          </Card>
          {/* From 1180 px the suggestion (or what was chosen) and the estimates sit in the Notes column; below that they
              follow the charts, as on the phone board (SCREEN_SPECIFICATIONS §10). */}
          <MarginColumn>
            {recent ? (
              <DecisionNote d={recent} planStale={planStale} onSeeUpdate={() => setReplan(true)} />
            ) : r.suggestion ? (
              <SuggestionCard s={r.suggestion} />
            ) : (
              <Card className={cn('text-[15px] text-graphite', SHEET_IN_NOTES)}>
                <strong className="font-semibold text-ink">Nothing to change this week.</strong> Studyfy suggests a change only when your logs show a
                clear pattern, and it never suggests more work.
              </Card>
            )}
            <Estimates r={r} />
          </MarginColumn>
        </>
      )}
      <ReplanDialog open={replan} onOpenChange={setReplan} />
    </div>
  );
}
