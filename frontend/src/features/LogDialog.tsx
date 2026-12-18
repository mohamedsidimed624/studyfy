import { useEffect, useState } from 'react';
import { Banner, Button, ChoiceGroup, Dialog, REASON_GLYPH, TextField } from '../components/ui';
import { ApiError } from '../lib/api';
import { duration, hhmm } from '../lib/format';
import { useLogSession, useUndoSession } from '../lib/queries';
import type { MissReason, Outcome, TodayItem } from '../lib/types';

export const OUTCOME_LABEL: Record<Outcome, string> = { DONE: 'Done', PARTIAL: 'Partly', MISSED: "Didn't happen" };
/** Neutral, self-reported. Each one changes how Studyfy replans (see docs/ENGINE_WALKTHROUGH.md). */
export const REASON_LABEL: Record<MissReason, string> = {
  TOO_BIG: 'It felt too big',
  LOW_ENERGY: 'Low energy',
  UNEXPECTED: 'Something came up',
  AVOIDED: 'Hard to get started',
  RAN_OUT_OF_TIME: 'Ran out of time',
};
/** Shown in the order of the design (screen spec §8): two columns, each reason with its glyph from the shared set. */
const REASON_ORDER: MissReason[] = ['TOO_BIG', 'AVOIDED', 'LOW_ENERGY', 'UNEXPECTED', 'RAN_OUT_OF_TIME'];
const REASONS = REASON_ORDER.map((r) => {
  const Glyph = REASON_GLYPH[r];
  return { value: r, label: REASON_LABEL[r], icon: <Glyph /> };
});
const OUTCOMES = (Object.keys(OUTCOME_LABEL) as Outcome[]).map((o) => ({ value: o, label: OUTCOME_LABEL[o] }));

/**
 * Log what happened to one block: done, partly (minutes) or didn't happen, with an optional reason.
 * From a study session, `suggestedMin` pre-fills the minutes and `onSaved` runs after a successful save.
 */
export function LogDialog({ item, open, onOpenChange, suggestedMin, onSaved }: {
  item: TodayItem | null; open: boolean; onOpenChange: (o: boolean) => void; suggestedMin?: number; onSaved?: () => void;
}) {
  const log = useLogSession();
  const undo = useUndoSession();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [minutes, setMinutes] = useState('');
  const [reason, setReason] = useState<MissReason | null>(null);
  const [finishes, setFinishes] = useState(false);

  // Each time the dialog opens (or opens on another block) the form starts from that block's own log. This is set
  // while rendering, not in an effect, so the dialog's first frame, and the control the dialog focuses on opening,
  // already belong to this block rather than to the one logged before.
  const openKey = open && item ? item.blockId : null;
  const [shownKey, setShownKey] = useState<number | null>(null);
  if (openKey !== shownKey) {
    setShownKey(openKey);
    if (item && open) {
      const wasLogged = item.status === 'DONE' || item.status === 'PARTIAL' || item.status === 'MISSED';
      setOutcome(wasLogged ? (item.status as Outcome) : null);
      setMinutes(item.status === 'PARTIAL' && item.actualMin ? String(item.actualMin)
        : String(suggestedMin && suggestedMin > 0 ? suggestedMin : Math.round(item.minutes / 2)));
      setReason(item.missReason);
      setFinishes(false);
    }
  }
  useEffect(() => {
    if (!item || !open) return;
    log.reset();
    undo.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.blockId, open]);

  if (!item) return null;
  const logged = item.status === 'DONE' || item.status === 'PARTIAL' || item.status === 'MISSED';
  const minutesNum = Number(minutes);
  const minutesInvalid = outcome === 'PARTIAL' && (!Number.isInteger(minutesNum) || minutesNum < 1 || minutesNum > 960);

  const choose = (o: Outcome) => {
    setOutcome(o);
    if (o === 'DONE') setReason(null);
    setFinishes(o === 'DONE' && item.lastBlockForTask);
  };

  const submit = () => {
    if (!outcome || minutesInvalid) return;
    log.mutate(
      {
        blockId: item.blockId,
        outcome,
        actualMin: outcome === 'PARTIAL' ? minutesNum : undefined,
        reason: outcome === 'DONE' ? undefined : reason ?? undefined,
        finishesTask: outcome === 'MISSED' ? undefined : finishes,
      },
      { onSuccess: () => { onSaved?.(); onOpenChange(false); } },
    );
  };

  const error = log.error ?? undo.error;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="How did it go?"
      description={<><span className="font-semibold text-ink">{item.title}</span>{` · ${hhmm(item.start)}–${hhmm(item.end)}, ${duration(item.minutes)} planned`}</>}
      footer={
        <>
          {logged && (
            <Button variant="ghost" className="mr-auto" loading={undo.isPending}
              onClick={() => undo.mutate(item.blockId, { onSuccess: () => onOpenChange(false) })}>
              Clear this log
            </Button>
          )}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={log.isPending} disabled={!outcome || minutesInvalid}>Save</Button>
        </>
      }>
      <div className="flex flex-col gap-5">
        <ChoiceGroup layout="segments" compact legend="This block was…" choices={OUTCOMES} value={outcome} onChange={(v) => choose(v as Outcome)} />
        {outcome === 'PARTIAL' && (
          <TextField label="Minutes you did" type="number" inputMode="numeric" min={1} max={960} value={minutes}
            onChange={(e) => setMinutes(e.target.value)} error={minutesInvalid ? 'Enter the minutes, roughly.' : undefined} className="max-w-32 max-sm:h-12" />
        )}
        {(outcome === 'PARTIAL' || outcome === 'MISSED') && (
          <ChoiceGroup layout="columns" legend={<>What got in the way? <span className="font-normal text-graphite">(optional)</span></>}
            hint="This only shapes the next plan — e.g. shorter blocks if it felt too big, or a small first step if it was hard to start."
            choices={REASONS} value={reason} onChange={(v) => setReason(v as MissReason)} />
        )}
        {(outcome === 'DONE' || outcome === 'PARTIAL') && item.taskId !== null && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-start text-ui">
            <input type="checkbox" className="size-5 shrink-0 accent-[var(--color-sage)]" checked={finishes} onChange={(e) => setFinishes(e.target.checked)} />
            This finishes the whole task
          </label>
        )}
        {outcome === 'MISSED' && (
          <p className="text-sm text-graphite">That happens. The work isn't lost — you can update the plan to place it again within your limits.</p>
        )}
        {error && (
          <Banner tone="error" role="alert" title="Could not save">
            {error instanceof ApiError ? error.message : 'Please try again.'}
          </Banner>
        )}
      </div>
    </Dialog>
  );
}
