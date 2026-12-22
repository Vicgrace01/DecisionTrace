confluence-page-id>` to establish an intentional association. That label does not prove implementation. Indirect impact propagates only through supported canonical Jira `blocks` relationships and parent-to-child hierarchy; generic links do not expand the impact set.

### 4. Exposes evidence to Rovo and MCP

The app has six read-oriented analysis actions for decision discovery, source evidence, review status, Jira impact, stale approvals and issue validity. Review submission remains a separate governed Forge operation.

## Trust boundaries

- Jira and Confluence reads are permission-scoped to the interacting user.
- Discovery and issue retrieval are bounded; partial or truncated scans are not complete tenant-wide results.
- Phrase matching is deterministic text evidence, not semantic proof.
- Explicit references establish association, not implementation.
- Dependency paths establish supported relationships, not causation or compliance.
- Review-event history is an application-level audit record, not a certified immutable ledger.
- Jira workflow-transition enforcement, source-code/PR verification, Teamwork Graph integration and Marketplace certification are not implemented or claimed.

## Verified release evidence

**Automated verification:** [GitHub Actions run #17](https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs/actions/runs/51017927047) passed on submission commit `77b19227aec584ce56272bd90e3e8ad1901dfdfd`. It reported **184 passing tests across 14 test files**, plus successful domain build, React Custom UI production build and Forge lint. The commit was merged into `master` at `5fd64bc7c845114b5b9610c522cd4e5e52b42160`.

**Production deployment:** Forge production deployment reported **Success** on 22 December 2026 at 09:16:47 UTC, major version 2.

CI and deployment are separate pieces of evidence. Neither establishes that an external evaluator has installed the app or that every live-tenant, Rovo and MCP path has been independently tested.

## Documentation map

- [Installation](docs/INSTALLATION.md) · [Evaluator guide](docs/EVALUATOR_GUIDE.md) · [Demo](docs/DEMO.md)
- [Architecture](docs/ARCHITECTURE.md) · [Product thesis](docs/PRODUCT_THESIS.md) · [Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Review governance](docs/REVIEW_GOVERNANCE.md) · [Decision graph contract](docs/DECISION_GRAPH_CONTRACT.md) · [Rovo/MCP reference](docs/MCP_REFERENCE.md)
- [Security](docs/SECURITY.md) · [Limitations](docs/LIMITATIONS.md) · [Testing](docs/TESTING.md)
- [Privacy Policy](docs/PRIVACY_POLICY.md) · [Terms of Service](docs/TERMS_OF_SERVICE.md) · [Competitive benchmark](docs/COMPETITIVE_BENCHMARK.md)

## Architecture

- `src/index.js` — Forge resolvers, authenticated Jira/Confluence retrieval, review operations and Rovo handlers.
- `packages/domain/src/` — deterministic claim, lifecycle, governance, graph and impact logic.
- `packages/domain/test/` — domain, resolver, pagination, governance and graph regression tests.
- `static/hello-world/` — React Custom UI, Command Center and seeded Judge Mode.
- `manifest.yml` — Forge surfaces, scopes, storage entities, Rovo agent and MCP actions.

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

## Publisher and licensing

Published by **Vicgrace Labs Enterprise**. The Atlassian app display name remains **DecisionTrace for Atlassian**. No root `LICENSE` file has been selected; public visibility is not a licence to reuse source code.
