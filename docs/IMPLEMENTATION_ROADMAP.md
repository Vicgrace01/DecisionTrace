# DecisionTrace implementation roadmap

**Document type:** Delivery sequence and acceptance gates  
**Relationship to product scope:** `PRODUCT_NORTH_STAR.md` is the target-state specification. This roadmap turns that target into verifiable increments.  
**Last updated:** 22 December 2026

## Status vocabulary

Use these status values consistently in documentation, issues and handoffs:

- **TARGET**: part of the intended final product; implementation may not exist.
- **IN PROGRESS**: work has started but is not yet accepted.
- **IMPLEMENTED / UNVERIFIED**: code exists but the required tests or live behavior have not been demonstrated.
- **VERIFIED**: the named automated or live acceptance evidence has passed for a specific commit/version.
- **BLOCKED**: progress depends on an external decision, permission, dependency or failure resolution.
- **DEFERRED**: intentionally postponed; not part of the current delivery slice.

Never use “done” without identifying the acceptance evidence. A merged commit is not equivalent to a live tenant validation.

## Delivery sequence

### Stage 0: Protect the existing baseline

**Objective:** preserve the working Forge application and establish a trustworthy development baseline.

Required outcomes:
- Keep the existing React Custom UI / CRA build. Do not migrate to Vite or UI Kit as part of deadline hardening.
- Keep the domain package independently buildable and testable.
- Preserve the Forge manifest and the existing app install/deploy path.
- Keep all local user changes and review patches safe while working in isolated branches or worktrees.
- Maintain CI for domain build, backend tests, Custom UI production build and Forge lint.

Acceptance:
- A clean install succeeds for root, domain and Custom UI dependency sets.
- Domain TypeScript build passes.
- Backend tests pass.
- CRA production build passes.
- Forge lint passes.
- `git diff --check` passes.
- The exact commit SHA and tool versions are recorded.

**Recorded baseline:** commit `7a338f95b8e9c959947d2210acdbcb542735772c` on `master`; GitHub Actions run `50952548739` was reported successful with 174 tests across 14 files, domain build, CRA Custom UI build and Forge lint. This is evidence for that commit only, not for later worktree edits.

### Stage 1: Decision authority and source integrity

**Objective:** make it impossible for the app to treat a stale, self-approved or unverifiable decision as authoritative.

Required behavior:
- Reviewer identity is derived server-side.
- Independence is checked against the original page author and current-version author.
- Missing identity, permission, source version or complete source body fails closed.
- Approval binds to page identity, source version and canonical SHA-256 digest.
- Source edits invalidate prior approval.
- Current review state and append-only event history use revision-safe writes.
- Legacy review records remain unverified.
- Lifecycle precedence handles rejection, supersession, retirement, revocation and stale state consistently.

Acceptance tests:
- self-review rejected;
- current-version author review rejected;
- unknown author/reviewer identity fails closed;
- page version change invalidates approval;
- source body change invalidates approval even if other metadata remains the same;
- stale or malformed storage records are non-authoritative;
- two concurrent review writes cannot both overwrite the same revision;
- current-state reads and history results are clearly distinguished where index consistency differs.

Live acceptance:
- On a sandbox page, demonstrate independent approval, then edit the page and show the approval becomes stale without modifying the source page through DecisionTrace.

### Stage 2: Explicit Jira-to-decision traceability

**Objective:** make deliberate work-to-decision associations first-class and distinguish them from inferred text matches.

Required behavior:
- Define one canonical decision reference contract.
- Parse structured Jira references (initial candidate convention: `decisiontrace-decision-<confluence-page-id>`).
- Reject malformed, zero, ambiguous or unsafe identifiers; preserve IDs as strings; deduplicate and cap references.
- Map references into the canonical domain graph as explicit associations.
- Continue to classify phrase-based claim matches separately.
- Show the evidence class and origin in the Command Center, impact results and MCP output.
- Make reference caps and truncation visible.
- Do not automatically create or edit Jira labels in this stage.

Acceptance tests:
- valid label parses to exactly one decision ID;
- malformed and unrelated labels are ignored;
- leading-zero, zero and unsafe identifiers are rejected;
- duplicate references collapse deterministically;
- multiple decision references are retained within the cap;
- over-cap references set an explicit truncation signal;
- explicit reference and phrase match can coexist without losing either evidence class;
- explicit association does not become implementation/compliance proof;
- missing or inaccessible referenced decisions are reported as unresolved, not silently dropped.

Live acceptance:
- Add the documented label to a sandbox Jira issue, refresh the live graph and confirm the exact decision appears as an explicit reference.
- Remove the label and confirm the explicit association disappears while independent phrase evidence, if any, remains.

