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
**Update 2026-12-12:** approved by the owner and committed as `cc802eaced886ccc411926e46f2fbf9d8bf29d05` (`cc802ea`, 4 files). The owner explicitly approved:
- the tracked old/new value presentation;
- reasons shown as margin notes;
- the "Still true after this change" section;
- initial focus on "Keep my current plan";
- moving the wording into `lib/replan.ts` with its 8 unit tests.

The status line above is kept as it was written before the review.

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

## Step 5.7: Plan (with C2 goal labels on Plan, task 9.4)
**Status:** built and verified; **not staged or committed**. Work date 2026-12-12; the first verification ran on Sunday 13 Dec (Paris) from 00:46 to 08:34, with the computer asleep from 01:00 to 08:01. On 2026-12-13 the owner approved the `planToday` behaviour change and the overall direction, but not the commit, and asked for one visual fix first: awkward word fragments in the week grid at 1180–1280 px with the Notes column open. That fix (see "Narrow grid columns") was made and verified the same day from 12:38 (Paris); the results are under "Tests after the narrow-column fix". In a second review the same day the owner asked for long single words ("Mathematics", "Thermodynamics", "Microeconomics") to stay whole too, at 1180 px with the Notes column open, tested with the long-word account. That fix (see "Long single words") adds a tenth file, `components/MarginColumn.tsx`. It was verified from 13:36 (Paris); the results are under "Tests after the long-word fix". The commit waits for the owner's approval.

**Update 2026-12-13:** approved by the owner and committed as `f59a87adfec7048f5b8b2bbade561e6af3c33e1d` (`f59a87a`, 10 files). The status line above is kept as it was written before the review.

