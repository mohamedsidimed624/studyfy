import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { Skeleton } from './components/ui';
import { useAuth } from './lib/auth';
import { useProfile } from './lib/queries';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { KitPage, ShellPreviewPage } from './pages/KitPage';
import { MattersPage } from './pages/MattersPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PlanPage } from './pages/PlanPage';
import { ReviewPage } from './pages/ReviewPage';
import { SessionPage } from './pages/SessionPage';
import { ProfilePage } from './pages/ProfilePage';
import { TodayPage } from './pages/TodayPage';

function FullPageLoading() {
  return (
    <div className="mx-auto max-w-md p-10">
      <Skeleton className="h-24" label="Loading Studyfy" />
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

/** New students go through the short onboarding before seeing a plan. */
function RequireOnboarded({ children }: { children: ReactNode }) {
  const profile = useProfile();
  if (profile.isPending) return <FullPageLoading />;
  if (profile.data && !profile.data.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoading />;
  return user ? <Navigate to="/" replace /> : <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      {import.meta.env.DEV && <Route path="/dev/kit" element={<KitPage />} />}
      <Route path="/onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />
      <Route element={<RequireAuth><RequireOnboarded><AppShell /></RequireOnboarded></RequireAuth>}>
        <Route index element={<TodayPage />} />
        <Route path="plan" element={<PlanPage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="session/:blockId" element={<SessionPage />} />
        <Route path="matters" element={<MattersPage />} />
        <Route path="profile" element={<ProfilePage />} />
        {import.meta.env.DEV && <Route path="dev/shell" element={<ShellPreviewPage />} />}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
