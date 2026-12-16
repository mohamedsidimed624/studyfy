# Phase 7 Report: Quality Assurance & User Validation (in progress)

**Objective:** show that the journey works, is accessible, and is honest about its evidence.

**Status:** 7.2, 7.3, 7.4, 7.5 and 7.6 are done. 7.1 (bug reserve) is in use. 7.7 (pilot) needs the owner and classmates. 7.8 (P2 synthetic simulation) has not started and is the first to drop.

**Git commits:** `b4fc0dc` (7.2, 7.3); this phase's second commit "Phase 7: accessibility and responsive passes, pilot kit, replan wording fixes".

## 7.2 Security hygiene (done earlier)
- The history scan is clean: no keys, no Submission ID and no personal emails in tracked files.
- CORS origins come from `CORS_ORIGINS` (empty = same-origin only in production).
- 401/403/404 are covered by the auth, ownership and loop integration tests.
- **`npm audit` review (this pass):**
  - vitest/tinypool advisories affect test tooling only.
  - The react-router 6 advisories (open redirect through `<Link>`/`navigate` with attacker-controlled paths; SSR hydration) don't apply. Every navigation target is a fixed internal path, `state.from` is never navigated to, and there is no SSR.
  - The v7 upgrade is a breaking change and is deferred (PROGRESS, decisions log).

## 7.3 Playwright main journey (done earlier)
`frontend/e2e/journey.spec.ts` has 22 assertions: register → onboard → plan → a block that didn't happen → preview → accept. It passed twice against the production image on a fresh database.

## 7.4 Accessibility pass
**Tool:** `frontend/scripts/a11y-audit.mjs` uses axe-core through the dev-only dependency `@axe-core/playwright`. It runs against live servers.

**Coverage at each width (1280, 768, 360 px):**
- sign in (with and without field errors), create account;
- all 6 onboarding steps and the summary;
- empty Today, Plan, Review, What matters and Profile;
- on the demo week:
  - Today with the check-in, the log dialog, the replan preview, Today after the update;
  - Plan week, the "Why here?" dialog, Plan day;
  - Review, with both chart tables open;
  - What matters, the add-task dialog with errors, the split dialog;
  - Profile, the edit dialog, the delete dialog.

**What it checks on each screen:**
- WCAG 2.0, 2.1 and 2.2 A and AA rules: zero violations allowed;
- best-practice rules (heading order, landmarks…), reported;
- no sideways scroll.

**Keyboard and motion checks (desktop):**
- the skip link is the first Tab stop, it is visible, and Tab continues inside the main content;
- every Tab stop on Plan shows a focus indicator (42 stops in the first run, 40 in the final one: the demo week follows the clock, so Plan has fewer blocks late in the day);
- opening a dialog moves focus into it, and Escape returns focus to the button that opened it;
- with reduced motion on, nothing in a dialog animates for more than 1 ms.

**Defects found and fixed:**

| Found | Fix |
|---|---|
| Links inside text were distinguishable only by colour (axe `link-in-text-block`, on sign-up) | Links are underlined in the base style; the main navigation opts out (`no-underline`) and keeps its bar |
| Plan week blocks had an `aria-label` ("Title, 09:00 to 09:45…") that didn't contain their visible text ("09:00 · 45 min Title"): WCAG 2.5.3 Label in Name (axe `label-content-name-mismatch`) | The visible text is the name; "Why here?" is added after it as screen-reader text |
| **Every dialog dropped focus on the page body when it closed.** Our dialogs open from state, not from a Radix `Trigger`, so Radix had nothing to return focus to | `Dialog` remembers the focused element when it opens (`onOpenAutoFocus`, before focus moves) and returns focus there on close if it still exists |

**Result:** 100/100 checks; 90 screen scans with 0 violations and 0 best-practice notes. Rerun on the final code (after the `Chip` and change-kind fixes) with the same result.

**Audit fix:** a full run at 21:28 scanned 87 screens, not 90, because the demo clock was past the protected evening and Today had nothing to log, so the log dialog was skipped without a failure. The script now opens the log dialog after "Next morning" when it can't earlier, and reports a FAIL if it still can't.

