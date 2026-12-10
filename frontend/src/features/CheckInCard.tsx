import { useState } from 'react';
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

function toChoice(min: number | null | undefined): TimeChoice | null {
  if (min === null || min === undefined) return 'plan';
  const c = TIME_CHOICES.find((t) => t.value === String(min));
  return c ? c.value : 'plan';
}

/** Three taps: time today, energy, focus. Self-report used only to size today; never a measurement. */
export function CheckInCard({ day, current, onSaved }: { day: string; current: CheckIn | null; onSaved?: () => void }) {
  const save = useSaveCheckIn();
  const [editing, setEditing] = useState(current === null);
  const [time, setTime] = useState<TimeChoice | null>(current ? toChoice(current.availableMin) : null);
  const [energy, setEnergy] = useState<Level | null>(current?.energy ?? null);
  const [focus, setFocus] = useState<Level | null>(current?.focus ?? null);
  const [skipped, setSkipped] = useState(false);

  if (skipped) return null;

  if (!editing && current) {
    const parts = [
      current.availableMin === null ? 'time as planned' : `${duration(current.availableMin)} for study`,
      current.energy ? `energy ${ENERGY_LABEL[current.energy].toLowerCase()}` : null,
      current.focus ? `focus ${FOCUS_LABEL[current.focus].toLowerCase()}` : null,
    ].filter(Boolean);
    return (
      <Card className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
        <span className="text-sm text-muted">Today's check-in:</span>
        <span className="text-sm">{parts.join(' · ')}</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setEditing(true)}>Change</Button>
      </Card>
    );
  }

  const submit = () => {
    save.mutate(
      { day, input: { availableMin: time === null || time === 'plan' ? null : Number(time), energy, focus } },
      { onSuccess: () => { setEditing(false); onSaved?.(); } },
    );
  };

  return (
    <Card className="flex flex-col gap-4" aria-labelledby="checkin-h">
      <div>
        <h2 id="checkin-h" className="text-xl">How's today looking?</h2>
        <p className="text-sm text-muted">Three quick taps. Studyfy uses them to size today's plan — they aren't a score or a measurement.</p>
      </div>
      <ChoiceGroup compact legend="Time for study today" choices={TIME_CHOICES} value={time} onChange={(v) => setTime(v as TimeChoice)} />
      <ChoiceGroup compact legend="Energy" choices={levels(ENERGY_LABEL)} value={energy} onChange={(v) => setEnergy(v as Level)} />
      <ChoiceGroup compact legend="Focus" choices={levels(FOCUS_LABEL)} value={focus} onChange={(v) => setFocus(v as Level)} />
      {save.isError && (
        <Banner tone="error" role="alert" title="Could not save your check-in">
          {save.error instanceof ApiError ? save.error.message : 'Please try again.'}
        </Banner>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {current ? (
          <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
        ) : (
          <Button variant="secondary" onClick={() => setSkipped(true)}>Skip for today</Button>
        )}
        <Button onClick={submit} loading={save.isPending} disabled={time === null && energy === null && focus === null}>
          Save check-in
        </Button>
      </div>
    </Card>
  );
}
