# DecisionTrace by Vicgrace Labs

[![Backend verification](https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs/actions/workflows/backend.yml/badge.svg?branch=master)](https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs/actions/workflows/backend.yml)

**Source-bound decision governance and directional Jira impact for Confluence decisions.**

DecisionTrace for Atlassian connects three questions: **Authority**: has an independent reviewer approved the decision? **Provenance**: does that approval apply to the exact Confluence source revision that exists now? **Consequence**: which Jira work is associated with the decision, and what additional work is reached through supported dependencies?

> A phrase match is evidence for inspection, not proof of implementation, compliance or approval.

## Install and evaluate

**Production deployment:** Forge production, major version 2, successful on 22 December 2026 at 09:16:47 UTC.

**Install:** [Open the Forge distribution page](https://developer.atlassian.com/console/myapps/ecf0a216-6e48-49ef-b6d6-f169dd7488ce/manage/distribution). Use its current signed installation link. Installation requires an Atlassian site administrator; select Jira and Confluence.

Start with [Installation](docs/INSTALLATION.md), the [Evaluator guide](docs/EVALUATOR_GUIDE.md), and the [demo flow](docs/DEMO.md). Seeded Judge Mode is synthetic and does not access evaluator tenant records.

## How it works

1. **Authority:** reviewer identity comes from authenticated Forge request context. Review submission checks independence from both the original Confluence page author and current-version author. Missing or unverifiable identity fails closed.
2. **Provenance:** review binds to page identity, title, space, current version and canonical storage body through a SHA-256 fingerprint. A changed version or digest makes the previous approval stale for current authority.
3. **Consequence:** Jira evidence separates phrase matches from explicit `decisiontrace-decision-` references. Indirect impact follows canonical `blocks` direction and parent-to-child hierarchy only. Generic links do not propagate impact.
4. **Agents:** six read-oriented Rovo/MCP analysis actions expose discovery, source evidence, review status, impact, stale approvals and issue validity. Review submission is a separate governed operation.

## Trust boundaries

- Jira and Confluence reads are permission-scoped to the interacting user.
- Discovery and issue retrieval are bounded; partial scans are not complete tenant-wide results.
- Explicit references establish association, not implementation.
- Dependency paths establish supported relationships, not causation or compliance.
- Review-event history is application-level audit metadata, not a certified immutable ledger.
- Jira workflow enforcement, source-code/PR verification, Teamwork Graph integration and Marketplace certification are not implemented or claimed.

## Verified release

[GitHub Actions run #17](https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs/actions/runs/51017927047) passed on submission commit `77b19227aec584ce56272bd90e3e8ad1901dfdfd`: **184 backend tests passed across 14 files**, domain build passed, React Custom UI production build passed, and Forge lint passed. The commit was merged into `master` at `5fd64bc7c845114b5b9610c522cd4e5e52b42160`.

The production deploy succeeded separately. CI and deployment do not prove external evaluator installation or every live Rovo/MCP workflow.

## Documentation

- [Installation](docs/INSTALLATION.md) · [Evaluator guide](docs/EVALUATOR_GUIDE.md) · [Demo](docs/DEMO.md)
- [Architecture](docs/ARCHITECTURE.md) · [Product thesis](docs/PRODUCT_THESIS.md) · [Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Review governance](docs/REVIEW_GOVERNANCE.md) · [Decision graph](docs/DECISION_GRAPH_CONTRACT.md) · [Rovo/MCP reference](docs/MCP_REFERENCE.md)
- [Security](docs/SECURITY.md) · [Limitations](docs/LIMITATIONS.md) · [Testing](docs/TESTING.md)
- [Privacy Policy](docs/PRIVACY_POLICY.md) · [Terms of Service](docs/TERMS_OF_SERVICE.md) · [Competitive benchmark](docs/COMPETITIVE_BENCHMARK.md)

## Architecture

- `src/index.js`: Forge resolvers, Jira/Confluence retrieval, review operations, Rovo handlers.
- `packages/domain/src/`: claim, lifecycle, governance, graph and impact logic.
- `packages/domain/test/`: regression and integration-style tests.
- `static/hello-world/`: React Custom UI, Command Center and seeded Judge Mode.
- `manifest.yml`: Forge surfaces, scopes, storage entities, Rovo agent and MCP actions.

## Build and verify

Requirements: Node.js 24, npm and Forge CLI 16.2.0.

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

Published by **Vicgrace Labs Enterprise**. Atlassian app display name: **DecisionTrace for Atlassian**. No root licence has been selected. Public visibility is not a licence to reuse source code.
