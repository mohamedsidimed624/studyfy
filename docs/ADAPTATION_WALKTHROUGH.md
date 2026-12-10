# How Studyfy adapts a plan — explain-back #2 (task 5.9)

This walkthrough covers the loop **check-in → Today → log → replan preview → accept or reject**. It is written so the builder can explain it in their own words. Every rule below is in the code and covered by a named test.

## 1. What the student tells Studyfy
| Input | Where | Stored as |
|---|---|---|
| **Check-in** (3 taps): time for study today, energy (low/OK/good), focus (scattered/OK/sharp). Each is optional. | Today screen → `PUT /api/checkins/{day}`; the day must be yesterday to 6 days ahead. | `check_in` (one row per day) |
| **Session log** per planned block: *Done* (minutes default to the planned length), *Partly* (minutes required), or *Didn't happen*. Optional reason for *Partly* or *Didn't happen*: too big · low energy · something came up · hard to get started · ran out of time. Optionally "this finishes the whole task". | Today screen → `POST /api/sessions`; `DELETE /api/sessions/{blockId}` clears it. | `session_log` (one per block; logging again replaces it) |
| **Nothing** — a block whose time passed without a log. | Derived, never stored | Neutral **not logged**: nothing is assumed about it |

All of these are **self-reports**. Studyfy never infers mood, stress or motivation, and energy/focus are not measurements.

## 2. Turning logs into planner input (`PlanInputs.build`)
1. **Progress:** minutes logged against a task reduce what is left to plan (`doneMin`).
2. **Calibration:** finished tasks with logged minutes become history, so "readings take you about 1.2× your estimate" (shrunk towards 1 when there is little data, clamped to 0.8–2.0).
3. **Today's capacity:** today's check-in (time, energy) and the minutes already done today shape today's capacity.
4. **Reason → action rules** (`Adaptation.adjust`, pure Java). Only the **latest** report for a task counts:

| What the student said | What the next plan does | Reason shown |
|---|---|---|
| It felt **too big** | Blocks for that task stay ≤ 25 min from then on, and Today offers "Split into steps" | "Shorter blocks: you said this felt too big." |
| **Hard to get started** | The task starts with a **10-minute first step** on the earliest day with room | "A 10-minute first step to make starting easier." |
| **Low energy** (in a log or a check-in) | Today becomes a **lighter day** (lower capacity), so less is planned | "A lighter day: you said your energy is low." |
| Something came up / ran out of time | The work is placed again; actual minutes feed calibration | "Placed again because an earlier block didn't go as planned." |
| Any *Partly* or *Didn't happen* | Its remaining work is **placed again**, marked "rescheduled" | as above |
| **Not logged** | Nothing assumed; the work simply returns to the plan | "Back in the plan — the earlier block wasn't logged." |

5. **The replan is an ordinary planner run.** Every guarantee from explain-back #1 still holds: the daily maximum, rest days, the protected evening, and nothing in the past. This is the **no-cram rule**: work that no longer fits is listed as *not planned this week* with a reason, never squeezed in. `AdaptationTest` checks this on 200 random weeks.

## 3. When is a plan "out of date"?
Every plan stores a **fingerprint** of what shaped it: tasks (including the adapted flags above), limits, the start date, check-ins and calibration history.
- **Changes the fingerprint:** a new day, a new or edited task, a check-in, a reported miss.
- **Does not change it:** progress alone ("done" logs without finishing a task) or the time of day. Logging work as done never nags the student to replan.
- **The student already said no:** if they rejected a replan for exactly these inputs, the plan is not called out of date again until something else changes.

## 4. Preview → decide (`AdaptService`, `/api/adapt`)
1. **`POST /api/adapt/preview`** runs the planner on the current inputs and stores the result as a **PROPOSED** plan run next to the active one.
   - The active plan is not touched.
   - At most one proposal exists per student; a new preview replaces the old one.
