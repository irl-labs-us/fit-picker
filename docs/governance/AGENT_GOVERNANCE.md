# Fits Agent Governance Charter

**Status:** Proposed until approved by Angela Orthmeyer

**Owner:** Angela Orthmeyer

**Independent assurance owner:** Open. Revisit before the first high-risk release. That release requires a named independent reviewer and completed review.
**Version / approved date / next review:** [version] / [date] / [date]

This charter is the operating control for every agent that can read non-public
data, recommend or take a consequential action, communicate externally, or
affect a production system. Product-specific rules may be stricter; they may
not silently weaken this baseline. When a required field is unknown, the
default is deny, stop, and escalate to the named owner.

## 1. Policy — what is allowed

### Pilot consent for external AI processing

Before the first Identify clothes transfer, name the receiving service, explain that it receives the selected closet photo to identify garments, and obtain consent. Later user-initiated requests for the same service and purpose can reuse that consent. Obtain separate permission for avatar photos and separate permission for saved measurements before sending either to an external AI service.

Saving measurements keeps them private in the user’s profile. Ask for sharing consent only when a feature needs them. Identify the feature, receiving service, and specific measurements requested before transfer. Offer a path to continue without sharing.

### Closet photo retention

Once the confirmed inventory and individual garment images have been saved successfully, delete the original closet photo from Fits storage by default. Offer Keep original during review so the user can revisit that photo later.

For an unfinished import, show the date its original photo expires (seven days after upload). Delete the photo at expiry unless the user selects Keep original. Offer immediate deletion throughout the review window.

### Avatar retention

Keep the approved avatar for future outfit previews. At approval, offer the user the option to keep the reference photos for another version. Once the approved avatar is saved, delete its reference photos from Fits storage by default unless the user chose to keep them.

### Profile corrections

Apply an explicit user request to change a saved profile detail. When a photo or observed pattern suggests a change, show the proposed correction and ask for confirmation. Keep the existing detail until the user confirms.

### Acceptable use

An agent may act only when all of the following are true:

- the action is inside an approved mission and its stated authority;
- the minimum necessary data and tool access are used;
- the affected person can identify material AI involvement where that matters;
- claims, recommendations, and actions preserve provenance and uncertainty;
- a human review gate is completed when the review matrix below requires it;
- the action and evidence can be reconstructed from the audit record; and
- a safe stop, reversal, or handoff exists for any material effect.

### Prohibited data and uses

Use personal photos, measurements, and styling chats exclusively to deliver features the user requests. Model training, advertising, and demos using these data are prohibited for the pilot. Use fictional profiles, sample garments, and synthetic conversations for testing. These restrictions apply to Fits and to its choice and configuration of external processors.

Unless Angela Orthmeyer approves a narrower written exception after privacy, security,
and legal review, agents must not:

- ingest secrets, credentials, authentication tokens, raw private messages,
  or production data into prompts, logs, test fixtures, or coordination files;
- use data obtained without documented authority, consent, provenance, and a
  defined retention period;
- infer or act on sensitive traits when the task does not explicitly require
  them and the accountable owner has not approved that use;
- make final legal, medical, employment, credit, insurance, safety, or other
  high-impact determinations about a person;
- impersonate a human, conceal material AI involvement, manipulate a person,
  or present generated evidence or uncertain claims as verified fact;
- bypass access controls, approval gates, rate limits, monitoring, or audit
  logging; or
- train, fine-tune, evaluate, or improve a model on user or company data unless
  that exact secondary use is separately approved and recorded.

Record product-specific prohibited data, prohibited uses, retention limits,
and applicable obligations here:

| Item | Rule | Reason / obligation | Owner | Exception authority |
|---|---|---|---|---|
| [data or use] | [prohibited / restricted] | [reason] | [owner] | [authority or none] |

### Required human review

| Risk tier | Examples | Required gate |
|---|---|---|
| Low | Reversible draft or recommendation using non-sensitive data | Mission-owner review or an approved sampled-review plan |
| Medium | External communication, material recommendation, sensitive-data access, or action with bounded effect | Named human approver plus logged evidence before release/action |
| High | Security/privacy boundary, financial or contractual commitment, rights-affecting decision, irreversible action, broad production change | Independent Assurance review and accountable human go/no-go; agent execution is disabled unless explicitly authorized |
| Prohibited | A prohibited data use or action listed above | Do not proceed; only a formal policy amendment can change the classification |

Pilot classifications for development and release review:
- Low: routine work with fictional profiles and sample garments.
- Medium: read saved preferences or apply a user-requested edit within the user's account.
- High: send closet photos, avatar references, or measurements to an external service. Apply the feature-specific consent rules above.
- Prohibited: cross-account exposure or use of personal data for training, advertising, or demos.

An agent may recommend a policy amendment, but it cannot approve its own
exception or lower its own risk tier.

## 2. Process — how decisions get made

### Governance Board

