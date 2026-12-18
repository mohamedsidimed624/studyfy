import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { browserStore, clearCheckInSkip } from './checkinSkip';
import type {
  CheckIn, CheckInInput, DemoAdvance, DemoStatus, Goal, LogInput, Noticed, Plan, PlanEnvelope, Profile, ProfileUpdate, ReplanPreview, ReviewAnswer,
  SessionResult, Task, TodayView, WeekReview,
} from './types';

export const keys = {
  profile: ['profile'] as const,
  goals: ['goals'] as const,
  tasks: ['tasks'] as const,
  plan: ['plan'] as const,
  today: ['today'] as const,
  demo: ['demo'] as const,
  review: ['review'] as const,
  noticed: ['noticed'] as const,
};

export function useProfile() {
  return useQuery({ queryKey: keys.profile, queryFn: () => api<Profile>('/api/profile') });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (u: ProfileUpdate) => api<Profile>('/api/profile', { method: 'PATCH', body: u }),
    onSuccess: (p) => {
      qc.setQueryData(keys.profile, p);
      qc.invalidateQueries({ queryKey: keys.plan });
      qc.invalidateQueries({ queryKey: keys.today });
      qc.invalidateQueries({ queryKey: keys.noticed });
    },
  });
}

export function useGoals() {
  return useQuery({ queryKey: keys.goals, queryFn: () => api<Goal[]>('/api/goals') });
}

export function useTasks() {
  return useQuery({ queryKey: keys.tasks, queryFn: () => api<Task[]>('/api/tasks') });
}

/** Invalidate everything derived from tasks/goals (plan and today depend on them). */
export function useInvalidateWork() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: keys.tasks });
    qc.invalidateQueries({ queryKey: keys.goals });
    qc.invalidateQueries({ queryKey: keys.plan });
    qc.invalidateQueries({ queryKey: keys.today });
  };
}

export function usePlan() {
  return useQuery({ queryKey: keys.plan, queryFn: () => api<PlanEnvelope>('/api/plan') });
}

/** Makes or refreshes the plan. The server returns the same version when nothing relevant changed. */
export function useGeneratePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Plan>('/api/plan/generate', { method: 'POST' }),
    onSuccess: (plan) => {
      qc.setQueryData<PlanEnvelope>(keys.plan, { plan, stale: false });
      qc.invalidateQueries({ queryKey: keys.today });
    },
  });
}

// ---- Phase 5 -------------------------------------------------------------------------------------------------

export function useToday() {
  return useQuery({ queryKey: keys.today, queryFn: () => api<TodayView>('/api/today') });
}

/**
 * Everything a log, check-in or replan can change. Returned as a promise so mutations stay pending until the
 * screen shows fresh data (the student never acts on blocks from a replaced plan).
 */
function useInvalidateDay() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: keys.today }), qc.invalidateQueries({ queryKey: keys.plan })]);
}

export function useSaveCheckIn() {
  const invalidate = useInvalidateDay();
  return useMutation({
    mutationFn: ({ day, input }: { day: string; input: CheckInInput }) =>
      api<CheckIn>(`/api/checkins/${day}`, { method: 'PUT', body: input }),
    onSuccess: invalidate,
  });
}

export function useLogSession() {
  const invalidate = useInvalidateDay();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LogInput) => api<SessionResult>('/api/sessions', { method: 'POST', body: input }),
    onSuccess: async (r) => {
      if (r.taskFinished) qc.invalidateQueries({ queryKey: keys.tasks });
      await invalidate();
    },
  });
}

export function useUndoSession() {
  const invalidate = useInvalidateDay();
  return useMutation({
    mutationFn: (blockId: number) => api<void>(`/api/sessions/${blockId}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function usePreviewReplan() {
  return useMutation({ mutationFn: () => api<ReplanPreview>('/api/adapt/preview', { method: 'POST' }) });
}

export function useApplyReplan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (proposalId: number) => api<Plan>(`/api/adapt/${proposalId}/apply`, { method: 'POST' }),
    onSuccess: async (plan) => {
      qc.setQueryData<PlanEnvelope>(keys.plan, { plan, stale: false });
      await Promise.all([qc.invalidateQueries({ queryKey: keys.plan }), qc.invalidateQueries({ queryKey: keys.today })]);
    },
  });
}

export function useRejectReplan() {
  const invalidate = useInvalidateDay();
  return useMutation({
    mutationFn: (proposalId: number) => api<void>(`/api/adapt/${proposalId}/reject`, { method: 'POST' }),
    onSuccess: invalidate,
  });
}

// ---- Demo accounts (5.7) ---------------------------------------------------------------------------------------

export function useDemo() {
  return useQuery({ queryKey: keys.demo, queryFn: () => api<DemoStatus>('/api/demo'), staleTime: 60_000 });
}

/** Seeding or moving simulated time changes everything, so every cached query is refreshed. */
export function useSeedDemo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<DemoStatus>('/api/demo/seed', { method: 'POST' }),
    // A demo that starts over starts without a check-in skipped (its week, and its first day, are new).
    onSuccess: () => {
      clearCheckInSkip(browserStore());
      return qc.invalidateQueries();
    },
  });
}

export function useDemoClock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (advance: DemoAdvance) => api<DemoStatus>('/api/demo/clock', { method: 'POST', body: { advance } }),
    onSuccess: () => qc.invalidateQueries(),
  });
}

// ---- Weekly review (6.3) ---------------------------------------------------------------------------------------

export function useReview() {
  return useQuery({ queryKey: keys.review, queryFn: () => api<WeekReview>('/api/review/week') });
}

/** Accepting changes one profile setting, so the plan (now out of date) and Today are refreshed too. */
export function useAnswerSuggestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answer: ReviewAnswer) => api<WeekReview>('/api/review/decision', { method: 'POST', body: answer }),
    onSuccess: async (review, answer) => {
      qc.setQueryData(keys.review, review);
      if (answer.choice === 'ACCEPT') {
        await Promise.all([
          qc.invalidateQueries({ queryKey: keys.profile }),
          qc.invalidateQueries({ queryKey: keys.plan }),
          qc.invalidateQueries({ queryKey: keys.today }),
          qc.invalidateQueries({ queryKey: keys.noticed }),
        ]);
      }
    },
  });
}

// ---- What Studyfy has noticed (6.4) ----------------------------------------------------------------------------

export function useNoticed() {
  return useQuery({ queryKey: keys.noticed, queryFn: () => api<Noticed>('/api/review/noticed') });
}
