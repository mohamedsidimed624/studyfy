import { useState } from 'react';
import { Banner, Button, Dialog, TextField } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { duration } from '../lib/format';
import { useInvalidateWork } from '../lib/queries';
import type { Task } from '../lib/types';

/** Split a task into 2–6 steps. Estimates are shared evenly; the total is always preserved (server invariant). */
export function SplitDialog({ task, open, onOpenChange }: { task: Task; open: boolean; onOpenChange: (o: boolean) => void }) {
  const invalidate = useInvalidateWork();
  const [steps, setSteps] = useState<string[]>(['', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const filled = steps.map((s) => s.trim()).filter(Boolean);
  const each = filled.length ? Math.floor(task.estimateMin / filled.length) : 0;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/tasks/${task.id}/split`, { method: 'POST', body: { steps: filled.map((title) => ({ title })) } });
      invalidate();
      onOpenChange(false);
      setSteps(['', '', '']);
    } catch (e) {
      setError(e instanceof ApiError ? e.fieldErrors.map((f) => f.message).join(', ') || e.message : 'Could not split the task.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Split into smaller steps"
      description={`“${task.title}” — ${duration(task.estimateMin)} in total, shared across the steps.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={busy} disabled={filled.length < 2}>Split into {filled.length || ''} steps</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error && <Banner tone="error" role="alert">{error}</Banner>}
        {steps.map((s, i) => (
          <TextField key={i} label={`Step ${i + 1}`} optional={i >= 2} value={s} maxLength={200} onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))} />
        ))}
        {steps.length < 6 && <Button variant="ghost" size="sm" className="self-start" onClick={() => setSteps([...steps, ''])}>Add a step</Button>}
        {filled.length >= 2 && <p className="text-sm text-graphite">About {duration(each)} each.</p>}
      </div>
    </Dialog>
  );
}