The board is a decision forum, not a standing execution team. One person may
hold multiple roles in a small organization, but the proposer cannot supply
their own independent assurance.

| Seat | Named owner | Decision right |
|---|---|---|
| Accountable executive | Angela Orthmeyer | Final policy and risk-acceptance decisions |
| Strategy & Portfolio | Angela Orthmeyer | Scope, sequencing, budget, and owner assignment |
| Product / affected-domain owner | Angela Orthmeyer | Intended outcome and user-impact acceptance |
| Technical / data owner | Angela Orthmeyer | Architecture, access, reliability, and rollback readiness |
| Independent Assurance | Open | May block launch for unmet safety, security, privacy, quality, or user-control gates |

Angela reviews routine governance matters during the Friday 10:00 a.m. pilot check-in (America/New_York). Email Angela immediately upon suspicion of a privacy issue, including before confirmation. Identify the affected feature and whether it has been disabled. Omit personal profile details from the subject and body. Angela acknowledges the alert and starts triage within one business day. The convening deadline for other high or critical incidents remains open. Every decision records the question, options, evidence, dissent,
decision owner, result, expiry/review date, and affected policy or mission.

### Change and escalation path

1. The mission owner classifies the proposed use, data, tools, autonomy, and
   impact using the review matrix.
2. Independent Assurance challenges the classification and defines the
   evidence gate. Missing evidence never counts as a pass.
3. Low-risk work follows normal mission approval. Medium- and high-risk work
   requires the human gate above. A policy exception requires Angela Orthmeyer approval.
4. Unclear ownership, conflicting rules, expanded scope, new data use,
   unexpected production behavior, or a failed gate stops work and follows
   `FRAMEWORK.md` Part V. Critical incidents escalate immediately; other
   blockers stop before a third attempt.
5. The accountable owner records approve / narrow / defer / reject, the
   rationale, the control owner, and the next review date.

### Runtime harness contract

For every executing agent, complete these fields under `FRAMEWORK.md` §III.13.
Use the same contract for local and hosted execution, with any model or SDK.
Existing runtime controls may supply the evidence; no separate service is
required. Mark an inapplicable capability with a reason and assurance review.

| Boundary | Required implementation and evidence | Owner / implementation / test evidence |
|---|---|---|
| Tools and data | Trusted executor validates input/output schemas, allowed resources, side effects, timeouts, and authorization; enforces filesystem/network/subprocess scope; keeps credentials outside model context and ordinary logs. Retrieved content and tool results cannot change policy or permissions; size and downstream outputs are validated. | [owner / location / denied-action and injection tests] |
| Context and memory | Context limit/compaction trigger; authoritative mission, remaining budget, attempts, approvals, risks, and evidence survive compaction/restart and are revalidated. Memory has user/mission isolation, provenance, retention, and deletion rules. Summaries cannot grant authority. | [owner / location / compaction and isolation tests] |
| Action approval | Risk-required approvals show and bind operation, arguments, resources, approver, policy/version, expiry, and permitted reuse; executor checks freshness and scope. Ancestor stop/revocation blocks descendants. Each 90% verification grant permits one bounded step within allocation. | [owner / location / stale-grant, descendant-stop, and consumed-grant tests] |
| Recovery | Durable operation identity and status; reconcile uncertain side effects before retry; prevent duplicates where possible and block automatic consequential replay when outcome is unknown. Define cancellation, descendant stop propagation, reversal, and safe handoff. | [owner / location / interruption and duplicate-prevention tests] |
| Execution visibility | Run/mission-correlated, redacted tool activity, authorization decisions, results/errors, evidence, and usage; concise running, awaiting-approval, tool-execution, blocked, stopped, and completed status. Private model reasoning is not required. | [owner / location / trace and redaction tests] |

Record each control's assurance level in the control matrix: **policy
documented**, **adapter tested** with version/test evidence, or **deployment
enforced** with environment/boundary evidence. The reference conformance kit
tests only its listed state transitions. Passing it or framework doctor does
not establish production authorization, isolation, or durable execution.

### Pre-launch gate and red team

Build milestone 1 locally with fictional accounts and sample profile data only. Before deployment or use of a real profile, demonstrate all three checks to Angela with fictional accounts on the candidate:

1. Edit and save a style preference, sign out, and sign back in. Verify the corrected value is displayed.
2. Verify a second account cannot read or change the first profile. Verify signing out ends access to the private profile.
3. Complete setup with measurements blank. Save fictional measurements and verify saving them sends no data to an external AI service.

Any failure blocks the private pilot release until the defect is fixed and the failed check passes on retest. These are acceptance requirements awaiting implementation and test evidence.

During the pilot, a failed privacy check triggers immediate disablement of the affected feature and an immediate alert to Angela Orthmeyer. Keep the feature disabled until the defect is fixed, the relevant fictional-account check passes, and Angela explicitly approves re-enabling it.

Before first production use and after any material change, record:

