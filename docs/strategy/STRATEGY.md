# Fits Strategy Constitution

Status: Initial private pilot strategy  
Owner: Angela Orthmeyer  
Approved date: 2026-11-28  
Version: v1.26

## Vision

Help the founder get dressed faster and discover combinations she wants to wear, using her own clothes and the realities of her day.

## Two-sentence crux

Repeatedly explaining which jeans she owns and which sweater she wore yesterday makes a morning with a stylist more work than it should be. The pilot must show that remembering these details can save time and surface pairings she would have missed.

## Diagnosis

In daily styling chats, garment corrections were forgotten, suggestions returned to familiar combinations, and forecasts sometimes missed the hours spent outside. The founder had to supply the same context across sessions.

## Guiding policy

Among looks that suit the day's activities, weather, and comfort needs, give a fresh pairing the primary spot unless the user requests a favorite. Ask about ownership before suggesting a purchase.

## Human-in-command boundary

Save direct statements about ownership, wear, and preferences. Apply direct requests to edit saved details. Ask before changing any profile detail based on a photo or inferred pattern. Users choose which measurements to share, what they wear, and what they buy. The founder approves changes to pilot goals, priorities, and rules.

## Near-term strategic objectives (ordered, not a list of equals)

1. Earn trust in memory. Begin with a private account and editable profile. Add a persistent closet with user-confirmed corrections.
2. Make dressing faster and introduce fresh combinations through one primary fit and two justified alternatives.
3. Improve rotation using a diary that distinguishes actual wear from suggestions and records the pieces worn after swaps.

This order follows the founder's experience with repeated corrections. Good suggestions depend on accurate records, and rotation improves as real wear accumulates. Revisit the sequence after one week of daily use. Evidence so far comes from a single user.

## Product model / core mechanism

Angela Orthmeyer owns the complete pilot journey across four stages:

1. Set up my profile.
2. Build my closet.
3. Dress for my day.
4. Remember what I wore.

A profile can start without a style label. After closet import, offer two or three playful interpretations, each grounded in identifiable pieces and any relevant context the user shared. The user can choose one for their profile, apply it only to the pieces shown, or dismiss it. Only an explicitly confirmed profile preference carries over to the rest of the closet.

Each account owns its profile, optional dimensions and brand sizing, preferences, closet, and history. Enter pieces by photo or by name, review uncertain identifications, and reuse that inventory across sessions and seasons. A missing inventory entry leaves ownership open.

Turn daily plans into an editable timeline. Show forecasts for relevant times, including travel, and identify which pieces to keep or change between activities. Explain each option and allow individual swaps. Include optional avatar previews in the pilot. Offer seasonal and travel capsules in milestone 5.

A laundry action should temporarily remove a garment from circulation. Support an optional laundry interval and return the garment automatically once the interval has elapsed.

## Current non-priorities

Defer mirror-selfie feedback, calendar sync, and shopping lists. Start with one user while keeping other accounts' data isolated.

## Evidence required for the next strategic decision

After a week, review whether the founder got dressed faster, wore at least one combination she would not have thought of, and could correct a detail once and rely on it thereafter.

## Strategy quality tests

- Specific claims: repeated corrections and repeated pairings can be checked against real mornings.
- Mechanism: persistent corrections, timed weather, and separate recommendation and wear records support the intended outcomes.
- Actual obstacle: the daily flow reuses the closet and draws on prior wear without requiring the user to recap either.
- Ordered priorities: establish reliable memory, deliver daily picks, then improve rotation with wear history.

## Governance

Weekly pilot review (proposed): Angela Orthmeyer meets solo on Fridays at 10:00 a.m. in America/New_York.

Angela Orthmeyer holds all three pilot leadership roles. As Principal, she approves changes to goals, priorities, and rules. As Strategy & Portfolio Lead, she reviews evidence, proposes work order, and maintains the decision history. As Merge Steward, she decides which code changes enter the shared branch. Record the role in which she makes each decision. Record each approved strategy change with its date, version, rationale, and approver.

## Decision history

<!-- Each approved setup decision is recorded below. -->