2. `Adaptation.diff` compares the **remaining** part of the active plan (blocks not yet ended and not logged) with the proposal, task by task. Each change gets a kind and reasons:
   - *Lighter day* — a low-energy day now has fewer minutes planned.
   - *Moved* — same work, different time.
   - *Same time, new length* — a block keeps its start but gets longer or shorter (for example 40 → 35 min).
   - *More time planned* — the existing blocks stay; more time is added after them (for example when unlogged work returns).
   - *Shorter blocks* — after "too big".
   - *Starts small* — a 10-minute first step was added.
   - *Added* — new work, or not-logged work returning.
   - *Not planned this week* — doesn't fit within the limits, with the planner's reason. This includes **new work that gets no time at all**: the service passes the tasks the current plan already listed as not fitting, and any other task left without time is listed, with the "Your tasks changed" trigger.
   - *Not planned this week — its estimate is used up* — the task is still open, but the time logged has reached its (calibrated) estimate, so the planner gives it no more time rather than invent work. It says so and asks the student to tick it off or give it a bigger estimate in What matters. Before this fix such a task vanished from the plan and the preview called it "finished".
   - *Taken out* — the task was finished.

   **Which reasons a change shows.** A change shows why it differs from the current plan, not the task's whole history:
   - "Didn't go as planned", "felt too big" and "starts small" appear only if the task has a block reported against the current plan, or if the reason is new to the task's blocks. Otherwise they were carried over from an older report and explain nothing new. The service passes `reportedNow` (current-plan blocks logged *Partly* or *Didn't happen*) for this.
   - A block moved off a day that a low-energy check-in made lighter leads with "Moved off Fri 11 Dec, which is planned lighter because you reported low energy."
   - Then the planner's own main reason for the new placement (for example the due date).
3. **Triggers** say why the update is offered:
   - a new day;
   - a reported miss;
   - low energy;
   - unlogged blocks;
   - a finished task;
   - new work.
4. **Welcome back:** if blocks on two or more earlier days weren't logged and nothing was logged since, the preview opens with "Welcome back — a fresh plan from today" and treats those days neutrally. The copy never says "missed", "failed" or "behind" (asserted in `AdaptLoopIntegrationTest`).
5. **`POST /api/adapt/{id}/apply`** makes the proposal the active plan, with the next version number, and records an `ACCEPTED` adaptation event.
   - It is **idempotent**: applying twice returns the same plan.
   - It is refused with **409 PREVIEW_OUTDATED** if the plan or its inputs changed after the preview. The UI then shows the fresh preview, so the student only ever accepts what they saw.
6. **`POST /api/adapt/{id}/reject`** deletes the proposal and records a `REJECTED` event. The current plan stays exactly as it was.

## 5. Today (`GET /api/today`)
- **Steps:** today's blocks from the active plan in time order, **at most 5 work blocks**, with breaks between them. Anything beyond that is under "More, if you want", collapsed.
- **First step:** the student's own first step, if they wrote one. Otherwise, for a **hard task** (long, important and effortful, or one that was hard to start), a suggested 10-minute first step from fixed templates. For example, a problem set gets "Attempt problem 1 only."
- **Split into steps** is offered for long tasks (≥ 2 h) or tasks that felt too big. It reuses the task split, which keeps the total estimate.
- **"You've done enough for today"** appears when done minutes reach **90 %** of today's planned minutes, or when every planned block is done. Extras stay optional.
- **Rest days, non-study days and the protected evening** are shown as protected; nothing is offered inside them.
- **Blocks logged on an older version** of today's plan appear under "Earlier today", so a midday replan never hides work already done.

## 6. Demo mode (`/api/demo`, task 5.7)
This exists for the video and the judge sandbox.
- **Only empty accounts:** "Try it with a demo week" fills an empty account with a made-up student (goals, 5 open tasks, 3 finished ones with logged time). The account is marked **demo**, and a banner on every screen says the data is made up. A real account that already has data is never touched (409).
- **Simulated time:** demo accounts can jump **+3 hours** or to the **next morning**, up to 14 days ahead, to show several days of the loop in a few minutes. Real accounts always run on real time, and the setting is off in production unless `DEMO_ENABLED=true`.

## Tests that pin this down
| Behaviour | Test |
|---|---|
| Reason → action rules, latest report wins, not-logged is neutral, no-cram on 200 random weeks, diff explains every change | `AdaptationTest` |
| Check-in range and validation; low energy makes today lighter | `TrackingIntegrationTest` |
| Logging updates status and Today without making the plan stale; finishing a task does | `TrackingIntegrationTest` |
| Invalid logs refused with clear codes: breaks, future blocks, missing minutes, a reason on "done", another student's block | `TrackingIntegrationTest` |
| Today is capped, suggests a first step, and says "enough" | `TrackingIntegrationTest` |
| Plan → too-big miss → shorter-block preview → active plan unchanged → apply (idempotent) | `AdaptLoopIntegrationTest` |
| Outdated preview refused; reject keeps the plan and is not re-offered; welcome back is neutral; proposals are private | `AdaptLoopIntegrationTest` |
| Demo seed, simulated time, real accounts protected | `DemoIntegrationTest` |
| An open task whose estimate is used up is listed, never planned and never called finished; a bigger estimate gives it time again (I20) | `SchedulerScenarioTest`, `SchedulerPropertyTest`, `AdaptationTest`, `AdaptLoopIntegrationTest` |
