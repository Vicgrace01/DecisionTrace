# DecisionTrace for Atlassian: Product North Star

**Document type:** Normative target-state product and architecture specification  
**Authority:** Product direction and intended final system  
**Status:** Target-state specification. It is deliberately broader than the currently verified implementation.  
**Last updated:** 22 December 2026

> DecisionTrace makes organisational decisions governable and traceable from the source of authority to the work they affect.

## 1. Product definition

DecisionTrace is an evidence-grounded decision governance and operational traceability layer for Atlassian. It connects decisions recorded in Confluence to the Jira work that implements, depends on, is blocked by, conflicts with, or may have become inconsistent with those decisions. It gives people and agents a defensible answer to four questions:

1. **Authority:** Who was entitled to approve this decision, and was the approval independent?
2. **Provenance:** Which exact source, version and content was reviewed?
3. **Consequence:** Which work items are explicitly associated with the decision, which match its claims, and which are reached through supported dependency paths?
4. **Interoperability:** Can the same evidence and governance interpretation be obtained consistently from the Command Center, Jira, Rovo and MCP clients?

The product is not a generic decision journal, a Jira dashboard, a free-form AI chatbot, or an autonomous compliance judge. Its primary value is the governed relationship between a decision's authority, its source evidence and its operational consequences.

## 2. Product principles

These principles are normative. New features must preserve them.

### 2.1 Authority is earned, not declared

A Confluence label, page title, status word, Jira comment or AI-generated summary cannot by itself make a decision authoritative. Authority is the result of a valid governance transaction under an explicit policy.

### 2.2 Approval is bound to the source that was reviewed

A review must identify the exact decision source, including its stable page identity, version and canonical content digest. A material source change invalidates the prior approval as authority for the changed source. The system must not silently transfer approval from one version to another.

### 2.3 Independence is checked by the server

Reviewer identity comes from authenticated Atlassian context. The system checks the reviewer against the source author and the author of the current source version. Missing or unverifiable identity fails closed. The client cannot nominate a different reviewer or source version.

### 2.4 Evidence is not a verdict

Text similarity, an explicit Jira reference, a dependency edge and a review approval are different kinds of evidence. They must never be collapsed into a single confidence score or presented as proof that software was changed, deployed, is compliant, or is complete.

### 2.5 Graph direction carries meaning

A relationship is not a dependency merely because Jira exposes a link between two issues. Impact traversal follows only typed, validated, directional relationships. Unknown, generic or reverse relationships do not silently propagate impact.

### 2.6 Incomplete coverage is visible

Every bounded search or graph result carries its retrieval scope, caps, pagination state and truncation status. An empty result is never represented as proof that no relevant decision or work exists outside the observed set.

### 2.7 AI assists interpretation; it does not create authority

AI may help discover candidate decisions, extract claims, explain evidence and summarise conflicts. It cannot approve a decision, invent source evidence, convert a match into an implementation assertion, or bypass the governance policy.

## 3. Canonical decision model

The final system should use one typed decision model across discovery, governance, graph analysis, UI, Rovo and MCP. The implementation may use different storage and transport shapes, but they must map to the same domain contract.

A canonical decision should contain:

| Field group | Intended content |
|---|---|
| Identity | Stable DecisionTrace ID, source system, source page ID, source URL, tenant/site identity |
| Definition | Title, concise decision statement, context, scope, affected systems or teams |
| Options | Considered options, selected option, explicitly excluded options and rationale |
| Claims | Typed claims such as `USE`, `EXCLUDE`, `CONSTRAINT`, `REQUIREMENT`, `RATIONALE` and `ASSUMPTION`, each with source quotation and locator |
| Ownership | Decision owner, source author, current-version author and accountable team where available |
| Lifecycle | Proposed, in review, approved, rejected, superseded, retired, revoked, expired or stale |
| Time | Created, effective-from, review-by, expiry and supersession timestamps where available |
| Authority | Policy ID/version, reviewer identity, independence result, review rationale and review revision |
| Provenance | Source version, canonical source digest, source metadata and digest algorithm/version |
| Relationships | Explicit supersession, conflict, scope overlap, Jira references and typed graph relationships |
| Coverage | Discovery source, retrieval time, pagination completeness and limitations |

