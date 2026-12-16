# Phase 3 Completion Report — Student Understanding & Goals

**Objective:** capture who the student is and what they must do.

## Features implemented
- **Onboarding wizard:** six short, skippable steps (consent → about you → what matters → time and rest → how studying usually goes → coming up), then a summary of the limits Studyfy will respect. Consent is required before anything is stored. Fake-data notice. Time zone detected from the browser.
- **What matters:** goals grouped by horizon (this term / month / week) with importance. Tasks have type, due date, estimate, importance, goal, optional first step (with a type-specific suggestion) and optional if-then cue. **Split into 2–6 steps** with the total estimate preserved exactly. Marking done is optimistic, with rollback on error.
- **Profile:** "What you told Studyfy" (self-reported, editable) and "What Studyfy has noticed" (observed, an honest empty state until sessions exist). The editor blocks a day being both a study day and a rest day.
- **Your data:** JSON export download and account deletion with typed confirmation, then a sign-in notice.
- Days are stored in week order whatever order they are entered in (found by the browser test).

## Files
Backend: `profile/`, `goal/`, `task/`, `account/`, `V2__profile_goal_task.sql`. Frontend: `pages/OnboardingPage.tsx`, `pages/MattersPage.tsx`, `pages/ProfilePage.tsx`, `features/TaskForm.tsx`, `features/SplitDialog.tsx`, `features/ProfileEditor.tsx`, `lib/options.ts`, `lib/queries.ts`, `scripts/smoke-phase3.mjs`.

## Database changes
V2 `student_profile`, `goal`, `task` (with `parent_task_id`).

## APIs
`GET/PATCH /api/profile`, goals CRUD, tasks CRUD, `POST /api/tasks/{id}/split`, `GET /api/account/export`, `DELETE /api/account`.

## Tests and results
| Test | Result |
|---|---|
| `ProfileIntegrationTest` (4, incl. week-order days) | Pass |
| `GoalTaskIntegrationTest` (5) | Pass |
| `SplitDistributionTest` (201: estimate preserved for random splits) | Pass |
| `OwnershipAndAccountIntegrationTest` (2: user A cannot read/modify B; delete removes every row) | Pass |
| Browser journey `smoke-phase3.mjs`: register → onboarding → goals → task (+validation) → split → step done → profile edit (+conflict guard) → export → delete → cannot sign in | **18/18**, against both the dev servers and the production container |
| `format.test.ts` (Vitest) | 7/7 |

## Visual evidence
`design/screenshots/phase3/`: onboarding consent, time and rest, summary, What matters (desktop + mobile), split dialog, profile before/after edit.

## Acceptance criteria
| Criterion | Status |
|---|---|
| Onboarding ≤ 12 items, skippable, consent, fake-data notice | ✅ (≈ 12 inputs over 6 steps; Skip on every step after consent) |
| Completes in ≤ 3 min | ⚠️ Scripted run takes seconds; **human timing happens in the pilot (7.7)** |
| Goals: horizon + importance saved | ✅ |
| Tasks with split keeping total estimate | ✅ |
| User A cannot read/modify B's data | ✅ |
| Profile shows source tags | ✅ |
| Delete removes all rows | ✅ (row counts checked) |

## Known issues
- The observed profile layer is an empty state until session logging (Phase 5) and observed stats (6.2, P1) exist. This is labelled, not faked.
- The milestone M2 target (Dec 12 12:00 UTC) was met early, on Dec 10.

## Git commits
`09ea4c3` (backend), `819bbc6` (UI).

**Ready for next phase: yes.**
