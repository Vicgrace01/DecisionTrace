# DecisionTrace: Codegeist 2026 competitive benchmark

**Prepared:** 22 December 2026  
**Purpose:** Internal product-positioning and submission review. This is not a ranking of projects or a claim about judging outcomes.

## Scope and confidence

The Codegeist 2026 public gallery contains projects with overlapping decision governance, change control, Jira/Confluence traceability, Rovo and MCP features. These five projects are selected for direct feature overlap, not described as the official top five. The descriptions below reflect public entrant submissions. Unless a project publishes reproducible test records or demos, treat feature claims as entrant-reported, not independently verified.

## Five close comparisons

| Project | Publicly described strength | Competitive implication |
|---|---|---|
| [SafeChange](https://devpost.com/software/safechange) | Confluence hazard log mapped to Jira changes; human-signed risk review; fingerprint invalidation; workflow gate requiring signed review and passed test; release safety record; public 4:46 video and install route. | Closest technical overlap. It currently describes workflow enforcement and linked test evidence that DecisionTrace does not ship. |
| [Precedent](https://devpost.com/software/precedent-2glpzj) | Decision log; event-driven checks on new/edited Jira work; contradiction/revisit/aligned outcomes; Jira comments; Teamwork Graph context; Rovo and five MCP tools. | Stronger event automation and broader integration. DecisionTrace's advantage is its explicit source-bound review authority and conservative directional dependency model. |
| [DecisionTrail](https://devpost.com/software/decisiontrail-ctoy96) | Confluence decision log; 'Already decided?' panel on Jira issues; matched terms and percentage; warnings when work reopens a prior decision; one-click link or supersede; reported live test behaviour. | Strong issue-level evaluator flow. DecisionTrace must make review authority and source invalidation more visible than text matching alone. |
| [Decided](https://devpost.com/software/decided-rwjfdy) | Rovo-proposed candidate decisions with verbatim quote checks; human promotion; evidence-based widening from issue to team to organisation; versioned replacements; MCP for coding agents. | Strong governance and agent positioning. DecisionTrace needs to show server-derived identity, two-author independence checks and source-version binding. |
| [WhyLatch](https://devpost.com/software/whylatch) | Two Rovo agents; capture with citations and confirmation; conflict guard warnings; Confluence decision macro; linked work and ADR export. | Broader capture and notification coverage. DecisionTrace should focus on verified authority and typed impact, not feature count. |

Adjacent competitor: [App Decision Report](https://devpost.com/software/app-decision-report) describes cross-silo contradiction checks, weighted readiness scoring, deterministic evidence-based blocking, human-approved remediation tickets, multi-persona Rovo advice and MCP tools. It targets a similar software-governance budget.

## DecisionTrace's defensible edge

The strongest product claim is the combination of:

1. Authenticated reviewer identity derived server-side.
2. Independence checked against both the original page author and current-version author.
3. Approval bound to Confluence page identity, title, space, version and canonical full storage-body SHA-256 digest.
4. Source edits invalidating prior approvals as current authority.
5. Revision-conditioned current state plus a separate review event.
6. Jira evidence separated into phrase matches and explicit decision references.
7. Indirect impact propagated only along canonical blocker direction and parent-to-child hierarchy.
8. The same trust and coverage semantics preserved in the Command Center and six read-oriented Rovo/MCP actions.

Several competitors ship capabilities DecisionTrace does not currently have. Do not claim superiority across the board. Our differentiator is the depth and conservative semantics of source-bound authority plus directed work impact.

## Red-team gaps

| Area | DecisionTrace status | Consequence and response |
|---|---|---|
| Source-bound review | Implemented; CI passed 184 tests across 14 files. | Strong governance foundation; demonstrate source-edit invalidation live. |
| Reviewer independence | Checks page author and current-version author. | Show self-review rejection followed by independent approval. |
| Impact semantics | Canonical blockers and parent-to-child hierarchy; generic links excluded. | Show a valid edge and one excluded reverse/generic edge. |
| Workflow enforcement | Not implemented. | SafeChange is stronger here. State the limit; do not add a rushed validator. |
| Event-driven alerts | Not implemented. | Precedent and WhyLatch describe proactive workflows. Position DecisionTrace as evidence-led analysis, not automatic monitoring. |
| Rovo/MCP | Six read-oriented actions; review submission is separate. | Emphasise agent non-bypass of governance. Do not claim write-capable autonomy. |
| Teamwork Graph | Not implemented. | Do not claim or select its bonus prize. |
| Judge onboarding | Production deployed; installer generated; external second-tenant install not yet verified. | Test the public install path with a second site administrator. |
| Public proof | CI and deployment evidence exist; sub-five-minute public video remains required. | Publish a focused product demo, not a slide-only pitch. |

## Recommended 4:30 demo

1. **0:00–0:25:** Explain the failure: a Confluence page remains Active after content changes while Jira work continues to rely on it.
2. **0:25–1:05:** Open a decision source and show version/fingerprint; attempt self-review and show rejection.
3. **1:05–1:50:** Use a separate reviewer with page-update permission and submit a meaningful rationale; show current state and history.
4. **1:50–2:30:** Edit the dedicated test page and show the old approval no longer qualifies for the new source.
5. **2:30–3:35:** Show explicit Jira reference, phrase evidence, one supported downstream block, and one excluded generic/reverse relationship.
6. **3:35–4:15:** Ask one Rovo/MCP question and show evidence and coverage, not an unsupported compliance verdict.
7. **4:15–4:30:** Close with Authority → Provenance → Consequence and the installation link.

Record only flows that have actually succeeded on the target site. If live reviewer accounts or live page-edit testing are unavailable, use seeded Judge Mode for graph mechanics and label it synthetic. Do not edit a real production decision to manufacture demo footage.

## Sources

- [SafeChange](https://devpost.com/software/safechange)
- [Precedent](https://devpost.com/software/precedent-2glpzj)
- [DecisionTrail](https://devpost.com/software/decisiontrail-ctoy96)
- [Decided](https://devpost.com/software/decided-rwjfdy)
- [WhyLatch](https://devpost.com/software/whylatch)
- [App Decision Report](https://devpost.com/software/app-decision-report)
- [Codegeist 2026 rules](https://codegeist2026.devpost.com/rules)
