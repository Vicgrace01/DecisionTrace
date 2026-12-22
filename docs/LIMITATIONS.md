# Limitations and safe interpretation

## Discovery coverage

- Confluence discovery is permission-scoped to the interacting user.
- A single scan is capped at 500 returned records and 25 page requests. The app reports scan counts and truncation metadata.
- The candidate filter depends on discoverable titles, phrases, and lifecycle markers. A relevant page that uses different language may not be found.
- Jira retrieval is bounded by implementation limits, including up to 300 total issues and two neighbour-expansion waves. The visible coverage metadata must be retained when interpreting a result.

## Matching and evidence

- Claim matching is deterministic phrase matching after Unicode normalization, not semantic proof. It can miss paraphrases and can match a phrase in a context that does not indicate implementation.
- The Forge Jira adapter recognises the canonical `decisiontrace-decision-{confluencePageId}` label and preserves it as explicit-reference evidence. This establishes an intentional association only; it does not prove implementation, correctness, or compliance.
- References absent from the current Confluence discovery result are reported as unresolved. Permission scope, search filters, and discovery caps can explain the absence; do not automatically classify such references as invalid.
- Comments and labels can contain discussion, historical notes, or exclusions. They are evidence sources, not implementation attestations.
- An issue may match multiple candidate decisions. Conflicting or overlapping decisions require human resolution.
- Source locators identify the observed quotation and source field/block where possible. A locator does not prove that the quoted statement remains current unless the source fingerprint and version are also checked.

## Impact graph

- Indirect traversal supports only canonical Jira `Blocks` relationships (blocker to blocked) and parent-to-child hierarchy.
- Generic Jira links such as `relates to`, `duplicates`, `clones`, and unknown link types are not impact edges.
- Blocking edges are recognised only when the Jira issue-link descriptions normalise to outward `blocks` and inward `is blocked by`. Customised link descriptions or custom link types are not treated as blocking dependencies; they are excluded from impact traversal until explicitly supported.
- The graph is bounded by the fetched issue set. A zero indirect count is not proof that no downstream dependency exists outside that set.
- A dependency path does not prove that downstream work implements, violates, or complies with a decision.

## Governance

- Approval authority requires authenticated reviewer identity, independence from the source author and current-version author, and an exact source-version/fingerprint match.
- Legacy reviews remain unverified; they are not silently converted into current approvals.
- A zero stale-approval result means no stale approval was found in the scanned candidate set. It does not mean that a current approval exists.
- Forge indexed history queries may lag because Custom Entity Store indexes are eventually consistent. The current review record uses a direct read.

## Product boundaries

- The six MCP actions are read-oriented. Review submission is a separate governed Forge operation.
- Phrase matches do not establish source-code changes, deployment status, runtime behaviour, regulatory compliance, or project delivery.
- Sandbox records and seeded Judge Mode examples are synthetic or explicitly labelled test data, not customer adoption or production evidence.
