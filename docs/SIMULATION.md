# Synthetic loop simulation (task 7.8, P2)

> **Synthetic. Made-up students following an assumed behaviour model. Not data about real students, and not evidence that Studyfy helps anyone.** It checks that the engine's rules keep holding over weeks of use. The descriptive numbers depend on the assumptions below.

## What it does
`backend/src/test/java/com/studyfy/engine/SyntheticLoopSimulationTest.java` runs 200 made-up students for 21 days each. Every morning it rebuilds the planner input the way the app does (`PlanInputs`): all logs, plus the previous plan's unlogged blocks treated as neutral, then `Adaptation.adjust`, a check-in, and `Scheduler.plan` from 07:00. It compares the new plan with yesterday's using `Adaptation.diff`, as `AdaptService` does. The student accepts every update and works only that day's blocks. Every plan and every update is checked against the rules. The run is deterministic (fixed seed): the test runs it twice and compares the results.

Run it with:
`cd backend && ./mvnw test -Dtest=SyntheticLoopSimulationTest`

It is part of the normal backend suite and writes `backend/target/synthetic-simulation.md`.

## Rules checked (last run 2026-12-10: seed 20261218, 4,200 morning plans, about 72,800 work blocks)
| Check | Violations |
|---|---|
| Planned time over the day's capacity or the daily maximum (I1) | 0 |
| Blocks on a rest day or after the cut-off (I2) | 0 |
| Blocks without a reason (I5) | 0 |
| Changes in an update without a reason (I5) | 0 |
| Open tasks neither planned nor listed (I20) | 0 |
| Open tasks an update called finished | 0 |
| On the morning after a reported miss, today's plan over today's capacity (no cram) | 0 (96 % of capacity on average, against 94 % on other mornings) |

The control run, described below, also has 0 violations.

## Assumed model (made up, not measured)
- **Each work block:** done 65 %; partly done 12 % (30–80 % of it); didn't happen 13 %; not logged 10 %.
- **Miss reasons** are random. On a low-energy day, half of them are "low energy".
- **Check-ins and new work:** a low-energy check-in on 15 % of days; a new task on 15 % of days.
- **True task length:** estimate × a per-student, per-type ratio between 0.9 and 2.0 × ±15 % noise. Most simulated students underestimate, as people tend to (Buehler et al. 1994; RESEARCH row 13). A task is ticked off when the time logged reaches its true length.
- **Estimate used up:** the simulated student gives the task 50 % of its original estimate more.
- **Limits:** 6–25 h a week; at most 1.5–5 h a day; 25–90 min sessions; Sunday off for 70 %; a cut-off between 20:00 and 22:00 for half.
- **Tasks:** 4–8 at the start, each 30 min–8 h, due in 2–20 days.

## Descriptive results (only meaningful under the model)
- **Timeliness.** Of the tasks due within the three weeks, 2 % were finished by the due date, 19 % after it, and 79 % were still open.
- **Control run.** In a control run with the same seed where every task takes exactly its estimate, the figures were 19 % by the due date, 27 % after it and 54 % still open.
  - This model gives students more work than they log time for: they logged about 69 % of the minutes planned.
  - Work due after the 7-day window is paced evenly towards its due date, so a slip makes it late.
  - Underestimation then accounts for most of the gap between 19 % and 2 %.
  - **This suggests a design option, not a finding:** plan a margin before due dates, or ask for a re-estimate halfway through a task rather than when its time is used up. Neither is built.
- **Estimate used up.** It was listed 603 times. Each time, the open task stayed visible, and the student, not Studyfy, decided whether it needed more time.
- **Calibration.** For (student, task type) pairs with at least 3 finished tasks, the engine's ratio ended closer to the hidden true ratio than no calibration did in 4 of 6 pairs. The sample is tiny because few tasks finish within three weeks under this model.

## What building it found (both fixed, 7.1 reserve)
1. **An open task whose estimate was used up vanished.** If the logged time reached its estimate but the task wasn't marked finished, the scheduler gave it no time and listed it nowhere. The next update then called it "finished". It is now listed as *Estimate used up* (I20). See [phase-8 report](phase-reports/phase-8.md).
2. **Calibration forgot underestimates.** Calibration (and the weekly review's estimate accuracy) compared logged time with the task's *current* estimate. Once a student raised an estimate after running over, which the fix above invites, the history said the estimate had been right. In the first run of the harness, calibration ended closer to the truth in **0 of 7** pairs.
   - Tasks now keep their **first estimate**: the estimate before any time was logged (V8, `task.first_estimate_min`). Changing it before starting still counts as the forecast.
   - Calibration and the review compare logged time with that first estimate.
   - A task re-estimated after starting is planned at its new estimate as given, so the ratio is not applied twice.

## Limits
- The model is a guess. It doesn't capture real procrastination, deadlines that move, or students working outside their plan.
- The results would change with different assumptions, so they say nothing about real students.
- Evidence about real use can only come from the pilot (7.7) and a properly designed study (see [SUBMISSION.md](SUBMISSION.md), What's next).
