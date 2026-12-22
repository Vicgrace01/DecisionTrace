# Decision review governance

## Trust boundary

Review submission requires an authenticated Forge resolver invocation. The reviewer account ID comes from `req.context.accountId`; any client-supplied reviewer identity or source-version value is ignored.

The resolver fetches the Confluence page through REST API v2 as the interacting user and records the current version returned by Confluence. Before accepting a review it calls the page permitted-operations endpoint and requires an `update` operation targeting a `page`. If identity, page visibility, version or edit permission cannot be established, the operation fails closed.

DecisionTrace does not write to the source Confluence page.

## Storage model

Two Forge Custom Entity Store entities are declared in `manifest.yml`:

- `decision-review-current`: one current version-bound review record per Confluence page ID.
- `decision-review-event`: append-only review events indexed by decision ID and revision.

Each record stores schema version, decision ID, status, authenticated reviewer account ID, source version, rationale, event ID, timestamp and revision. Approval and rejection require a rationale of at least 20 characters. A reset to `needs-review` is stored as an event with the default rationale `Review reset to needs-review.` rather than deleting prior audit history.

The previous `decisiontrace:decision-reviews:v1` monolithic object is no longer read. Legacy entries lack trustworthy reviewer and source-version metadata and therefore cannot become approvals.

## Concurrency

The current-record write and event append use one Custom Entity Store transaction. The current-record set is conditional on the previously read revision (or on the revision attribute not existing for the first review). The event append is conditional on its event ID not existing. Forge documents that conditional transaction operations commit together only if every condition succeeds. A conflicting reviewer must reload and retry; the losing transaction writes neither the current record nor its event.

This is optimistic concurrency control per decision, not a global lock. The transaction uses two operations, below Forge's 25-operation limit.

## History pagination

Review history is queried by the `by-decision-revision` index, partitioned by decision ID and sorted by descending revision. Responses are capped at 100 events. Forge query cursors are ephemeral pagination cursors and should not be persisted as durable identifiers.

Custom Entity Store indexed queries are eventually consistent. `entity().get` is strictly consistent, so effective current review status uses the direct read path while history pagination may briefly lag a just-committed event.

## Lifecycle precedence

The shared domain lifecycle helper applies consistent rules to graph construction, flagging and Rovo:

1. Superseded, retired, revoked or reversed decisions are never authoritative.
2. A rejected review cannot be overridden by a source page declaring itself Active.
3. An approval is authoritative only when the page is currently active/approved and the review matches the exact current source version.
4. Missing, legacy, malformed or stale review records are treated as `needs-review`.
5. A prior approval tied to an older source version is explicitly reported as stale and requires review again.

## Deployment and migration

The v5.8.0 development snapshot was deployed. A subsequent production storage-index listing reported the three declared review indexes as `ACTIVE`. The exact production deployment version and the upgrade state of every target installation must still be verified in the Forge Developer Console before describing a production rollout as complete.

The granular `read:page:confluence` scope and Custom Entity Store entities/index require a deployment and app upgrade before the corresponding resolver paths are available in an installed environment. Forge index creation may complete asynchronously; history queries must not be relied on until the relevant index is `ACTIVE`. No automatic migration converts legacy review entries into approvals. Legacy entries remain unverified because they lack trustworthy reviewer and source-version metadata.

## Command Center review workflow

The Command Center collects a reviewer rationale before enabling approval or rejection. It enforces the same 20-character minimum and 1,000-character maximum as the resolver, then submits the rationale with the decision ID and requested status. The input is retained after a failed submission and cleared only after a successful write. Reopening a decision does not require free-text rationale; the backend records its explicit reset reason.

The Command Center can load audit history for a decision and page through events using the resolver's opaque cursor. Each event displays its review status, revision, timestamp, rationale, reviewer account identifier (partially masked), and Confluence source version. The current Confluence page version is shown alongside the events so older version-bound reviews are identifiable. History remains permission-scoped by the resolver and is not treated as the strongly consistent current review record.
