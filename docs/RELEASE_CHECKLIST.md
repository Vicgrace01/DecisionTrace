# Release checklist

## Repository

- [ ] Confirm current branch is `sprint/2-decision-integrity`.
- [ ] Review all modified and untracked files before staging.
- [ ] Inspect staged diff for secrets, credentials, private keys, and customer data.
- [ ] Confirm generated build output and temporary logs are not staged.
- [ ] Replace the starter README with the project README.
- [ ] Include architecture, security, demo, and release documentation.
- [ ] Commit the completed branch and push `sprint/2-decision-integrity` to `origin`.

## Verification

- [ ] `npm run build:domain`
- [ ] `npm run test:backend`
- [ ] `npm --prefix .\static\hello-world run build`
- [ ] `forge lint`
- [ ] `git diff --check`
- [ ] Confirm no unexpected manifest permission changes.

## Atlassian development validation

- [ ] Confirm Forge deployment version.
- [ ] Confirm review storage indexes are ACTIVE.
- [ ] Confirm DecisionTrace Guardrail is discoverable and enabled.
- [ ] Execute all six MCP actions against sandbox data.
- [ ] Check source fingerprint agreement and review/validity consistency.
- [ ] Confirm exact provenance fields are present where available.
- [ ] Confirm no Jira or Confluence mutations during read-only tests.

## Submission

- [ ] Verify public repository URL and branch.
- [ ] Verify installation instructions and required scopes.
- [ ] Capture an unedited end-to-end demo.
- [ ] Prepare a concise product walkthrough and architecture explanation.
- [ ] Distinguish development verification from production use and program eligibility from certification.
- [ ] Submit before the Codegeist deadline.
