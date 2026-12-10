# AI Usage Disclosure

Ryze Hacks allows AI coding assistants and AI APIs when their use is disclosed, and expects the developer to be able to explain the project. This file is a living log and is finalised in task 8.2.

## Tools used
| Tool | Used for |
|---|---|
| Claude Code (Anthropic) — Claude Sonnet 5.5 | Product research (web search summaries), planning, architecture, code generation, test generation, documentation, debugging, in this repository |

## How it was used
- **Planning and research:** before the event, Claude Code helped produce a product plan and a literature/competitor scan. The evidence table in [RESEARCH.md](RESEARCH.md) is snippet-level and explicitly tagged by verification status; items not verified are not cited.
- **Implementation:** Claude Code generated most of the code, tests and documentation inside the event window under the owner's direction. Commits carry a `Co-Authored-By` trailer.
- **Review and understanding:** the owner reviews the plan, the planner and the adaptation logic through explain-back checkpoints (tasks 4.10 and 5.9, with [ENGINE_WALKTHROUGH.md](ENGINE_WALKTHROUGH.md) and [ADAPTATION_WALKTHROUGH.md](ADAPTATION_WALKTHROUGH.md)). The owner is responsible for the final submission. Checkpoint status is in [PROGRESS.md](PROGRESS.md).
- **How AI output was checked:**
  - Every phase ends with tests run on a real database and in a real browser, plus a phase report of what was verified ([phase-reports/](phase-reports/)).
  - Reviewing screenshots of the running app caught defects the tests had passed, and they were fixed. Examples: a replan preview that blamed an old miss, a "Moved 09:00 → 09:00" entry, and a warning banner whose numbers contradicted its headline. They are listed in the phase reports.
  - Accessibility was checked with axe-core, not by eye alone.
- **Runtime AI: none.** Studyfy makes **no AI or LLM calls**. The planner and the adaptation engine are deterministic, tested rules. The optional AI recommendations feature (P2) was not built.

## Human-owned decisions
Product direction, track choice, scope, the claims we will and will not make, pilot participants and consent, and the final submission.

## Not AI-generated
Pilot observations and quotes (collected from real participants only), the owner's registration, Submission ID, and the demo recording.
