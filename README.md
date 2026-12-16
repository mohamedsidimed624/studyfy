# Studyfy — Your Personal Student Growth System

A student-aware planner that **checks whether your week is sustainable before you commit**, protects the rest you choose, and reshapes the plan — with clear reasons and your approval — when real life changes.

Built solo for **Ryze Hacks 2026**, track **Wellbeing & Productivity**, inside the hackathon window (Dec 10–17, 2026). Built with AI assistance, disclosed in [docs/AI_USAGE.md](docs/AI_USAGE.md).

## Why
Students routinely plan more than they can sustainably do, and rigid planners turn a missed task into guilt instead of a better plan. Studyfy treats your limits as **hard constraints inside the scheduler**: it never squeezes missed work into your rest, and it explains every decision. Most planners optimise how full your calendar is. Studyfy optimises for work you can sustain.

## What it does
- **Understands your limits.** A short, skippable onboarding covers study days, a protected rest day, the most you'll study in one day, no study after a set time, session length, and what gets in the way. Your profile labels every fact by where it came from: *what you told Studyfy*, *what your logs show*, or *what Studyfy estimates*.
- **Checks feasibility before scheduling.** The plan says whether your week fits, is tight, or holds more work than time. When it doesn't fit, it names the deadline that doesn't fit and offers ways to make room. Nothing extra is squeezed in.
- **Plans the week.** It schedules blocks inside your limits, with breaks and protected time. Every block has a "Why here?" explanation.
- **Today.** Up to five small steps, a 10-minute first step for hard tasks, scheduled breaks, and "You've done enough for today".
- **Study session (optional).** Start any step from Today. You choose how long to focus and how long a break to take; no length is presented as the right one. You can pause or stop early, the screen tells you when it's time for the break, and the minutes you did are filled in when you log the block. Nothing is enforced or scored.
- **Adapts with your approval.**
  - A three-tap check-in (time, energy, focus) can offer a lighter day.
  - Logging a block as partly done or not done, with a reason ("it felt too big"), leads to a **replan preview**: moved, same time with a new length, shorter blocks, starts small, not planned this week. Each change has its reason.
  - You accept or keep your current plan. Nothing changes until you choose.
- **Weekly review.**
  - Planned vs logged time, with blocks you didn't log kept separate (never assumed missed).
  - Rest days kept free, your daily limit, and how long your tasks really take compared with your estimates.
  - At most **one** suggestion, which never adds work, and which you accept or keep.
- **What Studyfy has noticed.** What you said next to what your logs show, shown only once there is enough logging to say anything.
- **Your data.** Download everything as JSON, or delete your account, at any time.

## Try it
- **Hosted demo:** the link is added at submission (see the Devpost entry).
- **Demo week (fastest):** create an account with any made-up email, tick the consent box, and choose **"Explore a demo week"**. You get a fictional student's week, clearly labelled as made-up, with simulated time. An empty Today screen also offers **"Try it with a demo week"**.
- **Seeing it adapt:** use **Next morning** or **+3 hours** in the demo bar. Log a block as not done with a reason, or check in with low energy, then open the replan preview and accept it or keep your plan. **Start over** restores the original week.

## Run it locally
You need Docker Desktop. For development you also need JDK 21 and Node 20.19+ or 22.12+ (required by Vite 7).

### Production container (judges)
First write a `.env` file with two random secrets (it stays on your machine; `.env` is never committed), then build and start. On macOS, Linux or Git Bash:
```bash
docker run --rm postgres:16-alpine sh -c 'echo JWT_SECRET=$(head -c 48 /dev/urandom | od -An -tx1 | tr -dc 0-9a-f); echo DB_PASSWORD=$(head -c 24 /dev/urandom | od -An -tx1 | tr -dc 0-9a-f)' > .env
docker compose --profile full up --build app
```
In Windows PowerShell:
```powershell
docker run --rm postgres:16-alpine sh -c 'echo JWT_SECRET=$(head -c 48 /dev/urandom | od -An -tx1 | tr -dc 0-9a-f); echo DB_PASSWORD=$(head -c 24 /dev/urandom | od -An -tx1 | tr -dc 0-9a-f)' | Set-Content -Encoding ascii .env
docker compose --profile full up --build app
```
Open http://localhost:8081. This builds the single production container (the React build served by Spring Boot) and starts it with its own PostgreSQL 16 database, with demo accounts enabled. No secret is stored in the repository: the container refuses an empty `JWT_SECRET` or `DB_PASSWORD`, or one published here. The database keeps the password it was first created with.

