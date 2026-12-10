# Studyfy — Implementation Plan

Execution model (since 2026-12-10): **autonomous, phase-based, continuous**. No fixed sessions or daily hours. Effort estimates (hours, likely case, ±40%) are *planning references, not limits*. Task IDs and live status: [TASK_BOARD.md](TASK_BOARD.md) (generated from `docs/board/tasks.json`). Progress record: [PROGRESS.md](PROGRESS.md).

## 1. Phase loop
For every phase: review objectives and dependencies → break into tasks → implement → run tests → inspect quality → update docs and board → verify acceptance criteria → write a phase report in `docs/phase-reports/` → continue automatically if exit criteria are met.

**Stop and ask the owner only for:** a major product-direction change · removing a significant feature · an irreversible action · a security/privacy decision · a missing external account, secret, credential or user input · an unresolved competition rule creating a material eligibility risk.

## 2. Phases, objectives, exit criteria
| Phase | Objective | Exit criteria | Est P0 h |
|---|---|---|---|
| 0 Product & Research Validation | Confirm rules/positioning; docs and board in repo | Docs committed; board live; rules review recorded with unverified items flagged | 1.3 |
| 1 UX/UI & Design System | Distinctive, accessible, wellbeing-toned design chosen from >= 3 directions | Direction chosen; tokens; component kit renders on a sandbox page; contrast checked | 5.2 |
| 2 Architecture & Foundation | Alive, authenticated, deployable skeleton (**M1**) | Register → login → protected call works, ideally on a hosted URL | 6.8 |
| 3 Student Understanding & Goals | Capture the student and their work (**M2**) | Onboarding → goal → tasks persisted and shown; ownership tests green | 11.3 |
| 4 Intelligent Planning Engine | Deterministic, explainable, wellbeing-constrained planner + feasibility (**M3**) | Seed data → feasible schedule with explanations in UI; >= 25 engine tests green | 15.4 |
| 5 Execution & Adaptive Engine | Close the loop (**M4**) | Check-in → Today → log → replan diff → accept works end to end; loop tests green | 15.3 |
| 6 Insights & Wellbeing | Wellbeing-safe language; reflection | Copy audit done (P0); any P1 delivered is tested | 0.5 (+P1 8.8 conditional) |
| 7 QA & User Validation | Prove journey, accessibility, honesty about evidence | E2E green; consented pilot notes captured (any n) | 12.1 |
| 8 Deployment & Submission | Valid, verified submission | Submission confirmed before internal target | 7.8 |

P0 total ≈ 75.7 h of focused effort at the original estimates; P1 8.8 h; P2 2.5 h; protected buffer (7.1 + 7.2 + Phase 8) 11.6 h.

## 3. Critical path
0.1 → 0.2 → 1.1 → 1.2 → [2.1 → 2.2 → 2.3 → 2.4] → 3.1 → 3.2 → 3.3 → 3.4 → 3.5 → 4.1 → {4.2, 4.3, 4.4} → 4.5 → 4.6 → 4.7 → 4.8 → 4.9 → 5.1 → 5.2 → 5.3 → 5.4 → 5.5 → 5.6 → 5.7 → 5.8 → 7.3 → 7.7 → 8.x.
Float: 1.3 (needed before the first UI task), 1.4, 1.5, 2.5 (do early to de-risk hosting), 2.6, 3.6–3.8, 4.10, 5.9, 6.x, 7.4–7.6.

## 4. Deadline management (time-based, not session-based)
- **Hard deadline:** 2026-12-18 07:45 UTC (Dec 17 11:45 PM PST). **Internal submit target:** 2026-12-18 01:45 UTC. Submission must be in >= 6 h before the hard deadline.
- **Milestone tripwires (UTC), not a daily schedule.** If a tripwire is missed, recompute the critical path against the remaining time and apply the scope-cut protocol:
| Milestone | Target (UTC) |
|---|---|
| M1 skeleton (Phases 0–2) | Dec 11 12:00 |
| M2 student & tasks (Phase 3) | Dec 12 12:00 |
| M3 first plan (Phase 4) | Dec 13 18:00 |
| M4 working adaptive loop (Phase 5) | Dec 14 18:00 |
| **Feature freeze** (P1 allowed only before this) | Dec 15 18:00 |
| M6 validated (Phase 7: e2e, a11y, pilot) | Dec 17 06:00 |
| Submission checkpoints | deploy verified T-24 h · video recorded T-12 h · submitted T-6 h before internal target |
- **Protected buffer:** Phase 7 reserve, security pass and all of Phase 8 are never traded for features.
- **Pilot dependency:** the pilot needs the owner's classmates and consent; M4 is placed early so participants can be scheduled before the freeze.
- **Owner inputs required (cannot be done by the agent):** Ryze registration and Submission ID (PRE-1; needed by 8.6), a hosting account/token if the hosted demo is used (2.5), pilot participants (7.7), and recording the demo voice/screen (8.5).

