# Studyfy — Design System

Direction **A — "Calm Paper"**, chosen on 2026-12-10 from three mockup directions (task 1.1). Sources: `design/mockups/*.html`, screenshots in `design/screenshots/`.

## 1. Why this direction
| Direction | Verdict |
|---|---|
| **A — Calm Paper** (warm paper, ink navy, sage for protected time, serif headings) | **Chosen.** Calmest tone for a wellbeing track; protected time reads clearly as hatched sage; serif headings set it apart from generic productivity apps |
| B — Night Desk (dark, teal/lavender) | Modern but protected days were less legible, muted text contrast weaker, looks like a generic dev tool |
| C — Clear Grid (white, bold, blue, row layout) | Best load-vs-capacity readability, but feels corporate rather than restful |

**Borrowed from C:** thicker, labelled load meters so capacity remains a first-class visual.

## 2. Tokens (Tailwind v4 `@theme` in `frontend/src/index.css`)
| Token | Value | Use |
|---|---|---|
| `paper` | `#F7F4EE` | Page background |
| `surface` | `#FFFDF9` | Cards, inputs |
| `ink` | `#1F2A37` | Text, primary buttons |
| `muted` | `#59616E` | Secondary text |
| `line` / `line-strong` | `#E4DED3` / `#8A8272` | Dividers / input borders (≥ 3:1) |
| `sage` / `sage-soft` | `#3B6A51` / `#E3EEE6` | Protected time, positive states, load fill |
| `amber` / `amber-soft` | `#7E5210` / `#F6EAD3` | "Tight", first steps, demo tag |
| `accent` / `accent-soft` | `#2B5A87` / `#E6EEF6` | Links, "Why here?", focus ring |
| `danger` / `danger-soft` | `#A3332A` / `#F8E4E1` | Form errors, destructive actions only — **never** for missed or not-logged work |
| Fonts | serif stack (Iowan / Palatino / Georgia) for headings; system sans for body | No web-font download (privacy, speed) |
| Radius | 8 / 12 / 16 px; pills for buttons and chips | |

### Chart colours (weekly review, 6.5)
| Token | Value | Use |
|---|---|---|
| `chart-logged` | `#2A7A4F` | Logged time and "done" share. The brand sage (`#3B6A51`, chroma 0.066) reads as grey in a chart, so charts use this stronger step of the same green: passes the dataviz palette checker (chroma ≥ 0.10, lightness band) and 5.17:1 on the surface |
| `chart-planned` | `#DDD6CA` | Planned time as a light background bar (1.42:1 on its own; its end is marked by `chart-marker` and every value is printed as text) |
| `chart-marker` | `#8A8272` | End of the planned bar (3.75:1) |
| `chart-track` | `#D6E8DD` | Meter track, a lighter step of the logged green (logged on track 4.12:1) |

Form: planned vs logged is a bullet bar per day (wide light planned bar, thin logged bar on top with a 2px surface ring); outcomes by time of day are meters (done of logged). Both have a table view, hover/focus details and no status colours.

### Contrast (WCAG 2.x; `node scripts/contrast.mjs`)
All 18 text pairs pass AA (≥ 4.5:1; lowest muted-on-sage-soft 5.25:1) and all 4 UI-boundary pairs pass ≥ 3:1 (input border 3.47:1 on paper). The script exits non-zero if any pair fails.

