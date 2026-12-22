# DecisionTrace project context and resumption guide

**Purpose:** durable handoff for future development sessions and context recovery.  
**Last updated:** 22 December 2026  
**Competition target:** Atlassian Codegeist 2026; internal deadline recorded as 22 December 2026, 9:00 PM WAT.

## 1. Read these documents first

1. [`PRODUCT_NORTH_STAR.md`](PRODUCT_NORTH_STAR.md): the intended final product and architecture. This is the destination, not a claim that every feature has shipped.
2. [`IMPLEMENTATION_ROADMAP.md`](IMPLEMENTATION_ROADMAP.md): staged delivery plan and acceptance gates.
3. [`ARCHITECTURE.md`](ARCHITECTURE.md): current code architecture.
4. [`REVIEW_GOVERNANCE.md`](REVIEW_GOVERNANCE.md) and [`SECURITY.md`](SECURITY.md): existing governance and security contracts.
5. [`DECISION_GRAPH_CONTRACT.md`](DECISION_GRAPH_CONTRACT.md): relationship semantics and allowed impact directions.
6. [`MCP_REFERENCE.md`](MCP_REFERENCE.md): current Rovo/MCP action surface.
7. [`TESTING.md`](TESTING.md), [`INSTALLATION.md`](INSTALLATION.md) and [`RELEASE_CHECKLIST.md`](RELEASE_CHECKLIST.md): validation and release process.

When these documents disagree, use the following precedence:

- Product destination: `PRODUCT_NORTH_STAR.md`.
- Planned sequence and acceptance: `IMPLEMENTATION_ROADMAP.md`.
- Current implementation: source code on the exact branch/commit being inspected.
- Verified evidence: actual CI, test, build, deployment and live-tenant outputs for that exact revision.
- This handoff: current working location and immediate next actions; update it whenever the branch or verification state changes.

## 2. Product in one sentence

DecisionTrace for Atlassian is an evidence-grounded decision governance and operational traceability layer that proves who authorised a decision, which exact Confluence source was reviewed, and what Jira work is explicitly associated with or potentially affected by that decision.

The core story is **Authority → Provenance → Consequence**, exposed consistently through the Forge Command Center, Jira, Rovo and MCP.

## 3. Competition objective

The objective is not merely to submit a functioning Forge app or accumulate documentation. The objective is to make the product's unique governance chain work, prove it end to end, and present it more clearly than competing entries.

DecisionTrace must compete on:

- implementation: trustworthy review, source invalidation, traceability and correct graph semantics;
- design: a Command Center that makes evidence and authority understandable;
- impact: stale or changed decisions can expose operational work that may need inspection;
- innovation: source-bound independent approval connected to cross-system operational impact;
- presentation: a reproducible, concise demo with a live-vs-seeded distinction.

The closest conceptual competitive threat noted in prior analysis is SafeChange, which emphasises source-fingerprint-bound reviews and workflow gating. DecisionTrace's differentiating direction is the broader connection from governed Confluence decisions to Jira work and directional dependency impact, with a shared Rovo/MCP evidence surface. Do not claim superiority without a current, fair comparison.

## 4. Repository and stack

- Public repository: `https://github.com/Vicgrace01/DecisionTrace`
- Product label: **DecisionTrace for Atlassian**.
- Local primary checkout: `C:\Users\DELL\decisiontrace-sprint2`.
- Forge application with existing React Custom UI / CRA. Keep CRA; no deadline-driven Vite migration and no UI Kit rewrite.
- `src/index.js`: Forge resolvers, Jira/Confluence retrieval, review flows, response shaping and Rovo/MCP handlers.
- `packages/domain/src/`: deterministic TypeScript domain rules, graph, lifecycle, review governance and adapters.
- `packages/domain/test/`: Vitest tests.
- `static/hello-world/`: React Custom UI, Command Center and Judge Mode.
- `manifest.yml`: Forge modules, product scopes, storage entities, Rovo agent and MCP actions.

Use Node.js 24 and the repository's current package scripts. The CI workflow pins Forge CLI 16.2.0. Do not run `npm audit fix --force` or make broad package/toolchain upgrades without a specific fix and validation plan.

## 5. Verified repository baseline

The last verified shared baseline recorded here is:

- `master` merge commit: `7a338f95b8e9c959947d2210acdbcb542735772c`.
- GitHub Actions run: `50952548739` (public URL: `https://github.com/Vicgrace01/DecisionTrace/actions/runs/50952548739`).
- Reported successful gates: 174 backend tests across 14 files, domain TypeScript build, CRA Custom UI production build and Forge lint.
- This evidence belongs to that master commit only. It does not prove that later local or worktree modifications pass.

The earlier README snapshot mentioned 165 tests / 13 files; that is superseded by the recorded 174 / 14 CI result for the later master commit. Always inspect the current CI run before updating the count again.

## 6. Existing product behavior on the recorded baseline

The following is the documented baseline, not a claim that every item has been re-tested in the current worktree:

