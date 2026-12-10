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
  /** The estimate before any time was logged (the forecast calibration compares with). */
  firstEstimateMin?: number;
}

export const TASK_TYPE_LABEL: Record<TaskType, string> = {
  READING: 'Reading',
  WRITING: 'Writing',
  PROBLEM_SET: 'Problem set',
  EXAM_PREP: 'Exam prep',
  REVIEW: 'Review',
  OTHER: 'Other',
};

// ---- Plan (GET /api/plan, POST /api/plan/generate) ----
export type Verdict = 'ON_TRACK' | 'TIGHT' | 'OVERCOMMITTED';
export type BlockKind = 'WORK' | 'REVIEW' | 'BREAK';
export type DayStatus = 'STUDY' | 'REST_DAY' | 'NOT_A_STUDY_DAY' | 'NO_TIME_TODAY';
export interface PlanReason { code: string; text: string }
export interface PlanBlock {
  id: number;
  taskId: number | null;
  title: string;
  date: string;
  start: string;
  end: string;
  minutes: number;
  kind: BlockKind;
  status: 'PLANNED' | 'DONE' | 'PARTIAL' | 'MISSED' | 'NOT_LOGGED';
  reasons: PlanReason[];
}
export interface DayLoad { date: string; capacityMin: number; plannedMin: number; status: DayStatus; lowEnergy: boolean }
export interface DeadlineCheck { due: string; requiredMin: number; availableMin: number; taskIds: number[]; verdict: Verdict }
export interface PlanOption { type: string; text: string; taskIds: number[]; minutesFreed: number }
export interface UnscheduledItem { taskId: number; title: string; minutes: number; reason: string; text: string }
export interface PlanLimits {
  studyDays: DayOfWeek[];
  restDays: DayOfWeek[];
  weeklyMinutes: number;
  maxMinutesPerDay: number;
  sessionLengthMin: number;
  preferredWindow: PreferredTime;
  noStudyAfter: string | null;
}
export interface Plan {
  version: number;
  generatedAt: string;
  startDate: string;
  horizonDays: number;
  verdict: Verdict;
  requiredMin: number;
  availableMin: number;
  checks: DeadlineCheck[];
  options: PlanOption[];
  days: DayLoad[];
  blocks: PlanBlock[];
  unscheduled: UnscheduledItem[];
  ratios: Partial<Record<TaskType, number>>;
  limits: PlanLimits;
}
export interface PlanEnvelope { plan: Plan | null; stale: boolean }

// ---- Phase 5: check-in, logging, Today, replanning ----
export type Level = 1 | 2 | 3;
export interface CheckIn { day: string; availableMin: number | null; energy: Level | null; focus: Level | null }
export interface CheckInInput { availableMin: number | null; energy: Level | null; focus: Level | null }

export type Outcome = 'DONE' | 'PARTIAL' | 'MISSED';
export type MissReason = 'TOO_BIG' | 'LOW_ENERGY' | 'UNEXPECTED' | 'AVOIDED' | 'RAN_OUT_OF_TIME';
export interface LogInput { blockId: number; outcome: Outcome; actualMin?: number; reason?: MissReason; finishesTask?: boolean }
export interface SessionResult {
  id: number; blockId: number; taskId: number; day: string; plannedMin: number; actualMin: number;
  outcome: Outcome; reason: MissReason | null; loggedAt: string; taskFinished: boolean;
}

export interface TodayItem {
  blockId: number;
  taskId: number | null;
  title: string;
  start: string;
  end: string;
  minutes: number;
  kind: BlockKind;
  status: PlanBlock['status'];
  taskType: TaskType | null;
  due: string | null;
  firstStep: string | null;
  firstStepSuggested: boolean;
  hard: boolean;
  canSplit: boolean;
  suggestSplit: boolean;
  lastBlockForTask: boolean;
  ifThenCue: string | null;
  actualMin: number | null;
  missReason: MissReason | null;
  reasons: PlanReason[];
}
export interface EarlierLog { title: string; outcome: Outcome; plannedMin: number; actualMin: number }
export interface TodayView {
  date: string;
  now: string;
  dayStatus: DayStatus;
  checkIn: CheckIn | null;
  items: TodayItem[];
  later: TodayItem[];
  doneEarlier: EarlierLog[];
  plannedMin: number;
  doneMin: number;
  enough: boolean;
  hasPlan: boolean;
  planCoversToday: boolean;
  stale: boolean;
  planVersion: number | null;
  noStudyAfter: string | null;
}

