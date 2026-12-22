# Release and submission checklist

## Verified master baseline

- Master commit: `7a338f95b8e9c959947d2210acdbcb542735772c`.
- GitHub Actions run: [Backend verification #50952548739](https://github.com/Vicgrace01/DecisionTrace/actions/runs/50952548739), completed successfully on 22 December 2026.
- Reported verification for that commit: 174 tests across 14 test files; domain build, Custom UI production build and Forge lint passed.
- This evidence applies to the named commit and run only. It does not certify subsequent local modifications or a production deployment.

## Before every push

- [ ] Confirm the intended branch and base commit.
- [ ] Inspect `git status --short` and the complete diff.
- [ ] Confirm no credentials, tokens, private keys, browser profiles, tenant exports or real customer data are included.
- [ ] Run `npm ci` at the root.
- [ ] Run `npm ci --prefix packages/domain`.
- [ ] Run `npm ci --legacy-peer-deps --prefix static/hello-world`.
- [ ] Run `npm run build:domain`.
- [ ] Run `npm run test:backend` and record the actual test/file counts.
- [ ] Run the Custom UI production build.
- [ ] Run `forge lint --non-interactive`.
- [ ] Run `git diff --check`.
- [ ] Run `npm audit` for root, domain and Custom UI separately; record full and production-only counts. Do not use `npm audit fix --force` as a blanket repair.
- [ ] Confirm the UI remains on the known-good CRA build unless a separate, fully tested migration is approved.

## Product-contract regression gates

- [ ] Reviewer identity is derived server-side and cannot be supplied by the client.
- [ ] Page author and current-version author cannot review their own source.
- [ ] Approval is bound to the current source version and full canonical fingerprint.
- [ ] Current review state and append-only event use revision conditions.
- [ ] A source-version or digest change invalidates the earlier approval as current authority.
- [ ] Only canonical `blocks` and parent-to-child edges propagate indirect impact.
- [ ] Reverse blocker direction, child-to-parent direction and generic Jira links do not propagate.
- [ ] Mixed selected/excluded matches remain ambiguous and require human interpretation.
- [ ] Discovery and Jira retrieval expose bounds and truncation.
- [ ] All six Rovo/MCP analysis actions remain read-oriented.

## Live tenant release validation

- [ ] Record the exact Forge deployment version and environment.
- [ ] Confirm the target site has upgraded to that version.
- [ ] Confirm the three review storage indexes are `ACTIVE` before relying on indexed history.
- [ ] Confirm the DecisionTrace Guardrail agent is available when Rovo is enabled.
- [ ] Test the six actions against labelled sandbox data.
- [ ] Test self-review rejection, independent review, audit history and source-edit invalidation using a dedicated page and separate accounts.
- [ ] Record live observations separately from mocked tests and seeded Judge Mode output.

## Evaluator experience and submission

- [ ] Verify the public app installation link is usable outside the publisher's organisation.
- [ ] Confirm the evaluator guide matches the deployed build.
- [ ] Confirm the Judge Mode scenario loads and is visibly labelled as seeded data.
- [ ] Confirm a real live decision can be discovered and its evidence inspected.
- [ ] Confirm Rovo access requirements and MCP enablement limitations are explained.
- [ ] Record a public demo under five minutes.
- [ ] Check that every claim in the video is either visible in the product or explicitly labelled as a test/roadmap item.
- [ ] Submit before the published deadline.

## Repository governance

- [ ] Keep README evidence linked to a specific commit and Actions run.
- [ ] Keep product invariants in `docs/PRODUCT_THESIS.md` and update them with relevant tests when behaviour changes.
- [ ] Keep issue/PR templates and dependency update automation enabled.
- [ ] The root repository currently has no licence; add one only after the owner selects the intended legal terms.
