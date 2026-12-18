# Studyfy — Product Specification

Status: living document. Priorities: **P0** must ship · **P1** only after P0 is working and tested · **P2** optional, default off.

**Positioning (approved 2026-12-11, [PRODUCT_DECISION](product/PRODUCT_DECISION.md)):**
> Studyfy is a study planner that asks why a plan slipped and fixes the right thing, inside limits it never breaks and only with your OK.

- Reason-aware replanning (§4, "Reason → adaptation") is the headline. The wellbeing rules (§3) are the guarantees around it.
- Two approved additions make the headline visible: C1 and C2 (§10).

## 1. Modules
| # | Module | Responsibility | Pri | Phase |
|---|---|---|---|---|
| — | Auth | Register / login, JWT | P0 | 2 |
| 1 | Student Assessment | Short, progressive, skippable questionnaire (context, goals, motivation, time, preferences, obstacles, rest preferences) + consent | P0 | 3 |
| 2 | Student Profile | Evolving profile separating **self-reported**, **observed**, **system-estimated** facts | P0 | 3, 6 |
| 3 | Goal Management | "What matters this term": term/month/week goals with importance, linked to tasks. **C2 (approved 2026-12-11, not built):** the goal is shown on Today steps and Plan blocks (§10.2) | P0 (C2: P1) | 3 (C2: 9) |
| 4 | Task Management | Tasks with deadline, importance, estimate, type, status, first step, optional if-then cue, split into steps | P0 | 3 |
| 5 | Planning Engine | Deterministic schedule from capacity, priority, deadlines, constraints, calibrated estimates | P0 | 4 |
| 6 | Feasibility Analysis | Detect overcommitment **before** scheduling; explain; offer alternatives | P0 | 4 |
| 7 | Daily Check-in | Available time, self-reported energy and focus | P0 | 5 |
| 8 | Execution Tracking | Planned vs actual, completion, optional miss reason; **Today screen** | P0 | 5 |
| 9 | Adaptive Engine | Recalculate on change/miss; old-vs-new diff; the student decides | P0 | 5 |
| 10 | Weekly Review | Planned vs actual, estimate accuracy, rest honoured, one suggestion. **C1 (approved 2026-12-11, not built):** "Why plans slipped this week", the reasons and what Studyfy changed (§10.1) | P1 | 6 (C1: 9) |
| — | Basic analytics | Two charts | P1 | 6 |
| — | Study session + break prompt | Timer with user-set break prompt; feeds the session log | P1 — shipped (6.6) | 6 |
| — | Optional AI recommendations | Gated; deterministic fallback; no PII | P2 | — |

## 2. User journey
1. **Discover & consent** — sign up; see what is stored/inferred/deletable; fake-data notice.
2. **Understand** — <= 12-item skippable onboarding; profile preview (limits, rhythm, obstacles).
3. **Define** — "What matters this term" with importance.
4. **Add work** — tasks (deadline, estimate, type, optional first step / if-then).
5. **Feasibility** — *on track / tight / overcommitted*, with options if not feasible.
6. **Plan** — week/day view, load-vs-capacity meter, protected time, "Why here?".
7. **Daily check-in** — time today, energy, focus (3 taps); capacity adjusts; lighter-day proposal if low.
8. **Today** — capped small steps, 10-minute first step, breaks, "enough for today".
9. **Execute & log** — done / actual minutes / optional reason (or "not logged").
10. **Adapt** — replan preview: moved / split / deferred with reasons → accept or reject.
11. **Reflect (P1)** — weekly review.
12. **Evolve** — observed profile layer updates; repeat.

Edge journeys: overcommitment after a new deadline · low-energy day · returning after days away (neutral copy, reset replan) · deleting data.