The system must preserve the difference between a field that is absent, a field that could not be retrieved and a field that was explicitly set to an empty value. Unknown is not equivalent to false.

## 4. Decision lifecycle and authority state machine

The final lifecycle must be explicit and deterministic. At minimum it must distinguish:

- **Proposed:** discovered or created but not yet approved.
- **In review:** submitted for a governance decision.
- **Approved:** a valid approval exists for the exact current source and policy.
- **Rejected:** a reviewer rejected the current source version.
- **Superseded:** a later decision explicitly replaces this decision, wholly or within a declared scope.
- **Retired / revoked:** the decision is intentionally no longer in force.
- **Expired:** its declared effective period or review window has elapsed under the applicable policy.
- **Stale:** the source changed after review, its fingerprint no longer matches, or another invalidating condition applies.

Lifecycle precedence must prevent a page label or an old approval from overriding rejection, supersession, retirement, revocation, expiry or stale-source state. The UI and API must expose both the declared source status and the derived governance status rather than replacing one with the other.

A decision may be superseded only through an explicit, traceable relationship. Similar wording alone can suggest a possible conflict but cannot silently retire an earlier decision. Partial supersession must identify the scope or claims being replaced; unrelated claims must not be discarded.

## 5. Governance and approval engine

The final governance engine must provide:

1. Server-derived reviewer identity from authenticated Forge context.
2. Independent review checks against both original page author and current-version author.
3. Fail-closed behavior when identity, source visibility, current version, source digest or permission cannot be established.
4. A configurable policy model that can evolve from a single independent reviewer to policy-defined reviewer groups or quorum for higher-risk decisions, without weakening the mandatory independence checks.
5. Version- and digest-bound approval records.
6. Append-only review events with stable event IDs, actor, timestamp, rationale, policy version, source fingerprint, revision and outcome.
7. Conditional writes or equivalent concurrency control so simultaneous reviewers cannot silently overwrite one another.
8. Explicit re-review when the source changes or an applicable policy changes.
9. A visible explanation for every fail-closed or stale result.
10. A clear separation between review authority and permission to edit the underlying Confluence page.

The review store is the authoritative record of the governance transaction. It must not rewrite the source page to make its own approval appear in the decision text. Any future page annotations must be a separate, optional presentation feature and must never replace the review ledger.

## 6. Source provenance and integrity

Every authoritative decision review must be reproducible against the exact source that was inspected.

The final provenance record must bind:

- Atlassian site or tenant boundary;
- source system and stable Confluence page ID;
- source title and space identity;
- source version;
- canonical full storage representation, not merely a short excerpt;
- digest algorithm and canonicalisation version;
- SHA-256 digest of the canonical source payload;
- retrieval timestamp and authenticated access context where appropriate.

Canonicalisation must be versioned and deterministic. A change to the canonicalisation algorithm must not silently reinterpret historic digests. The system must retain enough metadata to explain how a digest was produced and why two versions differ.

Evidence shown in the interface or returned by an API must include a source locator wherever possible: page ID/version, claim identity, field or content block, and quoted text. Truncated excerpts must be labelled as excerpts. A locator identifies where evidence came from; it does not independently establish that the evidence is current or authoritative.

## 7. Jira traceability model

The final product must distinguish four relationship classes rather than flattening them.

### 7.1 Explicit decision references

A Jira work item can carry a deliberate association to one or more decision IDs through a documented, validated reference mechanism. The initial convention may use a label such as:

`decisiontrace-decision-<confluence-page-id>`

The parser must validate the full syntax, reject malformed or ambiguous IDs, preserve identifiers as strings, deduplicate references and enforce a visible cap. Reference parsing must be tested in the Jira adapter and domain model. The association is evidence that a user linked the work item to a decision; it is not proof that the work implements or complies with the decision.

The final design may support additional reference surfaces, such as a dedicated Jira field, issue property or app-managed association, but each must map to the same canonical decision ID and preserve the origin of the association. The product must not silently create or modify Jira references unless a separately authorised, audited write capability is deliberately introduced.

### 7.2 Direct claim evidence

The matcher compares typed decision claims against relevant Jira fields and returns the matched claim, issue field, source excerpt, locator and matching method. It distinguishes selected-option mentions, excluded-option mentions, mixed or ambiguous mentions, constraints and other claim types. A phrase match is a review signal, not a proof of implementation.

