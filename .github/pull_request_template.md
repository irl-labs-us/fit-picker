## Outcome

<!-- State the requester-owned outcome, not merely the files changed. -->

## Coordination and scope

- Mission or case:
- Accountable owner:
- Writer scope:
- Independent reviewer:
- Expected overlapping files and owning writer:

## Branch integration

- Target branch and fetched base SHA:
- Reviewed head SHA:
- Readiness evidence:

Fits runs the Git operations covenant with a single human merge owner. Use the
trusted staging policy for the check and bind independent high-risk reviews to
the exact candidate commit.

## Changed-file manifest

<!-- List every path in the current base..head diff exactly once as: - `path/to/file` -->

## Authorized scope

<!-- Use exact paths or a directory prefix ending in /**. Bare ** is prohibited. -->
- Scope reference:
- Approved path: `path/to/file`

## Risk and review evidence

- Risk class: ordinary
- Reviewer:
- Reviewer independence: not-required
- Decision: <!-- Enter the actual reviewer decision. -->
- Reviewed head SHA:
- Policy/config version: <!-- Run python3 scripts/framework_config.py --repo . against the trusted base policy -->
- Evidence references:
- Decision timestamp:
- Decision expiry: None

## Evidence

- Tests and checks:
- Limitations or open gates:
- Deployment/production authority: None unless separately recorded
