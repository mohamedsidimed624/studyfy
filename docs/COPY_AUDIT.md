# Copy & wording audit (task 6.1)

Studyfy's words must match its claims (see the wellbeing rules in [PRODUCT_SPEC](PRODUCT_SPEC.md) §3 and the claims list in [PROJECT_BRIEF](PROJECT_BRIEF.md)): it supports planning and is **not** a health tool. This checklist is rerun before submission.

## Rules
| # | Rule | How it is checked |
|---|---|---|
| 1 | No diagnosis or clinical framing: no stress, anxiety, burnout or depression claims, and no "wellbeing score". Energy and focus are described as self-reports that only size the day | Word scan (below) + screen review. The onboarding, check-in and profile copy say so explicitly |
| 2 | No guilt: a block that didn't happen is "Didn't happen", never "missed" or "failed", and unlogged blocks are neutral. There is no "behind", "lazy" or "should have" | Word scan; `AdaptLoopIntegrationTest` asserts the replan preview never says missed, failed or behind; engine property tests ban such words in every explanation |
| 3 | No streaks, points, badges or leaderboards | Word scan (the only hit for "points" is the first-step template "Recall 3 key points") |
| 4 | Returning after days away is a fresh start ("Welcome back — a fresh plan from today"), with no list of misses | `returningAfterDaysAwayIsAFreshStartNotAListOfMisses` |
| 5 | Rest is protected and is never framed as lost time: "Rest day — protected", "Your evening stays free", "rest counts too" | Screen review |
| 6 | Overcommitment is stated plainly, with options, and never hidden: "More work than time this week … Nothing extra was squeezed in" | `PlanIntegrationTest`, screen review |
| 7 | No unsupported claims ("proven", "science-backed", "reduces stress") anywhere in the app | Word scan |
| 8 | Demo data is labelled as made up on every screen of a demo account | `smoke-today.mjs` ("demo bar says the data is made up") |

## Scan (2026-12-10)
These words were searched in `frontend/src` and in the backend's user-facing strings: missed, failed/failure, behind, lazy, should, must, streak, points, badge, leaderboard, stress, anxiety, burnout, depress*, diagnos*, proven, science-backed, clinically, guilt*.

| Hit | Verdict |
|---|---|
| `MISSED` (enum value in code, never shown: the UI says "Didn't happen") | OK |
| "Studyfy does not diagnose or score anything", "not a judgement or a diagnosis" | OK: these are disclaimers |
| "What should we call you?" (sign-up) | OK |
| "Recall 3 key points without notes" (first-step template) | OK |
| Validation messages "Password must be 8 to 72 characters", "Step estimates must add up…" | OK: input rules, not judgements |

### Weekly review (6.3, 2026-12-10)
Same word list over `ReviewPage.tsx`, `ReviewCharts.tsx` and the backend `insight/` and `review/` packages. Hits are only code identifiers (`missed` count field, `MISSED` enum) and a code comment. One caption that said blocks are "never counted as missed" was reworded to avoid the word ("Studyfy doesn't guess what happened"). Suggestion copy is checked by `SuggestionsTest.copyIsNeutral` (no missed/failed/behind/lazy/should/must/stress/burnout, and every suggestion says the plan changes only when the student accepts). The page says "Nothing here is a score"; rest days and the daily limit are shown as kept or not, with no judgement words.

### What Studyfy has noticed (6.4, 2026-12-10)
Same word list over `features/NoticedSection.tsx` and `insight/Noticed.java`: no hits. The section shows what the student said next to what their logs show, with no verdict words (no "better", "wrong" or "off"). Where there is too little logging it says what is still needed instead of guessing. When only one time of day has enough logs it says "Nothing to compare them with yet" rather than calling it the best. It repeats that nothing changes on its own and links to the weekly review.

### Phase 7 copy changes (2026-12-10)
- **"More work than time this week" banner.** It used week totals ("needs about 13 h 15 min, but your limits give 14 h"), which contradicted the headline when the shortfall was before one deadline. It now names that deadline: "Work due by Wed 16 Dec needs about 13 h 15 min, but your limits give 11 h 40 min before then." Week totals are still used when no single deadline is short.
- **Replan preview.** A block that kept its start but changed length was listed as "Moved: Fri 09:00 → Fri 09:00". It is now "Same time, new length: Fri 11 Dec, 09:00: 40 min → 35 min", and unchanged blocks with more time added are "More time planned: 25 min more, starting Sat 12 Dec, 10:15".
- **Pilot kit** ([pilot/](pilot/)). The consent form and script say the session tests the app, not the participant; no stress or wellbeing measurement; quotes only with consent.

Word scan over the changed files: no hits.

### Phase 8 copy changes (2026-12-10)
- **Onboarding, step 1 (demo mode only).** "Just looking around? Skip the questions and explore a made-up student's week instead. Simulated time lets you see the plan adapt." The **Explore a demo week** button stays disabled until the consent box is ticked, with the hint "Tick the box above first."
- **Today, nothing left today, demo accounts only.** "Go to tomorrow morning", with "Demo only: moves the simulated clock to 09:00 tomorrow."
- **Devpost draft** ([SUBMISSION.md](SUBMISSION.md)). It uses the app's wording ("work that didn't happen", not "missed work"), and claims are checked against PROJECT_BRIEF §6.

