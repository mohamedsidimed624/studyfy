# Studyfy — Project Brief

**Studyfy — Your Personal Student Growth System** (tagline is the brand line only).
Built solo for **Ryze Hacks 2026**, primary track **Wellbeing & Productivity** ("Help students stay focused, balanced and on top of their work.").

## 1. Problem
University students routinely plan more than they can sustainably do. When real life intervenes, rigid planners turn missed tasks into guilt instead of a better plan.

## 2. Positioning
**Approved 2026-12-11** ([PRODUCT_DECISION](product/PRODUCT_DECISION.md) PD-1):
> Studyfy is a study planner that asks why a plan slipped and fixes the right thing, inside limits it never breaks and only with your OK.

- **The headline** is reason-aware replanning.
- **The guarantees** around it: the feasibility check before scheduling, protected rest, no cram, and the student's approval.
- **Why this changed:** competitor research found that feasibility warnings and automatic rescheduling are common (Shovel, Sunsama, Amazing Marvin, Motion, Todait, Reclaim). So "checks whether your week is sustainable" no longer leads; it stays as a guarantee. See [COMPETITOR_MATRIX](product/COMPETITOR_MATRIX.md).

*Previous positioning (2026-12-09, kept for history):* Studyfy is a student-aware planner that **checks whether your week is sustainable before you commit**, protects the rest you choose, and reshapes the plan — with clear reasons and the student's approval — when real life changes.

**Wellbeing is a hard constraint inside the scheduler, not a dashboard.** The objective function is *sustainable completion*, not maximum calendar utilisation.