### Development
Run each line from the repository root, the last two in their own terminals:
```bash
docker compose up -d db                     # PostgreSQL on localhost:5433 (dev + test databases)
cd backend && ./mvnw spring-boot:run        # API on http://localhost:8080 (Windows: mvnw.cmd)
cd frontend && npm ci && npm run dev        # UI on http://localhost:5173 (proxies /api to 8080)
```
Development defaults match `docker-compose.yml`, so no `.env` is needed locally. See [.env.example](.env.example) for the variables.

| Variable | Purpose |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection |
| `JWT_SECRET` | Token signing key (≥ 32 random bytes). **Required in production;** under the `prod` profile an empty value or any value published in this repository is refused, and so is such a `DB_PASSWORD` |
| `CORS_ORIGINS` | Allowed browser origins (empty = same origin only in production) |
| `DEMO_ENABLED` | Labelled demo accounts and simulated time (on in development, off in production unless set) |
| `SPRING_PROFILES_ACTIVE` | `prod` in the container |
| `PORT` | HTTP port (default 8080) |

## Tests
| What | Command | Result at last run |
|---|---|---|
| Backend: planning engine (property tests for caps, rest, no-cram, determinism, calibration), insight rules, API integration tests on a real database | `cd backend && ./mvnw test` (needs `docker compose up -d db`; uses the separate `studyfy_test` database) | 1057 / 1057 |
| Frontend: types, build, unit tests | `cd frontend && npm run build && npm test` | OK, 58 / 58 |
| End-to-end: register → onboard → plan → a block that didn't happen → preview → accept; and the study session's 25 min focus choice, found by role and name whether it reads "25 min" or "25 min (as planned)" | `cd frontend && npm run e2e` (both servers running) | 2 / 2 |
| Browser smoke tests with screenshots | `node frontend/scripts/smoke-{phase3,plan,today,review,profile,judge,session,restday}.mjs <dir>` | 170 checks pass (see the note below) |
| Accessibility (axe-core, WCAG 2.2 A/AA) and responsive audit at 1280 / 768 / 360 px, plus 320 px reflow | `node frontend/scripts/a11y-audit.mjs <dir>`, `node frontend/scripts/reflow-320.mjs` | 0 violations on 108 screen scans (125 checks); 320 px: 13 / 13 |

**Dates in the browser scripts.** A new demo starts at the real date and time. On the demo week's rest day (a Sunday) Today has nothing to check in on, log or start, and late in a day nothing is left to log. So the scripts that test those controls first move the demo clock with "Next morning" until they're on a study day: the Today, judge and session scripts, the 320 px check and the accessibility audit's demo week. Each prints the day it used ([frontend/scripts/demo-day.mjs](frontend/scripts/demo-day.mjs)). `smoke-restday.mjs` checks Today on the rest day itself.

**Known limitation:** the profile script fails when the demo is created on a Sunday. The made-up past week then starts on its rest day, so "What Studyfy has noticed" holds back the weekly figure. The app behaves as designed. The details are in [docs/handoffs/IMPLEMENTATION_LOG.md](docs/handoffs/IMPLEMENTATION_LOG.md).

The backend suite also runs a **synthetic** three-week simulation: 200 made-up students under an assumed behaviour model. It checks that the rules hold on every one of 4,200 plans (0 violations). It is not evidence about real students: [docs/SIMULATION.md](docs/SIMULATION.md).

