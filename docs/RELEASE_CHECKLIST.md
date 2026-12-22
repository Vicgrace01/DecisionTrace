# Release checklist

## Known baseline

- The Codegeist release PR was merged to `master` as commit `44601fea0b092a877f7b1ea01a3a58b294275af2`.
- The pre-hardening baseline reported 165 backend tests passing across 13 test files, successful domain and Custom UI builds, and clean Forge lint.
- The three production review storage indexes were reported `ACTIVE` in the supplied production listing. The exact production deployment version and target-site app-upgrade state were not captured in this repository.

## Hardening branch gates

- [ ] Review the complete diff and confirm no secrets, private keys, credentials, browser profiles, or customer data were added.
- [ ] Confirm the Jira adapter preserves issue-link type and canonical direction.
- [ ] Confirm only `blocks` and parent-to-child edges propagate indirect impact.
- [ ] Confirm generic `relates to`, `duplicates`, `clones`, and unknown edges are excluded from impact traversal.
- [ ] Confirm seeded Judge Mode still shows its intended directed path.
- [ ] Confirm entity decoding and expanded Confluence discovery tests pass.
- [ ] Confirm `npm run build:domain`.
- [ ] Confirm `npm run test:backend` and record the updated total.
- [ ] Confirm Custom UI build.
- [ ] Confirm `forge lint --non-interactive` and investigate any required major-version approval separately.
- [ ] Confirm `git diff --check`.

## Documentation and repository

- [ ] Confirm README and architecture statements match the implementation.
- [ ] Confirm MCP tool inputs match `manifest.yml`.
- [ ] Confirm installation instructions use the current distribution link and administrator requirements.
- [ ] Resolve root repository licensing intent and add a proper `LICENSE` only after the owner has selected the licence.
- [ ] Set GitHub description, homepage, and repository topics manually in GitHub settings.

## Live release validation

- [ ] Record the exact Forge production deployment version.
- [ ] Verify that the target site has upgraded to the intended version.
- [ ] Confirm the three review storage indexes are `ACTIVE`.
- [ ] Verify the DecisionTrace Guardrail agent is available.
- [ ] Re-run the six Rovo/MCP actions on clearly labelled sandbox records after deploying the hardening build.
- [ ] Confirm a current independent review and subsequent source edit demonstrate the approved-to-stale lifecycle.
- [ ] Record live-test evidence separately from mocked test results.

## Submission and distribution

- [ ] Verify public repository URL and the `DecisionTrace for Atlassian` product label.
- [ ] Verify that the public install link is accessible to judges outside the publisher's organisation.
- [ ] Capture an unedited, publicly viewable demo under five minutes.
- [ ] Include installation prerequisites, required products, scopes, Rovo enablement, and safe interpretation notes.
- [ ] Submit before the Codegeist deadline.