## 3. Wellbeing rules (acceptance criteria — each has tests)
| Rule | Enforced / tested in |
|---|---|
| Daily planned load never exceeds the student's max hours/day or declared capacity | 4.3, 4.6 property tests |
| Protected rest days/evenings are never scheduled; minimum gap/break between blocks | 4.3, 4.6 |
| Overcommitment yields a **verdict with options**, never a silently overbooked plan | 4.5 |
| **No-cram replanning:** missed work never stacks past the daily cap; overflow is shown as *deferred* with a reason and options | 5.3 |
| Low-energy check-in offers a lighter day as a *proposal* the student accepts | 5.3, 5.5 |
| Returning after a gap: past blocks become "not logged" (not "missed"), neutral copy, reset replan | 5.3, 6.1 |
| No streaks, leaderboards, guilt copy or diagnostic language | 6.1 copy audit |
| "Rest honoured" and "cap breaches" are visible behavioural metrics, not health measures | 6.2–6.3 (P1) |

## 4. Planning engine (pure Java, no Spring imports, deterministic)
1. **Calibrate:** `est' = est x ratio(type)`; ratio shrunk toward 1 with `(n*r + k) / (n + k)`, `k = 3`, clamped to [0.8, 2.0]. The ratio compares logged time with each finished task's **first** estimate (before any work was logged). A task re-estimated after starting is planned at its new estimate as given.
2. **Priority:** critical ratio (remaining work / time to due) x goal importance.
3. **Capacity per day:** declared hours x energy factor x observed reliability (bounded) − protected rest, **hard-capped by max hours/day**.
4. **Slotting:** sessions <= preferred length, preferred windows, breaks between blocks, spaced "review" tasks.
5. **Feasibility:** required vs capacity before each deadline → *on track / tight / overcommitted* + options; never silently overbook.
6. **Explain:** every block/move/split/defer stores reason codes → "Why here?".

### Reason → adaptation
| Student reason | Response |
|---|---|
| Too big | Split into steps + 10-minute first step; estimate preserved |
| Low energy | Lighter day: shrink/defer (proposal) |
| Unexpected event | Reschedule + add buffer |
| Avoided it | 10-minute starter + optional if-then cue |
| Ran out of time | Recalibrate that task type's ratio |
| Not logged | Neutral reset (no "missed" language) |
Reasons are self-reported; no emotional-state inference.

### First-step templates (deterministic)
Reading → skim headings (10 min) · Writing → 5-bullet outline · Problem set → attempt problem 1 · Exam prep → 5 practice questions from memory (retrieval practice).

### Profile → effect
Hours/commitments/days off/max hours → capacity caps · session length/time of day → block size and windows · obstacle "too big" → blocks <= 45 min + split prompts · "start late" → first step + if-then · "overcommit" → stricter "tight" threshold · importance → priority weight · check-in energy → today's capacity.

