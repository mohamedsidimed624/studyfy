import type { DayOfWeek, Horizon, Obstacle, PreferredTime, TaskType } from './types';

export const DAY_SHORT: Record<DayOfWeek, string> = {
  MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun',
};

export const STUDY_LEVELS = ['First-year undergraduate', 'Undergraduate', 'Final-year undergraduate', 'Postgraduate', 'Other'];

export const PREFERRED_TIME_LABEL: Record<PreferredTime, string> = {
  MORNING: 'Mornings', AFTERNOON: 'Afternoons', EVENING: 'Evenings',
};

export const OBSTACLE_LABEL: Record<Obstacle, string> = {
  TOO_BIG: 'Tasks feel too big',
  START_LATE: 'Starting late',
  OVERCOMMIT: 'Taking on too much',
  DISTRACTIONS: 'Distractions',
  LOW_ENERGY: 'Low energy',
};

export const HORIZON_LABEL: Record<Horizon, string> = { TERM: 'This term', MONTH: 'This month', WEEK: 'This week' };

export const IMPORTANCE_CHOICES = [
  { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }, { value: 5, label: '5' },
];

/** Same templates as the backend engine (FirstSteps.java) — used as placeholders. */
export const FIRST_STEP_TEMPLATE: Record<TaskType, string> = {
  READING: 'Skim the headings and summary only.',
  WRITING: 'Write a 5-bullet outline.',
  PROBLEM_SET: 'Attempt problem 1 only.',
  EXAM_PREP: 'Answer 5 practice questions from memory.',
  REVIEW: 'Recall 3 key points without notes.',
  OTHER: 'Do the smallest first piece.',
};

export const ESTIMATE_PRESETS = [30, 60, 90, 120, 180];
