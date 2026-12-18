import { useId, useState, type KeyboardEvent } from 'react';
import { Button, Dialog } from '../components/ui';
import { hhmm, shortDay } from '../lib/format';
import { useDemo, useDemoClock, useSeedDemo } from '../lib/queries';

/**
 * Shown only on demo accounts: says the data is made up and lets the demo move through simulated days.
 * - From 640 px: one row with the full label and the four controls, as before.
 * - Below 640 px: one compact row ("Demo · made-up data · Fri 09:00", Next morning, More). "More" is a
 *   disclosure button (aria-expanded) that shows the full date and the other controls; Escape closes it and
 *   puts focus back on it.
 */
export function DemoBar() {
  const demo = useDemo();
  const clock = useDemoClock();
  const seed = useSeedDemo();
  const [confirm, setConfirm] = useState(false);
  const [more, setMore] = useState(false);
  const moreId = useId();
  const panelId = useId();
  const d = demo.data;
  if (!d?.enabled || !d.active || !d.now) return null;
  const [date, time] = d.now.split('T') as [string, string];
  const when = `${d.offsetMin > 0 ? 'Simulated time' : 'Time'}: ${shortDay(date)}, ${hhmm(time)}`;
  const plus3 = (
    <Button size="sm" variant="secondary" loading={clock.isPending && clock.variables === 'PLUS_3_HOURS'} onClick={() => clock.mutate('PLUS_3_HOURS')}>+3 hours</Button>
  );
  const realTime = d.offsetMin > 0 && <Button size="sm" variant="ghost" onClick={() => clock.mutate('RESET')}>Real time</Button>;
  const startOver = <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>Start over</Button>;
  const closeOnEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !more) return;
    e.stopPropagation();
    setMore(false);
    document.getElementById(moreId)?.focus();
  };
  return (
    <div role="region" aria-label="Demo controls" className="border-b border-amber/30 bg-amber-wash">
      {/* Lines up with the shell's content column (SHELL_CONTENT in AppShell). From 22.5rem (360 px at the usual text
          size) the phone row stays one row: its label wraps beside the two buttons rather than pushing them below. With a
          larger browser text size the row wraps sooner, and the label's 5rem basis sends the buttons to their own line
          before it would get narrower than its words. */}
      <div className="mx-auto flex w-full max-w-[768px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-1.5 text-sm min-[22.5rem]:flex-nowrap sm:flex-wrap sm:px-6 sm:py-2 lg:max-w-[1240px] lg:px-10">
        <span className="min-w-0 max-sm:flex-[1_1_5rem] max-sm:leading-snug">
          <strong>Demo<span className="max-sm:hidden"> account</span></strong> · <span className="whitespace-nowrap">made-up data</span> ·{' '}
          <span className="max-sm:hidden">{d.offsetMin > 0 ? 'simulated time' : 'time'}: {shortDay(date)}, {hhmm(time)}</span>
          <span className="whitespace-nowrap sm:hidden">{shortDay(date).split(' ')[0]} {hhmm(time)}</span>
        </span>
        {/* max-w-full: at 320 px with large text the two buttons wrap inside the row rather than overflow it. */}
        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center gap-2">
          <span className="contents max-sm:hidden">{plus3}</span>
          <Button size="sm" variant="secondary" loading={clock.isPending && clock.variables === 'NEXT_MORNING'} onClick={() => clock.mutate('NEXT_MORNING')}>Next morning</Button>
          <span className="contents max-sm:hidden">{realTime}{startOver}</span>
          <Button
            id={moreId}
            size="sm"
            variant="ghost"
            className="sm:hidden"
            aria-expanded={more}
            aria-controls={panelId}
            onClick={() => setMore((m) => !m)}
            onKeyDown={closeOnEscape}
          >
            More
            <span aria-hidden="true" className={more ? 'inline-block rotate-180' : 'inline-block'}>▾</span>
          </Button>
        </div>
      </div>
      <div id={panelId} hidden={!more} onKeyDown={closeOnEscape} className="sm:hidden">
        <div className="mx-auto flex w-full max-w-[768px] flex-wrap items-center gap-x-3 gap-y-2 border-t border-amber/30 px-4 py-2 text-sm">
          <span className="w-full text-graphite">{when}</span>
          {plus3}
          {realTime}
          {startOver}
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
      <span className="text-xs text-graphite">Demo only: moves the simulated clock to 09:00 tomorrow.</span>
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
      <span className="text-xs text-graphite">Made-up tasks for a fictional student. Only for empty accounts.</span>
      {seed.isError && <span role="alert" className="text-xs text-danger">{seed.error.message}</span>}
    </div>
  );
}