- **Replan reasons.**
  - "Placed again because an earlier block didn't happen" is now "…didn't go as planned", because it also covers blocks that were partly done.
  - A move caused by a lighter day now says so ("Moved off Fri 11 Dec, which is planned lighter because you reported low energy"), instead of repeating an old miss.

Word scan over the new UI lines: no hits. Screens reviewed: `design/screenshots/phase8/judge-consent.png`, `judge-today.png`.

### Study session copy (6.6, 2026-12-10)
- **Today.** Every step that isn't logged yet gets **Start** (or **Resume** if a session is under way), named "Start a session: {task}" for screen readers.
- **Setup.** "Focus for" (the planned length is marked "(as planned)"), "Then a break of", and the hint "Pick what suits you. There's no single right length, and nothing is enforced." No length is called best or recommended, and break timing makes no evidence claims (rule 7; PROJECT_BRIEF §6 lists "proven" break timing as a claim we can't make).
- **Focus.** "Focus" / "Paused", "{n} min of {m} min · then a {b} min break", **Pause**, **Resume**, **Stop here and take the break**. Stopping early is offered as an ordinary choice, never as giving up.
- **Break.** "Time for a {b} break", "Step away from the screen if you can. You did {n} of focus.", **Log this block**, **End the break**. Then "Break's over" and "You did {n} of focus on this block. Log how it went when you're ready."
- **Screen reader.** One polite status line per change: "Focus started: 25 min.", "Paused.", "Time for a 5 min break.", "Break's over. Log how it went when you're ready."
- No counts of sessions, no streaks, no sounds or notifications, and nothing is logged automatically.

Word scan over `SessionPage.tsx`, `session.ts` and the Today and log-dialog changes, with the list above plus optimal, pomodoro, productive, best: the only hits are the `MISSED` enum (never shown) and "no single right length" (a disclaimer). Screens reviewed: `design/screenshots/phase6/session-setup.png`, `session-focus.png`, `session-paused.png`, `session-break.png`, `session-focus-mobile.png`, `today-start-session-mobile.png`.

### Estimate used up (7.1 fix, 2026-12-10)
- **Replan preview**, under "Not planned this week": "No more time planned: its estimate is used up", then "You've logged the time it was expected to take, so no more is planned. Finished? Tick it off in What matters. Not yet? Give it a bigger estimate there."
- **Plan**, section "Estimate used up": "You've logged the time these were expected to take, so no more is planned for them. Tick them off if they're finished, or give them a bigger estimate, in What matters."
- It replaces a false "Finished or removed" / "You finished a task." Running over an estimate is framed as ordinary (the planning fallacy is common), with no "over budget", "late" or "behind".

**Result: pass.** The screens were reviewed in `design/screenshots/phase6/` (including `profile-noticed-desktop.png` and `profile-noticed-mobile.png`) (review desktop, table view, mobile, accept → preview), `design/screenshots/phase5/` (Today, log dialog, replan previews) and in earlier phases. Rerun this audit after any copy change and before recording the video (8.4).

### Margin redesign (design steps 5.1–5.8, scan 2026-12-14)
The redesign restyles the screens and keeps their wording. These are the only new strings (handoff §6.2, plus the approved goal labels, C2):
- **Today.**
  - "{time} left today" over the room line, with the line "{done} done · {planned} planned · limit {limit}".
  - The eyebrow "Now" on the current step.
  - On phones, the folded check-in row "How's today looking?" with "Check in ›".
  - "For: {goal}" under a step whose task has a goal.
  - Screen readers: the room line is the meter "Today's time", read as "{done} done of {planned} planned; limit {limit}".
- **Plan.**
  - Each day's room line reads "{planned} planned · limit {limit}", or "No study time" when a day has neither.
  - "For: {goal}" under a block, and "For your goal: {goal}" in the "Why here?" dialog.
  - From 1180 px the Notes column repeats the "Why here?" title as its eyebrow.
  - "Not one of your study days." lost its full stop, as a band label.
- **Update your plan?**
  - "Still true after this change", listing "No day goes over {max}", "Nothing after {time}" and "{day} stays free" / "{days} stay free". These come from the plan's own limits.
  - Screen readers hear each moved or resized block as "was {old}, now {new}" in place of the struck-through pair.
- **Shell.** The desktop side column is labelled "Notes" for screen readers.
- **No new words on:** the Log dialog or Review. The design boards' example sentences that are not in §6.2 were not used ("An empty day is not a missed day.", "Nothing applied yet", "Why plans slipped this week"…).

**Word scan.** The list above (plus optimal, pomodoro, productive, best) over `frontend/src` at `e3439b2`, compared with `8d6c372` (before the redesign):
- New hits: two code comments and the variable `wasLogged`, which compares against the `MISSED` enum. None is shown to the user.
- No hit was removed except that variable's old name.
- The keyboard and accessibility runs of 5.9 check the replan dialog for "missed", "failed", "behind", "lazy" and "should have": none.

**Result: pass.** Screens reviewed: `design/screenshots/margin/` (Today, Log, Update your plan?, Plan and Review at 390, 768, 1280 and 1440 px, 320 px, and the rest day).