- Permission-scoped Confluence decision discovery with a 500-record and 25-page-request cap and visible coverage/truncation.
- Extraction of selected (`USE`) and excluded (`EXCLUDE`) claims with source quotations.
- SHA-256 source fingerprint bound to page identity, title, space, version and full storage body.
- Server-derived reviewer identity and independence checks against original page author and current-version author.
- Fail-closed review behavior when identity, visibility, permission, version or source evidence cannot be established.
- Current review record plus append-only review events with conditional revision writes.
- Source version or digest change makes prior approval non-authoritative for the changed source.
- Shared lifecycle logic for approved, rejected, superseded, retired and stale states.
- Jira phrase matching against available issue fields and directional impact through canonical `Blocks` and parent-to-child hierarchy; generic links do not propagate impact.
- Six read-oriented Rovo/MCP actions for search, evidence, review status, impact, stale approvals and validity checking.
- Review submission is a separate governed Forge storage operation; it does not edit Jira issues or Confluence content.
- Seeded Judge Mode data is synthetic and labelled as such.

**Important gap on shared master:** the domain graph can represent explicit decision IDs, but the README and graph contract state that the Forge Jira adapter did not yet extract a dedicated explicit-reference convention. Any branch adding the Jira label convention must prove adapter parsing, graph mapping, truncation handling and live tenant behavior before it is described as complete.

## 7. Current local worktree situation at last handoff

The user was working in:

`C:\Users\DELL\AppData\Local\Temp\decisiontrace-evaluator-readiness-acdaa1bd`

The generated isolated branch was:

`submission/evaluator-readiness-20261222-085223`

It was created from `origin/master` at `7a338f9` and has **not** been committed or pushed according to the latest supplied PowerShell output.

The latest run applied at least these changes before stopping:

- responsive and dark-mode styling for the explicit-reference hint;
- retention of explicit-reference context in fallback diagnostics.

It then stopped safely while trying to update `docs/DECISION_GRAPH_CONTRACT.md`, because the script expected text that did not exist in the actual file. The supplied output said no files were committed. Treat all changes in this worktree as **IN PROGRESS / UNVERIFIED** until the complete diff is inspected and tests pass.

Original checkout:

`C:\Users\DELL\decisiontrace-sprint2`

The original checkout previously contained six modified package manifest/lock files and the untracked `decisiontrace-hardening-review.patch`. Earlier scripts were designed not to touch these; preserve them. Do not assume their current status without checking `git status`.

## 8. Immediate safe resumption procedure

Start by inspecting; do not run the earlier generated evaluator-readiness scripts again.

```powershell
$repo = 'C:\Users\DELL\AppData\Local\Temp\decisiontrace-evaluator-readiness-acdaa1bd'
Set-Location $repo

git status --short
git branch --show-current
git log -1 --oneline --decorate
git diff --stat
git diff --check
```

Then:

1. Inspect the complete diff, especially `src/index.js`, `packages/domain/src/jira-adapter.ts`, its tests, `CommandCenter.js` and `CommandCenter.css`.
2. Confirm that the Jira explicit-reference parser is actually present, is safe for Confluence page IDs represented as strings, rejects malformed IDs, deduplicates and exposes over-cap truncation.
3. Confirm that explicit associations remain a distinct evidence class from phrase matches and do not imply implementation or compliance.
4. Inspect the exact text in the graph contract and update it with a deliberate full-file edit or a patch based on the current contents. Do not keep retrying guessed string replacements.
5. Complete the target-state and handoff documents in this folder; do not rewrite other documents just to force them to match an incomplete patch.
6. Run the full repository gates only after the backend scope is complete: root/domain/UI installs as needed, domain build, backend tests, CRA production build, Forge lint and `git diff --check`.
7. If any gate fails, fix that failure in this isolated worktree and rerun the relevant gate. Do not commit/push a failing build.
8. If all gates pass, inspect the staged diff, commit the branch, push it and open a PR against `master`. Do not deploy until merge and live sandbox validation.

Do not create another worktree for the same work. Do not reset, clean, stash, force-push or overwrite the original checkout. Do not delete the review patch.

## 9. Development operating rules

- The user wants execution, not repeated strategy summaries. Make concrete repository improvements and report exact results.
- Keep the product vision in `PRODUCT_NORTH_STAR.md`; do not shrink the final architecture to whatever happens to exist in the current branch.
- Mark unfinished capabilities TARGET, IN PROGRESS or IMPLEMENTED / UNVERIFIED. Do not relabel them VERIFIED until the relevant evidence exists.
- Prefer backend/domain work first, then UI integration, then consolidated validation.
- Keep the current React Custom UI / CRA toolchain.
- No broad rewrite or dependency migration close to a deadline.
- Use safe, file-aware edits. Avoid brittle PowerShell scripts that depend on exact prose fragments when a direct patch or full-file replacement is safer.
- Do not state that a script, parser, test, build, deployment, live test or CI passed unless its output was actually observed.
- Do not conflate unit tests, mocked integrations, CI, Forge deployment and live tenant behavior.
- Do not invent production traction, customer adoption, compliance outcomes, evaluator access or app certification.
- Preserve original checkout, untracked files and user-created patches.
- No em dashes in user-facing writing.

## 10. Definition of progress

A change is valuable when it improves at least one of these:

1. correctness of decision authority and source provenance;
2. evidence quality and explicit work-to-decision traceability;
3. correctness and explainability of impact paths;
4. Rovo/MCP consistency and safe usefulness;
5. evaluator comprehension and reproducibility;
6. release reliability and security.

Cosmetic repository expansion that improves none of these should be deferred. The goal is a credible, working, demonstrable decision-governance product, not a large repository full of claims.