### Files
| File | Change |
|---|---|
| `pages/PlanPage.tsx` | Restyled to handoff §5.7, with the C2 goal lines from ENGINEERING_HANDOFF_NEXT_PHASE §5.2 (details below). Unchanged: the data hooks and requests, "first plan made automatically once", the loading skeleton, the error banner with Try again, the stale banner with "See the update" and the Replan dialog, the verdict titles, body, `byDeadline` and options text, the "Plan view" tabs, the "Choose a day" picker, the "Why here?" button names, dialog title, description and reasons, "Not planned this week", "Estimate used up", "How your profile shaped this plan" and the empty state |
| `lib/plan.ts` (new) | Four small helpers, so they can be unit-tested:<br>- `planToday`: the plan's "today", which is the demo's simulated date while the demo clock is active, otherwise the device's date (see "Design decisions");<br>- `openByDefault`: the days unfolded on phones and tablets: today and the next 2 days (from the first day if today is not in the plan);<br>- `firstUpcoming`: the first planned work block from today on, shown in the Notes column at 1440 px and wider before anything is picked;<br>- `weekFit`: from measured widths, whether the desktop week fits as seven columns with every title word whole, at which title size (13 or 14 px), each column's minimum width, and how wide the Notes column may stay (see "Long single words") |
| `lib/plan.test.ts` (new) | 12 tests:<br>- `planToday` (2): the simulated date during a demo, the device's date otherwise;<br>- `openByDefault` (3): today and the next 2 days, near the end of the plan, today not in the plan;<br>- `firstUpcoming` (2): the first planned work block from today on, skipping breaks, logged blocks and past days; `null` when nothing is left;<br>- `weekFit` (5), with the long-word week's measured widths: room at 1440 px (14 px, usual Notes width); 1180 px with the Notes column open (it narrows to 211 px, or 196 px with a 15 px scrollbar); a closed Notes column left alone; short words keep the usual Notes width; the day rows when seven long columns can't fit (beside the narrowest Notes column, and at 1024 px) |
| `components/MarginColumn.tsx` | Added in the second review:<br>- `MarginColumn` takes an optional `width` (px), which narrows the shell's Notes column while that page's notes show, and is removed when they go;<br>- `useNotesRow()` measures the row a page shares with the Notes column (its width and the gap), which depends only on the window;<br>- `NOTES_MIN_WIDTH` (184 px) and `notesUsualWidth()` (the same `clamp(240px, 24vw, 360px)` as AppShell's `aside`).<br>Nothing changes for a page that passes no width (Today, KitPage). `AppShell.tsx` is unchanged |
| `components/ui/RoomLine.tsx` | A `measure` prop: `'done'` (default, Today unchanged) or `'planned'` (a Plan day). With `'planned'` the meter's value is the planned time, not clamped, against the day's own limit (0 included), and the words are "{planned} planned · limit {limit}", or "No study time" when there is neither. The words now come from a new exported `roomLineWords`, which Today's default path uses with the same output as before |
| `components/ui/RoomLine.test.ts` | 4 new tests (4 → 8): a Plan day's value, words and unclamped overbooking; a day with no time; `roomLineWords` for Today, compact and Plan. The 4 existing tests are unchanged (only the import line gained `roomLineWords`) |
| `components/ui/index.ts` | Exports `roomLineWords` and the `RoomMeasure` type |
| `components/ui/Tabs.tsx` | Margin restyle of the shared pill tabs: `rule-strong` border on `sheet`; the active tab is ink with semibold text. Each tab is at least 44 px tall and 64 px wide below 640 px, and 36 px tall from 640 px. Used only by Plan and the dev KitPage. Roles, names and keyboard behaviour are Radix's, unchanged |
| `scripts/smoke-plan.mjs` | **Three new checks only** (C2 §5.3), plus one screenshot: "For: Pass Statistics 201 with a B+" on the demo's "Statistics problem set 5" row; the "Why here?" dialog shows "For your goal: Pass Statistics 201 with a B+"; "Chemistry lab report" (no goal) has no goal line. The 14 existing checks are unchanged (0 lines removed) |

No backend, database, migration, API or engine change. New visible strings: "For: ‹goal›" and "For your goal: ‹goal›" (ENGINEERING_HANDOFF_NEXT_PHASE §6), "{planned} planned · limit {limit}" (§5.7 item 2), "No study time" (a study day with no limit and nothing planned, for example late on a Saturday; before, the meter read "0 min of 0 min"), and the Notes column's "Why here?" eyebrow (the existing dialog title). One string lost its full stop to match SCREEN_SPECIFICATIONS: the day view's "Not one of your study days." is now the band label "Not one of your study days". New accessible names: none (the day meters keep "{weekday} load" and "Planned load").

### What the page shows
- **Header:** the "Your plan" eyebrow, the H1 "This week" (38 px on phones, 48 px from 1024 px), and the range line, unchanged.
- **Verdict sheet:** a `sheet` box with a 3 px left rule, sage for "This week fits", amber for "This week is tight" and "More work than time this week". The title is now an H2 (it was a paragraph). The body and "By deadline" (a `details` with a "›" marker and ruled rows) sit on the left. From 720 px of sheet width, "Ways to make room" (the existing `plan.options` as a plain list, with what each frees and the "What matters" line) takes the right column. No buttons were added (DD-13).
- **Week, from 1024 px:** a 7-column grid under a 1.5 px ink rule, with a hairline between days and today's column on `sheet`. Each day has:
  - a serif weekday, then "Today" or the date;
  - study days: "{planned} planned · limit {limit}", the compact room line, "Lighter day" when it applies, the blocks (start time, title, duration, with a pencil wash on the picked block), "Free" when nothing is planned, and the evening band "Free after 21:00" at the foot;
  - days off take a slim 44 px column with a full-height band whose label reads vertically in one line: "Rest day — protected" on rest days, "Not a study day" on the other days off;
  - the study days share the rest of the width, and no study column is narrower than its widest title word, so titles wrap between whole words only (see "Long single words");
  - "No study time left today" when there is none left.
- **A week whose words can't stay whole in seven columns** shows the day rows described next, on desktop too. In the test this was a week of seven study days that each hold a 14-letter word, at 1024, 1180 and 1280 px; it used the grid from 1366 px.
- **Week, below 1024 px (tablets and phones):** one ruled row per day. Today and the next 2 days start unfolded; the other study days fold to the heading, the load words and the room line, and open on tap. An unfolded day lists its blocks as ruled rows: time range, title, duration (with "short spaced review" and the status when they apply), and the goal line "For: ‹goal›" under the title. The evening band closes each study day. Rest and non-study days show their band.
- **Day view:** the "Choose a day" picker (pill buttons, today in bold), the ruled heading "Monday 14 December", the room line "Planned load", then the blocks as ruled rows: time range; title (17 px), duration and status; the goal line; the first reason as a margin note with the "Why here?" button; and a dashed break line "5 min break" between blocks. From 620 px of section width the row is 3 columns (time · block · note). Rest day: "Rest day — protected" with "Nothing is ever planned on your rest days."; evening: "From 21:00 — protected" with "Your evening stays free.".
- **Notes column (Week view only, from 1180 px):** the picked block's "Why here?" summary: eyebrow, title, "Mon 14 Dec · 09:00–09:40 · 40 min", and its first reason as a margin note. From 1440 px it is always shown, with the first upcoming planned block until one is picked. From 1180 to 1439 px it stays hidden until a block is picked. When the week grid needs the room to keep its words whole, the column narrows, down to 184 px, while it shows; otherwise it keeps its usual width (240–360 px).
- **"Not planned this week" and "Estimate used up":** dashed `rule-strong` boxes with the same content, each item as a ruled row "‹title› · ‹duration›" and its reason.
- **"How your profile shaped this plan":** a ruled H2, the same lines as a list, and "Change these on your profile". The card frame is gone.

### Behaviour
- **Unchanged:** the first plan is made once, automatically; an existing plan is never remade without a click; nothing in the stale/replan flow changed (opening "See the update" applies nothing; Keep keeps the version).
- **"Why here?" unchanged:** every work block is a button named "‹title› … Why here?" (the PINNED pattern), and it opens the dialog "Why here?" with the same description and reasons as a list. The only addition is the line "For your goal: ‹goal›" above the reasons, never in the description or a list item.
- **Picking a block for the Notes column (1180 px and wider):**
  - a click picks the block and opens the dialog; after the dialog closes, the column keeps that block;
  - keyboard focus (focus-visible only) picks it;
  - a real mouse movement onto another block moves the pick, but only while the column is already showing.
  - Two problems were found and fixed during this step. Mouse focus or hover used to open the column: that narrowed the grid between mousedown and mouseup, so the first click landed on another element. And scrolling under a resting pointer (or the grid reflowing under it) used to replace the clicked block with whatever passed under the pointer. Hover now needs actual pointer movement (`pointermove` with a non-zero movement), which scrolling does not produce.
- **Goal lines (C2):** the same `goalTitleFor` join as Today (`/api/tasks` + `/api/goals`, no backend). They appear in the rows below 1024 px and in the day view, outside every button, clamped to 2 lines with the full text in the DOM. The 7-column grid has none, as C2 §5.2 says. If goals or tasks fail to load there is no goal line and no error.
- **Changed (approved by the owner on 2026-12-13):** "today" on the Plan page is now the demo's simulated date while the demo clock is active (`planToday`). Before, the Plan used the device's date, so after "Next morning" the plan marked a different day as "Today" than the Today page did. Outside the demo nothing changes: `planToday` returns the device's date (unit test), as before.

### Keyboard and screen readers
- **Landmarks and names:** one H1; the verdict is a `status` with an H2; each day is a region named "Mon 14 Dec"; each study day has a meter "{weekday} load" whose value is the planned time and whose text says the limit; the tabs are a tablist "Plan view".
- **Folding (below 1024 px):** the day toggle is a button with `aria-expanded` and `aria-controls`; Enter and Space work; the folded list is `hidden`, so it is out of the tab order and the reading order.
- **Day picker:** a group "Choose a day" of 7 buttons with `aria-pressed`.
- **"Why here?":** Escape closes the dialog and focus returns to the block's button.
- **Focus:** every Tab stop shows the 2 px pencil ring.
- **Glyphs** ("›" markers) are `aria-hidden`.

### Design decisions and deviations
- **`planToday` (behaviour change, above; approved on 2026-12-13).**
- **The room line measures the planned time on Plan** (`measure="planned"`): the value is not clamped, so a day planned past its limit reads as one to `smoke-plan`'s "no day over its capacity" check, as the old `LoadMeter` did. Clamping it would have made that check pass by construction.
- **The room line draws the planned time as hatch on Plan**, because nothing is done yet and ink means "done" on Today. DESIGN_SYSTEM and the boards draw the planned part in ink. Changing it is one prop.
- **Phones fold with a disclosure button, not `details`/`summary`** (handoff §5.7 item 4). A folded day must keep its load words and room line visible; a `details` hides everything outside its `summary`, so they would have had to move inside the toggle button and become part of its name.
- **Tablets (640–1023 px) use the phone rows**, since the grid starts at 1024 px.
- **The grid shows the start time only** ("09:00"); the rows and the day view show the range ("09:00–09:40"). A study column is about 85–185 px wide between 1024 and 1439 px, and about 120 px from 1440 px, in the demo week: too narrow for a range.
- **Grid blocks are not separated by rules** (as on the boards); the rows and the day view are ruled.
- **Narrow grid columns.**
  - *First version (reviewed by the owner on 2026-12-13):* all 7 columns had the same width, about 70 px of band width at 1180–1300 px with the Notes column open. Titles hyphenated where Chromium could and otherwise broke inside the word, and the rest band's label was allowed to hyphenate or break so it stayed inside the band. The result was awkward fragments such as "Chemistr / y lab report" and "Rest / day — / pro- / tecte / d". The owner asked for a fix that keeps the Notes column and the responsive design.
  - *Fix (same day):*
    - **Days off take a slim column.** Rest days and days that are not study days are 3.5 rem (56 px) wide; the study days share the rest of the width equally. This is an inline `grid-template-columns` on the same 7-column grid.
    - **The day-off band's label reads vertically**, bottom to top, in one unbroken line: "Rest day — protected" or "Not a study day". Its text, and so what a screen reader reads, is unchanged. The phone and tablet rows and the day view keep the horizontal labels.
    - **Column padding follows the grid's own width** (a container query: 4 px a side below 860 px of grid width, 8 px from it) instead of the viewport, so the narrow state with the Notes column open gets the narrow padding.
    - **Titles wrap at word boundaries**, without hyphenation; durations never split; a word is broken only if it is wider than the whole column.
    - Titles stay 13 px below 96 px of column width and 14 px from it.
  - *Demo week, one rest day:* study columns are 138 px at 1180 px and 155 px at 1280 px before a block is picked. With the Notes column open they are 84 px at 1180 px, 97 px at 1280 px and 108 px at 1366 px, and 117 px from 1440 px. With no day off (all 7 study days), the narrowest is 80 px, at 1180 px with the Notes column open. No title word splits in the demo weeks at any tested width, before or after a pick.
  - *Limit left by that fix (owner's second review; resolved by "Long single words" below):* a single word wider than the narrowest columns was still broken inside its column; Chromium does not hyphenate capitalised words. In the long-word test account (scratchpad only), it happened:
    - at 1180 px with the Notes column open: "Mathematics", "Thermodynamics" and "Microeconomics" (90 px columns);
    - at 1280 px with the Notes column open: "Thermodynamics" and "Microeconomics" (105 px);
    - at 1366 px with the Notes column open: "Thermodynamics" (118 px);
    - at 1024 px: "Thermodynamics" (123 px).

    From 1440 px (129 px columns) nothing split. The pieces always stayed inside the column.
- **Long single words (owner's second review, 2026-12-13).**
  - *The request:* keep whole-word wrapping for grid titles at every supported width, including 1180 px with the Notes column open, and test it with the long-word account. Not by simply making titles 12 px, which would not fit all the tested words.
  - *Why the columns alone could not do it:* at 1180 px the Notes column's usual width is 283 px, which leaves the grid 561 px. The long-word week needs about 633 px: the widest word of each of its five study days ("Thermodynamics" 98 px at 13 px, "Microeconomics" 91, "Microeconomics" 91, "Mathematics" 72, "Thermodynamics" 98), plus 18 px around each title line, plus two day-off columns. A week of seven study days that each hold such a word needs about 820 px: more than the grid gets at 1024 px (728 px), and more than is left beside even a 184 px Notes column at 1180 px (660 px).
  - *Fix:*
    - **Measured column minimums.** The page measures each study day's widest title word in its own font, with canvas `measureText`, at 13 and 14 px, again once the fonts have loaded. It adds the 18 px around a title line, and also checks the load words' lengths ("2 h 20 min") and the "Lighter day" chip. Each study column is `minmax(<that width>, 1fr)`. Columns stay even while there is room; when there isn't, a column with a long word keeps its minimum and the others share the rest, so tight weeks have slightly uneven columns.
    - **One title size per grid:** 14 px when an even share gives each study column at least 104 px and the words fit at 14 px; otherwise 13 px. This is the same threshold as before, now the same for every column.
    - **The Notes column narrows when it must, on Plan only.** While it shows, it leaves the grid the width its words need, down to 184 px, through `MarginColumn`'s new `width`. This is below DESIGN_SYSTEM's 240 px, so it happens only when needed: the demo weeks never trigger it.
    - **The day rows as a last resort.** If even a 184 px Notes column would leave too little room, the week uses the existing ruled day rows on desktop too. Whole words, the Notes column, picking a block and "Why here?" work there as usual. The choice is made as if the Notes column were open, so picking a block never swaps the grid for the rows.
    - **Day-off columns are 44 px** (2.75 rem, from 56) with 2 px side padding, so the date ("19 Dec") stays on one line. The label chip keeps 1 px at its sides, so the hatch still shows on either side.
    - **Column padding is fixed at 4 px a side.** The first fix's container-query padding is gone, so the measured minimums always match the layout.
  - *What changes for the demo:* nothing in the Notes column, which keeps its usual width at every width. Study columns are 2 px wider (the slimmer day-off column), and the title sizes are the same as before at every tested width and state.
  - *Remaining limits:*
    - A week that cannot fit even beside a 184 px Notes column shows the day rows, not the grid (seven long-word study days at 1024, 1180 and 1280 px in the test).
    - In tight weeks the study columns are slightly uneven.
    - Until the web font has loaded, widths come from the fallback font; they are measured again when it loads.
    - A single unbroken string wider than a whole day row (a pasted link, say) would still break, as anywhere on the page.
- **The evening band "Free after HH:MM" stays on every study day** (the boards omit it; `smoke-plan` reads it).
- **Rest-day labels are the current ones** ("Rest day — protected", "Not a study day", "Not one of your study days"), as the handoff says. The boards' "Rest day · kept free" / "Kept free" are not used.
- **Notes column:** shows the first upcoming planned block from 1440 px before a pick; Week view only (the Day view already shows each block's reason in its own margin); no goal line in it. On Plan it may narrow below the usual 240 px, to 184 px, when the week grid needs the room (see "Long single words").
- **"Estimate used up" gets the same dashed box** as "Not planned this week".
- **The verdict title is an H2** (it was a paragraph), so the page has an outline. The day names in the grid and rows are region names, not headings, as before.
- **The "Why here?" reasons stay a bulleted list**, as in Today's dialog.
- **Board items not built** (illustrative or out of scope): choice buttons and "Save choice" (DD-13); the "Does it fit?" eyebrow; header totals ("14 h planned · your week 14 h · limit 3 h a day"); the legend note under the grid; the exam-day box; moving the tray and the profile lines into the margin.
- **The 1.5 px dashed border renders as 1 px** at device pixel ratio 1 (Chromium snapping), as noted for 5.6.

### Findings (not changed)
- **Two limits in the demo:** each day's limit is 2 h 20 min (the weekly 14 h over 6 study days), while "How your profile shaped this plan" says "At most 3 h on any day". Both are true, and Plan shows the engine's `capacityMin` as the handoff says, but a reader may see two different "limits".
- **`LoadMeter` and `ProtectedBlock` are no longer used by any screen** (only the dev KitPage). They stay for a later clean-up.
- **The Plan audit's overflow check missed one case:** before the fix, the rest band's label ran 13–16 px past the band's edge at 1180–1300 px with the Notes column open. A separate check now measures every band in the grid at 9 widths, with and without the Notes column (Tests). Since the narrow-column fix the label is vertical and that check still passes; a second check measures word splits and line counts (Tests after the narrow-column fix).
- **The Sunday baseline now starts at midnight.** On Sunday the demo's Today is the rest day from the start, so the Today screenshot script stops at its first check-in (no "Check in" on a rest day), one step earlier than on Saturday night.
- **Newly observed issue, needs a separate investigation: `smoke-profile` fails 19/20 on Sunday 13 Dec.** Recorded as the owner asked on 2026-12-13; not attributed to 5.7, as there is no evidence linking it to this step.
  - For a demo account seeded on Sunday 13 Dec, `/api/review/noticed` returns `daysCovered: 6` and `loggedMinPerWeek: null`. This was checked directly against the API, without the frontend.
  - So the profile reads "Not enough yet. This appears after a full week (6 of 7 days so far).", and the check "weekly: 6 h 30 min over 7 days" fails.
  - On Saturday (5.6) the same check passed.
  - This step changes no file that the profile uses (`ProfilePage`, `NoticedSection`, the API).
  - The cause was not investigated in 5.7. It may be date-dependent (a Sunday seed), but that is not established.
- **The computer slept during the final run** (Windows power events at 01:00 and 08:01 Paris, and again from about 08:34 to 09:57). The Replan audit was running and passed after the wake. The API log's only 2 `ERROR` lines are client connections dropped while a response was being written, within a minute of the first wake ("an established connection was aborted by the software in your host machine"), and its only 2 `WARN` lines are the database pool reporting the two clock jumps. The computer then restarted at about 10:35 (Paris). Docker Desktop did not come back on its own ("Docker Desktop is unable to start"); it was started with `docker desktop start`, and the database container with `docker start` at 12:30 (Paris), which reported it healthy on port 5433. The API and Vite were started again before the fix's verification.

### Tests on the first version (2026-12-13; HEAD `cc802ea` + the 5.7 working-tree changes, before the narrow-column fix)
All runs below are on the first reviewed 5.7 version, before the narrow-column fix; the fix's own runs follow in the next section. The demo clock followed real time. Typecheck, unit tests, build, the Today screenshots, later-check, fold-focus, slow-plan and the Today and Log audits ran on Sunday 13 Dec, 00:46–00:56 (Paris); everything else from 08:03 to 08:34, after the computer woke.

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 53/53 (42 + the 7 new `plan` tests + the 4 new `RoomLine` tests) |
| `npm run build` | OK, 204 modules. `dist/` still contains none of `/dev/kit`, `/dev/shell` or "Component kit" |
| Plan audit (scratchpad, new) | **1276/1276**. It covers:<br>- **States:** the demo week on Monday 14 Dec, the demo week at the real time, an on-track week (Mon–Fri study days, Sunday rest, a Saturday that is not a study day, "Nothing after 20:00", a very long goal title and a long task title), at 10 widths (1440, 1280, 1180, 1179, 1024, 1023, 768, 390, 360, 320); two intercepted ones (a tight week with "Not planned this week"; a day with no study time left, a lighter day and "Estimate used up"); loading, error with Try again, goals failing to load (no goal line, no error), and the empty state;<br>- **for each state and width:** H1, eyebrow and range; the verdict sheet (H2, 3 px rule in the verdict's colour, words unchanged, no choice buttons); one region per day; each study day's words and meter (value = planned, max = the day's limit, tick); rest bands with the current labels; "Lighter day" exactly on low-energy days; every block listed in time order; block names "…‹title›… Why here?" with no goal inside; goal lines (none in the grid, 2-line clamp); "Free after 21:00" on each study day; the grid from 1024 px and folding rows below it (today and the next 2 days open); "Today" on the plan's today; axe 0; no sideways scroll; targets ≥ 24 px; no guilt words; no page errors;<br>- **interactions:** the Notes column (hidden until a pick between 1180 and 1439 px, always shown from 1440 px; a hover alone neither opens it nor moves the grid; the first mouse click opens "Why here?"; the Day view does not use it); keyboard (43 Tab stops, each with the focus ring; Enter opens "Why here?", Escape returns to the block); folding (tap, Enter, Space, `aria-expanded`); the "Why here?" dialog at 5 widths (description, reasons as list items, "For your goal: …" above them, axe 0, Escape returns focus); the accessibility tree; "See the update" then Keep (same version, nothing applied); the first plan made once and never remade without a click |
| Rest-band check (scratchpad, new) | 12/12: at 1024, 1100, 1179, 1180, 1280, 1439, 1440, 1680 and 1920 px, and with the Notes column open at 1180, 1280 and 1439 px, every band's text stays inside the band |
| Notes pick check (scratchpad, new) | 9/9 at 1180, 1280 and 1440 px: after a click and Escape the column shows the clicked block; scrolling under a resting pointer keeps it; moving the mouse onto another block moves it |
| Replan dialog audit (5.6) | 530/530 |
| Log dialog audit (5.5) | 290/290 (the copy that starts on Monday 14 Dec) |
| Today audit (5.4) | 409/409 |
| Other scratchpad checks (5.4) | later-check, fold-focus, slow-plan: all PASS (copies that start on Monday). Today screenshots: the run at the real time (Sunday, 00:49) took its 7 width shots (axe 0, no sideways scroll) and stopped at its check-in shot, because a rest day has no "Check in". The Monday copy generated every shot, axe 0 and no sideways scroll on each |
| Shell audit (5.3) | **252/260 at the real time** (Sunday, 08:07). The 8 failures are on Today, the Sunday rest day: "Today's check-in sits in the Notes column" at 1440, 1280 and 1180 (no check-in on a rest day), and "focus never under the tab bar" at 1023, 768, 390, 360 and 320 (0 Tab stops in the page, the check needs 5). The Monday copy: 265/265 |
| KitPage audit (5.2) | 35/35 |
| `npm run e2e` (journey, unchanged) | 10/10 (`--repeat-each=10`) |
| `smoke-phase3` / `plan` / `review` | 18 / 17 / 28, all pass. `smoke-plan` is the 14 existing checks plus the 3 new C2 checks |
| `smoke-profile` | **FAIL (exit 1): 19/20**, "weekly: 6 h 30 min over 7 days": a newly observed issue that needs a separate investigation, not attributed to 5.7 (see Findings). It passed 20/20 on Saturday in 5.6 |
| `smoke-auth` | As before (only the expected 401) |
| `smoke-today` | **FAIL (exit 1): 2 passed, 7 failed, stopped at line 56.** The baseline issue (Sunday, the rest day). The same as in 5.4–5.6 |
| `smoke-judge` | 13/13 at the real time (Sunday, 08:20). Its conditional check "empty demo Today offers tomorrow morning" did not run (Today was not empty) |
| `smoke-session` | 18/18 at the real time (Sunday, 08:20) |
| `a11y-audit` (all three viewports) | 113/113 at the real time (Sunday, 08:21–08:27), 105 screens, 0 violations |
| `reflow-320` | **FAIL (exit 1): 7 page checks passed (including "plan, week"), then stopped at line 67**: the baseline issue |
| API log during all runs | 2 `ERROR` and 2 `WARN`, all from the computer sleeping (see Findings); none from a request the app handled |

*Diagnostic only, not a pass of the failing checks:* the scratchpad copies that move past Sunday ran on the 5.7 code:
- `smoke-today` 22/22;
- `smoke-judge` 13/13;
- `smoke-session` 18/18;
- `reflow-320` 13/13;
- `a11y-audit` 113/113, 105 screens.

### Tests after the narrow-column fix (2026-12-13, 12:38–12:58 Paris; HEAD `cc802ea` + the 5.7 working-tree changes)
All on the fixed code, run on Sunday 13 Dec with the demo clock at the real time unless a check says otherwise.

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 53/53 (7 files) |
| `npm run build` | OK, 204 modules. `dist/` contains none of `/dev/kit`, `/dev/shell`, "Component kit" or `ShellPreview`: the dev-only pages are still excluded |
| Plan audit | **1276/1276**: the same audit as above, at the same 10 widths, including 1180, 1280 and 1440 px |
| Grid readability check (scratchpad, new) | **248/248**, with one note: the long-word splits listed under "Narrow grid columns". It covers:<br>- **Accounts:** the demo week on Monday 14 Dec; the demo at the real time; the demo with all 7 days as study days; a test account with long words in its task and goal titles, one rest day and one day that is not a study day;<br>- **widths:** 1024, 1180, 1280, 1366, 1439, 1440, 1680 and 1920 px, before a block is picked and after (click a block, then Escape);<br>- **Notes column:** hidden before a pick from 1180 to 1439 px; the first upcoming block from 1440 px; the picked block after a pick;<br>- **titles:** no word split in the demo weeks; in the test account, a split word stays inside its column;<br>- **days off:** each band's label is vertical, on one line, and inside the band;<br>- **page:** no sideways scroll and no page errors;<br>- **day view at 1180, 1280 and 1440 px:** every goal line ("For: …") keeps whole words, takes at most 2 lines and is at least 13 px, and "Why here?" shows "For your goal: …" |
| Rest-band check | 12/12 |
| Notes pick check | 9/9 |
| `smoke-plan` | 17/17 |
| `smoke-judge` | 13/13 |
| `npm run e2e` | 10/10 (`--repeat-each=10`) |
| `a11y-audit` (all three viewports) | 113/113, 105 screens, 0 violations |
| `smoke-profile` (re-run to record its state) | **FAIL (exit 1): 19/20**, the same "weekly: 6 h 30 min over 7 days" (see Findings) |
| API log during these runs | 0 `ERROR`, 0 `WARN` |

**Not re-run after the fix:**
- the Replan, Log, Today, Shell and KitPage audits;
- the other smokes;
- `reflow-320`.

The fix changes only the week grid from 1024 px, in `PlanPage.tsx`. Their results on the first version stand in the table above, with the Sunday failures still recorded as failures: Shell 252/260, `smoke-today`, `reflow-320`, the Today screenshots at the real time and `smoke-profile`.

### Tests after the long-word fix (2026-12-13, 13:36–14:36 Paris; HEAD `cc802ea` + the 5.7 working-tree changes)
All runs are on the final code, on Sunday 13 Dec, with the demo clock at the real time unless a check says otherwise. The computer was put to sleep (lid or power button) from 13:39 to 14:06 (Paris), during the first Plan audit run; see the table.

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 58/58: the 53 before, plus 5 new `weekFit` tests |
| `npm run build` | OK, 204 modules. `dist/` contains none of `/dev/kit`, `/dev/shell`, "Component kit" or `ShellPreview`: the dev-only pages are still excluded |
| Plan audit | **1276/1276** (14:30–14:36), at 10 widths including 1180, 1280 and 1440 px. The first run stopped part-way (253 checks passed, none failed): a click timed out across the sleep, as the API log's 27-minute clock leap and the Windows power events show. It was run again in full |
| Long-word fit check (scratchpad, new) | **422/422 with headless Chromium's hidden scrollbars, and 422/422 with real 15 px classic scrollbars.** It covers:<br>- **accounts:** the demo week on Monday 14 Dec; the demo at the real time; the demo with all 7 days as study days; the long-word week from the owner's review (Mon–Fri study, Sunday rest, Saturday not a study day; "Psychology reading", "Mathematics problem sheet", "Thermodynamics revision", "Microeconomics essay", "Philosophy seminar notes"); seven study days that each hold a long word ("Thermodynamics", "Microeconomics", "Electromagnetism", "Pharmacology", "Biochemistry", "Neuroscience", "Mathematics");<br>- **widths:** 1024, 1180, 1280, 1366, 1439, 1440, 1680 and 1920 px, before a pick and after one (click a block, then Escape);<br>- **titles:** no word split across lines in any account, state or width, in the grid or the rows;<br>- **Notes column:** hidden before a pick from 1180 to 1439 px; the first upcoming block from 1440 px; the picked block after a pick; never narrower than 184 px nor wider than usual;<br>- **grid:** inside the page column; day-off labels vertical, on one line, inside the band;<br>- **page:** no sideways scroll and no page errors;<br>- **day view at 1180, 1280 and 1440 px:** goal lines keep whole words, take at most 2 lines and are at least 13 px; "Why here?" shows "For your goal: …" |
| Long-word week, real scrollbars | 1180 px before a pick: grid, 14 px titles, 156 px study columns. After a pick: grid, 13 px, Notes column 196 px (usual 283), study columns 117 / 110 / 110 / 91 / 117 px. 1280 px after a pick: Notes 296 px (usual 307). 1440 px: usual Notes width (346 px), 14 px, 131 px columns |
| Demo week, real scrollbars | The Notes column keeps its usual width at every width and state (283 px at 1180, 307 at 1280, 346 at 1440); study columns 84 px at 1180 and 96 at 1280 after a pick, 117 from 1440 |
| Seven long study days, real scrollbars | Day rows at 1024, 1180 and 1280 px (before and after a pick; the Notes column shows the clicked block); the grid from 1366 px, with the Notes column at 314 px at 1440 px |
| Rest-band check | 12/12 |
| Notes pick check | 9/9 |
| Today audit (5.4; `MarginColumn` changed) | 409/409 |
| Shell audit (5.3; `MarginColumn` changed) | **Monday copy 265/265.** At the real time (Sunday): **FAIL (exit 1), 252/260**, the same 8 Sunday failures as before: "Today's check-in sits in the Notes column" at 1440, 1280 and 1180 (no check-in on the rest day), and "focus never under the tab bar" at 1023, 768, 390, 360 and 320 (0 Tab stops on the rest day's Today) |
| `smoke-plan` / `smoke-judge` | 17/17 / 13/13 |
| `smoke-profile` | **FAIL (exit 1): 19/20**, the same "weekly: 6 h 30 min over 7 days", still the newly observed issue under Findings |
| `npm run e2e` | 10/10 (`--repeat-each=10`) |
| `a11y-audit` (all three viewports) | 113/113, 105 screens, 0 violations |
| API log | 1 `WARN`: the database pool reporting the 27-minute clock leap from the sleep. 0 `ERROR` |

**Not re-run after this fix:**
- the Replan, Log and KitPage audits;
- the other smokes;
- `reflow-320`.

Those pages don't use the changed code: `PlanPage`, `lib/plan` and `MarginColumn`, whose only other user, Today, passes no width and was re-run above. Their earlier results stand, with the Sunday failures still recorded as failures.

### Not done in 5.7 (by design)
- The board items listed under "Design decisions".
- Removing the now unused `LoadMeter` and `ProtectedBlock` (only KitPage uses them).
- Investigating the `smoke-profile` failure: a separate task.
- COPY_AUDIT ("{planned} planned · limit {limit}", "No study time", "For: …" and "For your goal: …" on Plan), PROGRESS and the board wait for the owner's documentation authorisation.

## Step 5.8: Review
**Status:** built and verified; **not staged or committed**, awaiting the owner's review. Work date 2026-12-13 (Paris). The owner authorised 5.8 after approving the 5.7 commit `f59a87a`. In review the owner approved the implementation in principle and asked for one test fix first: the project's accessibility scan never opened the Review tables. That fix adds a fourth file, `scripts/a11y-audit.mjs` (see "Accessibility scan fix").

### Files
| File | Change |
|---|---|
| `pages/ReviewPage.tsx` | Restyled to handoff §5.8 (details below). Unchanged: the data hooks and requests, every label and value and the functions that build them, the suggestion's accept and keep labels, the 409 toast and refetch, "You chose …" / "You kept …" with "See the update" and the Replan dialog, "Nothing to change this week.", the loading skeleton, the error banner with Try again, and the empty state |
| `scripts/a11y-audit.mjs` | The Review step only (owner's request). It now reaches each chart's views with the actual controls: the groups "Show planned and logged time as" and "Show blocks by time of day as" and their "Table" and "Chart" buttons. It checks `aria-pressed` and finds each table by its caption name, then scans the charts, both tables, and the charts again. A missing switch or table now fails instead of skipping the scan. No other step changed |
| `features/ReviewCharts.tsx` | The chart frame only: a ruled serif heading with the Chart / Table switch on its rule, the switch drawn like the Plan view tabs, and the rest day the chart already marks drawn as the hatched rest band. Unchanged: the palette, bars, markers, legend, scale, hover and focus breakdowns, both tables with their captions and `th scope`, and the figure captions |
| `docs/handoffs/IMPLEMENTATION_LOG.md` | This entry, and the 5.7 commit line above |

No backend, database, migration, API or engine change. No new visible strings. One new landmark: "How long your tasks took" is now a region named by its existing heading (it was a box with that heading).

### What the page shows
- **Header:** the "Weekly review" eyebrow, the H1 "Your last 7 days" (38 px on phones, 48 px from 1024 px, as on Today and Plan) and the range line, same words.
- **"This week in numbers":** four ruled rows, each with its label, its value (Newsreader 500, 22 px, tabular figures) and what it means, all unchanged.
  - Layout: one number per row when the page column is under 352 px (320 and 360 px phones), two from 352 px, four from 736 px. In practice (hidden scrollbars; a classic scrollbar moves these by its width): two on phones from 390 px, on tablets, at 1024 px, and beside the Notes column up to about 1410 px; four from about 1032 px to 1179 px, and from about 1411 px. The rows share one grid, so labels, values and meanings line up across a row when a label wraps.
  - A sage tick (the 5.2 tick icon) sits beside "1 of 1" when every rest day was kept free, and beside "Kept every day" when no day went above the limit. It is hidden from screen readers; the value's words say the same.
  - "Logged" and "Not logged" never get a mark; "Not logged" stays graphite and neutral.
- **The two charts:** each on a sheet, one under the other.
  - The title is a serif H2 on a 1.5 px ink rule, with the Chart / Table switch at the end of the rule. The switch is drawn like the Plan view tabs: at least 44 px tall on phones, 32 px from 640 px.
  - The rest day that the chart marks "Rest day · kept free" is drawn as the hatched rest band used on Today and Plan, its label on a sheet chip. "Not a study day" and "Nothing planned" stay plain text. The tables are not hatched.
- **The suggestion:** a sheet with a 3 px pencil rule.
  - The eyebrow "One suggestion · your choice" (now pencil, as on the boards), the title as an H2, then the detail.
  - The two buttons sit side by side with the same width and height; the wider label sets both. Below 256 px of sheet width (320 px phones) they stack, full width and the same size.
  - A hyphenated word in a label ("35-minute") never breaks at its hyphen. The label text, and so the button's name, is unchanged.
- **"How long your tasks took":** a ruled H2, the same intro, and each task type as a ruled row with the same words. The box around it is gone.
- **From 1180 px:** the suggestion slot and "How long your tasks took" sit in the Notes column. The slot is the suggestion, or "You chose …" / "You kept …" after an answer, or "Nothing to change this week.".
  - There the suggestion and "Nothing to change" drop their sheet, as Today's check-in does, because the column has its own pencil rule.
  - The "You chose …" / "You kept …" banners keep their sheet and coloured rule.
- **Below 1180 px:** the same content follows the charts.

### Behaviour: unchanged
- The same requests: `/api/review/week`, `/api/plan`, `/api/review/decision`.
- Accepting changes one profile setting and marks the plan out of date. Nothing moves until the student opens "See the update" and chooses "Use the updated plan"; there is no automatic replanning. Keeping changes nothing.
- A suggestion that changed since it was shown still gives the toast and the current review.
- Loading, the error with Try again, and the empty state are unchanged.

### Keyboard and screen readers
- **Headings:** one H1; H2s for the two chart titles, the suggestion's title and "How long your tasks took".
- **Landmarks:** "This week in numbers" (unchanged); "How long your tasks took" (new, from its heading); the Notes column from 1180 px.
- **Numbers:** a list of four items.
- **Chart switches:** unchanged, a group "Show … as" of two buttons with `aria-pressed`.
- **Tab order:** the first chart's switch and day rows, the second chart's switch, then the two suggestion buttons, below 1180 px and in the Notes column alike. Every stop shows the 2 px pencil ring.
- **The ticks** are `aria-hidden`.

### Design decisions and deviations
- **The suggestion now comes after the charts below 1180 px; before, it came straight after the numbers.**
  - This follows SCREEN_SPECIFICATIONS §10 (phone: numbers → planned and logged → one suggestion → how long your tasks took) and the phone board `j11-review`.
  - It is the same order the Notes column gives on desktop, where the column follows the page.
  - Moving it back is one line, if the owner prefers it near the top.
- **The whole suggestion slot moves to the Notes column**, not only the suggestion. Answering it there shows "You chose …" / "You kept …" in the same place, instead of a banner appearing somewhere else on the page.
- **The charts stack** (they sat side by side from 1024 px). Beside the Notes column the page column is 561–760 px wide, too narrow for two charts.
- **Numbers in one, two or four columns** depending on the page column, so "Kept every day" and its tick (162 px together) always stay on one line.
- **Values are Newsreader 500 at 22 px at every width, with tabular figures**, like DESIGN_SYSTEM's section titles. They were semibold (600), 20 px on phones and 24 px from 640 px. DESIGN_SYSTEM keeps 600 for Today's big number (the room left), and 24 px would wrap "Kept every day" in four columns at 1024 px.
- **The suggestion's buttons stack below 256 px of sheet width.** Side by side on a 320 px phone, "Use 35-minute blocks" would take three lines in a 118 px button.
- **The chart switch is 32 px tall on desktop** (the Plan tabs are 36 px), so the ruled heading stays compact.
- **Balanced wrapping (`text-wrap: balance`)** on the chart titles and the rest band's label. A 390 px phone gives "Planned and logged time, / day by day", not a lone "day". A 320 px phone gives "Rest day · / kept free", not a lone "free".
- **Board items not built** (illustrative or out of scope):
  - the "Kept this week" heading and its sentences ("Sunday stayed free"…; §5.8: no new wording);
  - "Why plans slipped this week" (C1, deferred) and the closing sentence with "See next week" (DD-14);
  - the boards' ink and outlined bars and "The full width is your 3 h limit" (the palette is unchanged, §2);
  - the "Show as a table" link (the existing switch is kept);
  - the H1 "Review" (the page keeps "Your last 7 days").
- **The 1.5 px rules draw 1 px at device pixel ratio 1** (Chromium snapping), as in 5.6 and 5.7.

### Findings (not changed)
- **`scripts/a11y-audit.mjs` never opened the Review tables** (fixed at the owner's request; see "Accessibility scan fix"). Its "review, table views" step clicked tabs named "Table". Review's switches are buttons in a group, so the loop ran zero times and that scan repeated the chart view; the screenshots of the run below show "Chart" pressed.
- **The "You chose …" banner keeps its own sage rule inside the Notes column's pencil rule.** It reads as a status message; it could drop its sheet like the suggestion if the owner prefers.
- **Clock-dependent results on Sunday 13 Dec.** `reflow-320` passed 13/13 in this run (21:56 Paris) but stopped part-way in 5.7 (08:34 Paris). The script moves the demo clock to the next simulated morning when the demo's time is 15:00 or later, so in the evening it tests Monday, not the Sunday rest day. This pass doesn't show that the Sunday baseline issue is gone.
- **The computer slept again** from 17:34 to 21:34 (Paris), as the Windows power events show, during a development run of the Review audit. That run finished after the wake (2316/2316) and was superseded. The API log's only `WARN` is the database pool reporting that clock jump. The final runs below started after the wake, at 21:46.

### Tests (2026-12-13, 21:46–22:05 Paris; HEAD `f59a87a` + the 5.8 working-tree changes)
All runs are on the final code, on Sunday 13 Dec, with the demo clock at the real time unless a check says otherwise.

| Check | Result |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 58/58 (7 files) |
| `npm run build` | OK, 204 modules. `dist/` contains none of `/dev/kit`, `/dev/shell`, "Component kit" or `ShellPreview` |
| Review audit (scratchpad, new) | **2365/2365**. It covers:<br>- **states:** the demo week (a suggestion, two estimate types, the rest day kept, no day above the limit) at 13 widths (320, 360, 390, 768, 1023, 1024, 1179, 1180, 1280, 1366, 1439, 1440, 1920); six intercepted states at 320, 390, 1024, 1180 and 1440 ("Nothing to change this week.", the rest day not kept with 2 days above, 1 day above, no rest days and no estimates, a time-of-day suggestion, a weekly-hours suggestion); after Keep (1440, 390, 1180); after Accept (1180, 390, 1024); a new student's empty state (390, 1440); loading; the error with Try again;<br>- **for each state and width:** one H1, eyebrow and range; the four numbers' labels, values and meanings equal to the pre-5.8 wording; a sage tick only on a fully kept limit, hidden from screen readers, beside the value; ruled rows; 1, 2 or 4 numbers a row by the page column's width, lined up across a row, every value on one line; both chart titles as serif H2s on the ink rule; the Chart / Table switches (pressed state, targets ≥ 44 px on phones); charts on a sheet; the palette unchanged (planned, logged, marker and track colours); the rest day as the hatched band with its label on a sheet chip, other days off as plain text; the suggestion slot and the estimates in the Notes column from 1180 px and after the charts below it; the suggestion's sheet and pencil rule (none in the Notes column), its detail unchanged, the two buttons with the exact labels side by side and the same size, stacked below 256 px, labels on at most 2 lines and never split inside a word; no word split in any heading, number or rest band, and no lone short word on a wrapped band label; no sideways scroll; no guilt words; axe 0; no page errors;<br>- **interactions at 390, 1180 and 1440:** both tables (7 and 3 rows, `th scope`, caption, no hatch, axe 0) and back; a focused day row shows its breakdown; keyboard order (the switches and day rows, then "Use 35-minute blocks", then "Keep 50 minutes"), every stop with the 2 px pencil ring;<br>- **Keep:** "You kept 50-minute blocks." in the Notes column; profile and plan unchanged;<br>- **Accept:** "You chose 35-minute blocks." and "See the update" in the Notes column; the plan keeps its version and is marked out of date; "See the update" opens the preview; "Keep my current plan" leaves the version unchanged |
| `smoke-review` | **28/28** (unchanged script: numbers, suggestion, chart rows by `div.relative.h-5`, "Rest day · kept free", hover breakdown, meters, estimates, table view, focus, Keep, Accept → "See the update" → "Use the updated plan" applies 35-minute blocks, empty state, mobile) |
| `smoke-judge` | 13/13 (the judge tour opens Review) |
| `smoke-profile` | **FAIL (exit 1): 19/20**, the same "weekly: 6 h 30 min over 7 days", still the newly observed issue under 5.7's Findings |
| Shell audit (5.3; opens Review at 1280, 768 and 360 with axe and the sideways-scroll check) | **Monday copy 265/265.** At the real time (Sunday): **FAIL (exit 1), 252/260**, the same 8 Sunday failures as before: "Today's check-in sits in the Notes column" at 1440, 1280 and 1180, and "focus never under the tab bar" at 1023, 768, 390, 360 and 320 |
| `reflow-320` | 13/13, including "review". Run at 21:56 Paris: the script tested the next simulated morning, Monday (see Findings). It is not evidence that the Sunday baseline failure is fixed |
| `reflow-320` copy that moves past Sunday (diagnostic) | 13/13 |
| `npm run e2e` | 10/10 (`--repeat-each=10`) |
| `a11y-audit` (all three viewports) | 113/113, 105 screens, 0 violations, including "review", "review, empty" and "review, table views". That last scan repeated the chart view (see Findings); superseded by the run under "Accessibility scan fix" |
| API log | 1 `WARN` (the clock jump from the sleep, before these runs), 0 `ERROR` |

**Not re-run for 5.8:**
- the Today, Plan, Log, Replan and KitPage audits;
- the other smokes.

5.8 changes only `ReviewPage` and `ReviewCharts`, which no other page uses. Their latest results stand, with the Sunday failures still recorded as failures.

### Accessibility scan fix (owner's review, 2026-12-13, 22:46–23:00 Paris)
- **The fix:** `scripts/a11y-audit.mjs`'s Review step, as listed under Files. The page and its semantics are unchanged (the switches stay buttons in a group with `aria-pressed`).
- **Results:** `node scripts/a11y-audit.mjs` at 1280, 768 and 360 px: **125/125, 108 screens, 0 violations, no sideways scroll** (it was 113 checks and 105 screens). The 12 new results are, at each width:
  - "both charts shown, each with its Chart / Table switch";
  - "the Table buttons show both tables";
  - "the Chart buttons bring both charts back";
  - the new scan "review, chart views again".
  "review" (the charts) and "review, table views" (now the two tables, with "Table" pressed) are scanned with 0 violations and no advisories at all three widths.
- **Negative control:** a scratchpad copy with one switch name deliberately wrong ("Show blocks by hour of day as"), run at 360 px. It exited 1, with the three Review navigation checks failing (37/40), so a missing control can no longer be skipped silently.
- **Not re-run:** the page code is unchanged since the 21:46–22:05 run above, so those results stand.
- **Seen in the table screenshots, not changed (it predates 5.8):** at 360 px the tables' cells wrap durations across lines ("1 h 30 / min"). The words stay whole, there is no sideways scroll, and the table markup is untouched in this step.

### Not done in 5.8 (by design)
- The board items listed under "Design decisions".
- COPY_AUDIT: 5.8 adds no strings. PROGRESS and the board wait for the owner's documentation authorisation.
- Step 5.9.
