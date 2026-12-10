import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, Card, Chip, Dialog, Skeleton, TextField, useToast } from '../components/ui';
import { ProfileEditor } from '../features/ProfileEditor';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { duration } from '../lib/format';
import { DAY_SHORT, OBSTACLE_LABEL, PREFERRED_TIME_LABEL } from '../lib/options';
import { useProfile } from '../lib/queries';
import type { DayOfWeek } from '../lib/types';

const ENERGY_LABEL: Record<number, string> = { 1: 'Low', 2: 'Okay', 3: 'Good' };
const days = (d: DayOfWeek[]) => (d.length ? d.map((x) => DAY_SHORT[x]).join(', ') : 'None');
const notSet = <span className="text-muted">Not set</span>;

export function ProfilePage() {
  const profile = useProfile();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const p = profile.data;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted">Your profile</p>
        <h1 className="text-3xl">{user?.displayName ? `${user.displayName}'s profile` : 'Profile'}</h1>
        <p className="mt-1 max-w-2xl text-muted">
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
            <Chip tone="accent">Self-reported</Chip>
            <Button className="ml-auto" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Card>
              <h3 className="mb-2 text-lg">Time and rest</h3>
              <Facts>
                <Fact label="Weekly study time">{p.weeklyHours != null ? `${p.weeklyHours} h` : notSet}</Fact>
                <Fact label="Study days">{days(p.studyDays)}</Fact>
                <Fact label="Rest days (never scheduled)">{days(p.restDays)}</Fact>
                <Fact label="Most on one day">{p.maxMinutesPerDay != null ? duration(p.maxMinutesPerDay) : notSet}</Fact>
                <Fact label="No study after">{p.noStudyAfter ? p.noStudyAfter.slice(0, 5) : 'No limit'}</Fact>
              </Facts>
            </Card>
            <Card>
              <h3 className="mb-2 text-lg">How studying usually goes</h3>
              <Facts>
                <Fact label="Focus best">{p.preferredTime ? PREFERRED_TIME_LABEL[p.preferredTime] : notSet}</Fact>
                <Fact label="Session length">{p.sessionLengthMin != null ? duration(p.sessionLengthMin) : notSet}</Fact>
                <Fact label="Study when planned (1–5)">{p.planAdherence ?? notSet}</Fact>
                <Fact label="What gets in the way">{p.obstacles.length ? p.obstacles.map((o) => OBSTACLE_LABEL[o]).join(', ') : notSet}</Fact>
                <Fact label="Typical energy">{p.typicalEnergy != null ? ENERGY_LABEL[p.typicalEnergy] : notSet}</Fact>
                <Fact label="Time zone">{p.timezone}</Fact>
              </Facts>
            </Card>
          </div>
        </section>
      )}

      <section aria-labelledby="obs-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="obs-h" className="text-2xl">What Studyfy has noticed</h2>
          <Chip tone="sage">Observed</Chip>
        </div>
        <Card className="text-muted">
          Nothing yet. After you log a few study sessions, this shows how long your tasks really take compared with your estimates and when you
          tend to get things done. Studyfy only suggests changes from it — it never changes your settings on its own.
        </Card>
      </section>

      <DataSection />

      {p && (
        <Dialog open={editing} onOpenChange={setEditing} title="Edit what you told Studyfy" description="Your plan uses these the next time it's built." wide>
          {editing && <ProfileEditor profile={p} onDone={() => setEditing(false)} />}
        </Dialog>
      )}
    </div>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">{children}</dl>;
}
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </>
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
        <p className="text-sm text-muted">
          Studyfy stores your profile answers, goals, tasks, plans and what you log. It is not shared with anyone. You can take a copy or delete
          everything at any time.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportData} loading={exporting}>Download my data (JSON)</Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>Delete my account</Button>
        </div>
      </Card>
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
