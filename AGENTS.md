# DecisionTrace for Atlassian: repository guidance

## Mandatory product context

Before making product, architecture or roadmap changes, read these documents:

1. `docs/PROJECT_CONTEXT.md` for the latest handoff, repository situation and safe resumption instructions.
2. `docs/PRODUCT_NORTH_STAR.md` for the intended final product and normative system invariants.
3. `docs/IMPLEMENTATION_ROADMAP.md` for delivery stages and acceptance gates.

The North Star is intentionally a target-state specification and may describe capabilities not yet implemented. Do not delete or weaken target requirements merely because current code has not reached them. At the same time, never present a TARGET or UNVERIFIED capability as shipped or verified. Keep target-state, implementation-state and verification-state separate.

## Product boundary

DecisionTrace is an evidence-grounded decision governance and operational traceability layer for Jira and Confluence. Its core trust model is source-version-bound review, reviewer independence, append-only review events, explicit evidence provenance and bounded discovery coverage. A phrase match, explicit Jira reference or dependency path is never proof of implementation or compliance.

## Repository layout

- `src/index.js`: Forge resolver integration, authenticated product API access, MCP/Rovo handlers and response shaping.
- `packages/domain/src/`: deterministic TypeScript domain rules and adapters.
- `packages/domain/test/`: Vitest unit and integration tests.
- `static/hello-world/`: React-based Forge Custom UI using `@forge/bridge`.
- `manifest.yml`: Forge modules, functions, Rovo agent, MCP actions, permissions and storage entities.

## UI implementation

The app uses Forge Custom UI. Do not replace it with UI Kit or prohibit standard React components: `static/hello-world` is a React app bundled as a Custom UI resource. Use `@forge/bridge` for Forge UI-to-resolver communication. Keep UI code in `static/hello-world/src/`. Preserve the CRA build unless a separately justified migration is approved; do not perform a deadline-driven toolchain migration.

## Domain and graph invariants

- Use strict TypeScript types for domain contracts.
- Preserve Jira issue-link type and direction. Do not collapse `inwardIssue` and `outwardIssue` into an undirected dependency.
- Only validated `blocks` edges propagate impact from blocker to blocked issue. Parent relationships propagate from parent to child. Generic links such as `relates to`, `duplicates` and `clones` are contextual only.
- Do not infer reverse impact. Do not silently treat missing relationship metadata as a dependency.
- Preserve raw claim evidence and source locators. Do not convert claim matches, explicit references or dependency paths into implementation or compliance assertions.
- Current review authority must remain bound to the exact Confluence source version and fingerprint. Missing identity or fingerprint data fails closed.
- Reviewer identity is derived server-side; never trust client-supplied reviewer identity or source version.
- Discovery limits and truncation metadata must remain visible to consumers.
- Rovo/MCP analysis actions remain read-only; review submission is a separate governed operation.

## Security and privacy

- Prefer authenticated user-context Jira and Confluence reads.
- Keep tenant and site boundaries explicit.
- Do not commit credentials, tokens, private keys, browser profiles, environment files or customer data. Use clearly labelled synthetic fixtures for demos.

## Validation commands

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

The GitHub Actions workflow runs the domain build, backend tests, Custom UI build and Forge lint. Pin toolchain updates deliberately and update CI and documentation together.

## Change discipline

- Make the backend/domain scope complete before moving to UI integration, then run consolidated validation.
- Add tests for every new decision rule, graph relationship, permission boundary, failure state and data-shape change.
- Prefer file-aware patches or deliberate full-file edits over brittle scripts that search for exact prose fragments.
- Preserve user changes, untracked files and existing review patches. Do not reset, clean, stash or force-push without an explicit requirement.
- Never claim that a build, test, deployment or live validation succeeded unless its output was actually observed.
- Update `PROJECT_CONTEXT.md` whenever the active branch, commit, immediate worktree status or verification evidence changes.
