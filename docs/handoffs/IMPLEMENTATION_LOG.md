# Studyfy: Margin implementation log (Engineering session)

**What this is:** the Engineering session's record of the approved Margin build, one entry per step. It sits apart from the shared docs (PROGRESS, TASK_BOARD, board/tasks.json, COPY_AUDIT…), which the owner has asked this session not to edit until they authorise it. Those docs get the same facts once authorised.

**Build guide:** [DESIGN_IMPLEMENTATION_HANDOFF.md](DESIGN_IMPLEMENTATION_HANDOFF.md). C2 (goal labels): [ENGINEERING_HANDOFF_NEXT_PHASE.md](ENGINEERING_HANDOFF_NEXT_PHASE.md) §5.

## Owner decisions for this build (2026-12-11)
1. Implement the approved **Margin** design with the Vessel daily capacity line.
2. Implement steps **5.1–5.9 and 9.4 only**.
3. **C1 and steps 9.1–9.3 are deferred by the owner.** Their specs and history stay in place; nothing is deleted. *Not yet recorded on the board:* `docs/board/tasks.json` and `docs/TASK_BOARD.md` carry other sessions' uncommitted changes, so this session doesn't touch them until authorised.
4. No backend, database, migration, API or planning-engine changes.
5. Goal labels (9.4) only from data the frontend can already read.
6. Newsreader TTF files unchanged, with their original licence and copyright notices; Source Sans 3 exactly as released.
7. One commit per module, only after its acceptance criteria and tests pass. Each commit's file list and message is shown to the owner first.

**Git rules:** stage exact file paths only (no `git add .` / `-A`); never stage, modify, reset, stash or discard other sessions' files; never commit `images_UI/` or `UI UX/`; stop if a needed file has unexpected changes from another session.

---

## Step 5.1: tokens, fonts and base (T1)
**Status:** done; approved by the owner on 2026-12-11 and committed as "5.1: Margin tokens, self-hosted fonts and base styles". Work date 2026-12-11.

### Files
| File | Change |
|---|---|
| `frontend/src/index.css` | `@font-face` ×3; Margin `@theme` (new names + Calm Paper aliases; chart colours unchanged); base layer (body 16/1.5, h1–h3 Newsreader 500, focus ring pencil 2 px offset 3 px, links pencil + underline); `protected-hatch` 7/10 px; new utilities `highlight-swipe`, `margin-note`; reduced-motion block kept |
| `frontend/public/fonts/newsreader/Newsreader[opsz,wght].ttf` | New: official file, unmodified |
| `frontend/public/fonts/newsreader/Newsreader-Italic[opsz,wght].ttf` | New: official file, unmodified (for `margin-note`) |
| `frontend/public/fonts/newsreader/OFL.txt` | New: the project's licence, unchanged |
| `frontend/public/fonts/source-sans-3/SourceSans3VF-Upright.ttf.woff2` | New: official release file, unmodified |
| `frontend/public/fonts/source-sans-3/LICENSE.md` | New: the release's licence, unchanged (CRLF as stored upstream) |
| `scripts/contrast.mjs` | Reads the token values from `index.css`; checks every DESIGN_SYSTEM §2.3 pair, plus the pairs today's components still use |
| `README.md` | "Credits and licences": the line "Fonts are the system fonts of your device; none are bundled." is replaced by a Fonts credit |
| `.gitattributes` | One rule, `frontend/public/fonts/** -text`, so git never rewrites line endings in the font folder |

### Font provenance
| File | Source | Version | SHA-256 |
|---|---|---|---|
| `Newsreader[opsz,wght].ttf` | `github.com/productiontype/Newsreader`, `fonts/variable/ttf/`, commit `f48bae9` (last change to that folder); byte-identical to `google/fonts` `ofl/newsreader` | 1.003 | `8a08d13f8a6c0d51be379a60af84f945f65369a67e509ee3c3bdcc421254d7c1` |
| `Newsreader-Italic[opsz,wght].ttf` | as above | 1.003 | `796668611f80b64d5adf182fde3b6f29ed83b4e7cbec7b96937e84ac01364792` |
| `newsreader/OFL.txt` | productiontype/Newsreader `master` (`cfcb4f7`); identical to google/fonts | — | `fdfad38143ec470553cae82a1e45320bdd1b9ec70415d37bd0171051d8a4ded8` |
| `SourceSans3VF-Upright.ttf.woff2` | `github.com/adobe-fonts/source-sans` release **3.052R**, asset `WOFF2-source-sans-3.052R.zip`, path `WOFF2/VF/` | 3.052 | `5f16566f7a40d39b339ad26be151fa5a1ab1f0c2574c7a2e619765584a1acbd8` |
| `source-sans-3/LICENSE.md` | adobe-fonts/source-sans at tag `3.052R` | — | `89ad2c4f66dd29127527493e729c31e731f111cf10faf5774c3db9275ed0c22c` |

**Embedded name tables (read from the files):**
- **Newsreader:** "Copyright 2020 The Newsreader Project Authors (http://github.com/productiontype/Newsreader)", OFL 1.1. Axes: weight 200–800, optical size 6–72.
- **Source Sans 3 VF:** "© 2023 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'", OFL 1.1. Weight 200–900.

### Design decisions taken in this step
- **Variable fonts, not static weights.**
  - One Source Sans 3 file covers every weight in use (400, 500, 600, 700); the code uses `font-medium` 8 times, which the handoff's 400/600/700 list would have missed.
  - Newsreader's variable TTF keeps optical sizing (`opsz`), as in the canvas prototypes.
  - Static Newsreader TTFs would have weighed about the same.
