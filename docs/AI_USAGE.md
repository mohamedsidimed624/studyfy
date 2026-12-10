# AI Usage Disclosure

Ryze Hacks allows AI coding assistants and AI APIs when their use is disclosed, and expects the developer to be able to explain the project. This file is a living log and is finalised in task 8.2.

## Tools used
| Tool | Used for |
|---|---|
| Claude Code (Anthropic) — Claude Sonnet 5.5 | Product research (web search summaries), planning, architecture, code generation, test generation, documentation, debugging, in this repository |

## How it was used
- **Planning and research:** before the event, Claude Code helped produce a product plan and a literature/competitor scan. The evidence table in [RESEARCH.md](RESEARCH.md) is snippet-level and explicitly tagged by verification status; items not verified are not cited.
- **Implementation:** Claude Code generated most of the code, tests and documentation inside the event window under the owner's direction. Commits carry a `Co-Authored-By` trailer.
- **Review and understanding:** the owner reviews the plan, the planner and adaptation logic via explain-back checkpoints (tasks 4.10 and 5.9) and is responsible for the final submission.
- **Runtime AI:** the core planner and adaptation engine are **deterministic rules, no LLM calls**. Any optional LLM feature (P2) is off by default, receives no personal data, and has a deterministic fallback.

## Human-owned decisions
Product direction, track choice, scope, the claims we will and will not make, pilot participants and consent, and the final submission.

## Not AI-generated
Pilot observations and quotes (collected from real participants only), the owner's registration, Submission ID, and the demo recording.
