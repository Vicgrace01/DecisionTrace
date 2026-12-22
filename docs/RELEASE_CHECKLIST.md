# Release and Codegeist submission checklist

## Verified release

- Submission commit: `77b19227aec584ce56272bd90e3e8ad1901dfdfd`.
- Merged master commit: `5fd64bc7c845114b5b9610c522cd4e5e52b42160`.
- GitHub Actions [run #17](https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs/actions/runs/51017927047): successful.
- Backend: 184 tests passed across 14 files.
- Domain TypeScript build, React Custom UI production build and Forge lint: passed.
- Forge production deployment: Success on 22 December 2026 at 09:16:47 UTC, major version 2.
- Shared signed installer: generated in Forge Developer Console; copy the current URL from the console, never reconstruct it.

CI validates the tested commit. Production deployment confirms deployment. Neither proves external installation or every live multi-user/Rovo/MCP workflow.

## Future push gates

- [ ] Inspect branch, working tree and complete diff.
- [ ] Confirm no credentials, private keys, browser profiles, tenant exports or real customer data.
- [ ] Install root, domain and Custom UI dependencies.
- [ ] Run domain build, backend tests, Custom UI production build, Forge lint and `git diff --check`.
- [ ] Review npm audit output separately; do not use `npm audit fix --force` as a blanket repair.
- [ ] Preserve CRA unless a separate tested migration is approved.

## Product contract

- [ ] Server-derived reviewer identity.
- [ ] Page author and current-version author cannot approve/reject their own source.
- [ ] Approval bound to current source version and full canonical fingerprint.
- [ ] Review state and append-only event use revision conditions.
- [ ] Source change invalidates earlier approval as current authority.
- [ ] Only canonical blocker direction and parent-to-child hierarchy propagate.
- [ ] Reverse and generic links do not propagate.
- [ ] Mixed selected/excluded evidence remains ambiguous.
- [ ] Discovery and Jira retrieval expose caps and truncation.
- [ ] Six Rovo/MCP analysis actions remain read-oriented.

## Live tenant

- [ ] Target site uses production version.
- [ ] Review storage indexes are `ACTIVE` before relying on indexed history.
- [ ] DecisionTrace Guardrail is visible when Rovo is enabled.
- [ ] Test six actions against labelled sandbox data.
- [ ] Test self-review rejection, independent review, event history and source-edit invalidation with dedicated pages and separate accounts.
- [ ] Record live observations separately from mocks and seeded Judge Mode.

## Codegeist submission

- [ ] Replace legal contact placeholders with monitored privacy/support emails.
- [ ] Set Privacy Policy and Terms URLs in Developer Console.
- [ ] Set Sharing with anyone if judges outside the publisher organisation must install.
- [ ] Copy current signed installer URL into README and Installation guide.
- [ ] Test installation from a second Atlassian site; select Jira + Confluence.
- [ ] Publish a YouTube demo shorter than five minutes showing the working app.
- [ ] Label seeded data synthetic; do not imply live tenant data.
- [ ] Select Apps for Software Teams.
- [ ] Select Best Agents and Atlassian MCP bonuses only if the submitted build qualifies under the rules.
- [ ] Do not select Teamwork Graph or Marketplace prizes without qualifying implementation/status.
- [ ] Complete Devpost and submit by 9:00 PM WAT on 22 December 2026.

## Repository governance

Keep README evidence tied to exact commit and Actions run. Keep invariants in `docs/PRODUCT_THESIS.md` and update contracts/tests with behaviour changes. No root licence has been selected; do not add one without owner approval.
