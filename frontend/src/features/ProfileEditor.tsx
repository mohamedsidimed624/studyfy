import { useState } from 'react';
import { Banner, Button, ChoiceGroup, TextField } from '../components/ui';
import { ApiError } from '../lib/api';
import { duration } from '../lib/format';
import { DAY_SHORT, IMPORTANCE_CHOICES, OBSTACLE_LABEL, PREFERRED_TIME_LABEL } from '../lib/options';
import { useUpdateProfile } from '../lib/queries';
import { DAYS, type DayOfWeek, type Obstacle, type PreferredTime, type Profile } from '../lib/types';

/** Edits the self-reported limits and habits. Changes re-plan from the next load (the plan reads the profile). */
export function ProfileEditor({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const update = useUpdateProfile();
  const [weeklyHours, setWeeklyHours] = useState(profile.weeklyHours != null ? String(profile.weeklyHours) : '');
  const [studyDays, setStudyDays] = useState<DayOfWeek[]>(profile.studyDays);
  const [restDays, setRestDays] = useState<DayOfWeek[]>(profile.restDays);
  const [maxHours, setMaxHours] = useState(profile.maxMinutesPerDay != null ? String(profile.maxMinutesPerDay / 60) : '');
  const [noStudyAfter, setNoStudyAfter] = useState(profile.noStudyAfter?.slice(0, 5) ?? '');
  const [preferredTime, setPreferredTime] = useState<PreferredTime | null>(profile.preferredTime);
  const [sessionLength, setSessionLength] = useState<number | null>(profile.sessionLengthMin);
  const [adherence, setAdherence] = useState<number | null>(profile.planAdherence);
  const [obstacles, setObstacles] = useState<Obstacle[]>(profile.obstacles);
  const [energy, setEnergy] = useState<number | null>(profile.typicalEnergy);
  const [error, setError] = useState<string | null>(null);

  const overlap = studyDays.filter((d) => restDays.includes(d));

  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        weeklyHours: weeklyHours === '' ? undefined : Number(weeklyHours),
        studyDays,
        restDays,
        maxMinutesPerDay: maxHours === '' ? undefined : Math.round(Number(maxHours) * 60),
        ...(noStudyAfter ? { noStudyAfter } : { clearNoStudyAfter: true }),
        preferredTime: preferredTime ?? undefined,
        sessionLengthMin: sessionLength ?? undefined,
        planAdherence: adherence ?? undefined,
        obstacles,
        typicalEnergy: energy ?? undefined,
      });
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.fieldErrors.map((f) => f.message).join(', ') || e.message : 'Could not save your profile.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {error && <Banner tone="error" role="alert">{error}</Banner>}
      <TextField label="Hours per week you can realistically study" type="number" min={0} max={100} inputMode="numeric" value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} />
      <ChoiceGroup legend="Study days" multiple choices={DAYS.map((d) => ({ value: d, label: DAY_SHORT[d] }))} value={studyDays} onChange={(v) => setStudyDays(v as DayOfWeek[])} />
      <ChoiceGroup legend="Rest days — never scheduled" multiple choices={DAYS.map((d) => ({ value: d, label: DAY_SHORT[d] }))} value={restDays} onChange={(v) => setRestDays(v as DayOfWeek[])} />
      {overlap.length > 0 && <Banner tone="tight">A day can't be both a study day and a rest day: {overlap.map((d) => DAY_SHORT[d]).join(', ')}.</Banner>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Most hours on any one day" type="number" min={0.5} max={16} step={0.5} value={maxHours} onChange={(e) => setMaxHours(e.target.value)} hint="A hard limit. The plan never goes over it." />
        <TextField label="No study after" type="time" optional value={noStudyAfter} onChange={(e) => setNoStudyAfter(e.target.value)} hint="Clear it for no limit." />
      </div>
      <ChoiceGroup legend="When do you focus best?" choices={(Object.keys(PREFERRED_TIME_LABEL) as PreferredTime[]).map((t) => ({ value: t, label: PREFERRED_TIME_LABEL[t] }))} value={preferredTime} onChange={(v) => setPreferredTime(v as PreferredTime)} />
      <ChoiceGroup legend="Preferred session length" choices={[25, 45, 50, 60, 90].map((m) => ({ value: m, label: duration(m) }))} value={sessionLength} onChange={(v) => setSessionLength(v as number)} />
      <ChoiceGroup legend="“I usually study when I planned to.”" hint="1 = rarely, 5 = almost always" choices={IMPORTANCE_CHOICES} value={adherence} onChange={(v) => setAdherence(v as number)} />
      <ChoiceGroup legend="What gets in the way most? Pick up to two." multiple max={2} choices={(Object.keys(OBSTACLE_LABEL) as Obstacle[]).map((o) => ({ value: o, label: OBSTACLE_LABEL[o] }))} value={obstacles} onChange={(v) => setObstacles(v as Obstacle[])} />
      <ChoiceGroup legend="Your energy on a typical study day" choices={[{ value: 1, label: 'Low' }, { value: 2, label: 'Okay' }, { value: 3, label: 'Good' }]} value={energy} onChange={(v) => setEnergy(v as number)} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button onClick={save} loading={update.isPending} disabled={overlap.length > 0}>Save changes</Button>
      </div>
    </div>
  );
}