More detail: [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## How it's built
React 18 + TypeScript + Vite + Tailwind, React Router and TanStack Query. Spring Boot 4 (Java 21) as a single monolith, with PostgreSQL and Flyway migrations. The planning and adaptation engine is **pure Java with no framework code**: deterministic and property-tested. Authentication uses BCrypt password hashes and HS256 tokens that expire after 24 hours. Architecture and decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentation
| Doc | Contents |
|---|---|
| [PROJECT_BRIEF](docs/PROJECT_BRIEF.md) | Problem, positioning, rules, scoring, claims we can and cannot make |
| [PRODUCT_SPEC](docs/PRODUCT_SPEC.md) | Modules, journey, wellbeing rules, engine, Today screen, assessment |
| [RESEARCH](docs/RESEARCH.md) | Evidence table with verification status, competitors, impact evaluation |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Design direction, tokens, components, accessibility |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Stack, packages, data flow, decisions |
| [API_SPEC](docs/API_SPEC.md) · [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md) | Contracts |
| [ENGINE_WALKTHROUGH](docs/ENGINE_WALKTHROUGH.md) · [ADAPTATION_WALKTHROUGH](docs/ADAPTATION_WALKTHROUGH.md) | How the planner and the replanning work, step by step |
| [IMPLEMENTATION_PLAN](docs/IMPLEMENTATION_PLAN.md) · [TEST_PLAN](docs/TEST_PLAN.md) | Phases, critical path, tests |
| [PROGRESS](docs/PROGRESS.md) · [TASK_BOARD](docs/TASK_BOARD.md) · [phase reports](docs/phase-reports/) | Status and what was verified |
| [COPY_AUDIT](docs/COPY_AUDIT.md) | Wording rules: no guilt, no diagnosis, no streaks |
| [AI_USAGE](docs/AI_USAGE.md) | AI disclosure |

## Privacy
- Studyfy stores your profile answers, goals, tasks, plans, check-ins and what you log. Nothing else is collected.
- There are no analytics, no third-party services and no sharing.
- A study session's timer stays in your browser tab and is never sent to the server; only the log you choose to save is.
- You can export or delete everything from your profile.
- Demo accounts hold only made-up data and are labelled as such on every screen.

## Honesty notes
- Energy and focus are self-reported planning inputs, not health measurements.
- Studyfy does not diagnose anything and makes no claims that it reduces stress or improves grades.
- The weekly review's suggestion rules are documented design choices, not validated research thresholds.
- The synthetic simulation uses made-up students and an assumed model. It checks the engine's rules, not student outcomes.
- Any pilot findings are qualitative, from a small consented group, with the actual number of participants stated.

## Credits and licences
Studyfy is built on these open-source libraries (licences as declared by each package):

**Frontend:**
- React, React DOM, React Router, TanStack Query, React Hook Form (+ resolvers), Zod, Radix UI (Dialog, Tabs), Tailwind CSS, Vite, Vitest — MIT.
- TypeScript, Playwright — Apache-2.0.
- axe-core for Playwright — MPL-2.0 (development only).

**Fonts** (self-hosted from `frontend/public/fonts/`, unmodified as released, each with its licence file beside it; the app makes no request to a font service):
- [Newsreader](https://github.com/productiontype/Newsreader) by Production Type — SIL Open Font License 1.1. "Copyright 2020 The Newsreader Project Authors". Variable TTF files from the project's repository.
- [Source Sans 3](https://github.com/adobe-fonts/source-sans) by Adobe — SIL Open Font License 1.1, with Reserved Font Name 'Source'. "Copyright 2010-2022 Adobe". The variable WOFF2 file from release 3.052R.

**Backend** (the jars bundled in the server, checked against each package's POM or jar manifest):
- Spring Boot, Spring Framework, Spring Security, Spring Data JPA, embedded Apache Tomcat, Hibernate ORM and Validator, Flyway, HikariCP, Jackson, Nimbus JOSE + JWT, Micrometer, Byte Buddy, ClassMate, JBoss Logging, Apache Commons Logging, Log4j API (bridge only), SnakeYAML, JSpecify, Jakarta Validation and Inject APIs — Apache-2.0.
- PostgreSQL JDBC driver — BSD-2-Clause. ANTLR runtime (used by Hibernate) — BSD.
- Logback — EPL-2.0 or LGPL-2.1. SLF4J — MIT. Checker Framework qualifiers — MIT.
- Jakarta Persistence, Annotations and Transactions APIs — EPL-2.0 (with GPL-2.0 + Classpath Exception or EDL-1.0 alternatives). Jakarta XML Binding and its runtime (JAXB, TXW2, istack), Jakarta Activation, Angus Activation — EDL-1.0 (BSD-3-Clause style). AspectJ weaver — EPL-2.0.

Tests only (not bundled): JUnit — EPL-2.0; AssertJ — Apache-2.0; Mockito — MIT; Hamcrest — BSD-3-Clause.

**Container images:** `eclipse-temurin` (OpenJDK 21, GPL-2.0 with Classpath Exception), `node` (build stage only), `postgres:16-alpine` (PostgreSQL Licence).

These are summaries; each library's own licence file is the authority.
