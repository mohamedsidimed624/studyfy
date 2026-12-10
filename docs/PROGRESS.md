# Studyfy — Progress

_Last updated: 2026-12-10 ~15:00 UTC._ Board: [TASK_BOARD.md](TASK_BOARD.md). Plan: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). Phase reports: [phase-reports/](phase-reports/).

## Current state
- **Completed phases:** 0, 1, 3 (reports written). Phase 2 is complete except **2.5 hosted URL (needs a hosting account)**. Phase 4 is complete except **4.10 explain-back (needs the owner)**.
- **Working now:** onboarding → What matters (goals, tasks, split) → Plan (verdict, options, week/day, protected time, "Why here?", not-planned list, profile-shaped panel) → Profile (edit, export, delete), in the dev setup **and** in the production container.
- **Next:** Phase 5 — check-in, session log, adaptation engine (no-cram), replan preview/accept with diff, Today screen, demo seed + simulate-day, loop tests.

## Test status
| Suite | Result |
|---|---|
| Backend (`./mvnw test`) | 768/768 (engine 539, integration 28, split distribution 201) |
| Frontend unit (`npm test`) | 7/7 |
| Browser: `smoke-phase3.mjs` | 18/18 (dev and container) |
| Browser: `smoke-plan.mjs` | 13/13 |

## Time to deadline
Hard deadline 2026-12-18 07:45 UTC; internal target 2026-12-18 01:45 UTC. Milestones (IMPLEMENTATION_PLAN §4): M1 (Dec 11 12:00) — met except the hosted URL; M2 (Dec 12 12:00) — met; M3 first plan in UI (Dec 13 18:00) — met on Dec 10. Ahead of plan.

## Owner inputs needed
| Item | Needed by | Why |
|---|---|---|
| **Hosting account** (container host + managed PostgreSQL), or a decision to use the compose + video fallback | As soon as possible; at the latest before 8.1 | Task 2.5/8.1. The image is built and verified locally; I cannot create accounts or enter payment details |
| **Explain-back #1** — read [ENGINE_WALKTHROUGH.md](ENGINE_WALKTHROUGH.md) and restate the planner | Before the demo script (8.4) | Task 4.10; Ryze rules expect you to be able to explain AI-assisted work |
| Free memory on the dev machine (the VirtualBox VM is running again, ~6 GB) | Helpful now | Builds and tests work with capped heaps but slowly (one test run took 12 min while paging) |
| PRE-1 registration + Submission ID (kept outside the repo) | 8.6 | Submission validity |
| Open the Devpost rules once in a browser | Before 8.6 | Agent cannot fetch Devpost (HTTP 403) |
| Pilot participants (3–5 classmates, consented) | 7.7 | Qualitative evidence |
| Git identity (real email vs noreply) before the repo goes public | 8.6 | Privacy |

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

## Technical debt
- `GET /api/plan` recomputes the input fingerprint on every read (cheap now; revisit if task lists get large).
- Plan options are explanatory; making them one-click actions arrives with the Phase 5 replan preview.

## Critical risks (live)
| Risk | Status |
|---|---|
| No hosted URL yet | Open — waiting for a hosting account; fallback R10 (compose + video) is ready |
| Dev machine memory | Mitigated (capped heaps, one JVM at a time); slows builds |
| Devpost rules unverifiable by the agent | Open — owner to confirm once in a browser |
| Owner-dependent steps late (registration, pilot, recording) | Open — listed above |
| Git history contains the configured git name/email once public | Open — owner decision before Phase 8 |
