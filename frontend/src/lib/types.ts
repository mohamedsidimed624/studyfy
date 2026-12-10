export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export const DAYS: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

export interface User {
  id: number;
  email: string;
  displayName: string | null;
  demo: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export type PreferredTime = 'MORNING' | 'AFTERNOON' | 'EVENING';
export type Obstacle = 'TOO_BIG' | 'START_LATE' | 'OVERCOMMIT' | 'DISTRACTIONS' | 'LOW_ENERGY';

export interface Profile {
  studyLevel: string | null;
  fixedCommitments: string | null;
  weeklyHours: number | null;
  studyDays: DayOfWeek[];
  preferredTime: PreferredTime | null;
  sessionLengthMin: number | null;
  maxMinutesPerDay: number | null;
  restDays: DayOfWeek[];
  noStudyAfter: string | null;
  planAdherence: number | null;
  obstacles: Obstacle[];
  typicalEnergy: number | null;
  timezone: string;
  consentData: boolean;
  onboardingCompleted: boolean;
  source: 'SELF_REPORTED';
}

export type ProfileUpdate = Partial<Omit<Profile, 'source'>> & { clearNoStudyAfter?: boolean };

export type Horizon = 'TERM' | 'MONTH' | 'WEEK';
export interface Goal {
  id: number;
  title: string;
  horizon: Horizon;
  importance: number;
  reason: string | null;
  parentGoalId: number | null;
  archived: boolean;
}

export type TaskType = 'READING' | 'WRITING' | 'PROBLEM_SET' | 'EXAM_PREP' | 'REVIEW' | 'OTHER';
export type TaskStatus = 'TODO' | 'DONE' | 'SPLIT' | 'ARCHIVED';
export interface Task {
  id: number;
  title: string;
  type: TaskType;
  dueDate: string | null;
  importance: number;
  estimateMin: number;
  status: TaskStatus;
  goalId: number | null;
  parentTaskId: number | null;
  firstStep: string | null;
  ifThenCue: string | null;
  position: number;
}

export const TASK_TYPE_LABEL: Record<TaskType, string> = {
  READING: 'Reading',
  WRITING: 'Writing',
  PROBLEM_SET: 'Problem set',
  EXAM_PREP: 'Exam prep',
  REVIEW: 'Review',
  OTHER: 'Other',
};