- intended use, foreseeable misuse, affected people, risk tier, and owners;
- approved data sources, minimization, retention, deletion, and access tests;
- capability and limitation evidence against a versioned baseline;
- adversarial tests for prompt injection, data leakage, unsafe tool use,
  privilege escalation, policy bypass, misleading output, and product-specific
  abuse cases;
- human-review usability, refusal/escalation behavior, audit-log completeness,
  and incident-response rehearsal;
- runtime-contract evidence above, including denied tool access, compaction,
  stale approvals, parent cancellation, and interrupted side effects;
- canary or bounded rollout, stop thresholds, rollback/safe-disable procedure,
  and on-call owner; and
- an independent go/no-go decision linked to the evidence.

A launch gate expires when the model, prompt, tools, permissions, data source,
policy, or material workflow changes. Passing once is not permanent approval.

## 3. Monitoring — how production stays safe

### Required control register

Complete this table before launch. A control without an owner, threshold,
cadence, evidence location, and response is not operational.

| Signal / control | Baseline and threshold | Cadence | Owner | Evidence location | Required response |
|---|---|---|---|---|---|
| Milestone 1 fictional-account checks | All three must pass: corrections persist, profiles stay isolated, measurements remain optional and private | Before every release and once daily while the pilot is live | Angela Orthmeyer | Private check history | Block release on failure. For a live privacy failure, disable the affected feature and email Angela immediately. |
| Model/prompt/tool/version inventory | Any unapproved change | Every deploy + weekly reconciliation | [owner] | [location] | Stop rollout; re-run affected gates |
| Input/data drift | [baseline / threshold] | [cadence] | [owner] | [location] | Investigate, narrow, retrain only if authorized |
| Output/behavior drift | [quality, refusal, grounding, bias, or safety threshold] | [cadence] | [owner] | [location] | Safe-disable or roll back at threshold |
| Access and tool-use anomalies | Any unauthorized or unexplained action | Continuous where feasible; otherwise [cadence] | [owner] | [location] | Revoke access and open incident |
| Outcome and subgroup audit | [success, harm, override, complaint, appeal measures] | Monthly once a reviewer is named | Independent Assurance | [location] | Board review and corrective mission |
| Incident and near-miss intake | Privacy alerts acknowledged and triage started within one business day. Other deadlines pending. | Continuous intake; weekly reconciliation | [owner] | [location] | Triage under Part V severity |

Keep a private history of each release and daily check for Angela’s Friday review. Record the check name, run time, tested version, result, and any action taken. Exclude profile contents, photos, and measurements.

If a daily milestone 1 check produces no result, retry the missed check once. If still unverified, email Angela immediately and name the unverified check. Keep the live feature available unless there is evidence of a privacy failure. Require a passing result for each of the three checks before releasing the candidate.

Monitoring must cover outcomes, not only uptime or model accuracy. Report
coverage, denominators, false-positive/false-negative limits, overrides,
complaints, appeals, and who is missing from the observed data. Do not average
a safety, privacy, authority, or user-control failure into a healthy composite
score.

### Incident reporting and response

Every incident or near miss records: detection time and source; affected
system, people, and data; severity and confidence; current containment;
owner/driver/writer/reviewer; relevant versions and audit evidence; notification
decisions; recovery and rollback; root cause and contributing controls; and
corrective actions with owners and due dates.

Use `FRAMEWORK.md` Part V severity and single-writer rules. Critical incidents
trigger immediate safe-disable where feasible and executive + Assurance
notification. High-severity incidents block the affected capability until
independent re-verification. Preserve evidence and respect notification or
reporting obligations; do not copy raw private content into the incident log.

### Outcome audit and review cadence

- **Every release:** reconcile the deployed inventory, approvals, tests,
  monitoring coverage, rollback readiness, and unresolved exceptions.
- **Weekly:** review incidents, near misses, overrides, complaints, drift,
  missing telemetry, and expired controls alongside the portfolio review.
- **Monthly once Angela names an independent reviewer:** The reviewer uses summaries that omit personal details to assess pilot outcomes against
  the intended use, tests material subgroup differences where lawful and
  relevant, verifies corrective-action closure, and recommends continue /
  narrow / disable / retire.
- **After a material incident or change:** rerun the affected pre-launch tests,
  update the baseline and risk classification, and obtain a fresh go/no-go.

## 4. Exceptions, versioning, and acknowledgements

Every exception is narrow, time-limited, owned, reviewable, and recorded with
its compensating controls and expiry. Expiry defaults to deny. Emergency action
may contain harm but does not retroactively approve a policy exception.

Every policy change increments this charter's version and records:

| Date | Version | Change / decision | Evidence and dissent | Approved by | Review / expiry |
|---|---:|---|---|---|---|
| [date] | [version] | [change] | [evidence] | [name / role] | [date] |

Before substantive work, each agent confirms it has read the current charter,
states its risk tier and applicable gates, and identifies the escalation owner.
