# Phase 8 — Deployment & Submission (in progress)

_Started 2026-12-10._ Plan: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) Phase 8. Status: 8.2 and 8.3 done locally. 8.1 deploy waits for a hosting account. 8.4–8.6 are next.

## 8.2 README, credits and licences, final AI usage
**README** ([../../README.md](../../README.md)):
- why the app exists and what it does;
- how to try it: the hosted link is added at submission; the demo week;
- how to run it: one command for judges, and the development setup;
- environment variables;
- tests, with the result of the last run;
- how it's built, a docs index, privacy and honesty notes.

**Credits and licences:**
- The list matches the jars actually bundled in the server (`BOOT-INF/lib`) and the frontend's `package.json`.
- Each licence was read from the package's POM. When the POM didn't declare one (slf4j, JAXB, commons-logging), it came from the jar's manifest `Bundle-License` or its `LICENSE` file.
- Test-only libraries and container images are listed separately.

**[AI_USAGE.md](../AI_USAGE.md):**
- how AI output was checked;
- no AI at runtime;
- the optional P2 AI feature was not built.

**Corrections found while checking the README against the repo:**
- Vite 7 needs Node 20.19+ or 22.12+, not "20 or newer".
- The development commands are now run from the repository root in separate terminals. Before, a `cd backend` followed by `cd frontend` would fail in one shell.

### Clean-clone run (acceptance)
| Step | Result |
|---|---|
| `git clone` of commit 896429f into an empty folder | `mvnw` checked out with LF line endings (`.gitattributes`), so the Linux build stage can run it |
| `docker compose --profile full up --build` (the README command, unchanged) | Builds the frontend, then the backend, then the runtime image; database healthy; app started |
| `GET /api/health`, `/`, deep link `/plan` on :8081 | ok, 200 HTML, 200 (single-page routing works in the container) |
| `npm run e2e` against the clone's container | 1/1 |
| `smoke-today.mjs` against the clone's container (demo mode, simulated time) | 20/20 |
| `./mvnw test` from the clone | 1028/1028, 0 skipped |

The clone's containers, volume and image were removed afterwards.

## 8.3 Judge sandbox
Before this step, a judge had to sign up, answer or skip six onboarding steps, then find "Try it with a demo week" on an empty Today. That button also disappeared for anyone who had added a task during onboarding.

**Changes:**
- **Onboarding, step 1:** when demo mode is on, a **"Just looking around?"** block offers **Explore a demo week**.
  - It stays disabled until the consent box is ticked, because the account still stores data.
  - It saves consent and the time zone, loads the labelled demo week (which completes onboarding), and opens Today.
  - No new API: it reuses `POST /api/demo/seed`.
- **Today, nothing left for today, demo accounts only:** **Go to tomorrow morning** moves the simulated clock to 09:00 the next day.
  - This matters for judges who try the demo in their evening: before, they saw "Nothing planned for the rest of today" and had to find "Next morning" in the demo bar.
  - The label deliberately avoids the words "Next morning", so the existing test locators still match a single button.
- The fake-data notice is unchanged: the demo bar ("Demo account · made-up data") and the "Demo data" chip appear on every screen.

**Verification:**

| Check | Result |
|---|---|
| `smoke-judge.mjs` (new): sign up → consent → Explore a demo week → tomorrow → "It felt too big" → replan preview → accept → "Why here?" → Review → Profile, UI only, timed | 14/14. Sign-up to demo Today took 4.1 s; the whole tour took 9.9 s in the script |
| `smoke-phase3.mjs` (onboarding) | 18/18 |
| `smoke-today.mjs` | 20/20 |
| `npm run e2e` | 1/1 |
| `a11y-audit.mjs` at desktop, tablet and mobile (includes the new consent block and the evening Today with the new button) | 38/38, 31/31, 31/31: 90 scans, 0 violations, 0 notes |
| `reflow-320.mjs` pages and dialogs | 7/7, 3/3 |
| `tsc -b`, `vitest` | OK, 7/7 |

**Test reliability fixes.** The demo clock follows the real one, so late in the evening there are no blocks left today. Two scripts depended on the time of day:
- The audit skipped the log dialog without reporting it (87 scans instead of 90). It now opens the log dialog after "Next morning", and reports a FAIL if it still can't.
- The 320 px reflow check crashed looking for "Why here?". It now starts from the next simulated morning after 15:00, as `smoke-today.mjs` already did.

**Screenshots:** `design/screenshots/phase8/`:
- `judge-consent.png`, `judge-today.png`;
- `judge-morning-preview.png`, `judge-replan.png`, `judge-why-here.png`.

## 8.6 Devpost text (draft)
[SUBMISSION.md](../SUBMISSION.md):
- every section of the entry;
- judge instructions;
- an evidence and honesty section and the AI disclosure;
- a pre-submit checklist.

Placeholders (`[[...]]`) mark what only the owner can supply: links, the real pilot n and quotes, and "What we learned" in the owner's own words. The wording follows the app ("work that didn't happen") and PROJECT_BRIEF §6.

## Remaining
- **8.1 deploy (owner: hosting account):** then smoke-test the hosted URL from a clean browser, and put the link in the README and SUBMISSION.md.
- **8.4 demo script:** walk the demo week on screen, time each beat against 2:50, and plan 2 rehearsals.
- **8.5 video:** recorded by the owner, with captions.
- **8.6:** fill the placeholders, then submit at least 6 h before the hard deadline.
