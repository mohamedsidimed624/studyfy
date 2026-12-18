import { useEffect, useId, useRef, useState } from 'react';
import { Banner, Button, Chip, Dialog, KIND_GLYPH, MarginNote, Skeleton } from '../components/ui';
import { ApiError } from '../lib/api';
import { appliesTo, appliesToAll, ownReasons, sharedReason } from '../lib/notes';
import { useApplyReplan, usePreviewReplan, useRejectReplan } from '../lib/queries';
import { changeLine, changeSpoken, stillTrue } from '../lib/replan';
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

// Tracked change: the old value struck through in graphite, the new one in pencil on pencil-wash.
const WAS = 'text-graphite line-through decoration-[1.5px]';
const NOW = 'rounded-[3px] bg-pencil-wash px-1 font-semibold text-pencil no-underline box-decoration-clone';

/** The before → after line of one change. Screen readers get "was …, now …" in place of the struck-through pair. */
function ChangeLineView({ change }: { change: PlanChange }) {
  const line = changeLine(change);
  if (!line.tracked) return <p className="text-ui"><span className={NOW}>{line.text}</span></p>;
  return (
    <p className="text-ui">
      <span className="sr-only">{changeSpoken(line)}</span>
      <span aria-hidden="true">
        {line.lead && `${line.lead}: `}<del className={WAS}>{line.was}</del> → <ins className={NOW}>{line.now}</ins>
      </span>
    </p>
  );
}

/** Rows a group shows before "Show n more". */
const FOLDED_ROWS = 2;

/**
 * One kind of change (Moved, Shorter blocks…): its heading, a reason shared by several of its rows once, then the
 * rows, two at first. The rest are one "Show n more" away (a disclosure button after the list; focus stays on it).
 * On each row the first note is in Studyfy's voice, any further one in plain graphite.
 */
function ChangeGroup({ kind, items, headingId }: { kind: ChangeKind; items: PlanChange[]; headingId: string }) {
  const [all, setAll] = useState(false);
  const listId = useId();
  const Glyph = KIND_GLYPH[kind];
  const texts = items.map((c) => c.reasons.map((r) => r.text));
  const shared = items.length > 1 ? sharedReason(texts) : null;
  const titled = items.map((c, i) => ({ title: c.title, reasons: texts[i] ?? [] }));
  const hiddenCount = all ? 0 : Math.max(0, items.length - FOLDED_ROWS);
  return (
    <section aria-labelledby={headingId} className="@container flex flex-col">
      <h3 id={headingId}
        className="flex items-center gap-2 border-b-[1.5px] border-ink pb-1.5 font-sans text-ui font-bold leading-normal text-ink">
        {Glyph && <Glyph />}
        {KIND_LABEL[kind]}
      </h3>
      {shared && (
        <div className="flex flex-col gap-1 border-b border-rule py-2.5">
          <MarginNote clamp={false}>{shared}</MarginNote>
          <p className="pl-[calc(0.625rem+1.5px)] text-sm text-graphite">
            {appliesToAll(titled, shared) ? 'Applies to every change below.' : `Applies to: ${appliesTo(titled, shared)}`}
          </p>
        </div>
      )}
      <ul id={listId}>
        {items.map((c, i) => {
          const notes = ownReasons(texts[i] ?? [], shared);
          return (
            <li key={`${c.taskId ?? 'day'}-${i}`} hidden={!all && i >= FOLDED_ROWS}
              className="flex flex-col gap-1.5 border-b border-rule py-2.5 @min-[35rem]:grid @min-[35rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] @min-[35rem]:gap-x-5">
              <p className="break-words font-semibold">{c.title}</p>
              <div className="flex min-w-0 flex-col gap-1.5">
                <ChangeLineView change={c} />
                {notes.length > 0 && (
                  <ul className="flex flex-col gap-1">
                    {notes.map((r, j) => <li key={j}><MarginNote clamp={false} tone={j === 0 ? 'voice' : 'plain'}>{r}</MarginNote></li>)}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {items.length > FOLDED_ROWS && (
        <Button size="sm" variant="ghost" className="mt-1 self-start" aria-expanded={all} aria-controls={listId} onClick={() => setAll((a) => !a)}>
          {all ? 'Show fewer' : `Show ${hiddenCount} more`}
        </Button>
      )}
    </section>
  );
}

/**
 * Replan preview: what changed and why, as a before → after list. The student decides; nothing changes
 * until they choose "Use the updated plan".
 * Order: what changed → the verdict (if the week is still tight) → what stays true → the changes, group by group.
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
  const ids = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  // While the update loads, the footer holds Close; when the choices replace it, focus would fall back to the dialog
  // itself. Put it on "Keep my current plan" instead: a real control, and the safe one (Enter never applies a plan).
  useEffect(() => {
    if (!open || !decidable) return;
    const active = document.activeElement;
    if (!active || active === document.body || active.getAttribute('role') === 'dialog') keepRef.current?.focus();
  }, [open, decidable]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} wide
      title={p?.welcomeBack ? 'Welcome back — a fresh plan from today' : 'Update your plan?'}
      description={decidable && !p.noChanges ? summary : undefined}
      footer={
        decidable ? (
          // Phones: the two choices share the pinned footer row at exactly the same size; from 640 px, their own width.
          // Each half needs 6rem, room for its longest word ("updated", "current") and padding; when large text leaves
          // less (320 to 390 px with text at 200%), they stack, full width, in the same order.
          <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2 sm:flex sm:w-auto">
            <Button ref={keepRef} variant="secondary" className="text-center" onClick={keep} loading={reject.isPending}>Keep my current plan</Button>
            <Button className="text-center" onClick={accept} loading={apply.isPending}>Use the updated plan</Button>
          </div>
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
        <div className="flex flex-col gap-5">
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
            <ul className="mt-1 flex flex-col gap-1">
              {p.triggers.map((t) => <li key={t}><MarginNote clamp={false}>{TRIGGER_TEXT[t]}</MarginNote></li>)}
            </ul>
          </div>
          {p.proposal && p.proposal.verdict !== 'ON_TRACK' && (
            <p className="text-sm">
              <Chip tone="amber" wrap>{p.proposal.verdict === 'TIGHT' ? 'Still tight' : 'Still more work than time'}</Chip>{' '}
              The updated plan keeps your daily limits — anything that doesn't fit is listed, not squeezed in.
            </p>
          )}
          {p.proposal && !p.noChanges && stillTrue(p.proposal.limits).length > 0 && (
            <section aria-labelledby={`${ids}-kept`} className="flex flex-col gap-1.5 rounded-md border border-sage bg-sheet px-3.5 py-3">
              <h3 id={`${ids}-kept`} className="font-sans text-sm font-bold leading-normal text-sage">Still true after this change</h3>
              <ul className="list-disc pl-[18px] text-sm leading-relaxed">
                {stillTrue(p.proposal.limits).map((t) => <li key={t}>{t}</li>)}
              </ul>
            </section>
          )}
          {p.noChanges ? (
            <p>Nothing in the rest of your plan needs to move.</p>
          ) : (
            groups.map((g) => <ChangeGroup key={g.kind} kind={g.kind} items={g.items} headingId={`${ids}-${g.kind}`} />)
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