## 5. Scope-cut protocol
1. Compute the critical path and remaining effort against remaining time.
2. Protect P0.
3. Drop **P2** first.
4. Reduce **P1** in this order: 6.4, 6.6, 6.5, 6.3 → static.
5. Then the pre-agreed reductions in order R1…R9 (below).
6. **Never silently remove essential functionality.** Announce each cut with its time/quality impact; ask the owner before cutting any P0 feature or beyond R1–R9.

| Code | Reduction | Saves (h) | Impact |
|---|---|---|---|
| R1 | Pilot 3–5 → 2 sessions | 1.5 | Thinner qualitative evidence |
| R2 | Responsive pass folded into the component kit | 0.7 | Slightly more mobile bugs |
| R3 | Accessibility pass → checklist only | 0.7 | Design score risk |
| R4 | Profile page read-only; "How your profile shaped this plan" moves into Plan UI | 0.5 | Less editing |
| R5 | Export + delete → delete only | 0.4 | Less privacy tooling |
| R6 | Onboarding 12 → 8 items | 0.6 | Less personalisation input |
| R7 | Goals UI without horizon hierarchy | 0.5 | Less goal structure |
| R8 | Wireframes for 4 core screens only | 0.4 | Slight design risk |
| R9 | Replan diff UI as a simple list | 0.8 | Less visual impact |
| R10 | Hosted deploy → compose + video only | 2.4 | **High** risk to Technical/Presentation — last resort, needs owner approval |

## 6. Task acceptance
Per-task acceptance criteria, estimates and dependencies are kept in `docs/board/tasks.json` and rendered in [TASK_BOARD.md](TASK_BOARD.md); the full phase tables with tests are in the approved plan summarised in [PRODUCT_SPEC.md](PRODUCT_SPEC.md) and [TEST_PLAN.md](TEST_PLAN.md).

## 7. Risk register (summary; owner: agent unless noted)
| # | Risk | Mitigation / fallback |
|---|---|---|
| 1 | Scope exceeds real time | Tripwires, critical path, R-list, approval-gated cuts |
| 2 | Spring/JPA/Flyway friction | Flat entities, plain-ID FKs, `JdbcClient` fallback, minimal auth |
| 3 | Generic-planner perception | Positioning, no-cram rule, load-vs-capacity meter, Today screen, claims discipline |
| 4 | Over-claiming wellbeing/science | Claims list in PROJECT_BRIEF; verified-only evidence on slides |
| 5 | Invalid submission (ID, video, late) | PRE-1; submission checkpoints; logged-out link check |
| 6 | Devpost rules unverifiable by agent | Owner re-reads in browser once; re-check plan on any delta |
| 7 | Hosting fails late | Spike 2.5 early; compose + video fallback (R10) |
| 8 | Adaptation invisible in demo | 5.7 simulate-day with labelled seed; rehearsals |
| 9 | Unsafe or invalid schedules | Property tests on caps/rest/no-cram; deterministic engine; reasons required |
| 10 | Real-people data without consent | Consent form, pseudonymous IDs, fake-data notice, sandbox judge account |
| 11 | Owner cannot explain project | Explain-back checkpoints 4.10 and 5.9 |
| 12 | Wellbeing harm (guilt, overwork) | Caps, protected rest, no streaks/points, copy audit 6.1 |
| 13 | Pilot too small | Report actual n, qualitative only |
| 14 | Local Docker / port issues on Windows | Compose Postgres on host port 5433 (5432 is taken by a local PostgreSQL service); Testcontainers optional |
