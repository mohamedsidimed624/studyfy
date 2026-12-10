# How the Studyfy planner works — explain-back #1 (task 4.10)

This is a walkthrough to read before **you** restate the planner in your own words; the checkpoint is passed when you can explain steps 1–6 and the "why" behind each guarantee without notes. Everything below is in `backend/src/main/java/com/studyfy/engine/` — plain Java with no Spring, no database and no clock: the same input always gives the same plan.

## The input (`PlanModel.PlanRequest`)
Built by `plan/PlanInputs.java` from what the student stored:
- **start** = today *in the student's time zone*; **notBefore** = the current time there, so nothing is planned in the past.
- **limits** = profile answers: study days, rest days, weekly hours (default 10 h), most minutes per day (default 4 h), session length (default 50 min), preferred time of day, "no study after" time, and two obstacles that change behaviour (tasks feel too big; taking on too much).
- **tasks** = every open task or open step. A step carries its parent's title. A task linked to a goal counts as at least as important as that goal.
- **history / day states / reliability** = estimate history, check-ins and observed reliability. These are empty or neutral until Phase 5 adds check-ins and session logs.

## Step 1 — Calibrate estimates (`Calibration`)
Students underestimate their own task time (Buehler et al. 1994, RESEARCH.md row 13). For each task type, the ratio "actual ÷ estimated" from past sessions is shrunk towards 1 when there are few samples: `(n · r + 3) / (n + 3)`, clamped to 0.8–2.0. With no history the ratio is exactly 1, so estimates are used as given. The plan says so ("Estimates are used as you gave them…").
- "Estimated" means the task's **first estimate**: the one it had before any time was logged (`task.first_estimate_min`, V8). Raising an estimate after running over doesn't erase the underestimate from the history.
- A task whose estimate was changed after work started is planned at the new estimate **as given** (`EngineTask.reestimated`). The student's new number already reflects what they learned, so the ratio isn't applied on top.
- When the logged time reaches a task's calibrated estimate and it isn't marked finished, it gets no more time. It is listed as *Estimate used up* (`ESTIMATE_USED_UP`), never dropped (I20).

## Step 2 — Capacity per day (`CapacityModel`)
For each of the 7 days:
- **Rest days get 0 and are never touched.** Days that are not study days get 0 too.
- Otherwise capacity is weekly minutes ÷ number of study days. A check-in's "time I have today" replaces it.
- **Low energy multiplies it by 0.7.** Energy can only lower capacity, never raise it.
- It is then capped by **the daily maximum** and by 75 % of the usable window: from 07:00 (or *now*, on the first day) until the "no study after" time (default 22:00). Minutes already done today are subtracted.

So the daily maximum and the protected evening are not preferences the scheduler may trade away. They are the size of the box it fills.

## Step 3 — Priority (`Priority`)
Each task's work this week is ordered by **critical ratio × importance**: remaining minutes ÷ capacity left before its due date, times a weight of 0.6 + 0.2 × importance (1–5). Earliest deadline first breaks ties. Work due beyond the week gets a *steady share* (pro-rata to the days left), and work with no due date is paced as if due in 14 days. That way one week never tries to swallow a whole month.

## Step 4 — Feasibility before scheduling (`FeasibilityAnalyzer`)
For every deadline, compare required minutes (everything due by then) with available capacity up to then:
- ≤ 85 % → **on track**;
- above that → **tight** (75 % if the student says they tend to take on too much);
- above 100 % → **overcommitted**.

When it isn't on track, the student gets **options**, each saying how much time it frees:
- move lower-priority work past the crunch (only work that matters *less* than the most important task there, never the top task itself);
- aim for a lighter version of the biggest piece;
- use a day that isn't a study day (never a rest day);
- ask for an extension.

The planner then schedules what fits and lists the rest as **"Not planned this week"**. It never overbooks a day to make the numbers work.

## Step 5 — Place the blocks (`Scheduler`)
In priority order, each task's minutes are cut into **even pieces no longer than the preferred session**: 60 min becomes 30 + 30, not 50 + 10. Pieces never go below 15 minutes when that can be avoided, and are capped at 45 minutes if tasks feel too big. Each piece goes to the **least-loaded day** before its due date. The due day itself gets a small penalty, so work lands with margin instead of at the last minute. Within a day, blocks start in the preferred window when possible and move earlier to keep the evening free. A **10-minute break** follows a block of 45 minutes or more, otherwise 5. Exam preparation gets a **15-minute spaced review** two days after its first block, only if there is spare capacity (Dunlosky et al. 2013, row 11).

## Step 6 — Explain every decision (`Explainer`)
Every block carries **reason codes** with parameters, and `Explainer` turns them into plain sentences shown under "Why here?", for example:
- "Due Thu 17 Dec — this leaves 3 days of margin."
- "Placed earlier so your time after 21:00 stays free."
- "A short review a couple of days later…"

Tests check that every block has at least one reason, and that no explanation contains guilt or clinical words.

## What makes it trustworthy (and how it is tested)
| Guarantee | Test |
|---|---|
| Nothing on rest days, nothing after the evening limit, nothing in the past, no day above its capacity or the daily maximum | `SchedulerPropertyTest` (300 random weeks), `PlanIntegrationTest` |
| Overcommitment gives a verdict and options, never an overbooked day | `SchedulerScenarioTest`, `PlanIntegrationTest` |
| Same input → same plan; same stored inputs → same plan version | determinism property; idempotency test |
| Calibration stays near 1 with little history and is bounded | `CalibrationTest` |
| Every block explained | property test + integration test |

## The API around it (`plan/`)
- `POST /api/plan/generate` runs the engine and stores the result as a **plan version**, together with a fingerprint of its inputs.
- If nothing relevant changed (tasks, limits, date), the same version is returned.
- `GET /api/plan` returns the latest version and a **stale** flag. The UI then offers "See the update": a replan **preview** the student accepts or rejects (see [ADAPTATION_WALKTHROUGH.md](ADAPTATION_WALKTHROUGH.md)). Nothing moves until they accept.
