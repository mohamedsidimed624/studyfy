import { useEffect, useState } from 'react';
import { Banner, Button, Chip, Dialog, Skeleton } from '../components/ui';
import { ApiError } from '../lib/api';
import { duration, hhmm, longDay, shortDay } from '../lib/format';
import { useApplyReplan, usePreviewReplan, useRejectReplan } from '../lib/queries';
import type { ChangeKind, PlanChange, ReplanTrigger } from '../lib/types';

const TRIGGER_TEXT: Record<ReplanTrigger, string> = {
  NEW_DAY: 'A new day has started.',
  MISS_REPORTED: "You told Studyfy a block didn't go as planned.",
  LOW_ENERGY: 'You said today is a lower-energy day.',
  NOT_LOGGED: "Some blocks weren't logged — nothing is assumed about them.",
  TASK_FINISHED: 'You finished a task.',
  NEW_WORK: 'Your tasks changed.',
  SETTINGS_CHANGED: 'You changed a setting, such as your session length or study hours.',
  PLAN_INPUTS_CHANGED: 'Your tasks, limits or check-in changed.',
};

const KIND_LABEL: Record<ChangeKind, string> = {
  LIGHTER_DAY: 'Lighter day',
  MOVED: 'Moved',
  NEW_LENGTH: 'Same time, new length',
  MORE_TIME: 'More time planned',
  SHORTER_BLOCKS: 'Shorter blocks',
  STARTER_ADDED: 'Starts small',
  ADDED: 'Added',
  DEFERRED: 'Not planned this week',
  REMOVED: 'Taken out',
};
const KIND_ORDER: ChangeKind[] = ['LIGHTER_DAY', 'MOVED', 'NEW_LENGTH', 'MORE_TIME', 'SHORTER_BLOCKS', 'STARTER_ADDED', 'ADDED', 'DEFERRED', 'REMOVED'];

const slot = (date: string | null, start: string | null) => (date ? `${shortDay(date)}${start ? `, ${hhmm(start)}` : ''}` : '');

function changeText(c: PlanChange): string {
  switch (c.kind) {
    case 'MOVED': return `${slot(c.fromDate, c.fromStart)} → ${slot(c.toDate, c.toStart)}`;
    case 'NEW_LENGTH': return `${slot(c.toDate, c.toStart)}: ${c.fromMinutes != null ? `${duration(c.fromMinutes)} → ` : 'now '}${duration(c.minutes)}`;
    case 'MORE_TIME': return `${duration(c.minutes)} more, starting ${slot(c.toDate, c.toStart)}`;
    case 'SHORTER_BLOCKS': return `In shorter blocks, starting ${slot(c.toDate, c.toStart)}`;
    case 'STARTER_ADDED': return `Begins with a 10-minute first step on ${slot(c.toDate, c.toStart)}`;
    case 'ADDED': return `${duration(c.minutes)} planned, starting ${slot(c.toDate, c.toStart)}`;
    case 'DEFERRED': return c.reasons.some((r) => r.code === 'ESTIMATE_USED_UP')
      ? 'No more time planned: its estimate is used up'
      : `${duration(c.minutes)} doesn't fit this week within your limits`;
    case 'REMOVED': return `${duration(c.minutes)} no longer needed`;
    case 'LIGHTER_DAY': return `${c.toDate ? longDay(c.toDate) : 'Today'}: ${duration(c.minutes)} less planned`;
  }
}

/**
 * Replan preview: what changed and why, as a before → after list. The student decides; nothing changes
 * until they choose "Use the updated plan".
 */
export function ReplanDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const preview = usePreviewReplan();
  const apply = useApplyReplan();
  const reject = useRejectReplan();
  const [outdated, setOutdated] = useState(false);

  useEffect(() => {
    if (open) {
      setOutdated(false);
      apply.reset();
      reject.reset();
      preview.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const p = preview.data;
  const close = () => onOpenChange(false);
  const accept = () => {
    if (!p?.proposalId) return;
    apply.mutate(p.proposalId, {
      onSuccess: close,
      onError: (e) => {
        if (e instanceof ApiError && e.code === 'PREVIEW_OUTDATED') {
          setOutdated(true);
          preview.mutate();
        }
      },
    });
  };
  const keep = () => {
    if (!p?.proposalId) return close();
    reject.mutate(p.proposalId, { onSuccess: close });
  };

  const groups = KIND_ORDER.map((k) => ({ kind: k, items: (p?.changes ?? []).filter((c) => c.kind === k) })).filter((g) => g.items.length);
  const summary = groups.map((g) => `${KIND_LABEL[g.kind]} (${g.items.length})`).join(' · ');
  const decidable = p && !p.upToDate && p.proposalId !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} wide
      title={p?.welcomeBack ? 'Welcome back — a fresh plan from today' : 'Update your plan?'}
      description={decidable && !p.noChanges ? summary : undefined}
      footer={
        decidable ? (
          <>
            <Button variant="secondary" onClick={keep} loading={reject.isPending}>Keep my current plan</Button>
            <Button onClick={accept} loading={apply.isPending}>Use the updated plan</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={close}>Close</Button>
        )
      }>
      {preview.isPending && <Skeleton className="h-40" label="Working out an updated plan" />}
      {preview.isError && (
        <Banner tone="error" role="alert" title="Could not work out an update">
          {preview.error instanceof ApiError ? preview.error.message : 'Please try again.'}
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => preview.mutate()}>Try again</Button>
        </Banner>
      )}
      {p && p.upToDate && <p>Your plan is already up to date — nothing needs to change.</p>}
      {p && !p.upToDate && (
        <div className="flex flex-col gap-4">
          {outdated && (
            <Banner tone="info" role="status" title="Something changed while you were looking">
              Here is the update with the latest changes.
            </Banner>
          )}
          {p.welcomeBack && (
            <p>The last few days weren't logged, and that's fine. Studyfy doesn't count them against you — here's a plan that starts from today.</p>
          )}
          <div>
            <p className="text-sm font-semibold">What changed</p>
            <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-sm">
              {p.triggers.map((t) => <li key={t}>{TRIGGER_TEXT[t]}</li>)}
            </ul>
          </div>
          {p.noChanges ? (
            <p>Nothing in the rest of your plan needs to move.</p>
          ) : (
            groups.map((g) => (
              <section key={g.kind} aria-label={KIND_LABEL[g.kind]} className="flex flex-col gap-2">
                <h3 className="text-lg">{KIND_LABEL[g.kind]}</h3>
                <ul className="flex flex-col gap-2">
                  {g.items.map((c, i) => (
                    <li key={`${c.taskId ?? 'day'}-${i}`} className="rounded-md border border-line bg-paper/50 p-3">
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-sm">{changeText(c)}</p>
                      <ul className="mt-1 flex flex-col gap-0.5 text-sm text-muted">
                        {c.reasons.map((r, j) => <li key={j}>{r.text}</li>)}
                      </ul>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          {p.proposal && p.proposal.verdict !== 'ON_TRACK' && (
            <p className="text-sm">
              <Chip tone="amber">{p.proposal.verdict === 'TIGHT' ? 'Still tight' : 'Still more work than time'}</Chip>{' '}
              The updated plan keeps your daily limits — anything that doesn't fit is listed, not squeezed in.
            </p>
          )}
          {(apply.isError && !outdated) || reject.isError ? (
            <Banner tone="error" role="alert" title="Could not save your choice">
              {(apply.error ?? reject.error) instanceof ApiError ? (apply.error ?? reject.error)!.message : 'Please try again.'}
            </Banner>
          ) : null}
        </div>
      )}
    </Dialog>
  );
}
