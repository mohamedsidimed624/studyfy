# Devpost submission — draft

Working draft of the Devpost entry (task 8.6). Fill every `[[...]]` before submitting, and re-check every claim against [PROJECT_BRIEF.md §6](PROJECT_BRIEF.md#6-claims-discipline). **The Ryze Submission ID is pasted into the Devpost form only. It never goes in this repository.**

---

## Tagline
A student planner that checks whether your week is sustainable before you commit, protects your rest, and replans with reasons, without cramming.

## Inspiration
Students plan more than they can sustainably do. When a day goes wrong, many planners either leave the unfinished work where it was or push it into the evening and the weekend. Time management is associated with wellbeing in students (a correlational meta-analysis: Aeon, Faber & Panaccio, 2021), and people tend to underestimate how long their own tasks will take (Buehler, Griffin & Ross, 1994). We wanted a planner that treats a student's limits as rules, not suggestions.

## What it does
- **Understands your limits.** A short onboarding asks for study days, a rest day, the most you'll study in one day, no study after a set time, session length, and what gets in the way. Everything is skippable.
- **Checks feasibility first.** Before scheduling, Studyfy says whether the week fits, is tight, or holds more work than time. If it doesn't fit, it names the deadline that doesn't fit and offers ways to make room. It never quietly overbooks.
- **Plans inside your limits.** Blocks never go past your daily maximum, rest days stay empty, evenings after your cut-off stay free, and breaks sit between blocks. Every block answers "Why here?".
- **Today.** Up to five small steps, a 10-minute first step for hard tasks, breaks shown, and "You've done enough for today".
- **Study session (optional).** Start a step from Today, choose how long to focus and how long to break, and the screen tells you when it's break time. There's no "right" length and nothing is enforced; the minutes you did are filled in when you log the block.
- **Adapts, with your approval.**
  - A three-tap check-in (time, energy, focus) can offer a lighter day.
  - Logging a block with a reason ("It felt too big", "Ran out of time"…) produces a replan preview: moved, shorter blocks, starts small, not planned this week. Each change has its reason.
  - Work that didn't happen is never stacked past your daily limit; anything that doesn't fit is shown as not planned this week, not crammed.
  - Nothing changes until you accept.
- **Weekly review.** Planned vs logged time, rest days kept, how long tasks really took against your estimates, and at most one suggestion. The suggestion never adds work, and you accept or keep it.
- **What Studyfy has noticed.** What you said next to what your logs show, once there's enough to say anything. Each fact is labelled by where it came from: what you said, what your logs show, or what Studyfy estimates.

## Try it (judges)
1. Open [[hosted URL]].
2. Create an account with any made-up email (no email is sent).
3. Tick the consent box and choose **Explore a demo week**. You get a fictional student's week, labelled as made-up on every screen.
4. Use **Next morning** in the demo bar, open the update, and accept it or keep your plan. Log a block as not done with a reason, or check in with low energy, to see the replan preview. **Start over** restores the week.

Or run it locally with Docker: write a `.env` file with two random secrets (the README gives a one-line command), run `docker compose --profile full up --build app`, then open http://localhost:8081.

## How we built it
- **Frontend:** React 18 + TypeScript, Vite, Tailwind, TanStack Query, Radix dialogs and tabs.
- **Backend:** Spring Boot 4 on Java 21, one deployable container serving the built frontend, PostgreSQL with Flyway migrations.
- **Planning and adaptation engine:** plain Java with no framework code. It is deterministic, and its rules are tested as properties: never over the daily cap, rest days empty, nothing crammed, same input → same plan, estimate calibration bounded.
- **Tests:** [[1057]] backend tests (unit, property and integration against a real database, plus a clearly labelled synthetic three-week simulation of 200 made-up students that checks the rules hold on every one of 4,200 plans), a Playwright end-to-end journey (register → onboard → plan → a block that didn't happen → preview → accept), and an axe-core accessibility audit of 35 screens and dialogs at three widths with zero WCAG 2.2 A/AA violations.

## Challenges
- Making "don't overbook" a rule the scheduler can't break, and still giving useful options when the week doesn't fit.
- Explaining every change in a replan in plain words. A review of real output caught a preview that said a block "moved" when only its length changed, so the engine learned the difference.
- Accessibility details that only showed up under audit: focus returning to the right button after a dialog closes, and accessible names that match the visible text.

## Accomplishments
- The full loop works end to end: check feasibility → plan → check in → log → replan preview → accept.
- Every scheduling decision carries a stated reason.
- Wellbeing rules are enforced in code and covered by tests, not just stated in copy.

## What we learned
[[Owner, in your own words: 2–3 sentences.]]

## What's next
A longer, properly designed study with more students before claiming any effect; calendar import; optional break notifications for when the study session is in another tab.

## Evidence and honesty
- Energy and focus are self-reported planning inputs, not health measurements. Studyfy does not diagnose anything.
- We make no claim that Studyfy reduces stress or improves grades.
- **User feedback:** [[If pilot sessions happened: "In a small qualitative pilot with n = N students (consented, pseudonymous), participants said …" with real quotes only. If none happened, say so plainly and delete this bracket.]]
- The weekly review's suggestion rules are documented design choices, not validated thresholds.

## AI disclosure
Built with AI assistance (Claude Code) for code generation, tests and documentation, reviewed and run by the developer. Studyfy uses no AI at runtime. Details: [docs/AI_USAGE.md](AI_USAGE.md).

## Built with
React · TypeScript · Vite · Tailwind CSS · TanStack Query · Radix UI · Spring Boot · Java 21 · PostgreSQL · Flyway · Playwright · axe-core · Docker

## Links
- Repository: [[public repo URL]]
- Hosted demo: [[hosted URL]]
- Video (≤ 3:00): [[YouTube/Vimeo URL]]

## Before pressing submit
- [ ] Submission ID pasted into the Devpost form (not in the repo)
- [ ] Track: Wellbeing & Productivity; prize opt-ins checked
- [ ] Every `[[...]]` filled; numbers match the latest test run
- [ ] Links open in a private window: repo, demo, video
- [ ] Video ≤ 3:00, public or unlisted, plays logged out
- [ ] Claims re-checked against PROJECT_BRIEF §6