Workflow: **Understand → Define Goals → Plan → Execute → Reflect → Adapt** (Zimmerman's self-regulated-learning cycle).

### Four differentiators (reordered 2026-12-11: the headline first)
1. **Reason-aware adaptation** *(headline)* — a different, no-cram response to each miss reason; a diff the student accepts or rejects. C1 (approved) shows the pattern in the weekly review.
2. **Limits that are never broken** — the plan is built from the student's limits, rhythm, obstacles, importance and today's energy. The daily maximum, rest days and the evening cut-off are never broken, and work that doesn't fit is listed, not crammed.
3. **Explainable decisions** — "Why here?" on every block; reason codes on every move, split and deferral. C2 (approved) adds the goal behind each step.
4. **Personal estimate calibration** — "your reading tasks take 1.4x your estimate". Low emphasis: it needs weeks of history.

These are **descriptions of what Studyfy does, not uniqueness claims.** Never say "only", "first", "unique" or "no other app" (§6).

### Philosophy (non-negotiable)
Sustainable productivity, not maximum workload · protect rest · respect user-defined constraints · **no guilt-based gamification** (no streaks, points, leaderboards) · **no psychological or medical diagnosis** · energy and focus are *self-reported planning inputs*, not health measures.

## 3. Track alignment (honest)
| Track phrase | Coverage |
|---|---|
| planners that fit student life | Strong |
| balanced | Strong |
| on top of their work | Strong |
| healthy study habits and break reminders | Good — breaks are scheduled and shown; the optional study session (6.6) prompts the break on screen and in the tab title, at a length the student chooses. No browser notifications, and no claim about a "best" break length |
| stay focused / focus tools | Partial — an optional, simple focus timer per block; we claim nothing about it improving focus |
| reduce exam stress in small daily steps | Indirect — small steps + 10-minute first step; **no stress-reduction claim is supportable** |

Pitch leads with **reason-aware replanning** ("asks why a plan slipped and fixes the right thing"), with sustainable workload and protected rest as the guarantees. Never "growth". *(Changed 2026-12-11; it previously led with sustainable workload + protected rest.)*

## 4. Competition facts and verification status
| Item | Value | Source / status |
|---|---|---|
| Event window | Dec 10 12:00 AM PST → Dec 17 11:45 PM PST 2026 (08:00 UTC Dec 10 → 07:45 UTC Dec 18) | ryzeapp.org/hackathon — **verified** (fetched 2026-12-10) |
| Internal submit target | Dec 17 5:45 PM PST (Dec 18 01:45 UTC) | our own buffer |
| Solo entry | "You can build solo or in a team of 2 to 4." Students aged 13–22 | ryzeapp.org — **verified** |
| Tracks | AI in Education · Accessible Education · Wellbeing & Productivity | ryzeapp.org — **verified** |
| Prizes | Track prizes, Best Design, Participation, age divisions; **one prize per project** (a placement winner cannot also take a track prize) | ryzeapp.org — **verified** |
| Registration | Ryze account → unique submission ID; paste ID into the Devpost form; submissions, ID-paste and team changes close at the deadline | ryzeapp.org — **verified** |
| Track prize opt-in | Page does not describe a mechanism; "Build in this track" links to /hackathon/register (probably chosen at registration) | **unverified inference** — confirm when registering |
| Scoring weights | Impact & Relevance 25 · Technical Execution 25 · Innovation & Creativity 20 · Design & UX 15 · Presentation & Demo 15 | **User-supplied (pasted Devpost rules). Not verifiable by us: `ryzehacks.devpost.com` returns HTTP 403 to automated fetchers; ryzeapp.org publishes no weights; judges not yet announced.** |
| Submission contents | Devpost entry with description, working demo and/or public repo, video <= 3:00 (YouTube/Vimeo), Ryze Submission ID | User-supplied; Devpost unverified |
| AI use | Allowed; must be disclosed; developer must be able to explain the project | User-supplied; Devpost unverified. See [AI_USAGE.md](AI_USAGE.md) |
| Real-user data | Permission/consent required | User-supplied; Devpost unverified |
| Built during the window | All original development inside the window | User-supplied; repo history starts 2026-12-10 after 08:00 UTC |

**Open risk (flagged, not blocking):** the Devpost-only rules above rest on the owner's pasted text. The owner should re-read `https://ryzehacks.devpost.com/rules` in a browser once and report any difference. If any rule differs materially (eligibility, scoring, submission format) the plan is re-checked before Phase 8.

Partner perks listed on ryzeapp.org (hosting credits, free domain) are optional and not used by the plan.

## 5. Scoring strategy (official weights govern)
| Criterion | Pts | Where Studyfy earns it |
|---|---|---|
| Impact & Relevance | 25 | Track fit, evidence-based problem (verified sources only), wellbeing constraints, honest qualitative pilot, privacy |
| Technical Execution | 25 | Working loop, tested pure-Java engine, migrations, validation, JWT, clean-clone run, hosted demo |
| Innovation & Creativity | 20 | The four differentiators, no-cram replanning, stated-vs-observed insight |
| Design & UX | 15 | Three directions → one, design tokens, real states, responsive, WCAG-AA, reduced motion |
| Presentation & Demo | 15 | Wellbeing-first 3-minute narrative, captions, seeded simulate-day, rehearsals |

## 6. Claims discipline
**Can claim (each must be literally true and tested):** checks planned workload against *declared* capacity before scheduling · respects limits the student sets and never schedules past them without saying so · every scheduling decision has a stated reason · self-reported energy can propose a lighter day that the *student* approves · learns how long the student's own tasks take from their own history · time management is *associated* with wellbeing (correlational; Aeon et al. 2021) and people underestimate their own task time (Buehler et al. 1994).

**Cannot claim:** reduces stress · prevents burnout · improves wellbeing, mental health or grades · measures/detects stress, anxiety, burnout or depression · "science-backed plan"/"clinically validated" · "proven" Pomodoro or break timing · learning-style personalisation · statistical significance or user results we did not collect · energy/focus as a medical measurement.

**Added 2026-12-11 (owner):**
- **Can claim:** asks why a block didn't happen, and the reason changes what it proposes (tested in `AdaptationTest`, `AdaptLoopIntegrationTest`).
- **Cannot claim:**
  - improves academic outcomes;
  - "learns why your plans fail" (the student reports the reason; nothing is inferred);
  - **that Studyfy is the only, first or unique product with reason-aware replanning, or that "no other app" does it.**
- **Comparisons:** only with the dated hands-on wording in [PRODUCT_DECISION §3.3](product/PRODUCT_DECISION.md#33-comparative-wording-depends-on-pd-7), never as a headline.

## 7. Constraints
- Solo developer; stack strengths: React/TypeScript strong, Spring Boot practical, JPA/Flyway least certain → minimal backend ([ARCHITECTURE.md](ARCHITECTURE.md)).
- Pilot = 3–5 classmates/friends, qualitative only, consented, pseudonymous; **no invented results, no significance claims**.
- No real personal data without consent; demo shows a fake-data notice.
- Never invent citations; only verified sources are used on slides ([RESEARCH.md](RESEARCH.md)).

## 8. Success criteria
1. A judge can open the hosted demo, sign in to a seeded sandbox account and see the full loop (plan → check-in → Today → miss → replan diff → accept) in under three minutes.
2. All P0 acceptance criteria in [PRODUCT_SPEC.md](PRODUCT_SPEC.md) pass; engine invariants hold under property tests; one end-to-end journey test is green.
3. Submission is valid and in at least 6 hours before the hard deadline.
