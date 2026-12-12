import { useId, useState, type ComponentType, type ReactNode } from 'react';
import {
  Banner,
  Button,
  CameUpGlyph,
  Card,
  ChoiceGroup,
  Chip,
  Dialog,
  EmptyState,
  HardToStartGlyph,
  Highlight,
  LoadMeter,
  LogoMark,
  LowEnergyGlyph,
  MarginNote,
  MattersIcon,
  PlanIcon,
  ProfileIcon,
  RanOutOfTimeGlyph,
  REASON_GLYPH,
  RestBand,
  ReviewIcon,
  RoomLine,
  SelectField,
  Skeleton,
  TabsContent,
  TabsList,
  TabsRoot,
  TextField,
  TickIcon,
  TodayIcon,
  TooBigGlyph,
  useToast,
  type IconProps,
} from '../components/ui';
import { MarginColumn } from '../components/MarginColumn';
import { OUTCOME_LABEL, REASON_LABEL } from '../features/LogDialog';
import type { MissReason, Outcome } from '../lib/types';

/** A ruled section heading (1.5 px ink rule), as the Margin screens use. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="border-b-[1.5px] border-ink pb-1.5 text-2xl">{title}</h2>
      {children}
    </section>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{children}</p>;
}

const NAV_ICONS: [string, ComponentType<IconProps>][] = [
  ['Today', TodayIcon], ['Plan', PlanIcon], ['Review', ReviewIcon], ['What matters', MattersIcon], ['Profile', ProfileIcon],
];
const REASON_ICONS: [string, ComponentType<IconProps>][] = [
  ['It felt too big', TooBigGlyph], ['Hard to get started', HardToStartGlyph], ['Low energy', LowEnergyGlyph],
  ['Something came up', CameUpGlyph], ['Ran out of time', RanOutOfTimeGlyph],
];
const REASONS = (Object.keys(REASON_LABEL) as MissReason[]).map((r) => {
  const Glyph = REASON_GLYPH[r];
  return { value: r, label: REASON_LABEL[r], icon: <Glyph /> };
});
const OUTCOMES = (Object.keys(OUTCOME_LABEL) as Outcome[]).map((o) => ({ value: o, label: OUTCOME_LABEL[o] }));

/** Development-only sandbox (/dev/kit) showing every shared component in its states: the 5.2 review page. */
export function KitPage() {
  const [open, setOpen] = useState(false);
  const [wideOpen, setWideOpen] = useState(false);
  const [energy, setEnergy] = useState<number | null>(2);
  const [obstacles, setObstacles] = useState<string[]>(['TOO_BIG', 'START_LATE']);
  const [outcome, setOutcome] = useState<Outcome | null>('MISSED');
  const [reason, setReason] = useState<MissReason | null>('TOO_BIG');
  const toast = useToast();
  return (
    <main id="main" className="mx-auto flex max-w-4xl flex-col gap-12 px-5 py-10 sm:px-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">Margin · shared components</p>
        <h1 className="flex items-center gap-3 text-4xl sm:text-5xl"><LogoMark size={40} />Component kit</h1>
      </header>

      <Section title="Icons">
        <Caption>Navigation · 20 px grid, 1.7 px stroke</Caption>
        <ul className="flex flex-wrap gap-x-6 gap-y-3">
          {NAV_ICONS.map(([name, Icon]) => <li key={name} className="flex items-center gap-2"><Icon />{name}</li>)}
        </ul>
        <Caption>Reasons · 16 px grid, 1.6 px stroke, pencil</Caption>
        <ul className="flex flex-wrap gap-x-6 gap-y-3 text-pencil">
          {REASON_ICONS.map(([name, Glyph]) => <li key={name} className="flex items-center gap-2"><Glyph />{name}</li>)}
        </ul>
        <Caption>Marks</Caption>
        <ul className="flex flex-wrap gap-x-6 gap-y-3">
          <li className="flex items-center gap-2 text-sage"><TickIcon />Done</li>
          <li className="flex items-center gap-2 font-serif text-xl"><LogoMark />Studyfy</li>
        </ul>
      </Section>

      <Section title="Buttons">
        <Caption>Medium</Caption>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Use the updated plan</Button>
          <Button variant="secondary">Keep my current plan</Button>
          <Button variant="positive">Accept change</Button>
          <Button variant="ghost">Why here?</Button>
          <Button variant="danger">Delete account</Button>
        </div>
        <Caption>Small</Caption>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Start</Button>
          <Button size="sm" variant="secondary">Log</Button>
          <Button size="sm" variant="ghost">Why now?</Button>
          <Button size="sm" variant="danger">Remove</Button>
        </div>
        <Caption>Busy and disabled</Caption>
        <div className="flex flex-wrap items-center gap-3">
          <Button loading>Saving</Button>
          <Button variant="secondary" loading>Saving</Button>
          <Button disabled>Save check-in</Button>
          <Button variant="secondary" disabled>Skip for today</Button>
        </div>
      </Section>

      <Section title="Choices">
        <ChoiceGroup legend="Energy" choices={[{ value: 1, label: 'Low' }, { value: 2, label: 'OK' }, { value: 3, label: 'Good' }]} value={energy} onChange={(v) => setEnergy(v as number)} />
        <ChoiceGroup
          legend="What gets in the way most? (pick up to two)"
          hint="At two, the others are unavailable until you clear one."
          multiple
          max={2}
          choices={[{ value: 'TOO_BIG', label: 'Tasks feel too big' }, { value: 'START_LATE', label: 'Starting late' }, { value: 'OVERCOMMIT', label: 'Taking on too much' }]}
          value={obstacles}
          onChange={(v) => setObstacles(v as string[])}
        />
        <ChoiceGroup legend="Segments: how did it go?" layout="segments" choices={OUTCOMES} value={outcome} onChange={(v) => setOutcome(v as Outcome)} />
        <ChoiceGroup legend="Two columns with glyphs: what got in the way?" hint="Optional." layout="columns" choices={REASONS} value={reason} onChange={(v) => setReason(v as MissReason)} />
      </Section>

      <Section title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Task title" placeholder="Problem set 5" />
          <TextField label="Estimate (minutes)" error="At least 5 minutes" defaultValue="2" />
          <SelectField label="Type" hint="Used to suggest a first step." defaultValue="PROBLEM_SET">
            <option value="READING">Reading</option>
            <option value="PROBLEM_SET">Problem set</option>
          </SelectField>
          <TextField label="If-then cue" optional placeholder="If it is 9:00 after breakfast, then I open the problem set." />
        </div>
      </Section>

      <Section title="Room line">
        <Caption>Full · today (done, planned, limit)</Caption>
        <RoomLine label="Today's time" done={45} planned={145} limit={180} />
        <RoomLine label="Today's time, nothing done yet" done={0} planned={120} limit={180} />
        <RoomLine label="Today's time, all done" done={150} planned={150} limit={180} />
        <RoomLine label="Today's time, no limit known" done={30} planned={90} />
        <Caption>Compact · a plan day (planned, limit)</Caption>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <RoomLine size="compact" label="Mon" done={0} planned={95} limit={120} />
          <RoomLine size="compact" label="Tue" done={0} planned={50} limit={120} />
          <RoomLine size="compact" label="Wed" done={0} planned={120} limit={120} />
          <RoomLine size="compact" label="Thu" done={0} planned={0} limit={120} />
        </div>
        <Caption>LoadMeter (kept for one release; same words and values as before)</Caption>
        <div className="grid gap-4 sm:grid-cols-2">
          <LoadMeter planned={130} capacity={140} label="Today" />
          <LoadMeter planned={90} capacity={180} label="Tue load" compact />
        </div>
      </Section>

      <Section title="Rest band">
        <div className="grid gap-4 sm:grid-cols-3">
          <RestBand label="Rest day — protected">Nothing is planned today. Enjoy it.</RestBand>
          <RestBand label="From 21:00 — protected">Your evening stays free.</RestBand>
          <RestBand label="Not one of your study days" />
        </div>
      </Section>

      <Section title="Margin note and highlight">
        <p className="font-serif text-3xl font-medium leading-tight"><Highlight>Chemistry lab report</Highlight></p>
        <MarginNote>Reading goes best for you in the morning.</MarginNote>
        <MarginNote action={<Button size="sm" variant="ghost">Why now?</Button>}>Shorter today: you said it felt too big.</MarginNote>
        <MarginNote>
          A long note is clamped to two lines, and the full text stays available to screen readers: this one keeps going
          to show where the clamp falls when a reason is longer than the margin has room for, which the Why here? dialog
          then explains in full.
        </MarginNote>
      </Section>

      <Section title="Chips">
        <div className="flex flex-wrap gap-2">
          <Chip>Reading</Chip>
          <Chip tone="sage">Done</Chip>
          <Chip tone="amber">Demo data</Chip>
          <Chip tone="accent">Moved</Chip>
        </div>
        <div className="max-w-56"><Chip tone="accent" wrap>For: Pass Statistics 201 with a B+ this term</Chip></div>
      </Section>

      <Section title="Messages">
        <Banner tone="info" title="You told Studyfy a block didn't go as planned.">See the update when you're ready.</Banner>
        <Banner tone="positive" title="You've done enough for today.">Extras stay optional. Rest is part of the plan.</Banner>
        <Banner tone="tight" title="This week is tight">13 h 30 min planned, 15 h available before Friday.</Banner>
        <Banner tone="over" title="More work than time this week">Anything that doesn't fit is listed, not squeezed in.</Banner>
        <Banner tone="error" role="alert" title="Could not work out an update">Your plan is safe; nothing changed.</Banner>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => toast('Goal removed — its tasks stay')}>Show a toast</Button>
          <Button variant="secondary" onClick={() => toast('Could not remove the goal.', 'error')}>Show an error toast</Button>
        </div>
      </Section>

      <Section title="Sheet, empty and loading">
        <Card className="flex flex-col gap-2">
          <p className="font-semibold">A raised sheet</p>
          <p className="text-sm text-muted">Kept for one current thing: the current step, the check-in, the verdict, a suggestion.</p>
        </Card>
        <EmptyState title="Nothing planned today." action={<Button>Add your first task</Button>} note="An empty day is not a missed day.">
          Add a task and Studyfy will fit it around your limits and rest.
        </EmptyState>
        <Skeleton className="h-24" label="Loading today" />
      </Section>

      <Section title="Tabs">
        <TabsRoot defaultValue="week">
          <TabsList label="Plan view" tabs={[{ value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} />
          <TabsContent value="week" className="mt-3 text-sm text-muted">Week view content</TabsContent>
          <TabsContent value="day" className="mt-3 text-sm text-muted">Day view content</TabsContent>
        </TabsRoot>
      </Section>

      <Section title="Dialogs">
        <p className="text-sm text-muted">Below 640 px each one opens as a full-height sheet with its footer pinned.</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setOpen(true)}>Open dialog</Button>
          <Button variant="secondary" onClick={() => setWideOpen(true)}>Open a wide dialog</Button>
        </div>
      </Section>

      <Dialog open={open} onOpenChange={setOpen} title="Why here?" description="Statistics problem set 5" footer={<Button onClick={() => setOpen(false)}>Got it</Button>}>
        <ul className="list-disc pl-5 text-sm"><li>Due Fri 18 Dec — this leaves 2 days of margin.</li><li>Keeps this day at 2 h 10 min of the 2 h 20 min you have.</li></ul>
      </Dialog>
      <Dialog
        open={wideOpen}
        onOpenChange={setWideOpen}
        wide
        title="Update your plan?"
        description="A longer body scrolls; the footer stays in reach."
        footer={<><Button variant="secondary" onClick={() => setWideOpen(false)}>Keep my current plan</Button><Button onClick={() => setWideOpen(false)}>Use the updated plan</Button></>}
      >
        <ul className="flex flex-col divide-y divide-rule">
          {Array.from({ length: 12 }, (_, i) => (
            <li key={i} className="flex flex-col gap-1 py-3">
              <span className="font-semibold">Statistics problem set {i + 1}</span>
              <MarginNote>Placed again in the morning, inside today's limit.</MarginNote>
            </li>
          ))}
        </ul>
      </Dialog>
    </main>
  );
}

/**
 * Development-only (/dev/shell, inside the signed-in shell): a page that fills the notes column, so the 5.3 slot can
 * be seen and checked. From 1180 px the notes move to the column; below that they stay inline, where they stand here.
 */
export function ShellPreviewPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">Margin · app shell</p>
        <h1 className="text-4xl sm:text-5xl">Shell preview</h1>
      </header>
      <p className="max-w-prose text-[15px] text-muted">The notes below sit in the column on the right from 1180 px, and inline here below that.</p>
      <MarginColumn>
        <MarginNote clamp={false}>Studyfy explains itself here: why a step is where it is, what changed.</MarginNote>
        <Card>
          <p className="font-semibold">A note sheet</p>
          <p className="text-[15px] text-muted">The check-in or a suggestion would sit here.</p>
        </Card>
      </MarginColumn>
      <Section title="A long page">
        <p className="text-[15px] text-muted">Long enough to scroll: the tab bar stays at the bottom of the screen and never covers the last row.</p>
        <ol className="flex flex-col">
          {Array.from({ length: 24 }, (_, i) => (
            <li key={i} className="border-b border-rule py-3">
              Row {i + 1}
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}
