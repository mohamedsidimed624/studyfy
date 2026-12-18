# Studyfy — Progress

_Last updated: 2026-12-10 ~23:45 UTC._ Board: [TASK_BOARD.md](TASK_BOARD.md). Plan: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). Phase reports: [phase-reports/](phase-reports/).

## Current state
- **Completed phases:** 0, 1, 3, 5 (reports written). Phase 2 is complete except **2.5 hosted URL (needs a hosting account)**. Phase 4 is complete except **4.10 explain-back (needs the owner)**; Phase 5 likewise except **5.9 explain-back #2 (needs the owner)**.
- **Working now (milestone M4, the full loop):** onboarding → What matters → Plan → **Today** (check-in, ≤ 5 steps, first steps, breaks, log done/partly/didn't happen with a reason, "enough for today") → **replan preview** (lighter day, moved, shorter blocks, starts small, not planned — each with reasons) → accept or keep → Profile (edit, export incl. check-ins/logs/decisions, delete). **Demo mode:** a labelled demo week and simulated time for the video and the judge sandbox.
- **Done since Phase 5:** 6.1 copy audit ([COPY_AUDIT.md](COPY_AUDIT.md)), 7.2 security hygiene, 7.3 Playwright main journey (green against the production image on a fresh database).
- **P1 delivered (checkpoint #3, ahead of schedule):** 6.2 observed stats, 6.3 weekly review (`/review`: planned vs logged, not logged kept apart, rest days kept, daily limit, estimate accuracy, one suggestion the student accepts or keeps), 6.5 two accessible HTML charts with table views, **6.4 "What Studyfy has noticed" on the profile** (what you said next to what your logs show, with source tags; shown only with enough logging), **6.6 study session + break prompt** (Start/Resume on Today → focus length and break of the student's choosing → break prompt → log with the minutes pre-filled; client-only, no new API). Report: [phase-6.md](phase-reports/phase-6.md). Found and fixed on the way: replan previews blamed old, already-handled misses (now exact, V7).
- **Phase 7 (report: [phase-7.md](phase-reports/phase-7.md)):** 7.4 accessibility pass and 7.5 responsive pass done. An automated axe-core audit covers 30 screens and dialogs at 3 widths with zero WCAG A/AA violations, plus keyboard, focus-return, reduced-motion and 320 px reflow checks. 7.6 pilot kit ready for the owner: [pilot/](pilot/) (consent form, session script, notes template). Defects found and fixed from the 7.1 reserve:
  - dialogs dropped focus on close;
  - links relied on colour;
  - plan block names didn't match their visible text;
  - a long goal chip overflowed at 320 px;
  - the overcommitted banner contradicted itself;
  - the replan preview showed "Moved 09:00 → 09:00";
  - an open task whose logged time reached its estimate vanished from the plan, and the next update called it "finished" (now listed as *Estimate used up*, invariant I20);
  - calibration compared logged time with the *current* estimate, so raising an estimate after running over erased the underestimate (tasks now keep their first estimate, V8).
- **7.8 synthetic loop simulation (P2) done:** 200 made-up students × 21 days through the real adjust → plan → diff loop, with 0 rule violations on 4,200 plans. It is labelled synthetic everywhere ([SIMULATION.md](SIMULATION.md)). Building it found the two defects above.
- **Phase 8 preparation (report: [phase-8.md](phase-reports/phase-8.md)):**
  - 8.2 README and final AI_USAGE written. Licences checked against each bundled jar's POM or manifest. **Clean-clone run verified:** README one-command start builds and runs from a fresh clone; e2e 1/1 and the demo smoke test 20/20 against that container; backend tests 1028/1028 from the clone. Only the hosted link is still missing (8.1).
  - 8.3 judge sandbox: on demo-enabled servers, onboarding step 1 offers **Explore a demo week** (after consent). An empty demo Today offers **Go to tomorrow morning**. The judge path from sign-up passes 14/14 through the UI; the scripted run took under 20 seconds.
  - 8.6 Devpost text drafted: [SUBMISSION.md](SUBMISSION.md), with placeholders for links, the real pilot n and the owner's own words.
  - 8.4 demo script written from a beat-by-beat walk of the real demo week: [DEMO_SCRIPT.md](DEMO_SCRIPT.md) (8 beats, 288 words, target 2:50, storyboard frames). The walk found two replan-preview defects, both fixed (decisions log).
- **Next:** owner rehearsals ×2 and recording (8.4/8.5); 7.7 pilot (owner) whenever participants are available; 8.1 deploy once a hosting account exists. P1 and P2 are complete; agent work from here is defects (7.1 reserve), re-verification and whatever the owner steps need.

## Test status
| Suite | Result |
|---|---|
| Backend (`./mvnw test`) | **1040/1040** (engine 760 incl. adaptation 218, the 300-seed property test with I20 and the synthetic loop simulation, insight 27, integration 52, split distribution 201) |
| Frontend unit (`npm test`) + `npm run build` + `tsc -b` | 17/17 (incl. study session 10), build OK, types OK |
| Accessibility audit: `a11y-audit.mjs` (axe-core, WCAG 2.2 A/AA) | **115/115**: 105 screen scans (35 × 1280/768/360 px, incl. 5 study-session screens), 0 violations, 0 best-practice notes; keyboard, focus return, reduced motion |
| Reflow: `reflow-320.mjs` | **13/13** at 320 px: pages 10 (incl. 3 study-session screens), dialogs 3 |
| Browser: `smoke-phase3.mjs` | 18/18 (dev; container verified in Phase 3) |
| Browser: `smoke-plan.mjs` | 14/14 (now through the replan preview) |
| Browser: `smoke-today.mjs` (Phase 5 loop on a demo account) | 20/20 |
| Browser: `smoke-review.mjs` (weekly review, keep/accept → preview) | 28/28 |
| Browser: `smoke-profile.mjs` ("What Studyfy has noticed") | 20/20 |
| Browser: `smoke-judge.mjs` (judge path from sign-up, UI only) | 14/14 |
| Browser: `smoke-session.mjs` (study session, simulated clock) | 18/18 |
| **Clean clone** (fresh `git clone` of 896429f) | `docker compose --profile full up --build` builds and starts; health OK; e2e 1/1 and `smoke-today` 20/20 against it on :8081; `./mvnw test` from the clone 1028/1028 |
| **E2E: `npm run e2e`** (register → onboard → plan → miss → preview → accept) | **1/1**, twice, against the prod image (`prod` profile, fresh DB, V1–V5 applied); 1/1 again on dev after the dialog focus fix, and **1/1 after the replan change-kind fix** (`634c41f`); 1/1 after the 8.3 judge-path changes |

## Time to deadline
Hard deadline 2026-12-18 07:45 UTC; internal target 2026-12-18 01:45 UTC. Milestones (IMPLEMENTATION_PLAN §4): M1 (Dec 11 12:00) — met except the hosted URL; M2 (Dec 12 12:00) — met; M3 first plan in UI (Dec 13 18:00) — met on Dec 10; **M4 working adaptive loop (Dec 15) — met on Dec 10**. Well ahead of plan: P1 items (weekly review, charts, session screen) can be considered at checkpoint #3 without touching the protected buffer.

## Owner inputs needed
| Item | Needed by | Why |
|---|---|---|
| **Hosting account** (container host + managed PostgreSQL), or a decision to use the compose + video fallback | As soon as possible; at the latest before 8.1 | Task 2.5/8.1. The image is built and verified locally; I cannot create accounts or enter payment details |
| **Explain-back #1** — read [ENGINE_WALKTHROUGH.md](ENGINE_WALKTHROUGH.md) and restate the planner | Before recording the video (8.5) | Task 4.10; Ryze rules expect you to be able to explain AI-assisted work |
| **Explain-back #2** — read [ADAPTATION_WALKTHROUGH.md](ADAPTATION_WALKTHROUGH.md) and restate reason → action and preview → apply | Before recording the video (8.5) | Task 5.9 |
| Demo mode on the hosted sandbox (`DEMO_ENABLED=true`) — yes/no | At deploy (8.1/8.3) | The judge path ("Explore a demo week" at onboarding) only appears with it on. It lets judges load a labelled made-up week and move simulated time; real accounts are never affected |
| PRE-1 registration + Submission ID (kept outside the repo) | 8.6 | Submission validity |
| Open the Devpost rules once in a browser | Before 8.6 | Agent cannot fetch Devpost (HTTP 403) |
| Pilot participants (3–5 classmates, consented) | 7.7 | Qualitative evidence |
| Git identity (real email vs noreply) before the repo goes public | 8.6 | Privacy |
| Project licence (for example MIT), or none, before the repo goes public | 8.6 | There is no LICENSE file yet; third-party credits are in the README |
| Pilot kit review: [pilot/CONSENT.md](pilot/CONSENT.md) and [pilot/SCRIPT.md](pilot/SCRIPT.md) | Before 7.7 | The consent wording is yours to approve (plan task 7.6: "consent reviewed by you") |
| Re-read the consent page after the 2026-12-11 update (planning questions; categories only; about 30 min) | Before 7.7 | The pilot is approved (PD-6); the new wording is in [pilot/CONSENT.md](pilot/CONSENT.md) |
| PRE-2 hands-on test of Shovel and Todait ([product/COMPETITOR_HANDS_ON.md](product/COMPETITOR_HANDS_ON.md)) | Dec 15 | Decides how strongly the innovation can be compared with other apps (PD-7) |
| PD-4 tagline and PD-5 narration ([product/PRODUCT_DECISION.md](product/PRODUCT_DECISION.md) §7) | Dec 15 | Needed before recording; beat 8 also waits for C1 |

## Task 0.1 — rules review (2026-12-10)
| Check | Result |
|---|---|
| ryzeapp.org/hackathon | **Fetched OK.** Solo or team of 2–4 allowed; ages 13–22; window and track text confirmed; track list and prizes confirmed; no judging weights, no AI-use or data rules published there |
| ryzehacks.devpost.com | **HTTP 403 to automated fetchers. Unverified by the agent.** Scoring weights, AI disclosure, consent, video limit and ID format rest on the owner's pasted rules |
| Solo eligibility | Confirmed from ryzeapp.org wording |
| Track-prize opt-in | Not described anywhere we could read — confirm at registration |
| Material eligibility risk? | **Low, not blocking** |

## Decisions log
| Date | Decision | By |
|---|---|---|
| 2026-12-10 | Execution model changed to autonomous phase-based development | Owner |
| 2026-12-10 | Compose Postgres on host port 5433 (a local PostgreSQL 18 service uses 5432) | Agent |
| 2026-12-10 | Task board generated from `docs/board/tasks.json` by `scripts/board.mjs` | Agent |
| 2026-12-10 | Spring Boot 4.0.10 instead of 3.x (Initializr has no 3.x; 3.5 past OSS support) | Agent (technical) |
| 2026-12-10 | Profile uses PATCH (partial saves); export at `/api/account/export`; feasibility returned inside the plan | Agent (API shape; documented in API_SPEC) |
| 2026-12-10 | `plan_run` table added next to `plan_block` (stored summary + input fingerprint) | Agent (DATABASE_SCHEMA design note) |
| 2026-12-10 | First plan generated automatically; an existing plan only changes when the student clicks "Update plan" | Agent (keeps the "student decides" principle) |
| 2026-12-10 | "Move lower-priority work" option only offers work that matters less than the top task in the crunch (was: could defer a lone 5/5 task while calling it "least important") | Agent (honesty fix found in browser review) |
| 2026-12-10 | Work is cut into even pieces (60 min → 30 + 30, not 50 + 10) | Agent (UX fix found in browser review) |
| 2026-12-10 | Replan previews stored as PROPOSED plan runs; apply refused (409) if inputs changed; reject not re-offered for the same inputs | Agent (D11) |
| 2026-12-10 | "Not logged" derived, never stored, always neutral; "welcome back" fresh start after ≥ 2 quiet days | Agent (D12, wellbeing rule) |
| 2026-12-10 | Demo mode = `app_user.is_demo` + per-account clock offset; off in production unless enabled | Agent (D13); hosted use is an owner decision |
| 2026-12-10 | Logs only accepted for the current plan version; plan staleness counts reported misses instead of per-task flags | Agent (fixes found in the browser run) |
| 2026-12-10 | P1 started at checkpoint #3 (M4 met 5 days early; buffer untouched): weekly review, observed stats, two charts | Agent (plan §8 gate met) |
| 2026-12-10 | Review charts hand-built in HTML/CSS with table views instead of adding Recharts; chart green `#2A7A4F` (brand sage fails the chart chroma check) | Agent (D15; no new dependency) |
| 2026-12-10 | Review suggestions: at most one, fixed thresholds, never more work, 7 quiet days after an answer; accepting changes one profile setting and the plan only via a previewed replan | Agent (wellbeing rule, "student decides") |
| 2026-12-10 | Demo seed includes a logged past week (plan version 1) so the review has data | Agent (demo data stays labelled and made up) |
| 2026-12-10 | Replan "you reported a miss" trigger based on a stored miss count (V7); new "you changed a setting" trigger | Agent (D16; honesty fix found in browser review) |
| 2026-12-10 | `@axe-core/playwright` added as a **dev-only** dependency for the accessibility audit (not shipped in the app) | Agent (7.4; standard WCAG checker) |
| 2026-12-10 | `npm audit` reviewed. vitest/tinypool advisories are test tooling only. The react-router 6 advisories (open redirect through `<Link>`/`navigate` with attacker-controlled paths; SSR hydration) don't apply: every navigation target is a fixed internal path, `state.from` is never navigated to, and there is no SSR. Upgrading to v7 is a breaking change, so it is deferred and recorded here | Agent (security note; revisit if a redirect-from-URL feature is added) |
| 2026-12-10 | Replan diff gains `NEW_LENGTH` (same start, different length) and `MORE_TIME` (existing blocks kept, more added); "Moved" now always means a different start | Agent (7.1 defect: "Moved 09:00 → 09:00" in the demo's next-morning preview) |
| 2026-12-10 | Overcommitted banner names the first deadline that doesn't fit instead of week totals | Agent (7.1 defect: the banner contradicted its own headline) |
| 2026-12-10 | Judge path: onboarding step 1 offers "Explore a demo week" when demo mode is on, enabled only after consent; it seeds the labelled demo and opens Today. An empty demo Today offers "Go to tomorrow morning". No new API | Agent (8.3; success criterion 1 "a judge sees the full loop in under three minutes". Demo on the hosted site is still the owner's DEMO_ENABLED decision) |
| 2026-12-10 | Replan previews explain what changed, not the task's history: miss/"too big"/"starts small" reasons only for tasks reported against the current plan (or new to the task); moves off a lighter day say so (`MOVED_OFF_LIGHTER_DAY`); "didn't happen" → "didn't go as planned" (also covers *Partly*) | Agent (7.1 defect found while walking the demo for the script: the lighter-day preview blamed an old miss for moves caused by low energy) |
| 2026-12-10 | A new task that gets no time at all is listed in the replan preview as *Not planned this week* with its reason, and the trigger says "Your tasks changed" (it used to be missing, and the preview said "nothing needs to move") | Agent (7.1 defect found in the demo walk: adding a quiz that didn't fit produced an empty preview, a silent overbooking in the preview) |
| 2026-12-10 | 6.6 built (P1 conditional; the gate was met: M4, 5.8 and the Phase 7 P0 checks green). The study session is client-only: lengths are the student's choice, with no "right" length claimed; it ends in the usual log with the minutes pre-filled; no notifications, sounds or session counts | Agent (plan §8 Phase 6; D17) |
| 2026-12-10 | An open task whose logged time has reached its (calibrated) estimate gets no more time, but it is listed with `ESTIMATE_USED_UP` ("Estimate used up" on Plan; "No more time planned" in the preview) and is never called finished. Studyfy doesn't add time on its own: the student ticks it off or gives a bigger estimate | Agent (7.1 defect, found while designing the 7.8 simulation) |
| 2026-12-10 | Calibration and the weekly review compare logged time with a task's **first estimate**, the one it had before any time was logged (V8 `first_estimate_min`; edits before starting still count as the forecast). A task re-estimated after starting is planned at the new estimate as given | Agent (7.1 defect found by the 7.8 simulation: a raised estimate erased the underestimate) |
| 2026-12-10 | 7.8 built as a test-only synthetic simulation, labelled synthetic in every place it is mentioned. Its descriptive results are framed as "under the assumed model", never as outcomes for students. The design option it suggests (a margin before due dates) is recorded, not built | Agent (P2; nothing else agent-side was open) |
| 2026-12-10 | Audit and reflow scripts no longer depend on the time of day: they reach the log dialog and "Why here?" from the next simulated morning when the real evening has no blocks | Agent (test reliability; found when a late run skipped a screen) |
| 2026-12-11 | **Repositioning (PD-1):** the pitch leads with reason-aware replanning ("asks why a plan slipped and fixes the right thing, inside limits it never breaks and only with your OK"); feasibility and protected rest become the guarantees. No uniqueness claims ("only", "first", "no other app"); no academic or mental-health outcome claims. See docs/product/PRODUCT_DECISION.md | Owner |
| 2026-12-11 | **C1 "Why plans slipped this week" approved (PD-2)** and **C2 goal on Today and Plan approved (PD-3)**; acceptance criteria in PRODUCT_SPEC §10; tasks 9.1–9.5; target Dec 14, with cut-offs (C1 counts only, C2 dropped). C2 is a frontend join (no backend change); C1 adds one additive review field, read as outside the redesign's "no backend changes" rule (owner to correct if not). Built in Margin style, slotted into the design build order. Not built yet | Owner |
| 2026-12-11 | **Pilot prompts A–D approved (PD-6)**: categories only, consent wording updated, about 30 min. **Hands-on test of Shovel and Todait approved (PD-7)**: protocol in docs/product/COMPETITOR_HANDS_ON.md; comparative wording depends on the result. Open: PD-4 tagline, PD-5 narration, PD-8 abstracts, PD-9 RESEARCH additions | Owner |

## Technical debt
- `GET /api/plan` recomputes the input fingerprint on every read (cheap now; revisit if task lists get large).
- Plan options are explanatory; the student acts in What matters and the change arrives as a previewed replan (no one-click options yet).
- After a replan the Plan week starts on the replan day (earlier days of the replaced version are not shown there; Today shows "Earlier today").
- `GET /api/today` rebuilds the planner inputs on every read (same cost as `GET /api/plan`).
- The review covers only the 7 days before today (no picker for earlier weeks).
- Plan versions made before V7 have no stored miss count; their previews still infer misses from block reasons.
- react-router 6 → 7 upgrade deferred (see decisions log); dev-only vitest/tinypool advisories open.
- No screen-reader session has been run (the agent can't operate NVDA or VoiceOver). Semantics are checked by axe and by role-based test selectors. An owner spot check with NVDA would add confidence.

## Critical risks (live)
| Risk | Status |
|---|---|
| No hosted URL yet | Open — waiting for a hosting account; fallback R10 (compose + video) is ready |
| Dev machine memory | Mitigated. With a VirtualBox VM running, under 1 GB of commit memory was left and runs crashed at random. The owner closes the VM while testing (≈ 5.8 GB free then). Capped heaps and one JVM at a time remain the rule |
| Devpost rules unverifiable by the agent | Open — owner to confirm once in a browser |
| Owner-dependent steps late (registration, pilot, recording) | Open — listed above |
| Git history contains the configured git name/email once public | Open — owner decision before Phase 8 |
