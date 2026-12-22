# Contributing

Thank you for helping improve DecisionTrace for Atlassian. Changes to this project must preserve its evidence and governance guarantees.

## Development setup

- Node.js 24 and npm.
- Atlassian Forge CLI 16.2.0 for manifest linting and tenant validation.
- A non-production Atlassian site with Jira and, for full source workflows, Confluence.

Install dependencies from the repository root:

```powershell
npm ci
npm ci --prefix packages/domain
npm ci --legacy-peer-deps --prefix static/hello-world
```

## Required validation

Before opening a pull request, run:

```powershell
npm run build:domain
npm run test:backend
npm --prefix .\static\hello-world run build
forge lint --non-interactive
git diff --check
```

For dependency changes, include the relevant `package.json` and lockfile together. Run `npm audit` separately in each package tree and report both full-tree and production-only findings. Do not use `npm audit fix --force` without reviewing every major-version and peer-dependency change.

## Non-negotiable product invariants

A pull request that changes any of these areas must include focused regression tests and update the corresponding contract documentation:

- authenticated reviewer identity and independence checks;
- source canonicalisation, version binding and SHA-256 fingerprinting;
- review lifecycle precedence and stale-source handling;
- conditional review writes and append-only audit history;
- Jira relationship type, edge direction and traversal boundaries;
- evidence classification, coverage and truncation semantics;
- the read-only boundary of the six Rovo/MCP actions.

Do not convert phrase matches into implementation or compliance claims. Do not turn generic Jira links into impact edges. Do not let client input override server-derived identity or current source data.

## Pull request expectations

- Explain the user problem and the exact behaviour changed.
- Link the relevant product contract or limitation.
- List tests and build commands actually run, including failures.
- Include screenshots for material UI changes and label seeded/test data.
- State whether a live tenant was used; mocked tests are not live validation.
- Keep refactors separate from behaviour changes where practical.
- Do not include credentials, personal tenant data or generated build output.

## Scope discipline

A modern toolchain is not automatically a product improvement. Avoid changing the bundler, Forge runtime, storage model or public resolver contract unless the change directly addresses a verified issue and the complete validation path passes.
