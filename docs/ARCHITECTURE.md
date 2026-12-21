# DecisionTrace architecture

## Request flow

1. A Forge resolver receives a user-context request.
2. Jira or Confluence is queried through the Forge user context, subject to the user's permissions and the app's declared scopes.
3. Confluence decision candidates are normalized and claims are extracted.
4. Current review records are read from Forge storage and evaluated against the discovered page version and source fingerprint.
5. Decision lifecycle precedence is resolved before claims are passed into graph analysis.
6. Jira work items are mapped into the domain model. Explicit references and text-based claim matches are represented separately.
7. The graph engine builds decision-to-work links, Jira issue links, parent relationships, and supersession relationships.
8. Impact analysis traverses direct and indirect Jira work relationships and returns evidence, risk flags, coverage, and safety metadata.

## Main domain modules

- `candidate-filter.ts`: decides whether a Confluence page qualifies as a decision candidate.
- `declared-status.ts`: extracts an explicit lifecycle declaration without inferring status from inline prose.
- `supersession.ts`: extracts claims and detects supersession/conflict signals.
- `decision-lifecycle.ts`: applies precedence among lifecycle, review, rejection, and supersession states.
- `review-governance-v3.ts`: canonicalizes the exact decision source, validates reviewer independence, and binds records to source version and digest.
- `review-governance.ts`: validates review commands and legacy review records.
- `decision-graph.ts`: creates decision/work relationships and calculates blast radius.
- `blast-radius.ts`: supports impact traversal where used by the domain package.
- `jira-adapter.ts`: maps Jira issue data into the domain model.

## Source fingerprint

The V3 source fingerprint is based on canonicalized source fields, including page ID, source version, title, space ID, and the full Confluence storage body. A body or metadata change changes the digest. A review of an earlier version is not current authority for a later version.

## Review transaction

Review submission uses authenticated Forge resolver context, fetches the current Confluence source server-side, checks page update permission, and verifies that the reviewer is not the page author or current-version author. The current review state and append-only event are written together with revision conditions. A competing writer must not silently overwrite a newer revision.

## MCP and Rovo

The manifest declares one Rovo MCP module and a Rovo custom agent. The six GET actions expose decision search, evidence, review status, impact, stale-approval search, and Jira decision validity. The impact handler builds its graph from the same backend discovery, governance, Jira-fetch, and graph helpers used by the application rather than assuming Forge's resolver definition map exposes resolver callbacks as methods.

## Coverage

Confluence discovery follows validated continuation links with configured safety caps, deduplicates page IDs, and reports scanned, unique, duplicate, candidate, and truncation counts. Jira search reports matched and related issue counts and whether its bounded search was truncated. Consumers should retain these metadata fields when presenting results.
