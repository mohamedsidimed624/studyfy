import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/AppShell';
import { Banner, Button, Card, ChoiceGroup, SelectField, TextArea, TextField, useToast } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { duration } from '../lib/format';
import { DAY_SHORT, IMPORTANCE_CHOICES, OBSTACLE_LABEL, PREFERRED_TIME_LABEL, STUDY_LEVELS } from '../lib/options';
import { useDemo, useInvalidateWork, useProfile, useSeedDemo, useUpdateProfile } from '../lib/queries';
import { DAYS, TASK_TYPE_LABEL, type DayOfWeek, type Obstacle, type PreferredTime, type ProfileUpdate, type TaskType } from '../lib/types';

interface DraftTask {
  title: string;
  type: TaskType;
  dueDate: string;
  estimateMin: number;
}

const STEPS = ['Before we start', 'About you', 'What matters', 'Your time and rest', 'How studying usually goes', 'Coming up'];

/** Short, skippable onboarding (≈12 items). Answers are self-reported planning inputs; nothing is scored. */
export function OnboardingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const profile = useProfile();
  const update = useUpdateProfile();
  const invalidate = useInvalidateWork();
  const demo = useDemo();
  const seedDemo = useSeedDemo();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // answers
  const [consent, setConsent] = useState(false);
  const [studyLevel, setStudyLevel] = useState<string | null>(null);
  const [commitments, setCommitments] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [importance, setImportance] = useState<number | null>(4);
  const [reason, setReason] = useState('');
  const [weeklyHours, setWeeklyHours] = useState('12');
  const [studyDays, setStudyDays] = useState<DayOfWeek[]>(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']);
  const [preferredTime, setPreferredTime] = useState<PreferredTime | null>('MORNING');
  const [sessionLength, setSessionLength] = useState<number | null>(50);
  const [restDays, setRestDays] = useState<DayOfWeek[]>(['SUNDAY']);
  const [maxHours, setMaxHours] = useState('3');
  const [noStudyAfter, setNoStudyAfter] = useState('21:00');
  const [adherence, setAdherence] = useState<number | null>(null);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [energy, setEnergy] = useState<number | null>(null);
  const [tasks, setTasks] = useState<DraftTask[]>([{ title: '', type: 'READING', dueDate: '', estimateMin: 60 }]);

  useEffect(() => {
    if (profile.data?.consentData) setConsent(true);
  }, [profile.data?.consentData]);

  const save = async (u: ProfileUpdate) => {
    setError(null);
    try {
      await update.mutateAsync(u);
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message + (e.fieldErrors.length ? ` (${e.fieldErrors.map((f) => f.message).join(', ')})` : '') : 'Could not save.');
      return false;
    }
  };

  const next = async (skip = false) => {
    let ok = true;
    if (!skip) {
      if (step === 0) ok = await save({ consentData: true, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' });
      if (step === 1) ok = await save({ studyLevel: studyLevel ?? undefined, fixedCommitments: commitments });
      if (step === 2 && goalTitle.trim()) {
        try {
          await api('/api/goals', { method: 'POST', body: { title: goalTitle.trim(), horizon: 'TERM', importance: importance ?? 3, reason } });
        } catch (e) {
          ok = false;
          setError(e instanceof ApiError ? e.message : 'Could not save the goal.');
        }
      }
      if (step === 3) {
        const conflict = studyDays.filter((d) => restDays.includes(d));
        if (conflict.length) {
          setError(`A rest day can't also be a study day: ${conflict.map((d) => DAY_SHORT[d]).join(', ')}.`);
          return;
        }
        ok = await save({
          weeklyHours: Number(weeklyHours) || undefined,
          studyDays,
          restDays,
          preferredTime: preferredTime ?? undefined,
          sessionLengthMin: sessionLength ?? undefined,
          maxMinutesPerDay: Math.round((Number(maxHours) || 3) * 60),
          ...(noStudyAfter ? { noStudyAfter } : { clearNoStudyAfter: true }),
        });
      }
      if (step === 4) ok = await save({ planAdherence: adherence ?? undefined, obstacles, typicalEnergy: energy ?? undefined });
      if (step === 5) {
        for (const t of tasks.filter((x) => x.title.trim())) {
          try {
            await api('/api/tasks', {
              method: 'POST',
              body: { title: t.title.trim(), type: t.type, dueDate: t.dueDate || null, importance: 3, estimateMin: t.estimateMin },
            });
          } catch (e) {
            ok = false;
            setError(e instanceof ApiError ? `“${t.title}”: ${e.fieldErrors.map((f) => f.message).join(', ') || e.message}` : 'Could not save a task.');
            break;
          }
        }
      }
    }
    if (!ok) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else {
      if (!(await save({ onboardingCompleted: true }))) return;
      invalidate();
      setDone(true);
    }
  };

  /** For visitors and judges: skip the questions and open a labelled, made-up demo week (demo mode only). */
  const exploreDemo = async () => {
    if (!(await save({ consentData: true, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }))) return;
    try {
      await seedDemo.mutateAsync();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not start the demo week.');
      return;
    }
    navigate('/');
  };

  if (done) return <Summary onContinue={() => { toast('Your plan is ready to build', 'positive'); navigate('/plan'); }} />;

  return (
    <main id="main" className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <Logo />
        <p className="text-sm text-graphite" aria-live="polite">
          Step {step + 1} of {STEPS.length}
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-rule" aria-hidden="true">
        <div className="h-full bg-sage transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <h1 className="text-3xl">{STEPS[step]}</h1>
      {error && <Banner tone="error" role="alert">{error}</Banner>}
      <Card className="flex flex-col gap-5 p-5">
        {step === 0 && (
          <>
            <p>Studyfy builds a week you can actually do. A few quick questions (about 3 minutes) help it respect your limits. Skip anything you like.</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-graphite">
              <li>We store what you enter: your limits, goals, tasks, check-ins and what you log.</li>
              <li>Energy and focus check-ins only size your day. Studyfy does not diagnose or score anything.</li>
              <li>You can export or delete everything from your profile at any time.</li>
              <li>Trying it out? Made-up tasks are fine — please don't enter sensitive personal information.</li>
            </ul>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 size-4 accent-[var(--color-ink)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I understand what Studyfy stores and agree to it being used to plan my week.</span>
            </label>
            {demo.data?.enabled && (
              <div className="flex flex-col gap-2 border-t border-rule pt-4 text-sm">
                <p>
                  <strong>Just looking around?</strong> Skip the questions and explore a made-up student's week instead. Simulated time lets you see the plan adapt.
                </p>
                <Button variant="secondary" size="sm" className="self-start" disabled={!consent} loading={seedDemo.isPending} onClick={exploreDemo}>
                  Explore a demo week
                </Button>
                {!consent && <span className="text-xs text-graphite">Tick the box above first.</span>}
              </div>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <ChoiceGroup legend="Where are you in your studies?" choices={STUDY_LEVELS.map((l) => ({ value: l, label: l }))} value={studyLevel} onChange={(v) => setStudyLevel(v as string)} />
            <TextArea label="Fixed weekly commitments" optional hint="Classes, work shifts, caring — anything that is not study time." value={commitments} onChange={(e) => setCommitments(e.target.value)} maxLength={500} />
          </>
        )}
        {step === 2 && (
          <>
            <TextField label="What matters most to you this term?" placeholder="e.g. Pass statistics with a solid grade" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} maxLength={200} />
            <ChoiceGroup legend="How much does it matter? (1–5)" choices={IMPORTANCE_CHOICES} value={importance} onChange={(v) => setImportance(v as number)} />
            <TextField label="Why does it matter to you?" optional value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </>
        )}
        {step === 3 && (
          <>
            <TextField label="Hours per week you can realistically study" type="number" min={0} max={100} inputMode="numeric" value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} hint="Be honest rather than ambitious — the plan adapts as it learns." />
            <ChoiceGroup legend="Study days" multiple choices={DAYS.map((d) => ({ value: d, label: DAY_SHORT[d] }))} value={studyDays} onChange={(v) => setStudyDays(v as DayOfWeek[])} />
            <ChoiceGroup legend="Rest days — never scheduled" multiple choices={DAYS.map((d) => ({ value: d, label: DAY_SHORT[d] }))} value={restDays} onChange={(v) => setRestDays(v as DayOfWeek[])} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Most hours on any one day" type="number" min={0.5} max={16} step={0.5} value={maxHours} onChange={(e) => setMaxHours(e.target.value)} hint="A hard limit. The plan never goes over it." />
              <TextField label="No study after" type="time" optional value={noStudyAfter} onChange={(e) => setNoStudyAfter(e.target.value)} hint="Protects your evenings. Clear it for no limit." />
            </div>
            <ChoiceGroup legend="When do you focus best?" choices={(Object.keys(PREFERRED_TIME_LABEL) as PreferredTime[]).map((t) => ({ value: t, label: PREFERRED_TIME_LABEL[t] }))} value={preferredTime} onChange={(v) => setPreferredTime(v as PreferredTime)} />
            <ChoiceGroup legend="Preferred session length" choices={[25, 45, 50, 60, 90].map((m) => ({ value: m, label: duration(m) }))} value={sessionLength} onChange={(v) => setSessionLength(v as number)} />
          </>
        )}
        {step === 4 && (
          <>
            <ChoiceGroup legend="“I usually study when I planned to.”" hint="1 = rarely, 5 = almost always" choices={IMPORTANCE_CHOICES} value={adherence} onChange={(v) => setAdherence(v as number)} />
            <ChoiceGroup legend="What gets in the way most? Pick up to two." multiple max={2} choices={(Object.keys(OBSTACLE_LABEL) as Obstacle[]).map((o) => ({ value: o, label: OBSTACLE_LABEL[o] }))} value={obstacles} onChange={(v) => setObstacles(v as Obstacle[])} />
            <ChoiceGroup legend="Your energy on a typical study day" choices={[{ value: 1, label: 'Low' }, { value: 2, label: 'Okay' }, { value: 3, label: 'Good' }]} value={energy} onChange={(v) => setEnergy(v as number)} />
          </>
        )}
        {step === 5 && (
          <>
            <p className="text-sm text-graphite">Add up to three things with a deadline. You can add more later.</p>
            {tasks.map((t, i) => (
              <div key={i} className="grid gap-3 rounded-md border border-rule p-3 sm:grid-cols-2">
                <TextField label={`Task ${i + 1}`} placeholder="e.g. Statistics problem set 5" value={t.title} onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} maxLength={200} />
                <SelectField label="Type" value={t.type} onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? { ...x, type: e.target.value as TaskType } : x)))}>
                  {(Object.keys(TASK_TYPE_LABEL) as TaskType[]).map((k) => <option key={k} value={k}>{TASK_TYPE_LABEL[k]}</option>)}
                </SelectField>
                <TextField label="Due" type="date" optional value={t.dueDate} onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? { ...x, dueDate: e.target.value } : x)))} />
                <TextField label="Estimate (minutes)" type="number" min={5} max={6000} value={t.estimateMin} onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? { ...x, estimateMin: Number(e.target.value) } : x)))} />
              </div>
            ))}
            {tasks.length < 3 && (
              <Button variant="secondary" size="sm" className="self-start" onClick={() => setTasks([...tasks, { title: '', type: 'READING', dueDate: '', estimateMin: 60 }])}>
                Add another
              </Button>
            )}
          </>
        )}
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        {step > 0 && <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button>}
        <div className="ml-auto flex gap-3">
          {step > 0 && <Button variant="secondary" onClick={() => next(true)}>Skip</Button>}
          <Button onClick={() => next(false)} loading={update.isPending} disabled={step === 0 && !consent}>
            {step === STEPS.length - 1 ? 'Finish' : 'Continue'}
          </Button>
        </div>
      </div>
    </main>
  );
}

