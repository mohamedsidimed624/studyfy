import { useState } from 'react';
import { Button, Dialog } from '../components/ui';
import { hhmm, shortDay } from '../lib/format';
import { useDemo, useDemoClock, useSeedDemo } from '../lib/queries';

/** Shown only on demo accounts: says the data is made up and lets the demo move through simulated days. */
export function DemoBar() {
  const demo = useDemo();
  const clock = useDemoClock();
  const seed = useSeedDemo();
  const [confirm, setConfirm] = useState(false);
  const d = demo.data;
  if (!d?.enabled || !d.active || !d.now) return null;
  const [date, time] = d.now.split('T') as [string, string];
  return (
    <div role="region" aria-label="Demo controls" className="border-b border-amber/30 bg-amber-soft">
      {/* Lines up with the shell's content column (SHELL_CONTENT in AppShell). */}
      <div className="mx-auto flex w-full max-w-[768px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 text-sm sm:px-6 lg:max-w-[1240px] lg:px-10">
        <span><strong>Demo account</strong> · made-up data · {d.offsetMin > 0 ? 'simulated time' : 'time'}: {shortDay(date)}, {hhmm(time)}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" loading={clock.isPending && clock.variables === 'PLUS_3_HOURS'} onClick={() => clock.mutate('PLUS_3_HOURS')}>+3 hours</Button>
          <Button size="sm" variant="secondary" loading={clock.isPending && clock.variables === 'NEXT_MORNING'} onClick={() => clock.mutate('NEXT_MORNING')}>Next morning</Button>
          {d.offsetMin > 0 && <Button size="sm" variant="ghost" onClick={() => clock.mutate('RESET')}>Real time</Button>}
          <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>Start over</Button>
        </div>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm} title="Start the demo over?"
        description="This replaces this demo account's tasks, plans, check-ins and logs with the original demo week."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button loading={seed.isPending} onClick={() => seed.mutate(undefined, { onSuccess: () => setConfirm(false) })}>Start over</Button>
          </>
        } />
    </div>
  );
}

/** On a demo account with nothing left today (say, a judge trying it in the evening): one click to tomorrow. */
export function DemoTomorrowButton() {
  const demo = useDemo();
  const clock = useDemoClock();
  if (!demo.data?.enabled || !demo.data.active) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button size="sm" variant="secondary" loading={clock.isPending} onClick={() => clock.mutate('NEXT_MORNING')}>Go to tomorrow morning</Button>
      <span className="text-xs text-muted">Demo only: moves the simulated clock to 09:00 tomorrow.</span>
    </div>
  );
}

/** For an empty account when demo mode is on: fill it with a labelled demo week. */
export function TryDemoButton() {
  const demo = useDemo();
  const seed = useSeedDemo();
  if (!demo.data?.enabled || demo.data.active) return null;
  return (
    // Left-aligned like Margin's empty state (5.4), which is no longer centred.
    <div className="flex flex-col items-start gap-1">
      <Button variant="secondary" size="sm" loading={seed.isPending} onClick={() => seed.mutate()}>Try it with a demo week</Button>
      <span className="text-xs text-muted">Made-up tasks for a fictional student. Only for empty accounts.</span>
      {seed.isError && <span role="alert" className="text-xs text-danger">{seed.error.message}</span>}
    </div>
  );
}
