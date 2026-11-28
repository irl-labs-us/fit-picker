# Agent startup

Read these project controls before substantive work:

- `FRAMEWORK.md` (canonical specification)
- `docs/strategy/STRATEGY.md` (owner-approved strategy; drafts authorize no work)
- `docs/operations/CURRENT_CONTEXT.md` (current mission and unresolved decisions)
- `docs/CONTROL_MATRIX.md`
- `docs/governance/AGENT_GOVERNANCE.md`
- `docs/customer-feedback/BUILD_AGENT_INSTRUCTIONS.md` for customer-facing work
- `docs/design/AI_OUTPUT_DISCIPLINE.md` for AI-generated output

## How this repository is operated

- Operator mode `single-human`: Angela Orthmeyer is the only person who merges into `staging`. Agents never merge or mark a pull request ready.
- Agent sessions `parallel`: give every agent session its own isolated worktree and single-use branch. Never share a checkout between sessions.
- Before starting, list open pull requests and worktrees. If another session, yours or anyone else's, touches the same files, agree an order with its owner first: one writer per file scope.
- Open the pull request as a draft at the first commit so concurrent sessions are visible to everyone directing agents.

This file is generated from `.agentic-org.json`.
