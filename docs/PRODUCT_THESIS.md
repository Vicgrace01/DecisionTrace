# Product thesis: decision authority before downstream impact

## Product definition

DecisionTrace is a governance and traceability layer for organisations that record decisions in Confluence and execute work in Jira.

Its job is to answer three connected questions:

1. **Authority:** Is this decision currently authorised by an independent reviewer?
2. **Provenance:** Does that approval apply to the exact source content that exists now?
3. **Consequence:** Which Jira work items are directly evidenced against the decision, and which additional items are reached through supported directional dependencies?

The product's organising principle is **authority -> provenance -> consequence**.

## The problem

Decision records age. A page can retain an `Active` label while its content changes; a review can outlive the source it approved; Jira work can continue against a decision that has been rejected or superseded. Traditional decision registers preserve the record, while text search identifies possible references. Neither alone proves that the current source has valid review authority or gives a conservative view of downstream work.

## System invariants

These are product contracts, not optional UI conventions.

### 1. A page label is not approval

`Active`, `Proposed` and similar source labels describe declared lifecycle state. They do not establish independent review authority. The governance decision must consider lifecycle, reviewer identity, source version and fingerprint together.

### 2. Reviewer identity is server-derived

The authenticated Forge account ID comes from request context. A client cannot nominate another account as the reviewer. The resolver checks both the page author and the author of the current page version. Missing or unverifiable identity fails closed.

### 3. Approval is source-bound

A current review is bound to the Confluence page identity, title, space, version and canonical full storage body through a SHA-256 fingerprint. A different version or fingerprint is not covered by the prior approval.

### 4. Review history is durable and concurrency-aware

A review update writes current state and an append-only event under revision conditions. Competing writes must not silently replace each other. Legacy records without trustworthy identity and source-version data are not upgraded into approvals.

### 5. Impact edges preserve meaning and direction

Direct decision-to-work matches and indirect Jira dependencies are separate evidence classes. Only supported canonical `blocks` relationships and parent-to-child hierarchy propagate impact. Generic links such as `relates to`, `duplicates` and `clones` do not enlarge the impact graph.

### 6. Coverage is part of the result

Permission-scoped and bounded retrieval must report its coverage and truncation. A zero result is not a completeness claim. A text match is not proof of implementation, compliance or deployed behaviour.

### 7. Agent surfaces do not bypass governance

The six Rovo/MCP actions are read-oriented. Review submission is a separate authenticated operation with its own permission and independence checks. An agent response cannot make an unapproved decision authoritative.

## What is genuinely differentiated

The product is not differentiated by having an AI summary, an ADR list, a graph visualisation, or an MCP endpoint in isolation. Those patterns exist elsewhere.

The differentiated system behaviour is the complete chain:

- reviewer independence checked against both the source page and its current version;
- approval bound to the exact current Confluence source fingerprint;
- stale authority reported when the source changes;
- review state and audit history written with concurrency conditions;
- the same trust state made available to Jira analysis, the Command Center and read-oriented Rovo/MCP actions;
- conservative directional impact rather than an undirected list of related issues.

Do not claim that every individual technique is unique in the market. The product case is the specific integration of these controls in the Jira/Confluence workflow.

## Evidence classes exposed to users

| Evidence | Meaning | Must not be represented as |
|---|---|---|
| Decision candidate | A page matched the discovery criteria | An approved decision |
| Declared lifecycle | The page declares a status such as Active | Independent review authority |
| Independent source-bound review | A reviewer passed identity, permission and source-binding checks | Proof that implementation is correct |
| Phrase-based claim match | Text in a Jira field resembles a selected or excluded claim | A confirmed implementation or violation |
| Mixed / ambiguous match | Selected and excluded claims both appear in the work item | An automatic compliance verdict |
| Directional indirect impact | A supported dependency path reaches another Jira issue | Proof that the downstream issue implements the decision |
| Partial scan | The scanned set has explicit limits or truncation | A complete tenant-wide result |

## Structured Jira decision references

