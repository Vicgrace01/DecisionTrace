# Rovo and MCP action reference

DecisionTrace exposes six read-oriented actions through its Rovo agent and Forge MCP module. All six actions are declared with the GET verb. They retrieve and analyse Jira/Confluence data; they do not edit Jira issues or Confluence pages.

| Action | Inputs | Purpose |
|---|---|---|
| `decisiontrace-search-decisions` | Optional `query`; optional `limit` (integer, 1 to 25) | Search visible Confluence decision candidates and return claims, review state, and discovery coverage. |
| `decisiontrace-get-decision-evidence` | Required `decisionId` (Confluence page ID) | Return source version, SHA-256 fingerprint, extracted claims, source evidence, and current trust state. |
| `decisiontrace-get-review-status` | Required `decisionId` | Report whether a visible decision has a current independent source-bound review. |
| `decisiontrace-get-decision-impact` | Required `decisionId` | Trace a decision into direct and supported indirect Jira work relationships. |
| `decisiontrace-find-stale-approvals` | No inputs | Find approvals no longer bound to the current Confluence version or fingerprint; include scan coverage. |
| `decisiontrace-check-validity` | Optional `issueKey`; uses current Jira issue context when available | Compare issue content against visible decision candidates, review state, and supersession. |

## Safe output interpretation

- The graph model can represent an explicit reference when supplied by an adapter. The current Forge Jira adapter does not yet extract a structured reference convention, so live app associations currently rely on phrase matches.
- A claim match is a signal for review, not a compliance verdict.
- Mixed selected/excluded matches require human interpretation.
- Review status is authoritative only when reviewer independence and the current source fingerprint are verified.
- Partial discovery must remain labelled partial.
- A zero stale-approval result does not establish that a current approval exists.

## Write boundary

Review submission is performed separately through the authenticated Command Center resolver. The resolver obtains the reviewer account ID from Forge request context, retrieves the current Confluence source server-side, checks update permission and reviewer independence, and writes the current review and append-only event transactionally. No MCP action is a review-write action.
