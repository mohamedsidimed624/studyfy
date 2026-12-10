import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Banner, Button, ChoiceGroup, SelectField, TextField } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { ESTIMATE_PRESETS, FIRST_STEP_TEMPLATE, IMPORTANCE_CHOICES } from '../lib/options';
import { useGoals, useInvalidateWork } from '../lib/queries';
import { TASK_TYPE_LABEL, type Task, type TaskType } from '../lib/types';

const schema = z.object({
  title: z.string().trim().min(1, 'Give the task a short title').max(200),
  type: z.enum(['READING', 'WRITING', 'PROBLEM_SET', 'EXAM_PREP', 'REVIEW', 'OTHER']),
  dueDate: z.string().optional(),
  estimateMin: z.coerce.number({ invalid_type_error: 'Enter minutes' }).int().min(5, 'At least 5 minutes').max(6000, 'At most 100 hours'),
  goalId: z.string().optional(),
  firstStep: z.string().max(300).optional(),
  ifThenCue: z.string().max(300).optional(),
});
type Values = z.infer<typeof schema>;

export function TaskForm({ task, onDone }: { task?: Task; onDone: () => void }) {
  const goals = useGoals();
  const invalidate = useInvalidateWork();
  const [importance, setImportance] = useState<number>(task?.importance ?? 3);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: task?.title ?? '',
      type: task?.type ?? 'READING',
      dueDate: task?.dueDate ?? '',
      estimateMin: task?.estimateMin ?? 60,
      goalId: task?.goalId ? String(task.goalId) : '',
      firstStep: task?.firstStep ?? '',
      ifThenCue: task?.ifThenCue ?? '',
    },
  });
  const type = form.watch('type') as TaskType;
  const errors = form.formState.errors;
  const locked = task?.status === 'SPLIT';

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const body = {
      title: v.title,
      type: v.type,
      dueDate: v.dueDate || null,
      estimateMin: v.estimateMin,
      importance,
      goalId: v.goalId ? Number(v.goalId) : null,
      firstStep: v.firstStep || null,
      ifThenCue: v.ifThenCue || null,
    };
    try {
      if (task) await api(`/api/tasks/${task.id}`, { method: 'PUT', body });
      else await api('/api/tasks', { method: 'POST', body });
      invalidate();
      onDone();
    } catch (e) {
      if (e instanceof ApiError) {
        e.fieldErrors.forEach((f) => form.setError(f.field as keyof Values, { message: f.message }));
        setError(e.fieldErrors.length ? null : e.message);
      } else setError('Could not save the task.');
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {error && <Banner tone="error" role="alert">{error}</Banner>}
      <TextField label="Task" placeholder="e.g. Statistics problem set 5" error={errors.title?.message} {...form.register('title')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Type" {...form.register('type')}>
          {(Object.keys(TASK_TYPE_LABEL) as TaskType[]).map((k) => <option key={k} value={k}>{TASK_TYPE_LABEL[k]}</option>)}
        </SelectField>
        <TextField label="Due" type="date" optional {...form.register('dueDate')} />
        <TextField
          label="Estimate (minutes)"
          type="number"
          inputMode="numeric"
          disabled={locked}
          hint={locked ? 'Split into steps — edit the steps instead.' : `Quick picks: ${ESTIMATE_PRESETS.join(', ')}`}
          error={errors.estimateMin?.message}
          {...form.register('estimateMin')}
        />
        <SelectField label="Goal" optional {...form.register('goalId')}>
          <option value="">No goal</option>
          {goals.data?.filter((g) => !g.archived).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </SelectField>
      </div>
      <ChoiceGroup legend="How much does it matter? (1–5)" choices={IMPORTANCE_CHOICES} value={importance} onChange={(v) => setImportance(v as number)} />
      <TextField label="First step" optional placeholder={FIRST_STEP_TEMPLATE[type]} hint="A 10-minute way in. Leave empty to use the suggestion." {...form.register('firstStep')} />
      <TextField label="If-then cue" optional placeholder="If it's 9:00 after breakfast, then I open the problem set." {...form.register('ifThenCue')} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={form.formState.isSubmitting}>{task ? 'Save' : 'Add task'}</Button>
      </div>
    </form>
  );
}