## 3. Components (`frontend/src/components/ui`)
| Component | Notes |
|---|---|
| `Button` | primary (ink), positive (sage, for "Accept"), secondary, ghost, danger; `loading` sets `aria-busy` |
| `TextField`, `TextArea`, `SelectField` | Visible label, hint, error wired via `aria-describedby` and `aria-invalid`; "(optional)" marker |
| `ChoiceGroup` | Pill choices on **native radio/checkbox inputs** (keyboard + screen reader), optional `max` for "pick two" |
| `Card`, `Chip`, `Banner` | Banner tones: info, positive, tight, over, error |
| `Dialog` | Radix dialog: focus trap, Escape, labelled title/description. On close, focus returns to the control that opened it (our dialogs open from state, not a Radix Trigger) |
| `TabsRoot/TabsList/TabsContent` | Radix tabs |
| `ToastProvider` / `useToast` | `aria-live="polite"` region |
| `Skeleton`, `EmptyState` | Real loading and empty states on every screen |
| `LoadMeter` | `role="meter"` with value text ("2 h 10 min of 2 h 20 min"); never shows > 100% |
| `ProtectedBlock` | Hatched sage + text label ("Rest day — protected"): colour is never the only signal |
Sandbox: `/dev/kit` (development builds only). Screenshot: `design/screenshots/kit-desktop.png`.

## 4. Accessibility baseline
Keyboard operable; visible focus ring (`:focus-visible`, accent, 2 px); skip link; labelled landmarks; form errors announced next to fields; live regions for async status; `prefers-reduced-motion` disables animation; text alternatives for meters; colour is never the only signal; targets ≥ 32 px high.

Added in the 7.4 pass:
- **Links are underlined** everywhere (base style), so a link never depends on colour alone (WCAG 1.4.1). The main navigation opts out with `no-underline`; its current page is marked by a bar and colour.
- **A control's accessible name starts from its visible text** (WCAG 2.5.3). Extra screen-reader text goes after it, for example a plan block reads "09:00 · 40 min Statistics problem set 5. Why here?".
- **`Chip wrap`** for free text such as a goal title: it wraps instead of overflowing at 320 px. Short tags stay on one line.
- **Reflow:** every screen works at 320 px wide (= 1280 px at 400 % zoom) without sideways scrolling.
- **Week view:** one column on phones, two on tablets (≥ 640 px), seven on desktop (≥ 1024 px).

## 5. Copy tone
Plain, neutral, non-clinical, no guilt. "Not logged" instead of "missed". "Lighter day" instead of "behind". Rest is described as part of the plan. Energy is "how you feel today", never a health measure.

## 6. Screen wireframes (low-fi, task 1.4)
```
ONBOARDING (one question group per step, progress "Step 2 of 5", Skip on every step)
[Logo]                                         Step 2 of 5
H1 question group title
(choice pills / fields)
[Back]                                [Skip]  [Continue]
Footer: what we store · fake-data notice · no diagnosis

FEASIBILITY (shown on Plan when not on track)
[Banner tone=tight|over]  "Tight: 13 h 30 planned, 15 h available before Fri"
  Options: (o) Move "Lab report" after Fri   (o) Lighter version of "Essay"  ( ) Ask for extension
  [Apply option]  — student chooses; nothing changes silently

PLAN (week)                                   [Week | Day]   [Regenerate]
Verdict banner
Mon        Tue        Wed(today)  Thu   Fri   Sat(protected hatch)  Sun(rest day hatch)
LoadMeter  LoadMeter  ...
[block]    [block]
[block]  → click block = "Why here?" dialog (reasons list)
Unscheduled: "Doesn't fit before Fri within your limits" list

TODAY
Eyebrow: Wednesday 16 December        H1 Today
Check-in card (if not done): Time today · Energy · Focus  [Save]
LoadMeter today
1. [ ] Task  50 min · due Fri   First step (10 min): …   [Why here?] [Split] [Log]
   Break · 10 min
2. [ ] …
"You've done enough for today" (when ≥ 90% of planned minutes done)
Extras (collapsed, opt-in)

REPLAN DIFF (dialog / page)
"Here is a lighter plan" — Moved (2) · Split (1) · Deferred (1, with reason)
  Before → After rows with reason text
[Keep current plan]                      [Accept changes]

PROFILE
Self-reported (from you): limits, rhythm, obstacles [Edit]
Observed (from your logs): estimate accuracy, time-of-day completion (P1)
Your data: [Export JSON] [Delete account]
```
