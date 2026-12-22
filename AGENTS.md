# DecisionTrace for Atlassian: repository guidance

## Product boundary

DecisionTrace is a Forge app connecting Confluence decision sources to Jira work. Its core trust model is deliberately conservative: source-version-bound reviews, reviewer independence, append-only review events, explicit evidence provenance, and bounded discovery coverage. A phrase match is never proof of implementation or compliance.

## Repository layout

- `src/index.js`: Forge resolver integration, authenticated product API access, MCP/Rovo handlers, and response shaping.
- `packages/domain/src/`: deterministic TypeScript domain rules and adapters.
- `packages/domain/test/`: Vitest unit and integration tests.
- `static/hello-world/`: React-based Forge Custom UI using `@forge/bridge`.
- `manifest.yml`: Forge modules, scopes, Rovo agent, MCP actions, and storage entities.

## UI implementation

The app uses Forge Custom UI. Do not replace it with UI Kit or prohibit standard React components: `static/hello-world` is a React app bundled as a Custom UI resource. Use `@forge/bridge` for Forge UI-to-resolver communication. Keep UI code in `static/hello-world/src/`.

## Domain and graph invariants

- Use strict TypeScript types for domain contracts.
- Preserve Jira issue-link type and direction. Do not collapse `inwardIssue` and `outwardIssue` into an undirected dependency.
- Only validated `blocks` edges propagate impact from blocker to blocked issue. Parent relationships propagate from parent to child. Generic links such as `relates to`, `duplicates`, and `clones` are contextual only.
- Do not infer reverse impact. Do not silently treat missing relationship metadata as a dependency.
- Preserve raw claim evidence and source locators. Do not convert claim matches into implementation or compliance assertions.
- Current review authority must remain bound to the exact Confluence source version and fingerprint. Missing identity or fingerprint data fails closed.
- Discovery limits and truncation metadata must remain visible to consumers.

## Security and privacy

- Prefer authenticated user-context Jira and Confluence reads.
- Never trust client-supplied reviewer identity or source version. Derive identity from Forge context and retrieve the current source server-side.
- Keep MCP analysis actions read-only. Review submission is a separate governed write to Forge storage.
- Do not commit credentials, tokens, private keys, browser profiles, environment files, or real customer data. Use clearly labelled synthetic fixtures for demos.

## Validation commands

```powershell
npm ci
npm ci --prefix packages/domain
npm ci --legacy-peer-deps --prefix static/hello-world
npm run build:domain
npm run test:backend
npm --prefix .\static\hello-world run build
forge lint
git diff --check
```

The GitHub Actions workflow runs the domain build, backend tests, Custom UI build, and Forge lint. Pin toolchain updates deliberately and update the CI workflow and documentation together.

## Change discipline

Make the smallest change that preserves the trust model. Add tests for every new decision rule, graph relationship, permission boundary, failure state, and data-shape change. Never claim that a build, test, deployment, or live validation succeeded unless its output was actually observed.
