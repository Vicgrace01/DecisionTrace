# Security and trust model

## Authorization

Jira and Confluence reads are performed in the authenticated Atlassian user context. A result is limited by that user's product permissions. Decision review submission requires an authenticated reviewer and a server-side check that the user can update the Confluence page.

## Reviewer independence

A reviewer cannot approve or reject their own source. Independence is checked against both the Confluence page author and the author of the current page version. Missing or unverifiable author identity fails closed.

## Version-bound authority

A V3 review is bound to the exact current source version and SHA-256 digest. A changed source version or digest invalidates the earlier approval as current authority. Legacy V2 reviews may be displayed as unverified history but are not authoritative.

## Storage integrity

Current review state and an append-only review event are committed with revision conditions. This prevents a concurrent reviewer from silently replacing a newer revision. Storage indexes support current-state lookup and event history retrieval.

## Read/write boundaries

The six MCP analysis actions are read-oriented. The review workflow writes governance state and an event to Forge storage. It does not modify Jira issue fields, Jira links, or Confluence page content. The app's read scopes and any separately declared write permissions must be reviewed against `manifest.yml` before release.

## Safe interpretation

- A phrase match is evidence of textual similarity, not proof of implementation.
- An explicit reference is stronger linkage evidence than a phrase match, but still does not prove implementation.
- A Confluence `Active` label does not establish review authority.
- A zero stale-approval result is not evidence of a current approval.
- Partial or truncated coverage must never be displayed as complete.
- Mixed selected/excluded evidence requires human review.

## Release hygiene

Do not commit environment files, private keys, access tokens, browser profiles, credentials, or real customer data. Use sandbox fixtures for demos and label them clearly. Recheck staged content before pushing a public branch.
