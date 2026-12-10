import { useState } from 'react';
import { Banner, Button, Card, ChoiceGroup, Chip, Dialog, EmptyState, LoadMeter, ProtectedBlock, SelectField, Skeleton, TabsContent, TabsList, TabsRoot, TextField, useToast } from '../components/ui';

/** Development-only sandbox showing every component in its states (task 1.3 evidence). */
export function KitPage() {
  const [open, setOpen] = useState(false);
  const [energy, setEnergy] = useState<number | null>(2);
  const [obstacles, setObstacles] = useState<string[]>(['TOO_BIG']);
  const toast = useToast();
  return (
    <main id="main" className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl">Component kit</h1>
      <section className="flex flex-wrap items-center gap-3" aria-label="Buttons">
        <Button>Primary</Button>
        <Button variant="positive">Accept change</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Why here?</Button>
        <Button variant="danger">Delete account</Button>
        <Button loading>Saving</Button>
        <Button disabled>Disabled</Button>
      </section>
      <section className="grid gap-4 sm:grid-cols-2" aria-label="Fields">
        <TextField label="Task title" placeholder="Problem set 5" />
        <TextField label="Estimate (minutes)" error="At least 5 minutes" defaultValue="2" />
        <SelectField label="Type" hint="Used to suggest a first step." defaultValue="PROBLEM_SET">
          <option value="READING">Reading</option>
          <option value="PROBLEM_SET">Problem set</option>
        </SelectField>
        <TextField label="If-then cue" optional placeholder="If it is 9:00 after breakfast, then I open the problem set." />
      </section>
      <section className="flex flex-col gap-4" aria-label="Choices">
        <ChoiceGroup legend="Energy today" choices={[{ value: 1, label: 'Low' }, { value: 2, label: 'Okay' }, { value: 3, label: 'Good' }]} value={energy} onChange={(v) => setEnergy(v as number)} />
        <ChoiceGroup
          legend="What gets in the way most? (pick up to two)"
          multiple
          max={2}
          choices={[{ value: 'TOO_BIG', label: 'Tasks feel too big' }, { value: 'START_LATE', label: 'Starting late' }, { value: 'OVERCOMMIT', label: 'Taking on too much' }]}
          value={obstacles}
          onChange={(v) => setObstacles(v as string[])}
        />
      </section>
      <section className="grid gap-4 sm:grid-cols-2" aria-label="Status">
        <Card>
          <LoadMeter planned={130} capacity={140} label="Today" />
        </Card>
        <Card>
          <LoadMeter planned={90} capacity={180} label="Tue" compact />
        </Card>
        <Banner tone="tight" title="Tight">13 h 30 min planned, 15 h available before Friday.</Banner>
        <Banner tone="positive" title="You've done enough for today.">Extras stay optional. Rest is part of the plan.</Banner>
        <ProtectedBlock label="Rest day — protected" />
        <ProtectedBlock label="Evening protected">Nothing is planned after 21:00.</ProtectedBlock>
        <div className="flex gap-2"><Chip>Reading</Chip><Chip tone="sage">Spaced review</Chip><Chip tone="amber">Due Fri</Chip><Chip tone="accent">Moved</Chip></div>
        <Skeleton className="h-16" />
      </section>
      <TabsRoot defaultValue="week">
        <TabsList label="Plan view" tabs={[{ value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} />
        <TabsContent value="week" className="mt-3 text-sm text-muted">Week view content</TabsContent>
        <TabsContent value="day" className="mt-3 text-sm text-muted">Day view content</TabsContent>
      </TabsRoot>
      <EmptyState title="Nothing planned yet" action={<Button>Add a task</Button>}>Add what you need to do and Studyfy will check it fits your week.</EmptyState>
      <div className="flex gap-3">
        <Button variant="secondary" onClick={() => setOpen(true)}>Open dialog</Button>
        <Button variant="secondary" onClick={() => toast('Plan updated', 'positive')}>Show toast</Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen} title="Why here?" description="Statistics problem set 5" footer={<Button onClick={() => setOpen(false)}>Got it</Button>}>
        <ul className="list-disc pl-5 text-sm"><li>Due Fri 18 Dec — this leaves 2 days of margin.</li><li>Keeps this day at 2 h 10 min of the 2 h 20 min you have.</li></ul>
      </Dialog>
    </main>
  );
}
