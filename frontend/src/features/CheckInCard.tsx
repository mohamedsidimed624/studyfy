import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../components/MarginColumn';
import { Banner, Button, Card, ChoiceGroup } from '../components/ui';
import { ApiError } from '../lib/api';
import { duration } from '../lib/format';
import { useSaveCheckIn } from '../lib/queries';
import type { CheckIn, Level } from '../lib/types';

type TimeChoice = 'plan' | '0' | '30' | '60' | '120' | '180';
const TIME_CHOICES: { value: TimeChoice; label: string }[] = [
  { value: 'plan', label: 'As planned' },
  { value: '0', label: 'None' },
  { value: '30', label: '30 min' },
  { value: '60', label: '1 h' },
  { value: '120', label: '2 h' },
  { value: '180', label: '3 h' },
];
export const ENERGY_LABEL: Record<Level, string> = { 1: 'Low', 2: 'OK', 3: 'Good' };
export const FOCUS_LABEL: Record<Level, string> = { 1: 'Scattered', 2: 'OK', 3: 'Sharp' };
const levels = (labels: Record<Level, string>) => ([1, 2, 3] as Level[]).map((v) => ({ value: v, label: labels[v] }));

/** Below Tailwind's `sm` (640 px) a new check-in starts folded into one row. */
const PHONE_QUERY = '(max-width: 639.98px)';
/**
 * The check-in is a raised sheet in the page. From 1180 px Today moves it into the Notes column, which already has
 * its pencil rule, so there it drops the sheet's frame (Margin board d1-today-desktop).
 */
const SHEET_IN_NOTES = 'min-[1180px]:rounded-none min-[1180px]:border-0 min-[1180px]:bg-transparent min-[1180px]:p-0';

function toChoice(min: number | null | undefined): TimeChoice | null {
  if (min === null || min === undefined) return 'plan';
  const c = TIME_CHOICES.find((t) => t.value === String(min));
  return c ? c.value : 'plan';
}

/** Three taps: time today, energy, focus. Self-report used only to size today; never a measurement. */
export function CheckInCard({ day, current, onSaved }: { day: string; current: CheckIn | null; onSaved?: () => void }) {
  const save = useSaveCheckIn();
  const phone = useMediaQuery(PHONE_QUERY);
  const [editing, setEditing] = useState(current === null);
  const [opened, setOpened] = useState(false);
  const [time, setTime] = useState<TimeChoice | null>(current ? toChoice(current.availableMin) : null);
  const [energy, setEnergy] = useState<Level | null>(current?.energy ?? null);
  const [focus, setFocus] = useState<Level | null>(current?.focus ?? null);
  const [skipped, setSkipped] = useState(false);
  // Opening the folded row replaces it with the form; focus follows to the form's heading so it isn't lost.
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  useEffect(() => {
    if (focusHeading.current && heading.current) {
      focusHeading.current = false;
      heading.current.focus();
    }
  });

  if (skipped) return null;

  if (!editing && current) {
    const parts = [
      current.availableMin === null ? 'time as planned' : `${duration(current.availableMin)} for study`,
      current.energy ? `energy ${ENERGY_LABEL[current.energy].toLowerCase()}` : null,
      current.focus ? `focus ${FOCUS_LABEL[current.focus].toLowerCase()}` : null,
    ].filter(Boolean);
    return (
      <Card className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-3 ${SHEET_IN_NOTES}`}>
        <span className="text-sm text-graphite">Today's check-in:</span>
        <span className="text-sm">{parts.join(' · ')}</span>
        <Button size="sm" variant="ghost" className="ml-auto min-[1180px]:-ml-3" onClick={() => setEditing(true)}>Change</Button>
      </Card>
    );
  }

  // Phones: a new check-in is one row until opened (handoff §5.4). The whole row is the button's target.
  if (current === null && phone && !opened) {
    return (
      <div className="relative flex min-h-[52px] items-center justify-between gap-3 rounded-md border border-rule bg-sheet px-3.5 py-2">
        <h2 id="checkin-h" className="font-sans text-base font-semibold leading-snug tracking-normal">How's today looking?</h2>
        <button
          type="button"
          aria-expanded={false}
          onClick={() => { focusHeading.current = true; setOpened(true); }}
          className="shrink-0 whitespace-nowrap font-semibold text-pencil outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-offset-3 focus-visible:after:outline-pencil"
        >
          Check in <span aria-hidden="true">›</span>
        </button>
      </div>
    );
  }

  const submit = () => {
    save.mutate(
      { day, input: { availableMin: time === null || time === 'plan' ? null : Number(time), energy, focus } },
      { onSuccess: () => { setEditing(false); onSaved?.(); } },
    );
  };

  return (
    <Card role="group" className={`flex flex-col gap-4 ${SHEET_IN_NOTES}`} aria-labelledby="checkin-h">
      <div className="flex flex-col gap-1">
        <h2 id="checkin-h" ref={heading} tabIndex={-1} className="text-[22px] leading-tight">How's today looking?</h2>
        <p className="text-sm text-graphite">Three quick taps. Studyfy uses them to size today's plan — they aren't a score or a measurement.</p>
      </div>
      <ChoiceGroup compact legend="Time for study today" choices={TIME_CHOICES} value={time} onChange={(v) => setTime(v as TimeChoice)} />
      <ChoiceGroup compact legend="Energy" choices={levels(ENERGY_LABEL)} value={energy} onChange={(v) => setEnergy(v as Level)} />
      <ChoiceGroup compact legend="Focus" choices={levels(FOCUS_LABEL)} value={focus} onChange={(v) => setFocus(v as Level)} />
      {save.isError && (
        <Banner tone="error" role="alert" title="Could not save your check-in">
          {save.error instanceof ApiError ? save.error.message : 'Please try again.'}
        </Banner>
      )}
      <div className="flex flex-wrap gap-2">
        <Button className="flex-1 basis-0 sm:flex-none sm:basis-auto" onClick={submit} loading={save.isPending}
          disabled={time === null && energy === null && focus === null}>
          Save check-in
        </Button>
        {current ? (
          <Button variant="secondary" className="flex-1 basis-0 sm:flex-none sm:basis-auto" onClick={() => setEditing(false)}>Cancel</Button>
        ) : (
          <Button variant="secondary" className="flex-1 basis-0 sm:flex-none sm:basis-auto" onClick={() => setSkipped(true)}>Skip for today</Button>
        )}
      </div>
    </Card>
  );
}