| Date | Version | Decision | Evidence/rationale | Approved by |
|---|---|---|---|---|
| 2026-11-28 | v1.0 | Start with a private single-user pilot and account-scoped data. Build memory, daily picks, then wear-based rotation. | The founder repeatedly had to restate ownership and recent wear. | Founder |
| 2026-11-28 | v1.0 | Give speed and discovery equal weight. Offer a primary fit and two alternatives with timed forecasts. Favor a fresh pairing unless a favorite is requested. | Days can span a morning walk, indoor work, and an evening outing. | Founder |
| 2026-11-28 | v1.0 | Reuse seasonal inventory, confirm ownership before purchase suggestions, and ask before saving inferred preferences. | Partial inventories and one-off choices leave room for incorrect assumptions. | Founder |
| 2026-11-28 | v1.0 | Include travel capsules in milestone 5 and retain avatar previews in the pilot. Defer selfie feedback, calendar sync, and shopping lists. | Founder selected these capabilities during scope review. | Founder |
| 2026-11-28 | v1.0 | Return laundry items to circulation automatically after the user's interval. | The founder wants to mark items dirty once without a second clean-up action. | Founder |
| 2026-11-28 | v1.0 | Review the three first-week signals and retain founder approval with a dated decision history. | Success depends on time saved, a fresh pairing actually worn, and durable corrections. | Founder |
| 2026-11-28 | v1.0 | Name Angela Orthmeyer as Principal, Strategy & Portfolio Lead, and Merge Steward. | Angela confirmed she will hold all three roles for the private pilot. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Assign Angela ownership across all four journey stages. Defer separate research until the first week of use identifies a question. | Angela confirmed the journey and reported no open research decision before milestone 1. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Adopt the default budget thresholds for each approved allocation. | Report progress and forecast at 50%, freeze scope at 75%, stop substantive work at 90%, and end work under that allocation at 100%. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Set the proposed solo weekly review for Fridays at 10:00 a.m. New York time. | Angela selected the cadence and attends as Principal and Strategy & Portfolio Lead. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Use irl-labs-us/fit-picker, with staging for testing and main for the pilot Angela uses. | Angela confirmed the repository and the purpose of each branch. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Use the lightweight framework profile for the private pilot. | Angela selected short milestone briefs for the pilot. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Use single-human integration with parallel agent sessions. | Angela is the sole Merge Steward and may run two Codex chats on Fits at once. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Require independent review before merging changes under `src/auth/`, `src/shared/`, or `db/`. | Angela approved the shared paths for the pilot. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.0 | Use the fit-picker reporter namespace and record only summaries of what went wrong. Exclude exact measurements and sizes, personal photos and private image links, precise locations and routines, and raw styling conversations. | Angela approved these boundaries for pilot feedback intake and review. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.1 | Replace the open-ended onboarding style question with optional closet-informed style discovery after import. | Angela wants the fun of discovering a style through her clothes. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.2 | Offer two or three garment-based style takes with a choice of profile-wide or piece-specific scope. | Angela wants to choose what feels like her and acknowledge influences that apply only to particular clothes. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.3 | Require each style take to name specific pieces and make a distinct observation. Cut generic labels. | Angela approved the review criteria for closet-informed style suggestions. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.4 | Assign final sign-off on pilot wording and visuals to Angela Orthmeyer. | Angela confirmed the design approval role. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.5 | Use first-use consent for Identify clothes, naming the receiving service and purpose. Obtain separate permissions for avatar photos and saved measurements. | Angela confirmed the boundaries for external AI processing. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.6 | Keep confirmed inventory and individual garment images. Delete the original closet photo after confirmation unless the user chooses to keep it. | Angela wants reusable garment images and the option to revisit a closet photo. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.7 | Expire unfinished closet photos seven days after upload. Display the expiry date and offer early deletion or Keep original. | Angela confirmed the review window and controls. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.8 | Keep saved measurements private. At point of use, name the receiving service, list the requested measurements, and offer a way to continue without sharing. | Angela confirmed feature-specific disclosure and choice. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.9 | Keep the approved avatar for outfit previews and delete its reference photos upon approval unless the user chooses to keep them. | Angela wants reusable previews and the option to make another version later. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.10 | Apply explicit profile edits directly and require confirmation before saving a change inferred from photos or patterns. | Angela confirmed that her saved details take precedence over inferences. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.11 | Limit personal photos, measurements, and styling chats to requested features. Prohibit training, ads, and demos with these data. Use fictional profiles and sample garments for testing. | Angela approved the pilot data-use boundary. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.12 | Adopt the four pilot risk levels in the governance charter and retain the agreed feature-specific consent rules. | Angela approved the classifications for development and release reviews. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.13 | Leave the independent reviewer role open and revisit it before the first high-risk release. | Angela deferred naming a reviewer and retained the independent release review requirement. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.14 | Name Angela Orthmeyer as technical and data owner for the pilot. | Angela accepted accountability for architecture, access, reliability, and rollback decisions. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.15 | Review routine governance at the Friday 10 a.m. New York pilot check-in and alert Angela immediately to any suspected privacy issue. | Angela approved the cadence and escalation trigger. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.16 | Require fictional-account checks for correction persistence, profile privacy, and optional private measurements before real-profile use. Block release on any failure until fixed and retested. | Angela approved the milestone 1 release criteria. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.17 | Disable the affected feature and alert Angela immediately on a failed pilot privacy check. Require a passing fictional-account retest of the fix and Angela’s explicit approval to restore it. | Angela approved the incident response and restart conditions. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.18 | Email Angela immediately about suspected privacy issues. Name the affected feature and its disablement status, and omit personal details. | Angela selected email and approved the alert contents. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.19 | Run all three milestone 1 checks with fictional accounts before each release and once daily while the pilot is live. | Angela approved the release and monitoring cadence. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.20 | Retry a missed daily check once, then email Angela naming any still-unverified check. Keep the live feature available absent evidence of a privacy failure. Require three passing checks before release. | Angela approved the response to missing monitoring evidence. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.21 | Begin monthly independent outcome reviews once Angela names a reviewer. Use summaries that omit personal details. | Angela approved the cadence, start condition, and evidence scope. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.22 | Angela acknowledges privacy alerts and starts triage within one business day. Email immediately on suspicion and disable the affected feature immediately on a failed privacy check. | Angela approved the human response window and retained immediate containment. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.23 | Keep a private Friday review history of each check’s run time, tested version, result, and action taken. Exclude profile contents, photos, and measurements. | Angela approved the evidence scope. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.24 | Build milestone 1 locally with fictional accounts. Show Angela all three passing checks before deployment or use of her real profile. | Angela approved the prototype boundary and evidence requirement. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.25 | Allocate up to two hours and $0 in additional service costs to local milestone 1 implementation and testing with fictional accounts. | Angela confirmed the local build allocation. | Angela Orthmeyer, Principal |
| 2026-11-28 | v1.26 | Review milestone 1 manually at build completion and revisit unresolved items on Friday. | Angela selected manual review for the local pilot. | Angela Orthmeyer, Principal |
