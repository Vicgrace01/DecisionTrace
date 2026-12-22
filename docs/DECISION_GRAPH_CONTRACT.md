# Decision graph contract

## Purpose

The impact graph is a conservative dependency view, not a general graph of every Jira relationship. Its purpose is to show work that may be affected by a decision without treating every issue link as a dependency.

## Direct decision-to-work relationships

The Forge Jira adapter recognises the canonical label `decisiontrace-decision-{confluencePageId}` and maps valid positive Confluence page IDs into `linkedDecisionIds`. The graph represents this as `explicit-reference` evidence with the referenced page ID and observed Jira label. It does not fabricate a `USE` claim for a structured association. Text matches against extracted `USE` or `EXCLUDE` claims remain separate evidence.

References whose page IDs are absent from the current Confluence discovery result are retained in `unresolvedDecisionReferences`; absence from one permission-scoped scan is not proof that a page does not exist. The graph and UI must preserve this distinction.
## Propagating Jira edges

Only two directed edge families propagate indirect impact:

| Edge | Direction | Rule |
|---|---|---|
| Jira `Blocks` | Blocker -> blocked issue | Current issue to `outwardIssue` when Jira reports outward `blocks`; linked `inwardIssue` to current issue when Jira reports inward `is blocked by`. |
| Parent hierarchy | Parent -> child | `parentKey` is interpreted as the parent of the current child issue. |

The Jira adapter retains the issue keys of other issue links for context, but does not turn them into impact edges. `relates to`, `duplicates`, `clones`, and unknown or missing link types do not propagate impact. The domain layer validates the canonical `blocks`/`is blocked by` descriptions and rejects malformed, self-referential, and out-of-scope edges.

## Traversal

Traversal follows outgoing edges only. It never traverses a block edge from blocked issue back to blocker, and never travels from a child to its parent. Breadth-first traversal records the shortest discovered path and counts each issue once. Cycles therefore cannot cause duplicate counting or infinite traversal.

## Interpretation

- Depth zero is a direct decision-to-work match.
- Depth greater than zero is indirect work reached through a validated propagating edge.
- An indirect edge establishes a dependency path, not proof that the downstream issue implements the decision.
- A zero indirect count means no indirect work was found through the supported edge types in the fetched issue set. It does not mean no other relationship exists.
- Search and issue-fetch coverage must be read alongside the result. Truncated retrieval is not complete coverage.

## Examples

If `AUTH-1` blocks `AUTH-2`, a decision directly matched to `AUTH-1` may propagate to `AUTH-2`. It must not propagate from `AUTH-2` back to `AUTH-1`. If `AUTH-2` merely relates to `AUTH-3`, `AUTH-3` is not added to the impact set. If `AUTH-2` is a child of `EPIC-1`, a decision directly matched to `EPIC-1` may propagate to `AUTH-2`, but a decision matched only to `AUTH-2` does not propagate upward to the epic.
