# Studyfy — Progress

_Last updated: 2026-12-10 (Phase 0)._ Board: [TASK_BOARD.md](TASK_BOARD.md). Plan: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Current state
- **Current phase:** 2 — Architecture & Foundation (started together with Phase 1 design, because 2.1 depends only on 0.2).
- **Completed phases:** 0 (commit `bf6d05a`).
- **In progress / blocked (2026-12-10 ~10:20 UTC):**
  - Compose Postgres 16 running on host port 5433 (healthy; databases `studyfy` and `studyfy_test`).
  - Backend scaffold (Spring Boot 4.0.10, Maven wrapper), config, V1 migration, error handling and the user entity are **written but not compiled yet**.
  - Frontend scaffold written; runtime dependencies installed; **dev dependencies (Vite, TypeScript, Tailwind, Vitest, Playwright) failed to install**.
  - **Blocker:** Windows is out of commit memory (≈1.1 GB RAM free, ≈0.3 GB virtual memory free). `npm install` aborts with "JavaScript heap out of memory" at ~12 MB, and the JVM reports "Could not reserve enough space for object heap" even at 384 MB. Main consumers: two VirtualBox VMs (~5.3 GB), Docker/WSL (~1.6 GB), browsers (~1.2 GB). The agent does not stop the owner's VMs; **needs the owner to free memory**.
- **Owner-dependent items (not yet blocking):** PRE-1 (registration + Submission ID, needed by 8.6), hosting account/token (2.5), pilot participants (7.7), demo recording (8.5).

## Time to deadline
- Hard deadline: 2026-12-18 07:45 UTC. Internal target: 2026-12-18 01:45 UTC. Milestone tripwires in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) §4.

## Task 0.1 — rules review (2026-12-10)
| Check | Result |
|---|---|
| ryzeapp.org/hackathon | **Fetched OK.** Solo or team of 2–4 allowed; ages 13–22; window and track text confirmed; track list and prizes confirmed; no judging weights, no AI-use or data rules published there; judges "announced soon" |
| ryzehacks.devpost.com (rules + main page) | **HTTP 403 to automated fetchers (three attempts across two sessions). Unverified by the agent.** No browser tool is available to the agent |
| Scoring weights, AI disclosure, consent, video limit, ID format | Rest on the owner's pasted rules text only |
| Solo eligibility | Confirmed from ryzeapp.org wording. (An earlier read of the same page said "Teams are 2–4"; the current wording supports solo.) |
| Track-prize opt-in | Not described anywhere we could read; "Build in this track" button suggests choosing the track at registration — **inference, to confirm at registration** |
| Material eligibility risk? | **Low, not blocking.** Action for the owner: open the Devpost rules once in a browser and report any difference (esp. team/solo, scoring, submission format) |

## Decisions log
| Date | Decision | By |
|---|---|---|
| 2026-12-10 | Execution model changed to autonomous phase-based development; session hours and availability questions dropped | Owner |
| 2026-12-10 | Compose Postgres on host port 5433 (a local PostgreSQL 18 service uses 5432) | Agent |
| 2026-12-10 | Task board generated from `docs/board/tasks.json` by `scripts/board.mjs` so columns never drift from dependencies | Agent |
| 2026-12-10 | Time-based milestone tripwires replace the old day schedule (not daily quotas) | Agent, per owner's deadline-management rules |
| 2026-12-10 | Spring Boot **4.0.10** instead of 3.x: Spring Initializr no longer offers 3.x and 3.5 is past open-source support. Same programming model (controller → service → repository, Spring Security, JPA, Flyway) | Agent (technical version choice, not a product change) |

## Technical debt
None yet.

## Critical risks (live)
| Risk | Status |
|---|---|
| Devpost rules unverifiable by the agent | Open — owner to confirm once in a browser |
| Owner-dependent steps late (registration, hosting account, pilot, recording) | Open — flagged early; requested when needed |
| Scope vs time (P0 ≈ 76 h of effort at original estimates) | Watch — tripwires at each milestone |
| Git history will contain the owner's configured git name/email once the repo is public | Open — owner to decide before Phase 8 whether to use a noreply address |
