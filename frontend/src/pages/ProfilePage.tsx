import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, Card, Chip, Dialog, Eyebrow, Skeleton, TextField, useToast } from '../components/ui';
import { NoticedSection } from '../features/NoticedSection';
import { ProfileEditor } from '../features/ProfileEditor';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { duration } from '../lib/format';
import { DAY_SHORT, OBSTACLE_LABEL, PREFERRED_TIME_LABEL } from '../lib/options';
import { useProfile } from '../lib/queries';
import type { DayOfWeek } from '../lib/types';

const ENERGY_LABEL: Record<number, string> = { 1: 'Low', 2: 'Okay', 3: 'Good' };
const days = (d: DayOfWeek[]) => (d.length ? d.map((x) => DAY_SHORT[x]).join(', ') : 'None');
const listOrNone = (d: DayOfWeek[]) => (d.length ? days(d) : 'None — any day can be planned');
const notSet = <span className="text-graphite">Not set</span>;

export function ProfilePage() {
  const profile = useProfile();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const p = profile.data;

  return (
    // As wide as the main column of the pages with a notes column (Today, Review), not the whole row.
    <div className="flex w-full max-w-3xl flex-col gap-8">
      <header>
        <Eyebrow>Your profile</Eyebrow>
        <h1 className="break-words text-3xl">{user?.displayName ? `${user.displayName}'s profile` : 'Profile'}</h1>
        <p className="mt-1 max-w-2xl text-graphite">
          Each fact is labelled by where it came from: what you told Studyfy, and what it has noticed from your logged sessions. Nothing here is a
          judgement or a diagnosis — it only shapes how your plan is built.
        </p>
      </header>

      {profile.isPending && <Skeleton className="h-48" label="Loading profile" />}
      {profile.isError && <Banner tone="error" role="alert">Could not load your profile.</Banner>}

      {p && (
        <section aria-labelledby="self-h" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="self-h" className="text-2xl">What you told Studyfy</h2>
            <Chip tone="pencil">Self-reported</Chip>
            <Button className="ml-auto" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Card>
              <h3 className="mb-2 text-lg">Time and rest</h3>
              <Facts>
                <Fact label="Weekly study time">{p.weeklyHours != null ? `${p.weeklyHours} h a week` : notSet}</Fact>
                <Fact label="Study days">{days(p.studyDays)}</Fact>
                <Fact label="Rest days (never scheduled)">{listOrNone(p.restDays)}</Fact>
                <Fact label="Most on one day">{p.maxMinutesPerDay != null ? `Up to ${duration(p.maxMinutesPerDay)}` : notSet}</Fact>
                <Fact label="Evenings">{p.noStudyAfter ? `Nothing planned after ${p.noStudyAfter.slice(0, 5)}` : 'No end time set'}</Fact>
              </Facts>
            </Card>
            <Card>
              <h3 className="mb-2 text-lg">How studying usually goes</h3>
              <Facts>
                <Fact label="Focus best">{p.preferredTime ? PREFERRED_TIME_LABEL[p.preferredTime] : notSet}</Fact>
                <Fact label="Session length">{p.sessionLengthMin != null ? `${duration(p.sessionLengthMin)} blocks` : notSet}</Fact>
                <Fact label="Study when planned">{p.planAdherence != null ? `${p.planAdherence} on a scale of 1 to 5` : notSet}</Fact>
                <Fact label="What gets in the way">{p.obstacles.length ? p.obstacles.map((o) => OBSTACLE_LABEL[o]).join(', ') : notSet}</Fact>
                <Fact label="Typical energy">{p.typicalEnergy != null ? ENERGY_LABEL[p.typicalEnergy] : notSet}</Fact>
                <Fact label="Time zone">{p.timezone}</Fact>
              </Facts>
            </Card>
          </div>
        </section>
      )}

      <NoticedSection />

      <DataSection />

      {p && (
        <Dialog open={editing} onOpenChange={setEditing} title="Edit what you told Studyfy" description="Your plan uses these the next time it's built." wide>
          {editing && <ProfileEditor profile={p} onDone={() => setEditing(false)} />}
        </Dialog>
      )}
    </div>
  );
}

/** One fact a row: the label above its value, so neither is squeezed into half a card (or broken mid-word). */
function Facts({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col divide-y divide-rule">{children}</dl>;
}
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
      <dt className="text-caption text-graphite">{label}</dt>
      <dd className="break-words text-ui font-medium text-ink">{children}</dd>
    </div>
  );
}

function DataSection() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await api<unknown>('/api/account/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `studyfy-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('Could not export your data.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await api('/api/account', { method: 'DELETE' });
      logout();
      navigate('/login', { replace: true, state: { deleted: true } });
    } catch {
      toast('Could not delete your account. Nothing was removed.', 'error');
      setDeleting(false);
    }
  };

  return (
    <section aria-labelledby="data-h" className="flex flex-col gap-3">
      <h2 id="data-h" className="text-2xl">Your data</h2>
      <Card className="flex flex-col gap-4">
        <p className="text-sm text-graphite">
          Studyfy stores your profile answers, goals, tasks, plans and what you log. It is not shared with anyone. You can take a copy or delete
          everything at any time.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportData} loading={exporting}>Download my data (JSON)</Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>Delete my account</Button>
        </div>
      </Card>
      {/* The phone and tablet top bar has no Sign out (AppShell): it is here instead. */}
      <div className="lg:hidden">
        <Button variant="secondary" onClick={logout}>Sign out</Button>
      </div>
      <Dialog
        open={confirmOpen}
        onOpenChange={(o) => { setConfirmOpen(o); if (!o) setConfirmText(''); }}
        title="Delete your account?"
        description="This permanently removes your profile, goals, tasks, plans and logs. It can't be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep my account</Button>
            <Button variant="danger" onClick={deleteAccount} loading={deleting} disabled={confirmText.trim().toUpperCase() !== 'DELETE'}>Delete everything</Button>
          </>
        }
      >
        <TextField label="Type DELETE to confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
      </Dialog>
    </section>
  );
}
