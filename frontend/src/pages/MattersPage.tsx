import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Banner, Button, Card, ChoiceGroup, Chip, Dialog, EmptyState, SelectField, Skeleton, TextField, useToast } from '../components/ui';
import { SplitDialog } from '../features/SplitDialog';
import { TaskForm } from '../features/TaskForm';
import { api, ApiError } from '../lib/api';
import { duration, shortDay } from '../lib/format';
import { HORIZON_LABEL, IMPORTANCE_CHOICES } from '../lib/options';
import { keys, useGoals, useInvalidateWork, useTasks } from '../lib/queries';
import { TASK_TYPE_LABEL, type Goal, type Horizon, type Task } from '../lib/types';

export function MattersPage() {
  const goals = useGoals();
  const tasks = useTasks();
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [showDone, setShowDone] = useState(false);

  const all = tasks.data ?? [];
  const topLevel = all.filter((t) => t.parentTaskId == null && (showDone || t.status !== 'DONE'));
  const stepsOf = (id: number) => all.filter((t) => t.parentTaskId === id).sort((a, b) => a.position - b.position);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-xs uppercase tracking-widest text-graphite">Goals and tasks</p>
        <h1 className="text-3xl">What matters</h1>
        <p className="mt-1 max-w-2xl text-graphite">Goals give your tasks priority. Tasks are what Studyfy plans — it checks they fit your week before scheduling them.</p>
      </header>

      <GoalsSection goals={goals.data} loading={goals.isPending} />

      <section aria-labelledby="tasks-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="tasks-h" className="text-2xl">Tasks</h2>
          <label className="ml-auto flex items-center gap-2 text-sm text-graphite">
            <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show completed
          </label>
          <Button onClick={() => setEditing('new')}>Add task</Button>
        </div>
        {tasks.isPending && <Skeleton className="h-24" label="Loading tasks" />}
        {tasks.isError && <Banner tone="error" role="alert">Could not load tasks.</Banner>}
        {tasks.data && topLevel.length === 0 && (
          <EmptyState title="No tasks yet" action={<Button onClick={() => setEditing('new')}>Add your first task</Button>}>
            Add what you need to do. Studyfy checks it fits your week before planning it.
          </EmptyState>
        )}
        <ul className="flex flex-col gap-2">
          {topLevel.map((t) => (
            <TaskRow key={t.id} task={t} steps={stepsOf(t.id)} goal={goals.data?.find((g) => g.id === t.goalId)} onEdit={() => setEditing(t)} />
          ))}
        </ul>
      </section>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'new' ? 'Add a task' : 'Edit task'} wide>
        {editing !== null && <TaskForm task={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Dialog>
    </div>
  );
}

