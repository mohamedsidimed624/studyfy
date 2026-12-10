import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { Goal, Plan, PlanEnvelope, Profile, ProfileUpdate, Task } from './types';

export const keys = {
  profile: ['profile'] as const,
  goals: ['goals'] as const,
  tasks: ['tasks'] as const,
  plan: ['plan'] as const,
  today: ['today'] as const,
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