Future semantic retrieval may improve candidate recall, but it must return inspectable quotations and provenance. Semantic similarity must not silently outrank or replace explicit references and deterministic evidence.

### 7.3 Typed Jira dependency edges

The initial supported impact edge families are:

| Edge | Canonical direction | Impact rule |
|---|---|---|
| Jira `Blocks` | Blocker → blocked issue | Impact can propagate from blocker to blocked issue |
| Parent hierarchy | Parent → child | Impact can propagate from parent to child |

Generic links such as `relates to`, `duplicates`, `clones`, unknown link types and malformed relationships remain contextual only. Reverse traversal is prohibited unless a future edge type explicitly defines that direction and has its own tests and explanation.

### 7.4 Derived impact paths

The graph records the path from the direct association or claim match to each indirectly reached issue. It returns shortest path, hop depth, edge types, the direct evidence that seeded the traversal and retrieval coverage. It must distinguish:

- explicitly associated work;
- direct claim-evidence matches;
- indirectly affected work reached through supported dependencies;
- contextual links that do not contribute to impact;
- unresolved or ambiguous relationships.

A downstream issue reached through a dependency is not thereby proven to implement or violate the decision. The graph reports a possible operational consequence for human inspection.

## 8. Decision intelligence and governance signals

The finished system should move beyond a static graph while remaining evidence-bounded. It should identify and explain:

- stale approvals after source edits;
- decisions approaching or exceeding a review date;
- explicitly superseded decisions that still have linked or matching work;
- potentially conflicting active decisions with overlapping scope or incompatible claims;
- Jira work associated with rejected, stale, expired or superseded decisions;
- decisions with no visible operational references or claim matches;
- work items associated with multiple decisions that may conflict;
- incomplete evidence caused by permissions, caps, missing fields or failed retrieval.

These are governance signals, not automated findings of non-compliance. The product should say **“no supporting evidence found in the observed scope”**, not **“not implemented”**, unless a separate authoritative implementation attestation exists.

Conflict detection must show the two source decisions, the overlapping scope or claims, their lifecycle states, review authority, and the evidence supporting the conflict hypothesis. AI-generated explanations must link back to the underlying records and label inference separately from fact.

## 9. Final user experience

The Command Center should become the operational workspace for decision governance, not a collection of disconnected counters.

### 9.1 Portfolio overview

Show decision inventory and coverage, review backlog, authoritative versus unverified decisions, stale and expired approvals, supersession/conflict signals, associated Jira work and unresolved evidence. Every metric must disclose its scope and retrieval timestamp.

### 9.2 Decision detail

Provide a complete decision dossier: statement, context, options, claims, source quotation, source version and fingerprint, declared and derived lifecycle, review authority, audit history, supersession chain, linked Jira work and coverage caveats.

### 9.3 Review workspace

Show what the reviewer is approving, the exact source version and digest, author identities relevant to independence, applicable policy, conflicts or supersession signals, and the rationale required. The final confirmation must clearly state that approval applies only to the displayed source fingerprint.

### 9.4 Impact explorer

Display direct references and claim matches separately from dependency-derived nodes. Allow a reviewer to inspect the path, edge direction, source issue, supporting excerpt and evidence class for each node. A graph visualisation must never imply a relationship that the data did not return.

### 9.5 Evidence and audit inspector

Expose source provenance, review events, retrieval metadata, coverage, truncation, and explanation of every trust-state transition. Make it possible to reconstruct why the system returned a status at a particular point in time.

### 9.6 Seeded demonstration mode

Seeded Judge Mode remains useful for a repeatable demo, but it must always be labelled as seeded data and clearly separated from live Jira/Confluence results. It must never create the impression that synthetic records are real customer activity.

## 10. Rovo and MCP target architecture

The same domain services and policy rules must power the Command Center, Jira surface, Rovo agent and MCP actions. Each surface may format the result differently, but it must not implement a separate trust model.

The target agent should be able to:

- find decisions relevant to the current issue or user question;
- retrieve the exact source evidence and current authority state;
- explain whether a review is independent and current;
- list explicit references and phrase-based evidence separately;
- trace direct and indirect impact paths;
- identify stale, superseded, rejected, expired or potentially conflicting decisions;
- explain missing coverage and uncertainty;
- recommend the next human review action without taking that action itself.