## 5. Today screen (P0) — acceptance
- Capped, prioritised list (<= N items that fit today's capacity; default N = 5).
- Large task → **Split into steps** (reuses task split; total estimate preserved).
- **Suggested 10-minute first step** for hard tasks (deterministic templates above).
- Scheduled breaks shown between blocks (no timers or notifications in P0).
- Respects capacity and **protected rest** — nothing extra appears inside protected time.
- **"You've done enough for today"** when completed minutes >= 90% of today's planned minutes (extras stay collapsed and opt-in).
- Copy contains no psychological or clinical framing.

### Study session (P1, task 6.6) — as built
- **Start** (or **Resume**) on every step of Today that isn't logged yet opens `/session/:blockId`.
- The student chooses the focus length (the planned length, 25, 45 or 50 min) and the break (5, 10 or 15 min, or the break the plan has after this block). The hint says there's no single right length; nothing is enforced.
- Focus counts down with **Pause / Resume** and **Stop here and take the break**. When focus time is up, the screen switches to the break prompt ("Time for a 5 min break", "Step away from the screen if you can"), announced politely to screen readers, with the time left in the tab title.
- **Log this block** opens the usual log with the focus minutes pre-filled; saving returns to Today. Logging is never automatic.
- The running session is kept in the tab's `sessionStorage` so leaving and coming back resumes it; it is never sent to the server, and it is cleared once the block is logged.
- Not built: browser notifications, sounds, streaks or session counts.

## 6. Assessment (≈12 items, ≈3 min, skippable, **unvalidated**, no scores shown)
- **A Context:** 1. study level · 2. fixed weekly commitments (classes, work) · 3. upcoming deadlines (become tasks).
- **B Goals:** 4. main goal this term · 5. importance 1–5 and why.
- **C Time & rhythm:** 6. hours/week available and which days · 7. best time of day and preferred session length · 8. rest rules: days off, max hours/day, protected evenings.
- **D Habits & obstacles:** 9. "I usually study when planned" 1–5 · 10. top-2 obstacles (too big / start late / overcommit / distractions / low energy) · 11. typical energy/focus.
- **E Transparency:** 12. consent + fake-data/privacy acknowledgement.

## 7. Profile layers
Each field is tagged `SELF_REPORTED | OBSERVED | SYSTEM_ESTIMATED`. Observed layer (computed): completion by time of day, estimate ratio per task type, actual session length, rest honoured, miss-reason mix. Stated-vs-observed insights are **proposed, never auto-applied**.

The miss-reason mix was not shown anywhere as of 2026-12-11. C1 (§10.1) shows it in the weekly review, as counts of the student's own reasons.

## 8. Non-goals
Mood/stress/wellbeing scoring · burnout or mental-health prediction · breathing/meditation content · chat companion · social features, leaderboards, streaks · calendar/LMS integrations · any claim of clinical benefit · learning-style personalisation.

## 9. Privacy
Pseudonymous accounts; minimal data; consent screen at signup; visible "what we store" list; export and delete (P0); demo uses clearly labelled fake data; no third-party analytics; no personal data in logs; any optional LLM feature (P2) is off by default and never receives PII.

## 10. Approved additions (2026-12-11): acceptance criteria
Approved by the owner on 2026-12-11 ([PRODUCT_DECISION](product/PRODUCT_DECISION.md) PD-2, PD-3). **Not built yet.** The build instructions are in [ENGINEERING_HANDOFF_NEXT_PHASE](handoffs/ENGINEERING_HANDOFF_NEXT_PHASE.md).

- **Target:** green by Dec 14, end of day.
- **If late:** C1 falls back to counts only (marked *Fallback* below); C2 is dropped.
- **Recording a criterion as met:** write the test or smoke check that proves it next to it.
- **Visual style:** the approved Margin redesign ([DESIGN_IMPLEMENTATION_HANDOFF](handoffs/DESIGN_IMPLEMENTATION_HANDOFF.md)). These criteria are about behaviour and wording, and hold in either style.

### 10.1 C1: "Why plans slipped this week" (Weekly Review)
| # | Criterion | Fallback |
|---|---|---|
| C1-1 | The review page shows a section headed **"Why plans slipped this week"** whenever the review has data, after "This week in numbers" and before the suggestion. With no data, the existing "Nothing to review yet" state is unchanged and this section is absent | Yes |
| C1-2 | It covers **the same 7 complete days** as the rest of the review. Never today, never older days | Yes |
| C1-3 | **What slipped:** one row per reason with at least one *partly done* or *didn't happen* log in the window. Each row uses the log dialog's own label ("It felt too big", "Hard to get started", "Low energy", "Something came up", "Ran out of time") and the count in words ("3 blocks", "1 block"). *Done* logs never count | Yes |
| C1-4 | Partly done or didn't-happen logs without a reason are counted in one neutral row, **"No reason given"** | Yes |
| C1-5 | **Not-logged** blocks are shown apart from the reasons, in the existing neutral wording ("counted as unknown"). They are never treated as a reason or as slipped | Yes |
| C1-6 | **Consistency:** reason counts + "No reason given" = partly done + didn't happen in the page's own counts, and the not-logged count equals the page's. Tested on random inputs | Yes |
| C1-7 | **What Studyfy changed:** each update the student decided in the window is shown as a fix in words ("Shorter blocks, up to 25 min", "A 10-minute first step", "A lighter day", "Work placed again later"), with "you used this update" or "you kept your plan". An update counts once per fix, however many blocks it changed. With no decided updates: one neutral line | No (dropped in fallback) |
| C1-8 | When "Ran out of time" or "Something came up" appears and estimate data exists, one line points to the existing "How long your tasks took" section. No new calculation | No |
| C1-9 | If nothing slipped: one neutral sentence ("No block was logged as didn't happen or partly done in these 7 days."), with no celebration and no score | Yes |
| C1-10 | **Copy:** no percentages, rates, scores, rankings, "missed", "failed", "behind", "streak", outcome claims or inferred feelings. It passes the COPY_AUDIT word scan; the strings are recorded in COPY_AUDIT | Yes |
| C1-11 | **Accessibility:** a section with a heading; counts are text, not colour or shape alone; axe shows 0 violations at 1280, 768 and 360 px; reflow at 320 px passes | Yes |
| C1-12 | **Read-only:** opening the review never changes the plan, profile, logs or decisions | Yes |
| C1-13 | **Demo:** the labelled demo week shows at least 2 different reasons in the section, and every number the existing review smoke checks is unchanged | Yes |
| C1-14 | **API:** `GET /api/review/week` gains one field, `slipped` (`null` without data). No existing field changes. Another student's data never appears | Yes |

### 10.2 C2: the goal behind each step (Today and Plan)
| # | Criterion |
|---|---|
| C2-1 | Each **Today** work step whose task is linked to a goal shows **"For: ‹goal title›"** under the task title. A split step shows its parent task's goal |
| C2-2 | In **Plan**, each work block in the **day view** shows the same line, and the **"Why here?"** dialog shows "For your goal: ‹goal title›" above the reasons. The narrow week grid doesn't show it |
| C2-3 | No line for tasks without a goal, tasks whose goal is archived, or breaks |
| C2-4 | The title shown is the goal's **current** title, in the student's own words. No importance number is shown, because DD-08 is not decided |
| C2-5 | **Existing accessible names are unchanged:** `Log ‹title›`, `Start a session: ‹title›`, `Why now?`, `Split into steps`, the week-grid button `‹title›. Why here?`, and the dialog name `Why here?`. The e2e journey and every smoke pass without locator changes |
| C2-6 | Long goal titles wrap to at most 2 lines, then clamp. The full text stays available to screen readers. Reflow at 320 px passes, and axe shows 0 violations at 1280, 768 and 360 px |
| C2-7 | **No API change:** the goal comes from the task and goal data the app already loads (a frontend join). Another student's goal can never appear, because both lists are the student's own. If either list fails to load, no goal line is shown and the page works as before |

### 10.3 Non-regression (applies to both)
| # | Criterion |
|---|---|
| NR-1 | Every existing feature works as before: onboarding, What matters, plan and feasibility, "Why here?", check-in, Today, log, replan preview with accept/keep, review suggestion, noticed, study session, demo and judge path, export, delete |
| NR-2 | All existing tests are kept and green: backend (last full run 1040), frontend unit (17), e2e journey (1/1), browser smokes, axe (0 violations), reflow at 320 px, contrast. New tests are added, not substituted |
| NR-3 | No engine behaviour change; no edit to migrations V1–V8; no new migration without the owner's OK |
| NR-4 | The only API change is C1's additive `slipped` field on `GET /api/review/week` |
| NR-5 | The wellbeing rules in §3 and the non-goals in §8 are unchanged |
| NR-6 | The demo seed changes by one value only: a reason on one seeded *partly done* log. Demo data stays labelled as made up |
| NR-7 | Docs are updated in the same commits: API_SPEC, TEST_PLAN (I21, I22), COPY_AUDIT, PROGRESS, the board |
