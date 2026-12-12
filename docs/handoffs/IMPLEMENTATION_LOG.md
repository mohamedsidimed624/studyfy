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