MCP tools must use stable, typed schemas and return machine-readable evidence classes, source identifiers, source versions, digests, coverage metadata, timestamps and safe interpretation notes. Errors must distinguish permission denial, missing sources, incomplete retrieval, invalid input and internal failure.

Analysis tools remain read-only. A future governed write tool may be considered only as a distinct capability with explicit user intent, server-side authorization, policy evaluation, idempotency and append-only audit. No agent may approve a decision merely because a user asks it to or because a model judges the text persuasive.

## 11. Administration, configuration and scale

The final product should support controlled configuration without allowing administrators to weaken core trust invariants. Intended controls include:

- mapping Confluence spaces and Jira projects in scope;
- decision templates and recognised decision metadata;
- reference conventions and validation;
- reviewer eligibility groups and policy tiers;
- review intervals and expiry rules;
- limits, retention settings and visible search coverage;
- Rovo/MCP availability and allowed actions;
- audit export and administrative diagnostics.

Configuration changes that affect approval policy must be versioned and auditable. A policy change must not silently make an old approval satisfy a new policy. Multi-project and multi-space operation must preserve tenant boundaries and the interacting user's product permissions.

## 12. Security, privacy and reliability requirements

The finished system must preserve least privilege and Atlassian user-context access wherever practical. It must enforce tenant and site boundaries, avoid exposing reviewer account identifiers to read-only agent responses unless expressly required and authorised, and avoid storing unnecessary source content beyond the evidence and retention policy.

Operational requirements:

- pagination and result caps are explicit and tested;
- continuation URLs and cross-origin pagination are validated;
- retries are bounded and idempotent where possible;
- rate limits and transient errors are visible;
- partial failures do not become false complete results;
- review writes are concurrency-safe;
- current authority reads use a consistency path appropriate to the decision;
- audit events are append-only at the application level;
- logs avoid secrets and unnecessary personal data;
- every user-facing state has a safe empty, loading, permission-denied and error interpretation.

## 13. Final-state acceptance contract

DecisionTrace is ready to claim the intended final product only when the following end-to-end behaviors are demonstrated, not merely when individual files or unit tests exist:

1. Discover a real, permission-visible Confluence decision and preserve its identity and coverage metadata.
2. Extract claims with source quotations and locators.
3. Prevent the source author and current-version author from approving their own decision.
4. Record an independent review against the exact source version and digest.
5. Demonstrate that a content or version change makes the earlier approval stale.
6. Demonstrate safe concurrent review behavior and append-only event history.
7. Associate a Jira issue explicitly with a decision and distinguish that association from phrase matches.
8. Demonstrate a direct claim match with inspectable evidence.
9. Demonstrate forward-only impact through a supported `Blocks` or parent-child path, and prove unsupported/reverse edges do not propagate.
10. Demonstrate stale/superseded decision signals against linked or matching work.
11. Obtain equivalent trust and evidence results through the Command Center and Rovo/MCP.
12. Demonstrate that partial discovery and permission limitations remain visible.
13. Complete an evaluator installation and live sandbox test on a clean Atlassian site.
14. Present a repeatable demo that distinguishes seeded data from live tenant data.

A unit test proves a local rule. A mocked integration test proves a controlled interaction. A successful build proves that a bundle can be produced. A live tenant test proves the observed behavior in that tenant and version. These evidence levels must not be conflated.

## 14. Explicit non-goals

DecisionTrace must not:

- claim that Jira text proves implementation or compliance;
- infer approval from Confluence labels or AI confidence;
- silently rewrite Confluence decisions or Jira work;
- convert arbitrary Jira links into dependency edges;
- conceal search truncation or permissions gaps;
- automatically resolve contradictory decisions without accountable human governance;
- treat seeded demo data as adoption or traction;
- claim certification, regulatory compliance or production readiness based only on successful CI.

## 15. How to use this specification

This document defines **where the product is going**. It is not a statement that every described capability exists today. Use `IMPLEMENTATION_ROADMAP.md` to see what must be built and accepted, and `PROJECT_CONTEXT.md` to resume work from the latest recorded repository state. When implementation changes, update those documents without weakening this target contract merely to match the current code.
