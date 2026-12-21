# DecisionTrace

**Evidence-grounded decision governance for Jira and Confluence.**

DecisionTrace connects decisions recorded in Confluence with the Jira work that may implement, depend on, or conflict with them. It distinguishes a textual claim match from an explicit decision reference, and distinguishes both from an independently reviewed, current, authoritative decision.

> A phrase match is a signal for inspection, not proof of implementation, compliance, or approval.

## What it does

- **Decision discovery:** finds candidate decision pages in Confluence and reports bounded search coverage rather than silently treating partial results as complete.
- **Claim extraction:** identifies selected (`USE`) and excluded (`EXCLUDE`) options with supporting source quotations.
- **Source integrity:** computes a SHA-256 fingerprint bound to the Confluence page identity, title, space, source version, and full storage body.
- **Independent review governance:** validates reviewer identity against both the page author and current-version author; binds approval to the exact current source version and fingerprint.
- **Stale approval detection:** treats a changed source version or digest as invalidating the earlier approval for current decision authority.
- **Jira impact analysis:** maps candidate decisions to Jira work through explicit references or claim matches, distinguishes direct and indirect issue impact, and surfaces mixed or excluded-option evidence for human review.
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

The MCP actions are designed for read-oriented analysis. Review submission is a separate governed operation that writes review state and an audit event to Forge storage; it does not edit Jira issues or Confluence page content.

## Trust model

DecisionTrace uses separate states for source lifecycle and review authority. A page labelled `Active` or `Proposed` is not authoritative by itself. Authority requires a valid current review, verified reviewer independence, and an unchanged source version and digest. Superseded, retired, rejected, legacy, malformed, or stale records do not become authoritative through page labels or text matches.

Relationship evidence is classified separately:

- **Explicit reference:** a structured decision reference is present in the Jira work item.
- **Claim match:** extracted decision claim text appears in a Jira summary, description, comment, or label.
- **Mixed or ambiguous:** selected and excluded claims both match; human inspection is required.

Indirect impact is derived from traversable Jira issue links and parent relationships. It is not a claim that every related issue implements the decision.

## Architecture

- `src/index.js` â€” Forge resolvers, authenticated Jira/Confluence retrieval, review workflows, Rovo action handlers, and response shaping.
- `packages/domain/src/` â€” deterministic domain logic for claim extraction, decision graphs, blast radius, lifecycle precedence, review governance, supersession, and Jira adaptation.
- `packages/domain/test/` â€” unit and integration tests for governance, resolver authorization, pagination, MCP handlers, lifecycle, and graph behavior.
- `static/hello-world/` â€” Forge Custom UI application, including the Command Center.
- `manifest.yml` â€” Forge modules, functions, Rovo agent, MCP tool declarations, permissions, and resources.

See [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md), and [Demo guide](docs/DEMO.md).

## Development and verification

Requirements: Node.js compatible with the Forge app runtime, npm, and the Atlassian Forge CLI.

```powershell
npm install
npm run build:domain
npm run test:backend
npm --prefix .\static\hello-world run build
forge lint
```

Deploy to a Forge development environment:

```powershell
forge deploy -e development
```

The development installation must have the required Jira and Confluence products, user permissions, and Forge scopes. Rovo agent discovery and external MCP client availability are separate from successful Forge deployment; external MCP access may require site- or organisation-admin enablement.

## Verified development snapshot

The v5.8.0 development snapshot was deployed successfully. The reported automated verification was 165 tests passing across 13 test files, successful domain and Custom UI builds, and clean Forge lint. The configured Forge review-storage indexes were reported `ACTIVE`.

A live sandbox validation used Confluence page `6553601` and Jira issue `LEO-56`. It returned one direct claim-match relationship and zero indirect impacts for the selected decision. The Jira description explicitly labels that issue as a sandbox test and **not production work**. A second decision candidate (`5144577`) also matched the same Jira issue during validity analysis. These are test observations, not production traction or a tenant-wide completeness claim.

The deployed version was reported eligible for the Runs on Atlassian program. Eligibility is not certification.

## Limitations and safe interpretation

- Search coverage is bounded and must be read with its coverage and truncation metadata.
- Candidate discovery is not a guarantee that every relevant decision page has been authored in a detectable format.
- Claim matches do not prove code changes, deployed behavior, or compliance.
- A Jira issue can match more than one candidate decision. Conflicting or overlapping candidate decisions require human resolution.
- A zero stale-approval result means no stale approvals were found in the scanned candidate set; it does not mean a current approval exists.
- Review authority depends on verified reviewer identity and a current source fingerprint, not a page status label.

## Project status

DecisionTrace is under active development for Atlassian Codegeist 2026. Features and verification statements in this repository describe the checked development snapshot and should not be interpreted as a Marketplace certification or production deployment claim.
