# DecisionTrace project context and resumption guide

**Last updated:** 22 December 2026  
**Competition:** Atlassian Codegeist 2026  
**Deadline:** 22 December 2026, 9:00 PM WAT

## Product definition

DecisionTrace for Atlassian is a source-bound decision governance and operational traceability app for Jira and Confluence. It connects **Authority → Provenance → Consequence**: an authenticated independent reviewer; approval bound to page identity, title, space, version and canonical full-body SHA-256 fingerprint; and Jira evidence/impact through explicit references, phrase matches and supported directional dependencies. Phrase matches and explicit Jira labels do not prove implementation, compliance or deployed behaviour.

## Repository identity

- Public repository: `https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs`.
- Display name: **DecisionTrace by Vicgrace Labs**.
- Atlassian app display name: **DecisionTrace for Atlassian**.
- Publisher: Vicgrace Labs Enterprise.
- App ID: `ecf0a216-6e48-49ef-b6d6-f169dd7488ce`.
- Default branch: `master`; visibility: public.
- Primary local checkout: `C:\Users\DELL\decisiontrace-sprint2`.
- Isolated submission worktree: `C:\Users\DELL\AppData\Local\Temp\decisiontrace-evaluator-readiness-acdaa1bd`.

## Verified release

**CI:** GitHub Actions [run #17](https://github.com/Vicgrace01/decisiontrace-by-vicgrace-labs/actions/runs/51017927047) passed on submission commit `77b19227aec584ce56272bd90e3e8ad1901dfdfd`; 184 backend tests across 14 files passed; domain build, React Custom UI production build and Forge lint passed. The commit was merged into master at `5fd64bc7c845114b5b9610c522cd4e5e52b42160`.

**Production:** `decisiontrace-hello` deployed to Forge production on 22 December 2026 at 09:16:47 UTC. `forge deploy list -e production` reported Success, major version 2. The automatic pre-deploy lint timed out; deployment used `--no-verify` after Forge lint had independently passed locally and in CI.

CI and deployment are separate evidence. Neither proves external installation or all live Rovo/MCP flows. Live multi-user approval/edit tests still need explicit verification.

## Implementation map

- `src/index.js`: authenticated Jira/Confluence retrieval, review operations, evidence shaping and Rovo/MCP handlers.
- `packages/domain/src/`: deterministic claim, lifecycle, reviewer governance, graph and impact logic.
- `packages/domain/test/`: regression and integration-style tests using mocked Forge APIs.
- `static/hello-world/`: React Custom UI, Command Center and synthetic Judge Mode.
- `manifest.yml`: Jira issue panel, Confluence global page, Rovo agent, six MCP actions, storage entities and scopes.
- Explicit Jira reference: `decisiontrace-decision-` + ``; this establishes association, not implementation.
- Review metadata includes reviewer, page-author and current-version-author account IDs, source version/digest, rationale, status, event ID, timestamp and revision.

## Product invariants and non-goals

A declared `Active` status is not approval. Reviewer identity is server-derived. Self-review by page author/current-version author is rejected. Source version/digest mismatch makes prior review stale. Missing source or identity fails closed. Phrase, explicit-reference and indirect-path evidence remain distinct. Only canonical `blocks` and parent-to-child hierarchy propagate impact; generic relationships do not. Coverage limits and truncation remain visible. Seeded Judge Mode is synthetic.

Not implemented: Jira workflow-transition enforcement, PR/code-change verification, Teamwork Graph integration, Atlassian Marketplace certification and event-driven conflict monitoring. Six Rovo/MCP actions are read-oriented; review submission is separate. Review-event history is application-level audit metadata, not a certified immutable ledger.

## Competition positioning

Primary category: **Apps for Software Teams**. Potential eligible bonuses: **Best Agents – Rovo/Assignable agents** and **Best app with Atlassian MCP**, subject to final rules and build verification. Do not claim Teamwork Graph or Marketplace eligibility. See [Competitive benchmark](COMPETITIVE_BENCHMARK.md).

## Submission-critical

- [ ] Replace privacy/support email placeholders with monitored company inboxes.
- [ ] Set Privacy Policy and Terms URLs in the Forge Developer Console.
- [ ] Verify public sharing mode and Jira + Confluence product selection.
- [ ] Insert current signed installer from Developer Console into README and Installation guide.
- [ ] Test installation with a second site administrator or separate tenant.
- [ ] Publish a public YouTube demo shorter than five minutes.
- [ ] Complete Devpost, select eligible categories/bonuses and submit by 9:00 PM WAT.

## Safe workflow

Preserve unrelated original-checkout changes. Work in the isolated worktree or a new branch from current master. Backend scope first, then UI, then consolidated validation. Keep CRA; do not migrate to Vite or add risky deadline features. Do not conflate tests, CI, deployment and live-tenant behaviour. Do not claim adoption, compliance, customer traction or Marketplace certification without evidence.
