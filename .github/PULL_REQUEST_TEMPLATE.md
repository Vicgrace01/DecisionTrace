## Purpose

Describe the user problem and why this change is needed.

## Behaviour changed

- 

## Product contract

- [ ] Reviewer identity and independence semantics are unchanged or covered by tests.
- [ ] Source version/fingerprint and stale-review semantics are unchanged or covered by tests.
- [ ] Jira edge direction and impact boundaries are unchanged or covered by tests.
- [ ] Evidence strength, ambiguity and scan coverage are represented conservatively.
- [ ] Rovo/MCP read/write boundaries are unchanged or covered by tests.

## Validation

- [ ] `npm run build:domain`
- [ ] `npm run test:backend`
- [ ] Custom UI production build
- [ ] `forge lint --non-interactive`
- [ ] `git diff --check`
- [ ] Relevant package audit reviewed (full tree and production-only)

Commands actually run and results:

## Evidence

- [ ] UI screenshots attached for visual changes.
- [ ] Seeded/demo data is labelled.
- [ ] Live tenant validation is distinguished from mocked tests.
- [ ] No credentials, private tenant data or generated build output included.
