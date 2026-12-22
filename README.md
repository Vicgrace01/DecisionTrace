# DecisionTrace for Atlassian

[![Backend verification](https://github.com/Vicgrace01/DecisionTrace/actions/workflows/backend.yml/badge.svg?branch=master)](https://github.com/Vicgrace01/DecisionTrace/actions/workflows/backend.yml)

**Source-bound decision authority and directional impact for Jira and Confluence.**

DecisionTrace checks whether a Confluence decision has current, independently reviewed authority, then traces related Jira work with quoted evidence, typed dependency paths and explicit coverage. It is designed for the gap between *what an organisation decided* and *whether the work in progress still follows that decision*.

> A phrase match is a signal for inspection, not proof of implementation, compliance, or approval.

## The problem it solves

A Confluence page can still say `Active` after its content has changed. Jira issues can continue moving while the decision they refer to is rejected, superseded, or awaiting review. A list of decisions does not establish who authorised the current source, and a generic issue-link graph can exaggerate downstream impact.

DecisionTrace puts three controls in one workflow:

1. **Authority:** the reviewer is authenticated by Forge, checked against the page author and current-version author, and cannot approve their own source.
2. **Provenance:** approval is bound to the current Confluence page version and a SHA-256 fingerprint of its canonical source. A changed version or digest makes the prior approval stale for current authority.
3. **Consequence:** decision claims are traced to Jira work, then impact is propagated only through supported directional `blocks` relationships and parent-to-child hierarchy.

## Product workflow

```mermaid
flowchart TD
    A[Confluence decision page] --> B[Candidate discovery and claim extraction]
    B --> C[Independent reviewer check]
    C --> D[Version and SHA-256 source binding]
    D --> E[Current review state and append-only audit event]
    E --> F[Jira claim evidence]
    F --> G[Directional impact graph]
    G --> H[Command Center and Rovo / MCP analysis]
    I[Source edit] --> J[Prior approval no longer matches current source]
    J --> C
```

### What the system verifies

- Candidate discovery reports scanned pages, unique records, duplicates, candidate counts and truncation rather than silently claiming complete coverage.
- Claims are extracted as selected (`USE`) and excluded (`EXCLUDE`) options with source quotations.
- Review identity comes from authenticated Forge request context, not client-supplied identity.
- Review submission checks permission to update the page and rejects the page author and current-version author as reviewers.
- The current review record and append-only event are written with revision conditions to prevent silent concurrent overwrite.
- Rovo and MCP expose six read-oriented analysis actions. Review submission is a separate governed resolver operation.

### The six Rovo / MCP actions

| Action | What it returns |
|---|---|
| `decisiontrace-search-decisions` | Visible decision candidates, extracted claims, trust state and scan coverage |
| `decisiontrace-get-decision-evidence` | Current source version, SHA-256 fingerprint, claims and source evidence |
| `decisiontrace-get-review-status` | Whether a current independent source-bound review exists |
| `decisiontrace-get-decision-impact` | Direct claim evidence and supported indirect Jira impact |
| `decisiontrace-find-stale-approvals` | Approvals that no longer match the current source, with scan coverage |
| `decisiontrace-check-validity` | Decision evidence and review state relevant to a Jira issue |

## Why DecisionTrace is different

DecisionTrace is not another ADR index, meeting summariser, or natural-language contradiction detector. Its central object is **the authority of a decision at a specific source revision**. It then connects that authority to a conservative, directional view of Jira work.

The distinguishing combination is:

- independent reviewer verification against both page authorship and current-version authorship;
- approval bound to page identity, source version and complete canonical source fingerprint;
- explicit stale-authority handling after a source change;
- append-only review history and conditional writes;
- impact traversal that preserves Jira link direction and refuses to treat generic links as dependencies;
- consistent trust and evidence semantics across the Command Center, Rovo agent and MCP actions.

See [the product thesis and invariants](docs/PRODUCT_THESIS.md) for the system contract and the intentionally excluded claims.

## Evaluate the product

**Start with [the evaluator guide](docs/EVALUATOR_GUIDE.md).** It gives the quickest route through the seeded Judge Mode scenario, the live Command Center, the independent-review workflow and the Rovo actions.

- [Four-minute demo flow](docs/DEMO.md)
- [Installation and evaluator setup](docs/INSTALLATION.md)
- [Rovo / MCP action reference](docs/MCP_REFERENCE.md)
- [Security and trust model](docs/SECURITY.md)

The seeded Judge Mode scenario is explicitly labelled demo data. It demonstrates deterministic supersession and graph behaviour; it does not read or modify a judge's Jira or Confluence records. Live tenant checks must be evaluated separately.

## Trust boundaries and current limitations

- Jira issues can explicitly reference a Confluence decision with the label `decisiontrace-decision-<page-id>`. Phrase-based claim matching remains available as a separate evidence path. The label establishes an explicit association, not proof of implementation.
- A claim match does not prove that code changed, a release was deployed, or a system is compliant.
- Indirect impact is limited to canonical Jira `blocks` edges and parent-to-child hierarchy. Other link types remain contextual and do not expand the impact set.
- Discovery and issue retrieval are bounded and permission-scoped. Partial coverage must not be interpreted as a complete scan.
- DecisionTrace does not currently block Jira workflow transitions or validate source-code diffs against a decision.
- Sandbox records and seeded scenarios are not customer adoption or production evidence.
- The project is not claiming Atlassian Marketplace certification.

The detailed limits and safe interpretation rules are in [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Architecture

- `src/index.js` â€” Forge resolvers, authenticated Jira / Confluence retrieval, review operations and Rovo handlers.
- `packages/domain/src/` â€” deterministic claim, lifecycle, governance, graph and impact logic.
- `packages/domain/test/` â€” domain, resolver, pagination, governance and graph regression tests.
- `static/hello-world/` â€” React Custom UI, Command Center and seeded Judge Mode.
- `manifest.yml` â€” Forge surfaces, permissions, Rovo agent, MCP actions and storage entities.

Reference documents: [architecture](docs/ARCHITECTURE.md), [review governance](docs/REVIEW_GOVERNANCE.md), [decision graph contract](docs/DECISION_GRAPH_CONTRACT.md), [security](docs/SECURITY.md), [testing](docs/TESTING.md), [limitations](docs/LIMITATIONS.md).

## Build and verify

Requirements: Node.js 24, npm and Atlassian Forge CLI 16.2.0.

```powershell
npm ci
npm ci --prefix packages/domain
npm ci --legacy-peer-deps --prefix static/hello-world
npm run build:domain
npm run test:backend
npm --prefix .\static\hello-world run build
forge lint --non-interactive
git diff --check
```

The GitHub Actions workflow runs the Custom UI production build, Forge lint, domain build and backend tests on pushes and pull requests. See [Testing](docs/TESTING.md) for regression requirements and live-tenant checks.

## Verified repository snapshot

**Verified on 22 December 2026:** `master` at `7a338f95b8e9c959947d2210acdbcb542735772c`; GitHub Actions run [#50952548739](https://github.com/Vicgrace01/DecisionTrace/actions/runs/50952548739) completed successfully. The run reported **174 tests passing across 14 test files**, with the domain build, Custom UI production build and Forge lint passing.

This is evidence for that specific commit and CI run. It is not a claim that a different local working tree, later commit, production deployment or external installation has passed the same checks. Live deployment, Rovo availability and storage-index activation must be verified independently.

## Licensing

There is currently no root `LICENSE` file. The repository owner has not selected a licence. Do not assume that the repository is licensed for reuse until a licence is explicitly added.
