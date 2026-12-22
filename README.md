# DecisionTrace for Atlassian

**Evidence-grounded decision governance for Jira and Confluence.**

DecisionTrace for Atlassian connects decisions recorded in Confluence with Jira work that may implement, depend on, or conflict with them. It distinguishes phrase-based claim matches from independently reviewed, current decision authority, and exposes the evidence and coverage behind each result.

> A phrase match is a signal for inspection, not proof of implementation, compliance, or approval.

## What it does

- **Decision discovery:** finds candidate decision pages and reports bounded search coverage rather than silently treating partial results as complete.
- **Claim extraction:** identifies selected (`USE`) and excluded (`EXCLUDE`) options with supporting source quotations.
- **Source integrity:** computes a SHA-256 fingerprint bound to the Confluence page identity, title, space, source version, and full storage body.
- **Independent review governance:** validates reviewer identity against both the page author and current-version author; binds approval to the exact current source version and fingerprint.
- **Stale approval detection:** treats a changed source version or digest as invalidating the earlier approval for current decision authority.
- **Directed impact analysis:** propagates impact only along typed Jira `blocks` relationships and parent-to-child hierarchy. Generic relationships such as `relates to`, `duplicates`, and `clones` remain contextual and do not inflate the impact graph.
- **Rovo and MCP access:** exposes six read-oriented actions through the DecisionTrace Guardrail agent and the app's MCP module.
- **Audit history:** stores review state and append-only review events in Forge storage, with conditional writes to prevent competing reviewers from silently overwriting one another.

## Atlassian surfaces

The Forge app provides Jira and Confluence surfaces, a DecisionTrace Command Center, the **DecisionTrace Guardrail** Rovo agent, and the following MCP actions:

1. `decisiontrace-search-decisions`
2. `decisiontrace-get-decision-evidence`
3. `decisiontrace-get-review-status`
4. `decisiontrace-get-decision-impact`
5. `decisiontrace-find-stale-approvals`
6. `decisiontrace-check-validity`

The MCP actions are read-oriented. Review submission is a separate governed operation that writes review state and an audit event to Forge storage; it does not edit Jira issues or Confluence page content.

## Trust model

A page labelled `Active` or `Proposed` is not authoritative by itself. Authority requires a valid current review, verified reviewer independence, and an unchanged source version and digest. Superseded, retired, rejected, legacy, malformed, or stale records do not become authoritative through page labels or text matches.

Relationship evidence is classified separately:

- **Claim match:** extracted decision claim text appears in a Jira summary, description, comment, or label.
- **Mixed or ambiguous:** selected and excluded claims both match; human inspection is required.

The domain graph can represent structured decision references when supplied by a caller, but the current Forge Jira adapter does not yet extract a dedicated reference convention from Jira fields. Live app associations currently rely on phrase-based claim matches.

Indirect impact is directional: an issue that blocks another issue can propagate impact to the blocked issue; a parent can propagate impact to its child issues. The reverse directions are not inferred. Generic Jira link types do not propagate impact. See [the decision graph contract](docs/DECISION_GRAPH_CONTRACT.md).

## Architecture

- `src/index.js`: Forge resolvers, authenticated Jira/Confluence retrieval, review workflows, Rovo action handlers, and response shaping.
- `packages/domain/src/`: deterministic domain logic for claim extraction, decision graphs, blast radius, lifecycle precedence, review governance, supersession, and Jira adaptation.
- `packages/domain/test/`: unit and integration tests for governance, resolver authorization, pagination, MCP handlers, lifecycle, and graph behavior.
- `static/hello-world/`: Forge Custom UI application, including the Command Center.
- `manifest.yml`: Forge modules, functions, Rovo agent, MCP tool declarations, permissions, and resources.

See [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md), [Installation](docs/INSTALLATION.md), [MCP reference](docs/MCP_REFERENCE.md), [Decision graph contract](docs/DECISION_GRAPH_CONTRACT.md), [Testing](docs/TESTING.md), and [Limitations](docs/LIMITATIONS.md).

## Development and verification

Requirements: Node.js 24, npm, and the Atlassian Forge CLI (the CI workflow pins Forge CLI 16.2.0).

```powershell
npm ci
npm ci --prefix packages/domain
npm ci --legacy-peer-deps --prefix static/hello-world
npm run build:domain
npm run test:backend
npm --prefix .\static\hello-world run build
forge lint
```

Deploy to a Forge development environment only after validating the target site and environment:

```powershell
forge deploy -e development
```

The development installation must have the required Jira and Confluence products, user permissions, and Forge scopes. Rovo agent discovery and external MCP client availability are separate from successful Forge deployment; external MCP access may require site- or organisation-admin enablement.

## Verified development snapshot

The v5.8.0 development snapshot was deployed successfully. The reported automated verification was 165 tests passing across 13 test files, successful domain and Custom UI builds, and clean Forge lint. The configured Forge review-storage indexes were reported `ACTIVE`. Those figures describe the baseline before this hardening change; the hardening branch must pass the updated checks before release.

A live sandbox validation used a Confluence test decision and a Jira issue explicitly labelled as a sandbox test and **not production work**. The selected decision returned one direct claim-match relationship and zero indirect impacts. A second candidate also matched the issue during validity analysis. These are test observations, not production traction or a tenant-wide completeness claim. Tenant-specific page IDs and issue keys are intentionally omitted from the public documentation.

The deployed version was reported eligible for the Runs on Atlassian program. Eligibility is not certification.

## Known boundaries

- Discovery is permission-scoped and bounded by explicit result and page caps.
- Candidate discovery is not a guarantee that every relevant decision page has been authored in a detectable format.
- Claim matches do not prove code changes, deployed behavior, or compliance.
- A Jira issue can match more than one candidate decision. Conflicting or overlapping candidates require human resolution.
- A zero stale-approval result means no stale approvals were found in the scanned candidate set; it does not mean a current approval exists.
- Review authority depends on verified reviewer identity and a current source fingerprint, not a page status label.
- Only canonical `blocks` edges and parent-to-child hierarchy propagate indirect impact. Other Jira relationships are not treated as dependency evidence.

See [Limitations](docs/LIMITATIONS.md) for the current caps and non-goals.

## Repository and licensing

This repository is named `DecisionTrace` on GitHub and the app is presented as **DecisionTrace for Atlassian** to distinguish it from other projects using the same name. This label does not assert trademark ownership or exclusivity. The repository currently has no root `LICENSE` file; do not assume the package metadata alone grants permission to reuse the repository.

## Project status

DecisionTrace for Atlassian is an actively developed Forge application. Verification statements describe specific checked snapshots and must not be interpreted as a Marketplace certification or a claim of production adoption.