function Summary({ onContinue }: { onContinue: () => void }) {
  const profile = useProfile();
  const p = profile.data;
  return (
    <main id="main" className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-8">
      <Logo />
      <h1 className="text-3xl">Here's what Studyfy will respect</h1>
      <Card className="p-5">
        {!p ? null : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-graphite">Weekly study time</dt><dd className="font-semibold">{p.weeklyHours != null ? `${p.weeklyHours} h` : 'Default (10 h)'}</dd></div>
            <div><dt className="text-graphite">Most on any day</dt><dd className="font-semibold">{p.maxMinutesPerDay ? duration(p.maxMinutesPerDay) : 'Default (4 h)'}</dd></div>
            <div><dt className="text-graphite">Rest days (never scheduled)</dt><dd className="font-semibold">{p.restDays.length ? p.restDays.map((d) => DAY_SHORT[d]).join(', ') : 'None set'}</dd></div>
            <div><dt className="text-graphite">Protected evenings</dt><dd className="font-semibold">{p.noStudyAfter ? `Nothing after ${p.noStudyAfter.slice(0, 5)}` : 'Not set'}</dd></div>
            <div><dt className="text-graphite">Best focus</dt><dd className="font-semibold">{p.preferredTime ? PREFERRED_TIME_LABEL[p.preferredTime] : 'Not set'}</dd></div>
            <div><dt className="text-graphite">What gets in the way</dt><dd className="font-semibold">{p.obstacles.length ? p.obstacles.map((o) => OBSTACLE_LABEL[o]).join(', ') : 'Not set'}</dd></div>
          </dl>
        )}
        <p className="mt-4 text-sm text-graphite">These are your own answers. You can change them any time on your profile.</p>
      </Card>
      <Button className="self-start" onClick={onContinue}>See my week</Button>
    </main>
  );
}
