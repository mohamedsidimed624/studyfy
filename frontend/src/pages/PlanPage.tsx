import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner, Button, Card, Chip, Dialog, EmptyState, LoadMeter, ProtectedBlock, Skeleton, TabsContent, TabsList, TabsRoot, cn } from '../components/ui';
import { duration, hhmm, longDay, parseDate, shortDay, todayIso } from '../lib/format';
import { DAY_SHORT, PREFERRED_TIME_LABEL } from '../lib/options';
import { ReplanDialog } from '../features/ReplanDialog';
import { useGeneratePlan, usePlan } from '../lib/queries';
import type { DayLoad, Plan, PlanBlock } from '../lib/types';

/** Logged blocks show what happened; "not logged" is neutral and shown as nothing. */
const STATUS_TEXT: Record<PlanBlock['status'], string> = { PLANNED: '', NOT_LOGGED: '', DONE: 'done', PARTIAL: 'partly done', MISSED: "didn't happen" };

const weekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayNumFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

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
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted">Your plan</p>
          <h1 className="text-3xl">This week</h1>
          {p && (
            <p className="mt-1 text-muted">
              {shortDay(p.days[0]?.date ?? p.startDate)} – {shortDay(p.days[p.days.length - 1]?.date ?? p.startDate)} · built from your limits and tasks
            </p>
          )}
        </div>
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
  const today = todayIso();
  const [day, setDay] = useState<string>(plan.days.find((d) => d.date === today)?.date ?? plan.days[0]?.date ?? plan.startDate);
  const byDay = useMemo(() => {
    const m = new Map<string, PlanBlock[]>();
    plan.blocks.forEach((b) => m.set(b.date, [...(m.get(b.date) ?? []), b]));
    return m;
  }, [plan.blocks]);
  const nothingToPlan = plan.blocks.length === 0 && plan.unscheduled.length === 0;
  const noRoom = plan.unscheduled.filter((u) => u.reason !== 'ESTIMATE_USED_UP');
  const usedUp = plan.unscheduled.filter((u) => u.reason === 'ESTIMATE_USED_UP');

  return (
    <>
      <Verdict plan={plan} />

      {nothingToPlan ? (
        <EmptyState title="Nothing to plan yet" action={<Link to="/matters" className="font-semibold">Add a task in What matters</Link>}>
          Add what you need to do and Studyfy will check it fits your week before planning it.
        </EmptyState>
      ) : (
        <TabsRoot defaultValue="week" className="flex flex-col gap-4">
          <TabsList label="Plan view" tabs={[{ value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} />
          <TabsContent value="week">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {plan.days.map((d) => (
                <DayColumn key={d.date} day={d} blocks={byDay.get(d.date) ?? []} plan={plan} isToday={d.date === today} onWhy={setWhy}
                  onOpen={() => setDay(d.date)} />
              ))}
            </div>
          </TabsContent>
          <TabsContent value="day">
            <DayDetail plan={plan} date={day} onDate={setDay} blocks={byDay.get(day) ?? []} onWhy={setWhy} />
          </TabsContent>
        </TabsRoot>
      )}

      {noRoom.length > 0 && (
        <section aria-labelledby="later-h" className="flex flex-col gap-2">
          <h2 id="later-h" className="text-xl">Not planned this week</h2>
          <p className="text-sm text-muted">Studyfy didn't squeeze these in, so your limits stay intact.</p>
          <ul className="flex flex-col gap-2">
            {noRoom.map((u) => (
              <li key={u.taskId}>
                <Card className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
                  <span className="font-semibold">{u.title}</span>
                  <Chip>{duration(u.minutes)}</Chip>
                  <span className="basis-full text-sm text-muted">{u.text}</span>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      {usedUp.length > 0 && (
        <section aria-labelledby="used-up-h" className="flex flex-col gap-2">
          <h2 id="used-up-h" className="text-xl">Estimate used up</h2>
          <p className="text-sm text-muted">
            You've logged the time these were expected to take, so no more is planned for them. Tick them off if they're finished, or give them a bigger estimate, in <Link to="/matters">What matters</Link>.
          </p>
          <ul className="flex flex-col gap-2">
            {usedUp.map((u) => (
              <li key={u.taskId}>
                <Card className="py-3"><span className="font-semibold">{u.title}</span></Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ProfileShaped plan={plan} />

      <Dialog open={why !== null} onOpenChange={(o) => !o && setWhy(null)} title="Why here?"
        description={why ? `${why.title} · ${longDay(why.date)}, ${hhmm(why.start)}–${hhmm(why.end)}` : undefined}>
        {why && (
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {why.reasons.map((r, i) => <li key={i}>{r.text}</li>)}
          </ul>
        )}
      </Dialog>
    </>
  );
}

function Verdict({ plan }: { plan: Plan }) {
  const need = duration(plan.requiredMin);
  const have = duration(plan.availableMin);
  const checks = plan.checks.filter((c) => c.requiredMin > 0);
  const byDeadline = checks.length > 0 && (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer font-semibold">By deadline</summary>
      <ul className="mt-1 flex flex-col gap-0.5">
        {checks.map((c) => (
          <li key={c.due}>
            Due {shortDay(c.due)}: needs {duration(c.requiredMin)}, {duration(c.availableMin)} available
            {c.verdict === 'OVERCOMMITTED' ? ' — more than fits' : c.verdict === 'TIGHT' ? ' — tight' : ''}
          </li>
        ))}
      </ul>
    </details>
  );
  if (plan.verdict === 'ON_TRACK') {
    return (
      <Banner tone="positive" role="status" title="This week fits">
        Your work before its deadlines needs about {need}, and your limits give you {have}.{byDeadline}
      </Banner>
    );
  }
  const options = plan.options.length > 0 && (
    <>
      <p className="mt-2 font-semibold">Ways to make room</p>
      <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
        {plan.options.map((o, i) => (
          <li key={i}>
            {o.text}
            {o.minutesFreed > 0 && <span className="text-muted"> (frees about {duration(o.minutesFreed)})</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-muted">
        You can change due dates, scope or importance in <Link to="/matters">What matters</Link>, then update the plan.
      </p>
    </>
  );
  if (plan.verdict === 'TIGHT') {
    return (
      <Banner tone="tight" role="status" title="This week is tight">
        It fits, with little room to spare: about {need} needed and {have} available.{byDeadline}{options}
      </Banner>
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
    <Banner tone="over" role="status" title="More work than time this week">
      {lead} Nothing extra was squeezed in.{byDeadline}{options}
    </Banner>
  );
}

function dayHeading(date: string) {
  const d = parseDate(date);
  return { weekday: weekdayFmt.format(d), date: dayNumFmt.format(d) };
}

function DayColumn({ day, blocks, plan, isToday, onWhy, onOpen }: {
  day: DayLoad; blocks: PlanBlock[]; plan: Plan; isToday: boolean; onWhy: (b: PlanBlock) => void; onOpen: () => void;
}) {
  const h = dayHeading(day.date);
  const study = blocks.filter((b) => b.kind !== 'BREAK');
  return (
    <section aria-label={`${h.weekday} ${h.date}`} onFocus={onOpen}
      className={cn('flex min-h-32 flex-col gap-2 rounded-lg border bg-surface p-3', isToday ? 'border-ink' : 'border-line')}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-serif text-lg font-semibold">{h.weekday}</p>
        <p className="text-xs text-muted">{isToday ? 'Today' : h.date}</p>
      </div>
      {day.status === 'REST_DAY' && <ProtectedBlock label="Rest day — protected" />}
      {day.status === 'NOT_A_STUDY_DAY' && <p className="text-sm text-muted">Not a study day</p>}
      {day.status === 'NO_TIME_TODAY' && <p className="text-sm text-muted">No study time left today</p>}
      {day.status === 'STUDY' && (
        <>
          <LoadMeter compact planned={day.plannedMin} capacity={day.capacityMin} label={`${h.weekday} load`} />
          {day.lowEnergy && <Chip tone="amber">Lighter day</Chip>}
          <ul className="flex flex-col gap-1.5">
            {study.map((b) => (
              <li key={b.id}>
                {/* The visible text is the button's name (WCAG 2.5.3), so speech users can say what they see. */}
                <button type="button" onClick={() => onWhy(b)}
                  className={cn('w-full rounded-md border px-2 py-1.5 text-left text-sm hover:bg-paper', b.status === 'DONE' ? 'border-sage/30 bg-sage-soft/50' : b.kind === 'REVIEW' ? 'border-accent/30 bg-accent-soft' : 'border-line bg-paper/60')}>
                  <span className="block text-xs text-muted">{hhmm(b.start)} · {duration(b.minutes)}{b.kind === 'REVIEW' ? ' · review' : ''}{STATUS_TEXT[b.status] ? ` · ${STATUS_TEXT[b.status]}` : ''}</span>
                  <span className="line-clamp-2 font-medium">{b.title}</span>
                  <span className="sr-only">. Why here?</span>
                </button>
              </li>
            ))}
          </ul>
          {study.length === 0 && <p className="text-sm text-muted">Free</p>}
          {plan.limits.noStudyAfter && <ProtectedBlock className="mt-auto" label={`Free after ${hhmm(plan.limits.noStudyAfter)}`} />}
        </>
      )}
    </section>
  );
}

function DayDetail({ plan, date, onDate, blocks, onWhy }: {
  plan: Plan; date: string; onDate: (d: string) => void; blocks: PlanBlock[]; onWhy: (b: PlanBlock) => void;
}) {
  const day = plan.days.find((d) => d.date === date);
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Choose a day" className="flex flex-wrap gap-2">
        {plan.days.map((d) => {
          const h = dayHeading(d.date);
          return (
            <button key={d.date} type="button" aria-pressed={d.date === date} onClick={() => onDate(d.date)}
              className={cn('rounded-full border px-3.5 py-1.5 text-sm', d.date === date ? 'border-ink bg-ink text-surface' : 'border-line-strong bg-surface hover:bg-paper')}>
              {h.weekday} {h.date}
            </button>
          );
        })}
      </div>
      <Card className="flex flex-col gap-4">
        <h2 className="text-2xl">{longDay(date)}</h2>
        {day?.status === 'STUDY' && <LoadMeter planned={day.plannedMin} capacity={day.capacityMin} />}
        {day?.status === 'REST_DAY' && <ProtectedBlock label="Rest day — protected">Nothing is ever planned on your rest days.</ProtectedBlock>}
        {day?.status === 'NOT_A_STUDY_DAY' && <p className="text-muted">Not one of your study days.</p>}
        {day?.status === 'NO_TIME_TODAY' && <p className="text-muted">No study time left today within your limits.</p>}
        {day?.status === 'STUDY' && blocks.length === 0 && <p className="text-muted">Nothing planned — this day is free.</p>}
        <ol className="flex flex-col gap-2">
          {blocks.map((b) =>
            b.kind === 'BREAK' ? (
              <li key={b.id} className="flex items-center gap-3 text-sm text-muted">
                <span className="w-24 shrink-0 tabular-nums">{hhmm(b.start)}</span>
                <span className="flex-1 border-t border-dashed border-line-strong" aria-hidden="true" />
                <span>{duration(b.minutes)} break</span>
              </li>
            ) : (
              <li key={b.id} className={cn('flex flex-wrap items-start gap-3 rounded-md border p-3', b.kind === 'REVIEW' ? 'border-accent/30 bg-accent-soft' : 'border-line bg-paper/50')}>
                <span className="w-24 shrink-0 text-sm tabular-nums text-muted">{hhmm(b.start)}–{hhmm(b.end)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{b.title}</p>
                  <p className="text-sm text-muted">{duration(b.minutes)}{b.kind === 'REVIEW' ? ' · short spaced review' : ''}{STATUS_TEXT[b.status] ? ` · ${STATUS_TEXT[b.status]}` : ''}</p>
                  <p className="mt-1 text-sm">{b.reasons[0]?.text}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => onWhy(b)}>Why here?</Button>
              </li>
            ),
          )}
        </ol>
        {day?.status === 'STUDY' && plan.limits.noStudyAfter && (
          <ProtectedBlock label={`From ${hhmm(plan.limits.noStudyAfter)} — protected`}>Your evening stays free.</ProtectedBlock>
        )}
      </Card>
    </div>
  );
}

function ProfileShaped({ plan }: { plan: Plan }) {
  const l = plan.limits;
  const calibrated = Object.entries(plan.ratios).filter(([, r]) => r !== undefined && Math.abs(r - 1) >= 0.05);
  return (
    <section aria-labelledby="shaped-h">
      <Card className="flex flex-col gap-2">
        <h2 id="shaped-h" className="text-xl">How your profile shaped this plan</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>At most {duration(l.maxMinutesPerDay)} on any day, and about {duration(l.weeklyMinutes)} across the week.</li>
          <li>{l.restDays.length ? `${l.restDays.map((d) => DAY_SHORT[d]).join(', ')} kept free as rest.` : 'No rest days set — you can add them on your profile.'}</li>
          {l.noStudyAfter && <li>Nothing after {hhmm(l.noStudyAfter)}.</li>}
          <li>Blocks of up to {duration(l.sessionLengthMin)}, placed in the {PREFERRED_TIME_LABEL[l.preferredWindow].toLowerCase()} where possible.</li>
          {calibrated.length === 0 && <li>Estimates are used as you gave them until Studyfy has seen how long your tasks really take.</li>}
        </ul>
        <p className="text-sm"><Link to="/profile">Change these on your profile</Link></p>
      </Card>
    </section>
  );
}
