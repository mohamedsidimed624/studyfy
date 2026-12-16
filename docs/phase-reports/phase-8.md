# Phase 8 — Deployment & Submission (in progress)

_Started 2026-12-10._ Plan: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) Phase 8. Status:
- 8.2 and 8.3 are done locally.
- The 8.4 script is written; rehearsals belong to the owner.
- The 8.6 text is drafted.
- 8.1 deploy waits for a hosting account; 8.5 recording is the owner's.

## 8.2 README, credits and licences, final AI usage
**README** ([../../README.md](../../README.md)):
- why the app exists and what it does;
- how to try it: the hosted link is added at submission; the demo week;
- how to run it: one command for judges, and the development setup;
- environment variables;
- tests, with the result of the last run;
- how it's built, a docs index, privacy and honesty notes.

**Credits and licences:**
- The list matches the jars actually bundled in the server (`BOOT-INF/lib`) and the frontend's `package.json`.
- Each licence was read from the package's POM. When the POM didn't declare one (slf4j, JAXB, commons-logging), it came from the jar's manifest `Bundle-License` or its `LICENSE` file.
- Test-only libraries and container images are listed separately.

**[AI_USAGE.md](../AI_USAGE.md):**
- how AI output was checked;
- no AI at runtime;
- the optional P2 AI feature was not built.

**Corrections found while checking the README against the repo:**
- Vite 7 needs Node 20.19+ or 22.12+, not "20 or newer".
- The development commands are now run from the repository root in separate terminals. Before, a `cd backend` followed by `cd frontend` would fail in one shell.

### Clean-clone run (acceptance)
| Step | Result |
|---|---|
| `git clone` of commit e9b6f78 into an empty folder | `mvnw` checked out with LF line endings (`.gitattributes`), so the Linux build stage can run it |
| `docker compose --profile full up --build` (the README command, unchanged) | Builds the frontend, then the backend, then the runtime image; database healthy; app started |
| `GET /api/health`, `/`, deep link `/plan` on :8081 | ok, 200 HTML, 200 (single-page routing works in the container) |
| `npm run e2e` against the clone's container | 1/1 |
| `smoke-today.mjs` against the clone's container (demo mode, simulated time) | 20/20 |
| `./mvnw test` from the clone | 1028/1028, 0 skipped (before the reason fix below; 1033/1033 after it, on the working tree) |

The clone's containers, volume and image were removed afterwards.

## 8.3 Judge sandbox
Before this step, a judge had to sign up, answer or skip six onboarding steps, then find "Try it with a demo week" on an empty Today. That button also disappeared for anyone who had added a task during onboarding.

**Changes:**
- **Onboarding, step 1:** when demo mode is on, a **"Just looking around?"** block offers **Explore a demo week**.
  - It stays disabled until the consent box is ticked, because the account still stores data.
  - It saves consent and the time zone, loads the labelled demo week (which completes onboarding), and opens Today.
  - No new API: it reuses `POST /api/demo/seed`.
- **Today, nothing left for today, demo accounts only:** **Go to tomorrow morning** moves the simulated clock to 09:00 the next day.
  - This matters for judges who try the demo in their evening: before, they saw "Nothing planned for the rest of today" and had to find "Next morning" in the demo bar.
  - The label deliberately avoids the words "Next morning", so the existing test locators still match a single button.
- The fake-data notice is unchanged: the demo bar ("Demo account · made-up data") and the "Demo data" chip appear on every screen.

**Verification:**

| Check | Result |
|---|---|
| `smoke-judge.mjs` (new): sign up → consent → Explore a demo week → tomorrow → "It felt too big" → replan preview → accept → "Why here?" → Review → Profile, UI only, timed | 14/14. Sign-up to demo Today took 4.1 s; the whole tour took 9.9 s in the script |
| `smoke-phase3.mjs` (onboarding) | 18/18 |
| `smoke-today.mjs` | 20/20 |
| `npm run e2e` | 1/1 |
| `a11y-audit.mjs` at desktop, tablet and mobile (includes the new consent block and the evening Today with the new button) | 38/38, 31/31, 31/31: 90 scans, 0 violations, 0 notes |
| `reflow-320.mjs` pages and dialogs | 7/7, 3/3 |
| `tsc -b`, `vitest` | OK, 7/7 |

**Test reliability fixes.** The demo clock follows the real one, so late in the evening there are no blocks left today. Two scripts depended on the time of day:
- The audit skipped the log dialog without reporting it (87 scans instead of 90). It now opens the log dialog after "Next morning", and reports a FAIL if it still can't.
- The 320 px reflow check crashed looking for "Why here?". It now starts from the next simulated morning after 15:00, as `smoke-today.mjs` already did.

**Screenshots:** `design/screenshots/phase8/`:
- `judge-consent.png`, `judge-today.png`;
- `judge-morning-preview.png`, `judge-replan.png`, `judge-why-here.png`.

## Defect found while walking the demo (7.1 reserve)
I walked the demo week beat by beat at 1280×720 to write the script. The script records the text and a screenshot for each beat. The walk found one honesty problem in the replan preview:

| Found | Fix |
|---|---|
| After a low-energy check-in, the preview listed "Moved: Chemistry lab report, Fri → Sat" with the reasons **"Placed again because an earlier block didn't happen"** and "felt too big". The block moved because Friday got lighter. Those reasons came from a report made against an older plan (the demo's past week, where that block was only *partly* done) | Changes now show only reasons that are news. Miss, "too big" and "starts small" reasons appear only if the task was reported against the **current** plan (`reportedNow`, from current-plan blocks logged *Partly* or *Didn't happen*) or if the reason is new to its blocks. A block moved off a lighter day leads with **"Moved off Fri 11 Dec, which is planned lighter because you reported low energy."** The main reason is the first non-adaptive one (for example the due date). "Didn't happen" became **"didn't go as planned"**, because the reason also covers *Partly* |

| Adding a new quiz that didn't fit anywhere produced a preview that said "Nothing in the rest of your plan needs to move". `Adaptation.diff` only compared tasks with blocks in either plan, so new work that got no time at all was silently missing from the preview. This broke the "never silently overbook" rule at the moment the student decides | A task left without any time that wasn't already listed as not fitting in the current plan (`unscheduledBefore`, passed by the service) is now listed as **Not planned this week** with its reason ("3 h doesn't fit this week within your limits"), and the trigger reads "Your tasks changed". New `AdaptationTest` case; backend 1034/1034 |

**After the fix**, in the same demo:
- The lighter-day preview explains each move by the lighter day.
- The "too big" preview keeps "didn't go as planned" and "felt too big" on the block that was reported, while blocks that only shifted show their due date.

Tests:
- 5 new `AdaptationTest` cases: carried-over reason not shown; new report shown; report against an older plan not news; reason new to the task shown; move off a lighter day.
- Backend **1033/1033**, then **1034/1034** after the second fix.
- Smoke today 20/20, plan 14/14, review 28/28, judge 14/14, profile 20/20; e2e 1/1.

## Defect found while designing the simulation (7.1 reserve)
Designing the 7.8 harness meant spelling out how the loop treats a task whose real length is longer than its estimate, the planning fallacy the product is built around. That exposed a gap:

| Found | Fix |
|---|---|
| A student logs blocks as *Done* without ticking "This finishes the task", until the time logged reaches the estimate. The scheduler then gave the open task **no more time and listed it nowhere** (`remaining ≤ 0` was skipped). The next morning's update listed it as **"Taken out · no longer needed · Finished or removed"**, with the trigger "You finished a task." Both are untrue, and the work silently left the plan | The scheduler lists such a task as not planned with a new reason, `ESTIMATE_USED_UP` (0 min). It doesn't invent time: the student decides. The preview shows **"No more time planned: its estimate is used up"** with "You've logged the time it was expected to take… Finished? Tick it off in What matters. Not yet? Give it a bigger estimate there." The Plan page has an **Estimate used up** section linking to What matters. A bigger estimate gives it time again. New invariant **I20**: every open task is planned or listed with a reason (300-seed property test). Backend **1037/1037** |

Verified in the browser on a demo account (a block logged with the task's whole estimate, then Next morning): the preview line and the Plan section appear, nothing says "finished", axe finds 0 violations (preview, Plan at 1280 and 360 px), and there is no sideways scroll. Regressions: smoke today 20, plan 14, judge 13 (the evening-only "tomorrow" check doesn't apply after midnight), review 28, profile 20, phase3 18, session 18; e2e 1/1.

A second defect surfaced in the same work: **calibration forgot underestimates** once an estimate was raised. Tasks now keep their first estimate (V8); details in [SIMULATION.md](../SIMULATION.md) and the phase-7 addendum. Backend **1040/1040**.

Reserve used in Phase 8: about 1.9 h.

## 8.4 Demo script
[DEMO_SCRIPT.md](../DEMO_SCRIPT.md) is written from a walk of the exact recording sequence on the real app. It has:
- set-up steps for a fresh demo account at a simulated morning, including what to do when "tomorrow" is the Sunday rest day;
- 8 beats with screen, clicks and narration (288 words, about 1:55 of speech, target 2:50);
- a cut order if a take runs long;
- what must be visible in each take;
- a rehearsal log and a claims check against PROJECT_BRIEF §6.

The narration avoids weekday names and hour counts, because the demo week is built from the recording day. Storyboard frames: `design/screenshots/phase8/storyboard/`.

Still to do (owner): two rehearsals and the recording (8.5).

## 8.6 Devpost text (draft)
[SUBMISSION.md](../SUBMISSION.md):
- every section of the entry;
- judge instructions;
- an evidence and honesty section and the AI disclosure;
- a pre-submit checklist.

Placeholders (`[[...]]`) mark what only the owner can supply: links, the real pilot n and quotes, and "What we learned" in the owner's own words. The wording follows the app ("work that didn't happen") and PROJECT_BRIEF §6.

## Remaining
- **8.1 deploy (owner: hosting account):** then smoke-test the hosted URL from a clean browser, and put the link in the README and SUBMISSION.md.
- **8.4 demo script:** walk the demo week on screen, time each beat against 2:50, and plan 2 rehearsals.
- **8.5 video:** recorded by the owner, with captions.
- **8.6:** fill the placeholders, then submit at least 6 h before the hard deadline.
