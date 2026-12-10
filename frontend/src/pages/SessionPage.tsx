import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Banner, Button, Card, ChoiceGroup, Skeleton } from '../components/ui';
import { LogDialog } from '../features/LogDialog';
import { duration, hhmm } from '../lib/format';
import { useToday } from '../lib/queries';
import {
  breakRemainingMs, clock, finish, focusElapsedMs, focusMinutes, focusRemainingMs, newSession, pause, restore, resume, sessionStorageKey as storageKey, start, tick, toBreak,
  type Session,
} from '../lib/session';

const PHASE_ANNOUNCEMENT: Record<Session['phase'], (s: Session) => string> = {
  ready: () => '',
  focus: (s) => `Focus started: ${duration(s.focusMin)}.`,
  paused: () => 'Paused.',
  break: (s) => `Time for a ${duration(s.breakMin)} break.`,
  finished: () => "Break's over. Log how it went when you're ready.",
};

/**
 * Study session for one block of today's plan (task 6.6): focus for a length the student picks, then a break prompt.
 * Nothing is enforced and nothing is scored. The minutes done pre-fill the usual log.
 */
export function SessionPage() {
  const blockId = Number(useParams().blockId);
  const navigate = useNavigate();
  const today = useToday();
  const all = useMemo(() => (today.data ? [...today.data.items, ...today.data.later] : []), [today.data]);
  const index = all.findIndex((i) => i.blockId === blockId);
  const item = index >= 0 ? all[index] ?? null : null;
  const following = index >= 0 ? all[index + 1] : undefined;
  const nextBreak = following?.kind === 'BREAK' ? following.minutes : 5;

  const [session, setSession] = useState<Session | null>(() => restore(sessionStorage.getItem(storageKey(blockId)), blockId));
  const [now, setNow] = useState(() => Date.now());
  const [focusMin, setFocusMin] = useState<number | null>(null);
  const [breakMin, setBreakMin] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  // keep the time moving while focus or the break is running
  const running = session?.phase === 'focus' || session?.phase === 'break';
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setSession((s) => (s ? tick(s, t) : s));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (session) sessionStorage.setItem(storageKey(blockId), JSON.stringify(session));
  }, [session, blockId]);

  // the time left in the tab title, so it can be seen from another tab
  useEffect(() => {
    const before = document.title;
    return () => { document.title = before; };
  }, []);
  useEffect(() => {
    if (!session || session.phase === 'ready') return;
    const t = session.phase === 'focus' ? `${clock(focusRemainingMs(session, now))} focus`
      : session.phase === 'paused' ? 'Paused'
      : session.phase === 'break' ? `Break ${clock(breakRemainingMs(session, now))}`
      : 'Break over';
    document.title = `${t} · Studyfy`;
  }, [session, now]);

  const act = (f: (s: Session, t: number) => Session) => {
    const t = Date.now();
    setNow(t);
    setSession((s) => (s ? f(s, t) : s));
  };
  const done = () => {
    sessionStorage.removeItem(storageKey(blockId));
    navigate('/');
  };

  if (today.isPending) {
    return <div className="flex flex-col gap-4" aria-busy="true"><Skeleton className="h-10 w-64" /><Skeleton className="h-64" /></div>;
  }
  if (!item || item.kind === 'BREAK') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl">Study session</h1>
        <Banner tone="info" title="This block isn't on today's list">
          The plan may have changed since the session started. <Link to="/">Back to Today</Link>
        </Banner>
      </div>
    );
  }
  const logged = item.status === 'DONE' || item.status === 'PARTIAL' || item.status === 'MISSED';
  const phase = session?.phase ?? 'ready';
  const focusChoices = [...new Set([item.minutes, 25, 45, 50])].sort((a, b) => a - b)
    .map((m) => ({ value: m, label: m === item.minutes ? `${duration(m)} (as planned)` : duration(m) }));
  const breakChoices = [...new Set([5, 10, 15, nextBreak])].sort((a, b) => a - b).map((m) => ({ value: m, label: duration(m) }));
  const chosenFocus = focusMin ?? item.minutes;
  const chosenBreak = breakMin ?? nextBreak;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <p className="text-sm uppercase tracking-wide text-muted">Study session · {hhmm(item.start)}–{hhmm(item.end)}</p>
        <h1 className="text-3xl">{item.title}</h1>
      </div>
      <p role="status" className="sr-only">{session ? PHASE_ANNOUNCEMENT[session.phase](session) : ''}</p>

      {logged && (
        <Banner tone="positive" title="This block is already logged">
          <Link to="/">Back to Today</Link>
        </Banner>
      )}

      {!logged && phase === 'ready' && (
        <Card className="flex flex-col gap-5 p-5">
          {item.firstStep && (
            <p className="text-sm"><span className="font-semibold">{item.firstStepSuggested ? 'First step (10 min): ' : 'Your first step: '}</span>{item.firstStep}</p>
          )}
          <ChoiceGroup legend="Focus for" choices={focusChoices} value={chosenFocus} onChange={(v) => setFocusMin(v as number)} />
          <ChoiceGroup legend="Then a break of" choices={breakChoices} value={chosenBreak} onChange={(v) => setBreakMin(v as number)}
            hint="Pick what suits you. There's no single right length, and nothing is enforced." />
          <Button className="self-start" onClick={() => setSession(start(newSession(blockId, chosenFocus, chosenBreak), Date.now()))}>
            Start
          </Button>
        </Card>
      )}

      {!logged && session && (phase === 'focus' || phase === 'paused') && (
        <Card className="flex flex-col items-center gap-4 p-6 text-center">
          <p className="text-sm font-semibold text-muted">{phase === 'paused' ? 'Paused' : 'Focus'}</p>
          <p role="timer" aria-label="Focus time left" className="font-serif text-6xl tabular-nums">{clock(focusRemainingMs(session, now))}</p>
          <TimeBar doneMs={focusElapsedMs(session, now)} totalMs={session.focusMin * 60_000} />
          <p className="text-sm text-muted">{duration(Math.floor(focusElapsedMs(session, now) / 60_000))} of {duration(session.focusMin)} · then a {duration(session.breakMin)} break</p>
          <div className="flex flex-wrap justify-center gap-2">
            {phase === 'focus'
              ? <Button variant="secondary" onClick={() => act(pause)}>Pause</Button>
              : <Button onClick={() => act(resume)}>Resume</Button>}
            <Button variant="ghost" onClick={() => act(toBreak)}>Stop here and take the break</Button>
          </div>
        </Card>
      )}

      {!logged && session && phase === 'break' && (
        <Card className="flex flex-col items-center gap-4 p-6 text-center">
          <h2 className="text-2xl">Time for a {duration(session.breakMin)} break</h2>
          <p className="text-sm text-muted">Step away from the screen if you can. You did {duration(focusMinutes(session, now))} of focus.</p>
          <p role="timer" aria-label="Break time left" className="font-serif text-5xl tabular-nums">{clock(breakRemainingMs(session, now))}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => setLogOpen(true)}>Log this block</Button>
            <Button variant="ghost" onClick={() => act((s) => finish(s))}>End the break</Button>
          </div>
        </Card>
      )}

      {!logged && session && phase === 'finished' && (
        <Card className="flex flex-col items-center gap-4 p-6 text-center">
          <h2 className="text-2xl">Break's over</h2>
          <p className="text-sm text-muted">You did {duration(focusMinutes(session, now))} of focus on this block. Log how it went when you're ready.</p>
          <Button onClick={() => setLogOpen(true)}>Log this block</Button>
        </Card>
      )}

      <p className="text-sm"><Link to="/">Back to Today</Link>{session && phase !== 'ready' && !logged ? ' (the session keeps its place)' : ''}</p>

      <LogDialog item={item} open={logOpen} onOpenChange={setLogOpen}
        suggestedMin={session ? focusMinutes(session, now) : undefined} onSaved={done} />
    </div>
  );
}

function TimeBar({ doneMs, totalMs }: { doneMs: number; totalMs: number }) {
  const pct = totalMs > 0 ? Math.min(100, (doneMs / totalMs) * 100) : 0;
  return (
    <div className="h-2 w-full max-w-sm overflow-hidden rounded-full bg-line" aria-hidden="true">
      <div className="h-full rounded-full bg-sage" style={{ width: `${pct}%` }} />
    </div>
  );
}
