# Margin redesign: final screenshots (design step 5.9)

The approved "Margin" design as built (commits `090f1d3` … `94e43f3`), with the demo week. They were taken on 2026-12-14, 00:41–00:42 Paris time, in headless Chromium, by the 5.9 QA scripts.

## How each set was made
- Each width uses a fresh demo account.
- The demo clock is moved to the first morning of the demo week (Mon 14 Dec, 09:xx).
- Then the same steps are taken:
  1. The first step is logged as done.
  2. **Today** is captured.
  3. **Log** is opened on the current step, with "Didn't happen" and "It felt too big" chosen.
  4. After **Save**, **See the update** opens "Update your plan?".
  5. **Plan** and **Review** are captured.
- Whole pages are captured with the window as tall as the page, so on phones the tab bar sits at the end. Dialogs are captured at the screen size.
- No keyboard focus or hover is shown.
- All data is the made-up demo student's.

| Folder | Width | Files |
|---|---|---|
| `390/` | phone | `1-today`, `2-log`, `3-replan`, `4-plan`, `5-review`, `5-review-tables` (both charts as tables) |
| `768/` | tablet | `1-today`, `2-log`, `3-replan`, `4-plan`, `5-review` |
| `1280/` | laptop, with the Notes column | `1-today`, `2-log`, `3-replan`, `4-plan`, `5-review`, `5-review-tables` |
| `1440/` | desktop | `1-today`, `2-log`, `3-replan`, `4-plan`, `5-review` |
| `320/` | smallest phone | `1-today`, `2-log`, `3-replan`, `4-plan`, `5-review` (before the first step is logged) |
| `states/` | 390 and 1440 | `today-rest-day-*` (Sunday 20 Dec by the demo clock), `what-matters-*`, `profile-*` (screens restyled only by the shared tokens) |
| `states/` | 320 and 360, text at 200% | `review-text200-320`, `review-text200-320-tables`, `review-text200-360`: Review after the 5.9 fix, with the page's text size doubled. The rest band sits under its day, and the Chart / Table switch takes two lines, so the page doesn't scroll sideways. Taken at 10:20 on Monday 14 Dec, at the real time (the seed day) |
| `states/` | 320 and 360, text at 200% | `replan-text200-320`, `replan-text200-360`: "Update your plan?" after the 5.9 fix of finding 12, with the page's text size doubled. Its two choices stack, full width, "Keep my current plan" first, so each label stays inside its button. At normal text size and with browser zoom they stay side by side. Taken at about 12:55 on Monday 14 Dec, after a block logged as "Didn't happen", "It felt too big" (screen only, 320 × 720 and 360 × 800) |

The earlier folders (`phase3/` … `phase8/`) show the app before the redesign. The copy audit and the phase reports cite them as the screens reviewed at the time, so they are kept unchanged.
