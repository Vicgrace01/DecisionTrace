# Testing and verification

## Local prerequisites

- Node.js 24 and npm.
- Atlassian Forge CLI. The GitHub Actions workflow pins Forge CLI 16.2.0 for manifest linting.

## Full verification

Run from the repository root:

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

The `test:backend` command runs the Vitest suite in `packages/domain`. The integration tests mock Forge product API calls; they do not replace a live tenant validation.

## Required graph regressions

The graph tests must prove:

1. A valid outward `Blocks` link propagates from blocker to blocked issue.
2. A valid inward `is blocked by` link canonicalizes to linked blocker -> current blocked issue.
3. A direct match on a blocked issue does not propagate backwards to its blocker.
4. A parent match propagates to child issues, but a child match does not propagate to its parent.
5. `relates to`, `duplicates`, `clones`, missing types, self-links, and unknown targets do not propagate.
6. Directed cycles count each issue at most once.
7. The legacy blast-radius helper uses typed directional impact edges rather than the generic linked-issue list.

## Source and discovery regressions

- HTML `&mdash;`, `&ndash;`, and `&amp;` entities decode to their intended characters.
- CQL includes the ADR and governed standard/policy/architecture candidate families accepted by the candidate filter.
- Existing pagination safety, duplicate handling, continuation validation, HTTP failure, 500-result cap, and 25-page cap tests continue to pass.

## Release evidence

Record the commit SHA, Node/npm/Forge CLI versions, test count, build outputs, lint result, and any failed checks in the release notes. Do not reuse historical test counts as evidence that a later patch passed. Live deployment and Rovo validation must be recorded separately from mocked integration tests.