**Not covered:** a screen-reader session (the agent can't operate NVDA or VoiceOver); this is recorded as technical debt. Colour contrast is covered by axe's `color-contrast` rule on every rendered screen, and by `scripts/contrast.mjs` for the tokens.

## 7.5 Responsive pass
- **Widths:** the audit above runs at 1280, 768 and 360 px with a sideways-scroll check on every screen. `frontend/scripts/reflow-320.mjs` checks 320 px, the WCAG 1.4.10 reflow width (= 1280 px at 400 % zoom): 7 pages and 3 dialogs.
- **Screenshot review:** desktop, tablet and phone screenshots were reviewed by eye. The validator can't see layout problems such as overlap or awkward wrapping.

| Found | Fix |
|---|---|
| At 320 px a long goal title in a chip on What matters stuck out by 24 px | `Chip wrap` lets free-text chips wrap; short tags stay on one line |
| At 768 px the Plan week was one very long column | Two columns from 640 px, seven from 1024 px |
| The "Thu 12 Nov – Wed 9 Dec" date range broke mid-date on phones (6.4 section) | Dates kept together (`whitespace-nowrap`) |

**Result:** reflow 10/10 at 320 px. No sideways scroll on any of the 90 scans.

## 7.1 Bug reserve: defects found by reviewing real output
| Found | Fix |
|---|---|
| **The "More work than time this week" banner contradicted itself:** "needs about 13 h 15 min, but your limits give 14 h". The week total counted time after the last deadline, which can't help | The banner names the first deadline that doesn't fit: "Work due by Wed 16 Dec needs about 13 h 15 min, but your limits give 11 h 40 min before then." Week totals remain when no single deadline is short |
| **The demo's "Next morning" preview listed "Moved: Fri 09:00 → Fri 09:00"** for a block that only got shorter. A task that kept its blocks and gained more was shown the same way | The engine diff gains `NEW_LENGTH` ("Same time, new length: Fri 11 Dec, 09:00: 40 min → 35 min", with `fromMinutes`) and `MORE_TIME` ("25 min more, starting Sat 12 Dec, 10:15"). "Moved" now always means a different start (property test). 4 new `AdaptationTest` cases |

Reserve used: about 1 h of the 3 h.

## 7.6 Pilot prep
[docs/pilot/](../pilot/) contains:
- **[CONSENT.md](../pilot/CONSENT.md):** plain-language information and consent.
  - Made-up account data only; notes, not recordings; participant IDs P1…; quotes and screen recording are optional ticks; 18 or older; withdraw until the deadline.
  - No stress or wellbeing measurement.
- **[SCRIPT.md](../pilot/SCRIPT.md):** a 25-minute think-aloud session.
  - Eight tasks phrased as goals, not button names: onboarding timed against the 3-minute target; "why is this block here?" before and after "Why here?"; check-in; accept or keep the preview; log "felt too big"; weekly review; "What Studyfy has noticed".
  - Five debrief questions, and rules for reporting the real n without statistics.
- **[NOTES_TEMPLATE.md](../pilot/NOTES_TEMPLATE.md):** a per-participant sheet.

`docs/pilot/private/` is gitignored for the ID-to-name key, though the script says to keep that key outside the project entirely.

## 7.7 Pilot (owner)
Not started; it needs 3–5 consenting classmates. The kit above is ready. Findings will be reported as observed, with the actual n.

## Tests and results
| Suite | Result |
|---|---|
| Backend `./mvnw test` | **1028/1028** (AdaptationTest 211, +4) |
| Frontend `tsc -b`, `vite build`, `vitest` | OK, OK, 7/7 |
| `a11y-audit.mjs` (desktop, tablet, mobile) | 38/38, 31/31, 31/31; same on the final code with the log-dialog fallback (90 scans, 0 violations, 0 notes) |
| `reflow-320.mjs` (pages, dialogs) | 7/7, 3/3 |
| Smoke scripts after the dialog fix | plan 14/14, today 20/20, phase3 18/18, review 28/28, profile 20/20 |
| Smoke scripts after the change-kind fix | today 20/20, plan 14/14, review 28/28 |
| Replan dialog rendering of the new kinds | Checked in the browser (phone width): a real preview with one `NEW_LENGTH` and one `MORE_TIME` entry added. Screenshot reviewed |
| E2E `npm run e2e` | 1/1 after the dialog fix; 1/1 after the change-kind fix (rerun once memory was freed) |

## Visual evidence
`design/screenshots/phase7/`:
- the axe reports `a11y-report-{desktop,tablet,mobile}.json`;
- `tablet-plan-week.png` (new banner wording, two-column week);
- `mobile-today-with-check-in.png`, `mobile-review.png`, `mobile-onboarding-4-time-and-rest.png`;
- `desktop-profile-edit-dialog.png`;
- `replan-new-kinds-mobile.png`.

## Known issues / limits
- **Memory.** While a VirtualBox VM is running, the machine has under 1 GB of commit memory, and Node, Playwright and Maven runs crash at random (`0xC0000409`, "Zone Allocation failed"). Checks were run one at a time with capped heaps, and the e2e was rerun after the owner closed the VM.
- **No screen-reader session.**
- **Pilot not run yet** (owner).

## Addendum: 7.8 synthetic loop simulation (2026-12-10, P2)
Built after P0 and P1 were done and every agent-side Phase 8 task was drafted; the reserve and owner items were not affected. It is test code only, so the app doesn't change.

- **What:** `SyntheticLoopSimulationTest`. 200 made-up students run for 21 days through the same composition the app uses (logs + unlogged blocks → `Adaptation.adjust` → `Scheduler.plan` → `Adaptation.diff`), under an assumed behaviour model. It also runs a control with exact estimates. Write-up: [SIMULATION.md](../SIMULATION.md), labelled synthetic throughout.
- **Rules over 4,200 plans:** 0 violations of the daily cap, rest and cut-off, reasons on blocks and changes, open tasks listed (I20), and "never called finished". The run is deterministic; the test reruns it and compares.
- **Found and fixed while building it:**
  1. An open task whose estimate was used up vanished from the plan, and the next update called it finished. It is now *Estimate used up* (phase-8 report).
  2. Calibration compared logged time with the *current* estimate, so a raised estimate erased the underestimate. Calibration ended closer to the truth in 0 of 7 pairs. Tasks now keep their first estimate (V8); calibration and the review use it, and a re-estimated task is planned as given. Afterwards it was 4 of 6 pairs.
- **Tests:** backend **1040/1040** (new: the simulation, `aTaskReestimatedAfterStartingIsPlannedAtItsNewEstimate`, `calibrationComparesLoggedTimeWithTheFirstEstimateNotARaisedOne`). Against the V8 backend: smoke today 20, plan 14, judge 13 (the evening-only check doesn't apply after midnight in the demo), review 28, profile 20, phase3 18, session 18; e2e 1/1.
- **Design option it suggests (not built):** a margin before due dates, or a halfway re-estimate prompt. Even with exact estimates, evenly paced work slips past its due date under the model.

## Remaining tasks
- 7.7 pilot (owner).
- Phase 8: deploy (needs a hosting account), README, sandbox, script, video, Devpost.

**Ready for next step: yes** (Phase 8 preparation can start; the hosted deploy waits for the owner's account).
