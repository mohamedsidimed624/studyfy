# Studyfy — Product Specification

Status: living document. Priorities: **P0** must ship · **P1** only after P0 is working and tested · **P2** optional, default off.

## 1. Modules
| # | Module | Responsibility | Pri | Phase |
|---|---|---|---|---|
| — | Auth | Register / login, JWT | P0 | 2 |
| 1 | Student Assessment | Short, progressive, skippable questionnaire (context, goals, motivation, time, preferences, obstacles, rest preferences) + consent | P0 | 3 |
| 2 | Student Profile | Evolving profile separating **self-reported**, **observed**, **system-estimated** facts | P0 | 3, 6 |
| 3 | Goal Management | "What matters this term": term/month/week goals with importance, linked to tasks | P0 | 3 |
| 4 | Task Management | Tasks with deadline, importance, estimate, type, status, first step, optional if-then cue, split into steps | P0 | 3 |
| 5 | Planning Engine | Deterministic schedule from capacity, priority, deadlines, constraints, calibrated estimates | P0 | 4 |
| 6 | Feasibility Analysis | Detect overcommitment **before** scheduling; explain; offer alternatives | P0 | 4 |
| 7 | Daily Check-in | Available time, self-reported energy and focus | P0 | 5 |
| 8 | Execution Tracking | Planned vs actual, completion, optional miss reason; **Today screen** | P0 | 5 |
| 9 | Adaptive Engine | Recalculate on change/miss; old-vs-new diff; the student decides | P0 | 5 |
| 10 | Weekly Review | Planned vs actual, estimate accuracy, rest honoured, one suggestion | P1 | 6 |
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

## 8. Non-goals
Mood/stress/wellbeing scoring · burnout or mental-health prediction · breathing/meditation content · chat companion · social features, leaderboards, streaks · calendar/LMS integrations · any claim of clinical benefit · learning-style personalisation.

## 9. Privacy
Pseudonymous accounts; minimal data; consent screen at signup; visible "what we store" list; export and delete (P0); demo uses clearly labelled fake data; no third-party analytics; no personal data in logs; any optional LLM feature (P2) is off by default and never receives PII.