/** NEW_LENGTH: same start, different length (fromMinutes → minutes). MORE_TIME: existing blocks kept, minutes added after them. */
export type ChangeKind = 'ADDED' | 'MOVED' | 'NEW_LENGTH' | 'MORE_TIME' | 'SHORTER_BLOCKS' | 'STARTER_ADDED' | 'DEFERRED' | 'REMOVED' | 'LIGHTER_DAY';
export type ReplanTrigger = 'NEW_DAY' | 'MISS_REPORTED' | 'LOW_ENERGY' | 'NOT_LOGGED' | 'TASK_FINISHED' | 'NEW_WORK' | 'SETTINGS_CHANGED' | 'PLAN_INPUTS_CHANGED';
export interface PlanChange {
  kind: ChangeKind;
  taskId: number | null;
  title: string;
  fromDate: string | null;
  fromStart: string | null;
  toDate: string | null;
  toStart: string | null;
  fromMinutes: number | null;
  minutes: number;
  reasons: PlanReason[];
}
export interface ReplanPreview {
  proposalId: number | null;
  basedOnVersion: number;
  upToDate: boolean;
  noChanges: boolean;
  welcomeBack: boolean;
  triggers: ReplanTrigger[];
  changes: PlanChange[];
  proposal: Plan | null;
}

export type DemoAdvance = 'NEXT_MORNING' | 'PLUS_3_HOURS' | 'RESET';
/** Demo accounts only: labelled, made-up data and simulated time. */
export interface DemoStatus { enabled: boolean; active: boolean; now: string | null; offsetMin: number }

// ---- Weekly review (6.2–6.3) -----------------------------------------------------------------------------------

export type DayKind = 'STUDY' | 'REST_DAY' | 'OFF';
export type TimeOfDay = 'MORNING' | 'AFTERNOON' | 'EVENING';
export type SuggestionKind = 'SESSION_LENGTH' | 'PREFERRED_TIME' | 'WEEKLY_HOURS';
/** Blocks the student logged (done, partly, didn't happen) and blocks nobody logged (unknown, never "missed"). */
export interface OutcomeCounts { done: number; partial: number; missed: number; notLogged: number }
export interface ReviewDay {
  date: string;
  kind: DayKind;
  plannedMin: number;
  loggedMin: number;
  notLoggedMin: number;
  counts: OutcomeCounts;
  overMax: boolean;
}
export interface ReviewTime { time: TimeOfDay; counts: OutcomeCounts }
export interface EstimateAccuracy {
  type: TaskType;
  tasks: number;
  estimateMin: number;
  actualMin: number;
  observedRatio: number;
  plannerRatio: number;
}
export interface ReviewSuggestion { kind: SuggestionKind; fromValue: string; toValue: string; title: string; detail: string }
export interface ReviewDecision {
  kind: SuggestionKind;
  fromValue: string | null;
  toValue: string;
  decision: 'ACCEPTED' | 'KEPT';
  decidedOn: string;
  nextSuggestionOn: string;
}
export interface WeekReview {
  from: string;
  to: string;
  hasData: boolean;
  plannedMin: number;
  loggedMin: number;
  notLoggedMin: number;
  counts: OutcomeCounts;
  restDays: number;
  restDaysKept: number;
  daysOverMax: number;
  maxMinutesPerDay: number | null;
  avgSessionMin: number | null;
  days: ReviewDay[];
  byTime: ReviewTime[];
  estimates: EstimateAccuracy[];
  suggestion: ReviewSuggestion | null;
  lastDecision: ReviewDecision | null;
}
export interface ReviewAnswer { kind: SuggestionKind; toValue: string; choice: 'ACCEPT' | 'KEEP' }

// ---- What Studyfy has noticed (6.4) ------------------------------------------------------------------------------

/**
 * What the student said (self-reported) next to what their logs show (observed) over the last 28 days. An
 * observed value is null until there is enough logging for it; nothing here changes a setting.
 */
export interface Noticed {
  from: string;
  to: string;
  hasData: boolean;
  statedSessionMin: number | null;
  avgSessionMin: number | null;
  sessions: number;
  statedTime: TimeOfDay | null;
  bestTime: TimeOfDay | null;
  bestTimeDone: number;
  bestTimeLogged: number;
  /** Times of day with enough logs to compare (1 means nothing was compared). */
  timesCompared: number;
  statedWeeklyHours: number | null;
  loggedMinPerWeek: number | null;
  daysCovered: number;
  estimates: EstimateAccuracy[];
}