- **No Source Sans 3 italic.** Nothing in the app sets sans italic. The italic in the design is the Newsreader `margin-note`.
- **File names kept as released.** The `[` and `]` in the Newsreader names are percent-encoded in the CSS (`%5B`, `%5D`). Tomcat rejects them raw (HTTP 400, verified), and Vite accepts both.
- **Licence file for Source Sans 3 is the one at the release tag** ("Copyright 2010-2022 Adobe"). The design handoff quoted "2010-2024", which is the newer text on the repo's `release` branch. It is the same OFL 1.1 with the same Reserved Font Name.
- **`:focus-visible` no longer sets `border-radius: 4px`.** The handoff's rule lists only the outline and the offset. The old rule also rounded the focused element itself, and with the new 6 px buttons that would make corners jump on focus. The outline now follows each control's own radius.
- **`.gitattributes` gained a rule.** The repo's `* text=auto eol=lf` would have rewritten the licence file's CRLF line endings on commit, so the font folder is excluded from conversion.
- **No preload `<link>`s** (`index.html` is not in 5.1's file list). Fonts use `font-display: swap`, so text shows at once in the fallback face.

### Tests (2026-12-11, 22:44–23:10 local; HEAD `8d6c372` + the 5.1 working-tree changes)
| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 17/17 |
| `npm run build` | OK. The built CSS references only `/fonts/…`; no third-party font host anywhere in `src`, `dist`, `index.html` |
| `node scripts/contrast.mjs` | 23 text pairs ≥ 4.5:1, 5 UI pairs ≥ 3:1, 0 failing. Every §2.3 value matches the published ratio. The pencil-on-ink focus pair (1.99:1) is listed as reference only, per §2.3 |
| Fonts served: Vite :5173 and Spring/Tomcat :8080 (the built app copied into the git-ignored `backend/target/classes/static`, then removed) | All 5 files 200, byte-identical (SHA-256), `font/ttf` / `font/woff2` |
| Browser (Chromium) on Today, Plan, Review, at :5173 and :8080 | The 3 faces `loaded`. Body `Source Sans 3` 16 px; H1 `Newsreader` 500. Every request on the page's own origin only |
| `npm run e2e` (journey, unchanged) | 1/1 |
| `smoke-phase3` / `plan` / `review` / `profile` / `judge` / `session` | 18 / 14 / 28 / 20 / 14 / 18, all pass |
| `smoke-auth` | As before (free-form output; the only console error is the expected 401 of the wrong-password check) |
| `smoke-today` | **FAIL (exit 1).** It times out at line 76 after its first 14 checks; the remaining 6 never run. This is the pre-existing baseline issue below, not caused by 5.1. *Diagnostic only, not a pass of this check:* a temporary scratchpad copy that moves one more morning past the rest day ran 20/20 with no console errors on the 5.1 styling |
| `a11y-audit` desktop / tablet | 43/43 and 36/36; 35 screens each; 0 axe violations, 0 advisories, no sideways scroll |
| `a11y-audit` mobile | **FAIL (exit 1): 31/32.** 0 axe violations on the 30 screens scanned. The failing check, "session screens", was not scanned (the pre-existing baseline issue below). *Diagnostic only, not a pass of this check:* a temporary scratchpad copy that moves past the rest day scanned 35 screens with 0 violations |
| `reflow-320` pages / dialogs | 10/10 and 3/3 |
| API log during all runs | 0 `ERROR` lines |

### Pre-existing baseline issue (documented, not changed)
**`smoke-today` and the mobile `a11y-audit` depend on the weekday.** Until it is fixed, both checks **fail** whenever this happens; that is not reported as a pass.
- **Cause:** both move the demo clock forward with "Next morning". Late on a Friday they land on **Sunday 13 Dec, the demo week's rest day**, so there is no block to log or start.
- **Evidence:** the same `smoke-today` run against HEAD's unchanged `index.css` fails at the same line after the same 14 checks.
- **When:** it will recur on any run that reaches a Sunday, including this weekend.
- **Fix:** owner decision 2026-12-11: handled as a separate task that removes the date dependency **without weakening coverage**. The tests are not skipped, weakened or deleted. The 5.1 scripts are unchanged.

### Not done in 5.1 (by design)
- Component restyles (5.2+), the shell (5.3), the screens (5.4–5.8).
- `docs/DESIGN_SYSTEM.md` pointer, COPY_AUDIT, PROGRESS and the board: these wait for the owner's documentation authorisation. 5.1 adds no new user-facing strings.

---

## Step 5.2: primitives, icons and the component kit
**Status:** built and verified; **not staged or committed**, awaiting the owner's review. Work dates 2026-12-11 to 2026-12-12.

### Files
| File | Change |
|---|---|
| `components/ui/icons.tsx` | **New.** The 12 icons of handoff §4 (5 nav, 5 reason glyphs, tick, logo mark), exact path data; `aria-hidden`, `focusable="false"`, `currentColor`. `REASON_GLYPH` (miss reason → glyph) and `KIND_GLYPH` (change kind → glyph, other kinds none) |
| `components/ui/RoomLine.tsx` | **New.** Full width = the daily limit; done = ink, rest of planned = light hatch, room = sheet, 2 px ink tick at the limit. `role="meter"`, `aria-valuemin` 0, `aria-valuemax` = limit, `aria-valuenow` = done, `aria-valuetext` in words. Sizes `full` / `compact`. Pure helper `roomLineParts` |
| `components/ui/RoomLine.test.ts` | **New.** 4 unit tests: scaling and words, no limit (undefined / null / 0), empty day, clamping |
| `components/ui/RestBand.tsx` | **New.** Hatch + 1 px sage border; label and text sit on sheet chips, never on stripes. Callers keep their labels |
| `components/ui/MarginNote.tsx` | **New.** `‸` (hidden from screen readers) + `margin-note`; `line-clamp-2` by default; optional inline action |
| `components/ui/Highlight.tsx` | **New.** `highlight-swipe` wrapper, cloned across line breaks |
| `components/ui/LoadMeter.tsx` | `@deprecated`. Same props, words and ARIA as before (`aria-valuenow` = planned, `aria-valuemax` = capacity, which `smoke-plan` reads); now draws the room-line bar |
| `components/ui/ProtectedBlock.tsx` | `@deprecated` re-export of `RestBand` |
| `components/ui/Button.tsx` | Primary ink / sheet; secondary 1.5 px ink outline on sheet; ghost pencil; positive sage; danger outline. 44 / 48 px tall on phones (sm / md). Radius md. Busy shows a static "…" (no spinner) |
| `components/ui/Card.tsx` | Sheet + 1 px rule, no shadow |
| `components/ui/Chip.tsx` | Pill, 1 px rule-strong; tones neutral (graphite), sage, amber, accent (pencil) |
| `components/ui/ChoiceGroup.tsx` | Selected = ink fill. Native radios / checkboxes, `fieldset` + visible legend kept. Optional `icon` per choice; `layout` = `pills` (default), `segments`, `columns` (2 columns from 360 px) |
| `components/ui/Dialog.tsx` | Below 640 px a full-height sheet (12 px top radius) with the footer pinned and the body scrolling; centred from 640 px; `wide` kept. Radix focus trap, Escape and focus return unchanged |
| `components/ui/Banner.tsx` | 3 px left rule on sheet: info pencil, positive sage, warning / tight / over amber, error danger |
| `components/ui/Skeleton.tsx` | Static ruled lines; no pulse |
| `components/ui/EmptyState.tsx` | No box; serif one-liner, one action, optional margin note |
| `components/ui/Toast.tsx` | Ink background, sheet text for every tone; no Undo |
| `components/ui/index.ts` | Exports the new parts; keeps `LoadMeter` and `ProtectedBlock` |
| `pages/KitPage.tsx` | `/dev/kit` rebuilt: every primitive in every state, both dialogs |

`Tabs.tsx`, `Field.tsx` and `cn.ts` are unchanged; they pick up the 5.1 tokens through the aliases.

### Design decisions and deviations
- **`LoadMeter` stays a wrapper, not a bare re-export of `RoomLine`.** Its meaning differs (`aria-valuenow` planned vs done), `smoke-plan` asserts on it, and Today and Plan switch in 5.4 / 5.7.
- **`aria-valuetext` uses the app's duration words:** "45 min done of 2 h 25 min planned; limit 3 h" (handoff example: "2 h 25 planned").
- **No limit set:** the bar's full width is the planned time and there is no tick.
- **Tick at the limit,** as the handoff says. The canvas board draws it at the end of planned time.
- **Reason tiles use the ink fill** of the handoff table. The board and DESIGN_SYSTEM show pencil-wash for a selected reason: an open question for 5.5.
- **Extra `ChoiceGroup` layout `segments`,** for the Done / Partly / Didn't happen row of the Log board (5.5). `columns` is one column below 360 px, so each tile keeps the full width at 320.
- **Chip keeps the `accent` tone** (pencil) for existing callers; every tone has the rule-strong border; 13 px text.
- **Banner keeps the `tight` and `over` tones** (amber) for existing callers.
- **No motion added:** skeleton static, busy "…" static, no dialog animation. No motion tokens (`index.css` is outside 5.2).
- **Rest band:** the ◐ glyph is gone (the label carries the meaning).
- **Dialog title** is Newsreader 2xl / 500.
- **Focus ring fix:** Tailwind 4's `transition-colors` also animates `outline-color`, so the ring faded in from the text colour. Button and ChoiceGroup transition only colour, background and border.

### Tests (2026-12-12, after the machine's reboot; HEAD `8e728c7` + the 5.2 working-tree changes)
| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 21/21 (17 before + 4 `RoomLine`) |
| `npm run build` | OK, 198 modules |
| KitPage audit (scratchpad script) | 35/35: 0 axe violations at 1280 / 768 / 360 / 320 with and without each dialog; no sideways scroll; footers pinned in view; full-height 12 px sheets below 640 px; Escape returns focus; all 26 Tab stops show the 2 px pencil ring at 3 px offset |
| `npm run e2e` (journey, unchanged) | 20/20 (`--repeat-each=10`, twice) |
| `smoke-phase3` / `plan` / `review` / `profile` | 18 / 14 / 28 / 20, all pass |
| `smoke-auth` | As before (only the expected 401) |
| `smoke-today` | **FAIL (exit 1)** at line 76 after 14 checks: the baseline issue |
| `smoke-judge` | **FAIL (exit 1): 7/9.** "Today has steps to log" fails: the baseline issue |
| `smoke-session` | **FAIL (exit 1): 0/2.** "Today offers a session on each step" fails: the baseline issue |
| `a11y-audit` desktop / tablet / mobile | **FAIL (exit 1): 38/39, 31/32, 31/32.** 30 screens scanned each, 0 axe violations (WCAG 2.0–2.2 A/AA tags). The failing check is "session screens", not scanned: the baseline issue |
| `reflow-320` pages / dialogs | 10/10 and 3/3 |
| API log during all runs | 0 `ERROR`, 0 `WARN` |

**Proof that the failures above are the date, not 5.2.** The API, with no UI involved, on a new demo account: after the seed it is Sat 12 Dec, a study day with 7 steps. After `NEXT_MORNING` it is **Sun 13 Dec, `dayStatus: REST_DAY`, 0 items**. The judge screenshot shows the same rest day.

*Diagnostic only, not a pass of these checks:* scratchpad copies that move one more morning past the rest day (one inserted block each, nothing else changed) ran
- `smoke-today` 20/20;
- `smoke-judge` 13/13;
- `smoke-session` 18/18;
- `a11y-audit` 43/43, 36/36, 36/36, with 35 screens scanned each, session screens included.

**E2E history in this step.** On 2026-12-12 before 09:57, the machine was low on memory. Of 10 repeats, 4 failed, at varying points while a dialog was open. Chromium's own log shows the browser crashing: `Received fatal exception 0xe0000008` (out of memory), "GPU process isn't usable. Goodbye.", and "Target page, context or browser has been closed". After the reboot, the same unchanged test on the same code ran 20 of 20. No A/B against HEAD was run, because nothing fails now to compare.

### Baseline issue: wider than in 5.1
On a Saturday, "Next morning" lands on Sunday 13 Dec, the rest day. So `smoke-judge`, `smoke-session` and the "session screens" check of all three `a11y-audit` viewports fail too, not only `smoke-today` and mobile. Same cause, same fix pending (owner decision 2026-12-11). No test was skipped, weakened, deleted or edited.

### Not done in 5.2 (by design)
- Screens still use their current layouts and call `LoadMeter` / `ProtectedBlock`; they move to the new parts in 5.3–5.8.
- COPY_AUDIT, PROGRESS and the board wait for the owner's documentation authorisation. The only new visible words are on the dev-only `/dev/kit` page.

---

## Step 5.3: app shell
**Status:** built and verified; **not staged or committed**, awaiting the owner's review. Work date 2026-12-12.

### Files
| File | Change |
|---|---|
| `components/AppShell.tsx` | One `header`: below 1024 px the compact top bar (logo, Demo data, Sign out); from 1024 px the 216 px index rail (logo + wordmark, five links with icons, a divider before What matters, Demo data and Sign out at the bottom), sticky and full height. Content column: 720 px of content below 1024 px, up to 1160 px from 1024 px. `aside` "Notes" from 1180 px (240–360 px, 1.5 px pencil rule), hidden while empty. `Logo()` uses the new mark; in the top bar only the mark shows below 360 px (the name stays for screen readers) |
| `components/BottomTabBar.tsx` | **New.** `nav` "Main" below 1024 px, fixed to the bottom: five tabs, 22 px icon over a 12 px label, 58 px + the safe-area inset; active = ink, 600, 2 px top rule, `aria-current="page"` (NavLink). Publishes its height as `--tab-bar-h` |
| `components/MarginColumn.tsx` | **New.** `MarginColumn`: a page's notes go into the shell's Notes column from 1180 px (a portal), and stay inline where they stand below that. One per page. Also `useMediaQuery` |
| `components/ui/Toast.tsx` | Toasts sit above the tab bar (`--tab-bar-h` + 16 px); 24 px from the bottom from 1024 px |
| `features/DemoBar.tsx` | Its row lines up with the new content column (one class string; labels and behaviour unchanged) |
| `App.tsx` | One dev-only route, `/dev/shell`, inside the shell (stripped from production builds, like `/dev/kit`) |
| `pages/KitPage.tsx` | `ShellPreviewPage` for `/dev/shell`: a long page that fills the Notes column, to check the slot |

Routes, link texts ("Today" PINNED), the skip link, the DemoBar and its labels, and every page are unchanged.

### Design decisions and deviations
- **Fixed tab bar with a measured height, not a hard-coded padding.**
  - The bar measures itself (`ResizeObserver`) and sets `--tab-bar-h`. The content's bottom padding and the toast offset use it, so a bar that grows at large text sizes still never covers anything.
  - The same value is the page's `scroll-padding-bottom`.
  - **Tried first and rejected:** a sticky bar in the page flow. axe compares content targets with a sticky bar's links, and flagged `target-size` ("partially obscured") on whatever happened to straddle the bar at scan time (Today at 1023, What matters at 768). axe keeps `position: fixed` layers in a separate grid, as the handoff's "fixed" bar intends.
- **WCAG 2.4.11 (focus not obscured).** Chromium does not scroll when keyboard focus lands on a control that is inside the window but behind the bar. The bar therefore listens for `focusin` and scrolls just enough. It acts on keyboard focus only (`:focus-visible`), so a tap on a half-hidden control still clicks and the page doesn't jump. It skips dialogs, which cover the bar.
- **Tab focus ring drawn inside the tab** (offset −3 px): outside, it would run off the bottom of the screen.
- **Tablet content 720 px wide** (DESIGN_SYSTEM §4). Before, the page used the full width up to 1152 px; 768 px screens look the same as before.
- **The rail and the tab bar are two `nav` "Main" elements;** CSS shows exactly one at any width, and the hidden one is out of the accessibility tree. There is one "Demo data" chip and one "Sign out" button, which change place.
- **Tab labels at very large text on narrow phones** break inside a word (hyphenated where the browser can) rather than overlap the next tab.
- **Dev-only `/dev/shell`** was added so the Notes column can be seen and tested before any page fills it (5.4+). It can be dropped if not wanted.
- **The phone board has no top bar** (the mark sits beside the H1); the handoff asks for a compact top bar. It has a sheet background and a 1 px rule.

### Findings (not changed in 5.3; owner decision 2026-12-12: kept for a later review, not changed in this commit)
- **Chromium draws every 1.5 px border as 1 px,** on 1× screens and on 2× screens (measured: 2 device pixels at 2×). This applies to the Notes rule and to the 5.1/5.2 1.5 px borders (secondary and danger buttons, ruled headings). Firefox and Safari draw 1.5 px at 2×. A fix (for example `box-shadow` rules) would be cross-cutting; it is left for the owner to decide.
- **`body` sets `font-size: 16px`** (15 px before 5.1). A browser's text-size setting therefore scales rem-sized text but not body text; browser zoom scales both, which is what WCAG 1.4.4 is usually tested with.

### Tests (2026-12-12; HEAD `72c5ab6` + the 5.3 working-tree changes)
| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 21/21 |
| `npm run build` | OK, 200 modules. **`/dev/shell` is excluded from the production build** (owner condition for keeping it). A search of all of `dist/` finds none of `dev/shell`, `ShellPreviewPage`, "Shell preview", "A note sheet", `dev/kit`, "Component kit". As a control, the same search finds the shell's own `--tab-bar-h` and "Notes". In production, `/dev/shell` falls to the catch-all route and redirects to `/` |
| Shell audit (scratchpad, 10 widths 320–1440) | **265/265**, plus one note (the 1.5 px rule at 2×, above). It covers:<br>- **Navigation:** the right nav at each width; five labels; one Demo data and one Sign out; each link opens its route and is the only `aria-current`; the rail is 200–232 px; the tab bar is 58 px and at the bottom.<br>- **Notes column:** shown right of the page from 1180 px (240–360 px), inline below that, hidden on pages that don't fill it.<br>- **Tab bar behaviour:** stays put while scrolling; the last row is never under it; at 200% text it grows, labels are not clipped and nothing is covered.<br>- **Focus and taps:** keyboard focus is never under the bar (36 stops in `main` at each phone or tablet width); a tap on a control half behind the bar is a click and the page doesn't jump.<br>- **Also:** toasts sit above the bar; Skip to content comes first; every shell Tab stop has the 2 px pencil ring; axe is clean on every screen scanned; no sideways scroll; no console errors |
| `npm run e2e` (journey, unchanged) | 10/10 (`--repeat-each=10`) |
| `smoke-phase3` / `plan` / `review` / `profile` | 18 / 14 / 28 / 20, all pass |
| `smoke-auth` | As before (only the expected 401) |
| `smoke-today` | **FAIL (exit 1)** at line 76 after 14 checks: the Sunday baseline issue |
| `smoke-judge` | **FAIL (exit 1): 7/9**, "Today has steps to log": the baseline issue |
| `smoke-session` | **FAIL (exit 1): 0/2**, "Today offers a session on each step": the baseline issue |
| `a11y-audit` desktop / tablet / mobile | **FAIL (exit 1): 38/39, 31/32, 31/32.** 30 screens scanned each, 0 axe violations, 0 best-practice notes, no sideways scroll. The failing check is "session screens", not scanned: the baseline issue |
| `reflow-320` pages / dialogs | 10/10 and 3/3 |
| KitPage audit (5.2) | 35/35 (re-run for the toast change) |
| API log during all runs | 0 `ERROR`, 0 `WARN` |

*Diagnostic only, not a pass of the failing checks:* the scratchpad copies that move one more morning past Sunday ran on the new shell:
- `smoke-today` 20/20;
- `smoke-judge` 13/13;
- `smoke-session` 18/18;
- `a11y-audit` 43/43, 36/36, 36/36, with 35 screens each, session screens included.

### Not done in 5.3 (by design)
- No page fills the Notes column yet; Today, Plan and Review do so in 5.4, 5.7 and 5.8.
- COPY_AUDIT ("Notes" aside label, §6.2), PROGRESS and the board wait for the owner's documentation authorisation.

---

## Step 5.4: Today (with C2 goal labels, task 9.4)
**Status:** built and verified; **not staged or committed**, awaiting the owner's review. Work date 2026-12-12.
**Update 2026-12-12:** approved by the owner and committed as `c6d61b2` (9 files). The status line above is kept as it was written before the review.

### Files
| File | Change |
|---|---|
| `pages/TodayPage.tsx` | Restyled to handoff §5.4, in this order: the "See the update" banner (unchanged); rest bands (`RestBand`, same labels); **room left** ("{left} left today", serif 25/28) over `RoomLine` (meter "Today's time" with "{done} done · {planned} planned · limit {limit}"); the check-in (through `MarginColumn`); "You've done enough for today" (unchanged); **"Your steps"** as a ruled eyebrow H2 over ruled rows; "More, if you want (n)" and "Earlier today" restyled; the evening `RestBand`. The **current step** ("Now") is the first non-break step still `PLANNED`, by start time: a sheet with the "Now" eyebrow, the title in `Highlight`, the meta line, the goal chip, first step and cue, a `MarginNote` with the first reason plus the existing **Why now?**, and Start (ink) / Log. Other rows: time and title, meta, goal line, first step and cue, the note with Why now?, and the same buttons. Breaks keep "{n} break" on a dashed line. Done rows: sage tick, graphite title, "Done" chip. Rows use a container query on the list's width: from 620 px a 96 px time column · step · margin note; below that, stacked |
| `features/CheckInCard.tsx` | Phones (< 640 px): a new check-in starts folded to one row, the H2 "How's today looking?" and a "Check in ›" button whose target is the whole row (`aria-expanded`); opening it moves focus to the form's heading. In the Notes column (from 1180 px) it drops the sheet's frame (board d1). Save check-in comes first, then Skip for today / Cancel, the same width on phones. All labels, choices and the saved summary unchanged; the form is now `role="group"` named by its heading |
| `features/DemoBar.tsx` | `TryDemoButton` is left-aligned like the (no longer centred) empty state. Labels and behaviour unchanged |
| `lib/goals.ts` + `goals.test.ts` | **New (C2).** `goalTitleFor(taskId, tasks, goals)`: the goal's title for a task linked to a goal that isn't archived; `null` for breaks, unlinked tasks, archived or missing goals, and while either list is loading or failed. 7 tests: linked, split step, unlinked, archived, missing goal or task, no task id, lists not loaded |
| `lib/room.ts` + `room.test.ts` | **New.** `todayRoom(...)`: the room line's planned, done, left and limit on one footing (see the first deviation). 6 tests |
| `scripts/smoke-today.mjs` | **Two new checks only** (C2 §5.3): "For: Pass Statistics 201 with a B+" is visible on a demo step; the "Chemistry lab report" step (no goal) has no goal line. Nothing else changed |

No backend, database, migration, API or engine change. Data read on Today: `useToday` (as before), plus `useTasks`, `useGoals`, `usePlan` and `useProfile`, all existing GET queries.

### How the three Margin parts are used
- **`RoomLine` (Vessel):** under the "left today" number. Its scale is the day's limit, and a 2 px ink tick marks the limit. The limit is the plan day's `capacityMin`, else the profile's daily limit, else none (no tick; scale = planned). It is a `meter` named "Today's time"; its value is the time done, and its words carry done, planned and limit. Until the plan and profile queries have answered, the line keeps its place but stays hidden, so its scale and tick don't jump on load. The old `progressbar` "Today's progress" is gone; no test referred to it.
- **`RestBand`:** "Rest day — protected", "Not one of your study days" and "From 21:00 — protected" ("Your evening stays free."), with labels unchanged. Breaks keep their dashed line (handoff: "unchanged").
- **Goal labels (C2):** "For: ‹goal›" from `/api/tasks` + `/api/goals`, on its own line under the meta line. It is outside the title element and every button, so `Log ‹title›` and `Start a session: ‹title›` are unchanged. On the current step it is the pill `Chip`; on other rows it is a graphite line. Both are clamped to 2 lines, with the full text kept in the DOM. If the goals or tasks fail to load, there is no goal line and no error, and the page works as before (checked with a forced 500 on `/api/goals`).

### Design decisions and deviations
- **Room line numbers after a mid-day update (deviation from the handoff's data mapping; `lib/room.ts`).**
  - The handoff maps limit = `plan.days[today].capacityMin`. But `CapacityModel.capacity` documents that value as "already net of work completed today", and Today's `plannedMin` counts steps logged on an earlier plan version at their planned length.
  - Seen in the app: log "partly, 20 min" on a 40-min step, then "See the update". With the literal mapping the line read "20 min done · 2 h 40 min planned · limit 2 h" and "2 h 20 min left today", although the steps left add up to 2 h. That looks like an overbooked day, in the demo's core loop.
  - `todayRoom` counts earlier-version steps by the time actually spent and adds that time back to the capacity. It now reads "20 min done · 2 h 20 min planned · limit 2 h 20 min" and "2 h left today".
  - With nothing logged before the current plan, both corrections are zero, so the handoff's mapping is unchanged on a fresh day. Reverting is a one-line change in `TodayPage` if the owner prefers the literal mapping.
  - **Owner decision 2026-12-12 (after review of 5.4): `todayRoom` explicitly approved and kept; the literal mapping is not restored.** The owner's reason: the literal mapping compares remaining planned work with a daily capacity that already accounts for work completed before the plan was created, which gives misleading room-line numbers after a mid-day update. The approval is conditional on four points, which hold as committed in `c6d61b2`:
    - done, remaining planned and remaining capacity use the same time basis;
    - a fresh day still matches the approved design mapping;
    - the 13 unit tests for goals and room calculations stay in place;
    - there is no backend, API or planning-engine change.
- **"due" is plain text in the meta line** ("40 min · due Mon 14 Dec"), as on boards j07 and d1; the handoff text says "due chip".
- **First step and cue stay on every step not yet logged,** not only on Now. The handoff lists them for Now only, but in the demo "First step (10 min):" (PINNED in smoke-today) sits on later steps, not on the current one.
- **Start is the ink button on Now and Log the outline button,** as on the boards (before, Log was the filled button). Other rows: both are outline `sm` buttons. Accessible names are unchanged.
- **Now title 25 px on phones, 30 px from the 620 px row layout** (DESIGN_SYSTEM §3; board d1 shows 26).
- **No glyph in the Now margin note.** Board j07 shows a reason glyph, but plan reasons are engine codes with no glyph mapping in the frontend.
- **No new words beyond handoff §6.2.** The boards' "3 quick taps size today's plan", "Only you see this…", "Enough for today after these steps…" and "An empty day is not a missed day." are illustrative and are not used. New visible strings: "{left} left today", the meta line, "Now", "Check in ›" (§6.2), and "For: ‹goal›" (C2). New accessible name: meter "Today's time" (SCREEN_SPECIFICATIONS §7).
- **Rows switch layout on the list's width (container query, 620 px), not the window's.** The Notes column narrows the main column, so at 1180–1279 px the rows use the stacked layout. 620 rather than 600 so the current step's bleed always has room: 16 px below 1024 px, 20 px from 1024 px (board 20 px), never closer than 8 px to the screen edge.
- **"Nothing planned for the rest of today."** uses `EmptyState` (serif line) instead of a box. **"More, if you want"** is ruled, not boxed, with a "›" marker that turns when open. **"Earlier today"** rows are ruled, with a sage tick on Done.

### Findings (not changed)
- **Two scripts depend on the time of day as well as the date.** `smoke-today` and `reflow-320` start the demo on the next morning when the demo clock is at 15:00 or later. On a Saturday afternoon that is the Sunday rest day, from the very start. So today `smoke-today` stops after 2 checks (5.1–5.3 runs were before 15:00 and stopped after 14), and `reflow-320` stops after its 7 page checks. Same cause as the documented baseline; nothing was skipped, weakened, deleted or edited, beyond the two added checks.
- **"More, if you want" never appears in the demo week** (it needs more than 5 work blocks in a day). Its look and behaviour were checked on an intercepted `/api/today` response that copies two real steps into `later` (a rendering check only).

### Tests (2026-12-12; HEAD `fdaa593` + the 5.4 working-tree changes)
All runs below are on the final 5.4 code. The demo clock was Saturday 12 Dec, about 15:30–18:30.

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 34/34 (21 before + 7 `goals` + 6 `room`) |
| `npm run build` | OK, 202 modules. `dist/` still contains none of `dev/shell`, `dev/kit`, `ShellPreviewPage`, "Shell preview", "Component kit", "A note sheet" |
| Today audit (scratchpad, new) | **409/409**, at 11 widths (1440, 1280, 1180, 1179, 1024, 768, 640, 639, 390, 360, 320). It covers:<br>- **Room line:** order (room line before "Your steps"); one meter "Today's time" whose words and scale name the same limit, the plan day's; "left today".<br>- **Check-in:** in the Notes column from 1180 px; in the page between 640 and 1179; folded below 640, with a ≥ 52 px row, keyboard opening, and focus moving to its heading.<br>- **Now:** exactly one highlighter, on the first planned step, with the "Now" eyebrow, sheet, first-reason note, Why now?, and Start/Log names unchanged (the same width on phones).<br>- **Goal labels:** they match the demo goals, Chemistry has none, no button name contains "For:", and they clamp at 2 lines.<br>- **Also:** breaks; no sideways scroll; no overflowing text; keyboard focus never under the tab bar (45 stops); axe at every width.<br>- **States:** no plan (empty), rest day (Sunday), enough (all done: sage ticks, graphite titles, "Done" chips, "0 min left today"), a mid-day update (left = the steps still planned; planned never above the limit), and goals failing to load (no goal line, no error) |
| Extra checks (scratchpad) | - Folded check-in: the keyboard ring is on the whole row (2 px pencil, offset 3).<br>- A slow `/api/plan`: the room line stays hidden (its 81 px kept) and then shows the plan's limit.<br>- "More, if you want" on an intercepted `/api/today` (rendering only): the marker turns, two more Log buttons, one highlighter, axe 0.<br>All PASS |
| Report screenshots | 22 screens (Today at 1440/1280/1024/768/390/360/320; check-in open at 390; rest, empty, enough, "Earlier today", "Nothing planned" and "More" states), axe 0 and no sideways scroll on each |
| Shell audit (5.3) | **265/265** + the 1.5 px note. The check "Notes column hidden on a page that doesn't fill it" was updated for 5.4: Today now fills it from 1180 px. The 5.3 copy of the script is kept |
| KitPage audit (5.2) | 35/35 |
| `npm run e2e` (journey, unchanged) | 10/10 (`--repeat-each=10`) |
| `smoke-phase3` / `plan` / `review` / `profile` | 18 / 14 / 28 / 20, all pass |
| `smoke-auth` | As before (only the expected 401) |
| `smoke-today` | **FAIL (exit 1): 2 checks passed, 7 failed, then stopped at line 56.** The baseline issue, now from the start: after 15:00 the script begins on the next morning, Sunday 13 Dec, the rest day (DIAG: demo now 2026-12-13 09:00). The 7 failures include the 2 new goal checks |
| `smoke-judge` | **FAIL (exit 1): 7/9**, "Today has steps to log": the baseline issue |
| `smoke-session` | **FAIL (exit 1): 0/2**, "Today offers a session on each step": the baseline issue |
| `a11y-audit` (one run, all three viewports) | **FAIL (exit 1): 98/101.** Desktop, tablet and mobile 30/31 each, plus 8/8 checks that don't depend on the viewport. 30 screens each, 0 axe violations, 0 advisories, no sideways scroll. The 3 failures are "session screens", not scanned: the baseline issue. (In 5.3 the audit ran once per viewport, so those 8 checks were counted inside each run) |
| `reflow-320` | **FAIL (exit 1): 7 page checks passed, then stopped at line 67** (no step to start a session on). New today, same cause: after 15:00 it starts on the next morning, Sunday |
| API log during all runs | 0 `ERROR`, 0 `WARN` |

*Diagnostic only, not a pass of the failing checks:* the scratchpad copies that move one more morning past Sunday ran on the 5.4 code:
- `smoke-today` 22/22 (the 20 earlier checks + the 2 new goal checks);
- `smoke-judge` 13/13;
- `smoke-session` 18/18;
- `reflow-320` 13/13;
- `a11y-audit` 113/113, 105 screens (35 per viewport), session screens included.

The `a11y-audit` copy now waits for the demo bar to show the simulated time before reading the day. A first run read it too early on desktop.

### Not done in 5.4 (by design)
- `smoke-plan`'s C2 checks come with Plan's goal lines in 5.7 (the C2 handoff puts the Plan lines in the Plan restyle).
- COPY_AUDIT (§6.2 strings, "Today's time", "For:"), PROGRESS and the board wait for the owner's documentation authorisation.

## Step 5.5: Log dialog
**Status:** built and verified; **not staged or committed**, awaiting the owner's review. Work date 2026-12-12.
**Update 2026-12-12:** approved by the owner and committed as `591d804` (3 files). The owner explicitly approved both behaviour changes: the `ChoiceGroup` radio Tab stop, and resetting the form while rendering on open. The status line above is kept as it was written before the review.

### Files
| File | Change |
|---|---|
| `features/LogDialog.tsx` | Restyled to handoff §5.5:<br>- **Outcome:** a 3-segment `ChoiceGroup` "This block was…" with Done / Partly / Didn't happen. The segments are equal width and ink-filled when chosen.<br>- **Reasons:** a 2-column `ChoiceGroup` (1 column below 360 px). Each reason has its glyph from the shared set (`REASON_GLYPH`, decorative, `aria-hidden`). Legend, "(optional)" and hint text are unchanged. They are shown in the screen-spec order: It felt too big, Hard to get started, Low energy, Something came up, Ran out of time.<br>- **Description:** the title is set in semibold ink; the text is unchanged.<br>- **Other details:** 20 px between sections; the minutes field is 48 px tall on phones (40 px from 640 px); "This finishes the whole task" is a 44 px row with a 20 px box.<br>- **Unchanged:** title, labels, prefill, validation, footer buttons, texts and request bodies. One internal change is described under "Behaviour" below |
| `components/ui/ChoiceGroup.tsx` | Two small changes:<br>- **Segments:** side padding goes from 8 to 6 px. With the outcome row's 8 px gap, "Didn't happen" now fits on one line at 390 px (measured); before, it took two lines.<br>- **Tab stop:** once a radio is chosen, the other radios get `tabIndex=-1`. This is the browser's own Tab behaviour for radio groups, made explicit, so a dialog's focus trap sees the chosen radio as the group's only Tab stop (see "Keyboard" below). Arrow keys still reach every radio. Checkbox groups and groups with nothing chosen are unchanged |

No backend, database, migration, API or engine change. No new strings: every visible word was already in the dialog.

### Behaviour: unchanged, plus one internal change
- **Unchanged:**
  - the three outcomes and what each one shows;
  - Partly pre-fills half the block, or the session's focus minutes, or the logged minutes;
  - minutes must be 1–960, or "Enter the minutes, roughly." and Save is disabled;
  - choosing Done clears the reason;
  - "This finishes the whole task" starts ticked only for Done on the task's last block;
  - Clear this log, Cancel and Save, and the request bodies.
- **Request bodies checked in the browser:**
  - Partly: `{blockId, outcome, actualMin, reason, finishesTask}`;
  - Didn't happen: `{blockId, outcome, reason}`;
  - Done: `{blockId, outcome, finishesTask}`;
  - a reason is sent only when one is chosen;
  - Clear this log sends `DELETE /api/sessions/{blockId}`.
- **Internal change:** the form's reset when the dialog opens moved from an effect into render, with the same values and the same triggers (opening, or opening on another block). `log.reset()` and `undo.reset()` stay in the effect.
  - Why: before, the first frame of a reopened dialog still held the previous block's choices. The dialog's focus trap picks its first control in that frame, so after the `ChoiceGroup` change focus could land on the previous block's outcome.
  - Now a new log starts on "Done", and a logged block starts on its own chosen outcome.

### Keyboard and screen readers
- **Opening:** focus goes to the first outcome ("Done"), or to the chosen outcome when the block is already logged.
- **Choosing:** Space chooses; arrow keys move between options and choose them. Tab moves on to the minutes field, the reasons and the checkbox, then Cancel → Save → Close.
- **Closing:** Escape closes and focus returns to the Log button. After a save, focus returns to the same button, now named "Change log for ‹title›".
- **Focus ring:** every option shows the 2 px pencil ring when focused.
- **Fixed in this step (it was already there before 5.5):**
  - Problem: with an outcome chosen, Shift+Tab from that outcome did nothing, and Tab from Close wrapped to the unchosen "Done". Cause: the focus trap counts every radio as a Tab stop.
  - Checked on the committed `c6d61b2` code: Shift+Tab ×3 stayed on "Partly [checked]", and Tab from Close went to "Done".
  - With 5.5: Shift+Tab goes to Close → Save → Cancel, and Tab from Close returns to the chosen outcome.
- **What a screen reader gets:**
  - the dialog "How did it go?", described by "‹title› · hh:mm–hh:mm, n min planned" (the same string as before);
  - the group "This block was…" with radios Done / Partly / Didn't happen;
  - the group "What got in the way? (optional)" with the 5 reason radios, named exactly by their labels (the glyphs are hidden);
  - checked states;
  - spinbutton "Minutes you did", which is invalid and described by "Enter the minutes, roughly." when the value is wrong;
  - checkbox "This finishes the whole task";
  - the "Could not save" alert.

### Design decisions and deviations
- **Selected reason = ink fill, like every `ChoiceGroup`** (handoff §4: "Selected = ink fill"). Board j08 and DESIGN_SYSTEM's `pencil-wash` row show a chosen reason as a pencil border on pencil-wash. That was not built: the handoff is the build guide, and one selected style keeps the dialog consistent.
- **"Tapping again clears" (SCREEN_SPECIFICATIONS §8) not built.** The reasons are native radios, which cannot be unchosen. Adding it would change how an existing option behaves. As before, a reason can be changed, and choosing Done clears it.
- **Not built (not in handoff §5.5, or new strings):**
  - the minute chips 5/10/15/20 (handoff scope table: optional polish);
  - the pencil effect line "Studyfy will find another time…";
  - "Not now · leave it not logged" (Cancel stays);
  - the board's "‹ Today" / "Log a block" header.
- **The footer is the shared `Dialog` footer** (Clear this log on the left, Cancel and Save on the right; 48 px on phones). The board's full-width 50 px Save is not built.
- **Wrapping at narrow widths:**
  - At 320 px, "Didn't happen" takes 2 lines, and all three segments grow together (59 px).
  - At 390 px, "Something came up" takes 2 lines, so that row is 63 px. Its text stays at 15 px (it needs 127 px; the tile has 120).
  - Elsewhere, segments and tiles are 48 px.

### Findings (not changed)
- **The shared `TextField` is 40 px tall at every width.** DESIGN_SYSTEM asks for 44 px targets on phones. Only the minutes field is raised to 48 px here; the other forms are unchanged.
- **The baseline scripts cannot open the Log dialog after 15:00 on a Saturday.** `smoke-today`, `smoke-judge`, `a11y-audit` and the e2e journey all log through this dialog. On the Sunday rest day there is no step to log, so only the e2e run (its own data) and the diagnostic copies reach it. The scratchpad Log audit below covers the dialog directly.

### Tests (2026-12-12; HEAD `c6d61b2` + the 5.5 working-tree changes)
All runs below are on the final 5.5 code. The demo clock was Saturday 12 Dec, about 18:40–19:40.

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 34/34 |
| `npm run build` | OK, 202 modules. `dist/` still contains none of `/dev/kit`, `/dev/shell` or the kit's strings |
| Log dialog audit (scratchpad, new) | **290/290**, at 1280 (desktop), 768 (tablet), 390 (mobile) and 320. It covers:<br>- **7 states at each width:** opened, Done, Partly + reason, Partly with empty minutes, Didn't happen + "It felt too big", a failed save ("Could not save"), and a logged block reopened with Clear this log.<br>- **For each state:** axe 0; no sideways scroll; targets ≥ 44 px on phones and ≥ 24 px from 640; no guilt words; 3 equal segments; the chosen option (and only it) ink-filled; reasons in 2 columns (1 at 320) with glyphs.<br>- **Phone sheet:** at 390×844 Save stays in view, because the footer is sticky.<br>- **Keyboard and screen reader:** at 1280 and 390, the order and names listed above.<br>- **Request bodies:** every option, and Clear this log 3 times |
| Today audit (5.4) | 409/409 |
| Other scratchpad checks (5.4) | later-check, fold-focus, slow-plan: all PASS; Today screenshots: all generated |
| Shell audit (5.3) | 265/265 + the 1.5 px note |
| KitPage audit (5.2) | 35/35 (it includes the segments `ChoiceGroup`) |
| `npm run e2e` (journey, unchanged; logs "Didn't happen" / "It felt too big") | 10/10 (`--repeat-each=10`) |
| `smoke-phase3` / `plan` / `review` / `profile` | 18 / 14 / 28 / 20, all pass |
| `smoke-auth` | As before (only the expected 401) |
| `smoke-today` | **FAIL (exit 1): 2 passed, 7 failed, stopped at line 56.** The baseline issue (after 15:00 it starts on Sunday 13 Dec, the rest day). The same as in 5.4 |
| `smoke-judge` | **FAIL (exit 1): 7/9**, "Today has steps to log": the baseline issue |
| `smoke-session` | **FAIL (exit 1): 0/2**, "Today offers a session on each step": the baseline issue |
| `a11y-audit` (all three viewports) | **FAIL (exit 1): 98/101**, 90 screens, 0 violations. The 3 failures are the session screens, not scanned: the baseline issue. Its "today, log dialog" screen is not reached on Sunday |
| `reflow-320` | **FAIL (exit 1): 7 page checks passed, then stopped at line 67**: the baseline issue |
| API log during all runs | 0 `ERROR`, 0 `WARN` |

*Diagnostic only, not a pass of the failing checks:* the scratchpad copies that move past Sunday ran on the 5.5 code:
- `smoke-today` 22/22 (it logs "Didn't happen" + "It felt too big", then Done for every step);
- `smoke-judge` 13/13;
- `smoke-session` 18/18 (the Session page's Log dialog, pre-filled with the 25 focus minutes);
- `reflow-320` 13/13;
- `a11y-audit` 113/113, 105 screens, including "today, log dialog" at all three viewports.

### Not done in 5.5 (by design)
- The four board items above (minute chips, effect line, "Not now", header) and "tapping again clears".
- COPY_AUDIT, PROGRESS and the board wait for the owner's documentation authorisation.

## Step 5.6: Replan dialog
**Status:** built and verified; **not staged or committed**, awaiting the owner's review. Work date 2026-12-12.

### Files
| File | Change |
|---|---|
| `features/ReplanDialog.tsx` | Restyled to handoff §5.6 (details below). Unchanged: state, the preview request, Keep / Use and their requests, the outdated retry, the title, the summary line, `TRIGGER_TEXT`, `KIND_LABEL`, `KIND_ORDER`, the verdict line and every error, loading and empty text. One internal change: focus goes to "Keep my current plan" explicitly once the choices appear (see "Keyboard") |
| `lib/replan.ts` (new) | The dialog's wording, moved out of the component so it can be unit-tested:<br>- `changeLine`: a change as a tracked pair (`was` / `now`, with an optional `lead`) for MOVED and NEW_LENGTH, or as one sentence for the other kinds. The words are the ones the dialog showed before 5.6;<br>- `changeSpoken`: the screen-reader form "was ‹old›, now ‹new›";<br>- `stillTrue`: the "Still true after this change" lines, built from the proposal's limits |
| `lib/replan.test.ts` (new) | 8 tests:<br>- the visible text of all 13 change cases (every kind) equals a copy of the `c6d61b2` `changeText`, so no wording changed;<br>- which kinds are tracked, and the lead slot for NEW_LENGTH;<br>- the spoken form;<br>- `stillTrue` for the demo limits, 2 and 3 rest days, unset limits, 2 h 30 min, and a 0 limit |

No backend, database, migration, API or engine change. New strings are only the §6.2 ones: "Still true after this change", "No day goes over {max}", "Nothing after {time}", "{day} stays free" / "{days} stay free", and the spoken "was {old}, now {new}".

### What the dialog shows
- **"What changed":** the plain label (kept: `smoke-plan` reads it), then each trigger as a margin note, with its text unchanged (for example "You told Studyfy a block didn't go as planned.").
- **One section per kind, in the same order:**
  - a 15 px bold heading with the kind's glyph from handoff §4 (Shorter blocks, Starts small, Lighter day, Moved, More time) and a 1.5 px ink rule. The other kinds (Same time, new length; Added; Not planned this week; No longer needed) have no glyph in §4, so they have none here;
  - one ruled row per change: the task title, then the change line and each of its reasons as a margin note, in full;
  - from 560 px of section width, the row has two columns: title on the left, change and reasons on the right. Below that, it is one column.
- **The change line (tracked-change treatment):**
  - **Moved:** the old slot struck through in graphite (1.5 px line), an arrow, and the new slot in semibold pencil on pencil-wash. Example: ~~Mon 14 Dec, 09:45~~ → **Mon 14 Dec, 09:00**.
  - **Same time, new length:** the slot, then the old length struck through and the new length. Example: Mon 14 Dec, 10:30: ~~25 min~~ → **15 min**. With no old length it stays the sentence "‹slot›: now ‹length›".
  - **Every other kind:** the sentence it already had, set in the new-value style (pencil on pencil-wash), for example "In shorter blocks, starting Mon 14 Dec, 09:00", "Monday 14 December: 45 min less planned", "45 min doesn't fit this week within your limits".
- **Why each change is proposed:** the engine's reasons for that change, as margin notes under its line (for example "You said this felt too big, so it is planned in shorter blocks of up to 25 min.", "Due Wed 16 Dec — this leaves 2 days of margin."). The text is the engine's, unchanged.
- **The verdict line:** unchanged (the chip and "The updated plan keeps your daily limits — …").
- **"Still true after this change":** a sage-bordered box after the verdict line, with the proposal's limits as a list: "No day goes over 3 h", "Nothing after 21:00", "Sunday stays free" for the demo. It is shown only when there are changes and at least one limit is set.
- **Footer:** "Keep my current plan" then "Use the updated plan", in the shared dialog footer (pinned at the bottom of the sheet). Below 640 px the two buttons share the row at exactly the same width (a 2-column grid). From 640 px they take their own width.
- **Not changed:** the outdated banner, the welcome-back paragraph, "already up to date", "nothing to move", the preview error with Try again, the loading skeleton and "Could not save your choice".

### Behaviour: unchanged
- **Opening the dialog applies nothing.** It asks for a preview (`POST /api/adapt/preview`) only.
- **Only "Use the updated plan" applies**, with `POST /api/adapt/{id}/apply`. **"Keep my current plan" rejects**, with `POST /api/adapt/{id}/reject`.
- **Closing without choosing** (Escape, ×, or Close) sends neither. The plan stays stale and "See the update" is still offered.
- **Outdated preview** (409 `PREVIEW_OUTDATED`): the banner "Something changed while you were looking", a new preview, nothing applied, and the choice is offered again.
- **A failed choice** shows "Could not save your choice" and the dialog stays open.

### Keyboard and screen readers
- **Opening:** while the preview loads, focus is on the footer's Close. When the choices replace it, focus goes to "Keep my current plan".
  - Before 5.6 this happened by accident: React reused the Close button's DOM node for Keep. The 2-column grid wrapper broke that reuse, so focus fell back to the dialog itself. It is now set explicitly with a ref, and only when focus is on nothing, on the body or on the dialog.
  - Keep is the safe target: Enter there never applies a plan.
- **Tab:** Keep → Use → Close → Keep; Shift+Tab goes back the same way. Every control shows the 2 px pencil ring.
- **Escape** closes without a choice, and focus returns to "See the update".
- **What a screen reader gets:**
  - the dialog "Update your plan?", described by the summary line (for example "Moved (2) · Shorter blocks (1)");
  - headings (h3) for each kind and for "Still true after this change"; each section is named by its heading;
  - a tracked change is read as one phrase: "was Mon 14 Dec, 10:30, now Mon 14 Dec, 10:40". The visible struck-through pair and arrow are hidden from it, so it is not read as "deleted … inserted …";
  - triggers, each change's reasons and the "Still true" lines are lists;
  - the glyphs are decorative (`aria-hidden`).

### Design decisions and deviations
- **"Show {n} more" after 3 items (optional in the handoff) not built.** Every change stays visible before the student decides.
- **Board strings not built:** "Nothing applied yet", the "Because …" line under each group, "Either way, your log is saved.", "Everything due by … is still planned", and the desktop "Your week after this change" margin. They are illustrative in boards j09 / jd and not in §6.2.
- **Footer order kept Keep → Use** and the buttons stay in the footer on desktop, as the handoff says ("keep the footer buttons and their order"). The board shows Use first, and header buttons on desktop.
- **Old values are shown only for Moved and Same time, new length**, the two kinds whose change carries the old value. Shorter blocks, Starts small, More time, Added, Lighter day, Not planned this week and No longer needed keep their sentence. For these, the sentence is set in the new-value style as a plain span, not `<ins>`, because there is no old value to pair it with.
- **"What changed" stays a plain label** (`smoke-plan` reads it).
- **"Still true" placement:** after the verdict line, and only when there are changes. With "nothing to move" there is no change for it to qualify.
- **The group rule is 1.5 px**, which Chromium draws as 1 px at device pixel ratio 1 and 1.5 px at 2.

### Findings (not changed)
- **"Still true" shows the limits; it does not re-check the plan.** The lines come from the proposal's own limits, which the engine says it keeps. This step adds no check of its own. The audit checked every previewed proposal against them: at most 140 of 180 min a day, latest end 11:50, nothing on Sunday.
- **The baseline time-of-day issue reaches further after 21:00 on Saturday.** After 21:00 no step is left on Saturday, and "Next morning" is the Sunday rest day. So `a11y-audit` cannot open the Log dialog either (3 more failures than in 5.5), the Today screenshot script stops at its "earlier" state, and the shell audit's "tap on a control half behind the bar" needs a page long enough to scroll. The copies that start on Monday 14 Dec pass (below).

### Tests (2026-12-12; HEAD `591d804` + the 5.6 working-tree changes)
All runs below are on the final 5.6 code. The demo clock was Saturday 12 Dec, about 21:20–22:05 (Paris).

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 42/42 (34 + the 8 new `replan` tests) |
| `npm run build` | OK, 203 modules. `dist/` still contains none of `/dev/kit`, `/dev/shell` or the kit's strings |
| Replan dialog audit (scratchpad, new) | **530/530**, at 1280 (desktop), 768 (tablet), 390 (mobile) and 320. It covers:<br>- **12 states at each width:** 6 real previews (too big; low-energy check-in; new length; starts small; new day; welcome back) and 6 forced ones (up to date; nothing to move; preview error; loading; failed choice; outdated preview);<br>- **for each state:** axe 0; no sideways scroll; targets ≥ 44 px on phones and ≥ 24 px from 640; no guilt words; triggers, labels, titles and reasons unchanged; the visible change words equal to the `c6d61b2` text; the tracked style and its spoken form; glyphs and rules; 2 columns from 560 px; the "Still true" lines and that they hold for the proposal; footer order; equal phone buttons;<br>- **choices:** closing without choosing sends no apply or reject; Keep sends only reject (same version); Use sends only apply (version + 1); the outdated preview applies nothing and offers the choice again;<br>- **keyboard and screen reader:** at 1280 and 390, as listed above |
| Log dialog audit (5.5) | 290/290 (the copy that starts on Monday 14 Dec) |
| Today audit (5.4) | 409/409 |
| Other scratchpad checks (5.4) | later-check, fold-focus, slow-plan: all PASS (copies that start on Monday). Today screenshots: the run on Saturday night stopped at its "earlier" state (no step left today); the Monday copy generated every shot, axe 0 and no sideways scroll on each |
| Shell audit (5.3) | 262/265 on Saturday night: the 3 failures are "a tap on a control half behind the bar" at 768, 390 and 360, where the page was too short to put a control behind the bar. The Monday copy: 265/265 |
| KitPage audit (5.2) | 35/35 |
| `npm run e2e` (journey, unchanged; "See the update" → "Use the updated plan") | 10/10 (`--repeat-each=10`) |
| `smoke-phase3` / `plan` / `review` / `profile` | 18 / 14 / 28 / 20, all pass |
| `smoke-auth` | As before (only the expected 401) |
| `smoke-today` | **FAIL (exit 1): 2 passed, 7 failed, stopped at line 56.** The baseline issue. The same as in 5.4 and 5.5 |
| `smoke-judge` | **FAIL (exit 1): 8/10**, "Today has steps to log": the baseline issue. It has one check more than in 5.5 (7/9): "empty demo Today offers tomorrow morning", which runs only when Today is empty, and passed |
| `smoke-session` | **FAIL (exit 1): 0/2**, "Today offers a session on each step": the baseline issue |
| `a11y-audit` (all three viewports) | **FAIL (exit 1): 95/101**, 87 screens, 0 violations. The 6 failures, not scanned: the session screens and "today, log dialog" at each viewport (the baseline issue; after 21:00 "Next morning" is the Sunday rest day). "replan preview dialog" passed at all three viewports |
| `reflow-320` | **FAIL (exit 1): 7 page checks passed, then stopped at line 67**: the baseline issue |
| API log during all runs | 0 `ERROR`, 0 `WARN` |

*Diagnostic only, not a pass of the failing checks:* the scratchpad copies that move past Sunday ran on the 5.6 code:
- `smoke-today` 22/22 (including "See the update", then keeping the plan);
- `smoke-judge` 14/14;
- `smoke-session` 18/18;
- `reflow-320` 13/13;
- `a11y-audit` 113/113, 105 screens, including "replan preview dialog" and "today, log dialog" at all three viewports.

### Not done in 5.6 (by design)
- "Show {n} more" and the board items listed above.
- COPY_AUDIT (§6.2 strings), PROGRESS and the board wait for the owner's documentation authorisation.