function TaskRow({ task, steps, goal, onEdit }: { task: Task; steps: Task[]; goal?: Goal; onEdit: () => void }) {
  const invalidate = useInvalidateWork();
  const qc = useQueryClient();
  const toast = useToast();
  const [splitOpen, setSplitOpen] = useState(false);
  const done = task.status === 'DONE';

  // Optimistic: the checkbox reflects the click at once; the server result (or a rollback) follows.
  const setStatus = async (t: Task, status: 'TODO' | 'DONE') => {
    qc.setQueryData<Task[]>(keys.tasks, (old) => old?.map((x) => (x.id === t.id ? { ...x, status } : x)));
    try {
      await api(`/api/tasks/${t.id}`, { method: 'PUT', body: { ...t, status } });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not update the task.', 'error');
    } finally {
      invalidate();
    }
  };
  const remove = async () => {
    try {
      await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
      invalidate();
      toast('Task removed');
    } catch {
      toast('Could not remove the task.', 'error');
    }
  };

  return (
    <li>
      <Card className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start gap-3">
          {task.status !== 'SPLIT' && (
            <input type="checkbox" aria-label={`Mark “${task.title}” as done`} className="mt-1 size-5 accent-[var(--color-sage)]" checked={done} onChange={() => setStatus(task, done ? 'TODO' : 'DONE')} />
          )}
          <div className="min-w-0 flex-1">
            <p className={done ? 'break-words font-semibold text-graphite line-through' : 'break-words font-semibold'}>{task.title}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {/* wrap: with large text a chip wider than the card wraps between its words (5.10). */}
              <Chip wrap>{TASK_TYPE_LABEL[task.type]}</Chip>
              <Chip>{duration(task.estimateMin)}</Chip>
              {task.dueDate && <Chip tone="amber" wrap>Due {shortDay(task.dueDate)}</Chip>}
              <Chip>Matters {task.importance}/5</Chip>
              {goal && <Chip tone="pencil" wrap>{goal.title}</Chip>}
              {task.status === 'SPLIT' && <Chip tone="sage">{steps.length} steps</Chip>}
            </div>
            {task.firstStep && <p className="mt-2 text-sm text-graphite">First step: {task.firstStep}</p>}
          </div>
          <div className="flex gap-1 max-sm:w-full max-sm:justify-end">
            {task.status === 'TODO' && <Button size="sm" variant="ghost" onClick={() => setSplitOpen(true)}>Split</Button>}
            <Button size="sm" variant="ghost" onClick={onEdit}>Edit</Button>
            <Button size="sm" variant="ghost" onClick={remove} aria-label={`Remove “${task.title}”`}>Remove</Button>
          </div>
        </div>
        {steps.length > 0 && (
          <ol className="ml-8 flex flex-col gap-1 border-l-2 border-rule pl-3">
            {steps.map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" aria-label={`Mark step “${s.title}” as done`} className="size-4 accent-[var(--color-sage)]" checked={s.status === 'DONE'} onChange={() => setStatus(s, s.status === 'DONE' ? 'TODO' : 'DONE')} />
                <span className={s.status === 'DONE' ? 'text-graphite line-through' : ''}>{s.title}</span>
                <span className="text-graphite">· {duration(s.estimateMin)}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <SplitDialog task={task} open={splitOpen} onOpenChange={setSplitOpen} />
    </li>
  );
}

function GoalsSection({ goals, loading }: { goals?: Goal[]; loading: boolean }) {
  const invalidate = useInvalidateWork();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [horizon, setHorizon] = useState<Horizon>('TERM');
  const [importance, setImportance] = useState<number>(3);
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    setError(null);
    try {
      await api('/api/goals', { method: 'POST', body: { title, horizon, importance } });
      setTitle('');
      invalidate();
    } catch (e) {
      setError(e instanceof ApiError ? e.fieldErrors.map((f) => f.message).join(', ') || e.message : 'Could not add the goal.');
    }
  };
  const remove = async (g: Goal) => {
    try {
      await api(`/api/goals/${g.id}`, { method: 'DELETE' });
      invalidate();
      toast('Goal removed — its tasks stay');
    } catch {
      toast('Could not remove the goal.', 'error');
    }
  };

  return (
    <section aria-labelledby="goals-h" className="flex flex-col gap-3">
      <h2 id="goals-h" className="text-2xl">Goals</h2>
      {loading && <Skeleton className="h-16" label="Loading goals" />}
      <div className="grid gap-3 md:grid-cols-3">
        {(['TERM', 'MONTH', 'WEEK'] as Horizon[]).map((h) => {
          const list = (goals ?? []).filter((g) => g.horizon === h && !g.archived);
          return (
            <Card key={h} className="flex flex-col gap-2">
              <h3 className="text-lg">{HORIZON_LABEL[h]}</h3>
              {list.length === 0 && <p className="text-sm text-graphite">Nothing yet.</p>}
              <ul className="flex flex-col gap-2">
                {list.map((g) => (
                  // Wraps (Remove under the title) when large text leaves no room beside it; long words break.
                  <li key={g.id} className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="break-words font-medium">{g.title}</p>
                      <p className="text-xs text-graphite">Matters {g.importance}/5{g.reason ? ` · ${g.reason}` : ''}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => remove(g)} aria-label={`Remove goal “${g.title}”`}>Remove</Button>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
      <Card className="flex flex-col gap-3">
        {error && <Banner tone="error" role="alert">{error}</Banner>}
        <div className="grid items-end gap-3 md:grid-cols-[2fr_1fr]">
          <TextField label="New goal" placeholder="e.g. Keep up with biology readings" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <SelectField label="Horizon" value={horizon} onChange={(e) => setHorizon(e.target.value as Horizon)}>
            {(['TERM', 'MONTH', 'WEEK'] as Horizon[]).map((h) => <option key={h} value={h}>{HORIZON_LABEL[h]}</option>)}
          </SelectField>
        </div>
        <ChoiceGroup legend="How much does it matter? (1–5)" choices={IMPORTANCE_CHOICES} value={importance} onChange={(v) => setImportance(v as number)} />
        <Button className="self-start" onClick={add} disabled={!title.trim()}>Add goal</Button>
      </Card>
    </section>
  );
}