### Stage 3: Decision graph and operational consequence

**Objective:** provide defensible direct and downstream impact analysis.

Required behavior:
- Preserve typed Jira link type and direction.
- Only canonical blocker-to-blocked and parent-to-child edges propagate impact in the initial product contract.
- Preserve shortest path, hop count, edge type and direct evidence seed.
- Keep generic links contextual only.
- Distinguish direct reference, direct claim match, indirect dependency path and contextual relationship.
- Show Jira search scope, issue cap, expansion depth and truncation.

Acceptance tests:
- outward `blocks` canonicalises blocker → blocked;
- inward `is blocked by` canonicalises linked blocker → current issue;
- no reverse traversal;
- parent → child only;
- generic, malformed, unknown, self and out-of-scope links do not propagate;
- cycles terminate and count each issue once;
- multiple direct seeds preserve their provenance;
- an explicit association does not fabricate a dependency edge.

### Stage 4: Decision lifecycle intelligence

**Objective:** identify governance conditions that may affect active work without pretending to make compliance decisions.

Target capabilities:
- explicit supersession chains;
- overlapping or contradictory active decision signals;
- stale, expired and review-overdue decisions;
- Jira work still associated with superseded or rejected decisions;
- work associated with multiple potentially conflicting decisions;
- gaps where no supporting Jira evidence was found in the observed scope.

Acceptance:
- each signal identifies the source decisions, claims, evidence and scope;
- inferred conflict is labelled as a candidate, not a verdict;
- an empty search result is never interpreted as proof of no work;
- humans can resolve, dismiss or document signals with an auditable rationale when that workflow is implemented.

### Stage 5: Unified Rovo and MCP experience

**Objective:** make the agent an interface to the same governed evidence engine, not a second implementation of product logic.

Target actions:
- search decisions;
- retrieve source evidence;
- inspect review status and authority;
- inspect explicit references and claim evidence;
- trace impact;
- find stale, expired, superseded or conflicting decisions;
- check a Jira issue against current decisions;
- explain coverage limitations.

Acceptance:
- tools have stable typed schemas;
- each action uses shared domain and governance helpers;
- read actions do not modify Jira or Confluence;
- outputs preserve evidence class, source identity, version/digest and coverage;
- permission and partial-result states are machine-readable;
- live Rovo availability and external MCP availability are tested separately from Forge deployment.

Any future governed write action is a separate project slice requiring explicit authorisation, policy evaluation, idempotency, concurrency protection and audit evidence.

### Stage 6: Finished Command Center and evaluator experience

**Objective:** make the system understandable and inspectable without an operator explaining every number.

Target surfaces:
- decision portfolio overview;
- decision dossier with source and review provenance;
- review workspace showing exact source fingerprint;
- direct/indirect impact explorer;
- evidence and audit inspector;
- stale/conflict/supersession queue;
- seeded Judge Mode clearly separated from live tenant information.

Acceptance:
- each trust state has a plain-language explanation;
- source and retrieval coverage are visible;
- no visual connection is shown without a returned relationship;
- empty, loading, permission-denied, truncated and error states are designed;
- responsive and dark-mode layouts retain readable evidence labels;
- seeded data is never displayed as real workspace data.

### Stage 7: Production and competition readiness

**Objective:** prove that an evaluator can install, understand and reproduce the product.

Acceptance:
- public repository contains the target-state specification, roadmap, architecture, security, installation, testing and demo guidance;
- all public statements distinguish shipped, unverified and planned capabilities;
- install link works outside the publisher organisation;
- app is installed on a clean evaluator-style site with the required products and scopes;
- storage indexes are active;
- Rovo agent is discoverable where supported;
- live sandbox workflow is recorded;
- demo is under the competition time limit and does not imply synthetic data is real;
- public CI run corresponds to the submitted commit;
- no secrets, personal credentials or customer data are committed.

## Current delivery focus

For the Codegeist submission sprint, prioritise in this order:

1. Protect the Stage 0 baseline and preserve local work.
2. Finish and test the source-bound approval lifecycle.
3. Finish the explicit Jira reference adapter only if it can be completed and demonstrated without weakening existing behavior.
4. Verify directional impact and evidence distinctions.
5. Make the demo tell the Authority → Provenance → Consequence story.
6. Defer broad administration, advanced AI matching, automatic enforcement and large-scale analytics until the core chain is proven.

Do not spend deadline time on cosmetic repository additions that do not improve the product, evidence, evaluator usability or release safety.