Jira work can carry the label `decisiontrace-decision-<confluence-page-id>`, using the numeric Confluence page ID as the suffix. The Forge Jira adapter parses only this canonical form, removes duplicates, and searches those labels directly through Jira enhanced JQL. The graph records this as an `explicit-reference` association and preserves phrase-based claim matches as a separate evidence path.

The explicit label establishes an association between a Jira issue and a Confluence decision. It does **not** prove that the issue implements the decision, that code changed, or that deployed behaviour complies. The label is added and maintained by the Jira team; DecisionTrace does not write it to Jira. References are bounded to 25 candidate page IDs per search, and reaching that cap is surfaced as partial coverage.

## Competitive acceptance gates

The product must keep these distinctions visible as it develops. A capability is not complete because it appears in a README or UI; it is complete only when its failure cases are tested and the evaluator can reproduce its behaviour.

| Capability | Current state | Acceptance evidence before claiming completion |
|---|---|---|
| Independent, source-bound Confluence review | Implemented in the Forge resolver and domain governance layer | Self-review rejection, independent reviewer acceptance, current-version/digest comparison, source-edit invalidation and revision-conflict tests; live tenant run recorded separately |
| Directional Jira decision impact | Implemented for canonical `blocks` and parent-to-child paths | Directional regression tests, generic-link exclusion, path evidence and conservative ambiguity handling |
| Explicit Jira-to-decision association | Canonical label parser and bounded JQL search in this release branch | Adapter tests, graph evidence classified as `explicit-reference`, Jira search tested against a labelled issue after deployment |
| Jira workflow enforcement | Not implemented | An opt-in validator must fail safely on missing/partial source coverage, require current decision authority, explain the blocked transition and have a tested remediation path |
| Pull-request / code-change evidence | Not implemented | Evidence must be tied to a specific PR revision or commit and must not be confused with Jira association or runtime compliance |
| Automatic change-time contradiction detection | Not implemented as a complete event-driven workflow | Demonstrate trigger coverage, false-positive handling, deduplication and a human decision path; do not describe periodic/manual analysis as automatic detection |
| Teamwork Graph integration | Not implemented | Requires a real supported integration and live returned context; Rovo/MCP availability alone is not Teamwork Graph integration |
| Evaluator experience | Seeded Judge Mode plus a separate live workflow | A clean install path, deterministic first-minute scenario, and a separate pre-tested live approval-to-stale sequence |

## Roadmap in priority order

This ordering is intended to guide future work without destabilising a release.

### P0: release integrity

- Preserve the source-bound review and directed graph invariants.
- Keep the full Forge, domain and Custom UI validation path green.
- Give evaluators a seeded deterministic path and a separate live-tenant path.
- Maintain precise documentation of what was tested and what remains unverified.

### P1: controlled workflow enforcement

- Evaluate an optional Jira workflow validator that blocks a transition only when policy explicitly requires current decision authority.
- Fail safely when Confluence coverage or reviewer identity cannot be verified.
- Provide an auditable reason and remediation path rather than silently blocking users.
- Keep enforcement opt-in and separate from read-only agent actions.

### P2: implementation evidence

- Explore Bitbucket pull-request diff evidence bound to a commit or PR revision.
- Keep code-change evidence distinct from decision references and Jira issue relationships.
- Avoid claims of runtime compliance unless deployment or runtime evidence is actually connected.

### P2: operational scale

- Add measured latency, cache freshness and bounded-query telemetry.
- Add tenant-level controls for scan scope and evidence retention.
- Validate history behaviour under index lag and competing reviewers in a live test tenant.

## Non-goals

DecisionTrace is not a general-purpose task manager, source-code compliance certifier, automatic policy engine, unrestricted AI agent, or replacement for the underlying Confluence decision record. It does not silently edit Jira issues or Confluence pages.

## Change-control rule

Any feature or refactor that changes reviewer identity, source canonicalisation, lifecycle precedence, graph edge direction, coverage semantics or the MCP write boundary must update the relevant contract and regression tests in the same change. A prettier screen must never weaken a governance invariant.
