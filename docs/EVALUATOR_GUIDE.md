# Evaluator guide

This guide is the shortest reliable path through DecisionTrace. Use the installation link supplied with the Codegeist submission; do not substitute a developer-only tenant URL.

## Before opening the app

- Use an Atlassian Cloud site with Jira and Confluence enabled.
- Installation requires a site administrator and acceptance of the app's declared scopes.
- Enable Rovo if evaluating the DecisionTrace Guardrail agent.
- External MCP client access is separate and may require site or organisation administrator configuration.
- Use dedicated demo pages and test accounts for approval and source-edit demonstrations. Never change a real decision page to create a demo.

See [Installation](INSTALLATION.md) for the full setup and permission model.

## First three minutes

### 1. Open the DecisionTrace Command Center

Open the Confluence global page **DecisionTrace for Atlassian Command Center**. Start with the seeded **Judge Mode** tab. It is available to demonstrate the deterministic graph scenario without requiring a judge's Jira or Confluence records.

### 2. Inspect the seeded reversal

The scenario shows an older decision superseded by a newer one, with selected and excluded claims and a connected set of seeded Jira-style work items.

- Switch between the old and current decision.
- Compare direct matches with indirect items reached through supported dependency edges.
- Inspect the evidence quotations and dependency path.
- Inspect the mixed/ambiguous item and why it is not automatically labelled a violation.

**What this demonstrates:** supersession handling, claim classification and directional impact logic in a deterministic seeded scenario.

**What it does not demonstrate:** a live Confluence review transaction, production Jira records, a workflow block, or source-code implementation verification. The interface labels the data as seeded.

### 3. Move to live sources

Open **Decision sources** and run discovery. Inspect scanned, unique, duplicate, candidate and truncation counts. Open a visible decision and inspect the source version, source fingerprint, claims, quotations and current review state. A page label such as `Active` is not itself approval.

### 4. Inspect an explicit Jira association

For a dedicated test issue, add the Jira label `decisiontrace-decision-<confluence-page-id>`, replacing the suffix with the numeric page ID shown by DecisionTrace. Refresh the Command Center. The issue should appear as an `explicit-reference` association even when its summary and description do not repeat the decision claim. This proves that the issue explicitly points to the decision; it does not prove implementation or compliance. Remove the test label after the evaluation if it is not part of the team's normal workflow.

## Verify the governance lifecycle

Use a dedicated Confluence test page with a known author and current-version author, and a separate reviewer account. The reviewer must have permission to update the page.

1. Attempt review as the page author or current-version author. The resolver should reject the operation.
2. Attempt review as the independent reviewer with a meaningful rationale. The operation should record the authenticated account and current source version.
3. Inspect the current review status and the append-only history.
4. Edit the dedicated test page as an author, changing its current source version or digest.
5. Refresh the review status. The previous approval must no longer qualify as current authority.

Only record this as a live demonstration after each step succeeds on the target site. If the fixture or second account is unavailable, do not imply that a live approval-to-stale transition was shown; present the implementation and automated tests as separate evidence.

## Rovo demonstration

Enable **DecisionTrace Guardrail** and try one or two focused prompts:

- `Check this Jira issue against approved decisions.`
- `Show the evidence behind this decision check.`
- `Is this issue tied to a superseded decision?`

The agent should select the relevant read-oriented action and report returned evidence, trust state and coverage. It must not claim that a phrase match proves implementation or compliance. The six action names and input contracts are listed in [MCP Reference](MCP_REFERENCE.md).

## What a fair evaluation should inspect

- Does the backend reject self-review based on server-derived identity?
- Does the review bind to the full current source and become stale after an edit?
- Are current review state and history protected against competing writes?
- Does impact follow blocker-to-blocked and parent-to-child direction only?
- Are generic links, ambiguous matches and incomplete scans represented conservatively?
- Do Rovo/MCP outputs preserve those same trust and evidence boundaries?

## Troubleshooting

- **Judge Mode fails to load:** confirm the installed app is on the current deployed version and that the resolver is available.
- **No decision candidates:** confirm Confluence is installed, the user can access the pages, and the scan is not truncated.
- **Review rejected:** check reviewer identity, page update permission, source version and the fail-closed response.
- **Rovo agent missing:** confirm Rovo is enabled and allowed by the site or organisation administrator.
- **MCP client cannot connect:** verify external MCP enablement separately from ordinary Forge installation.

## Evidence discipline

Keep seeded scenario output, mocked automated tests, live development-tenant observations and production deployment evidence separate. Do not combine them into one claim of production validation. Do not report adoption, Marketplace certification, workflow enforcement or implementation compliance unless those capabilities have been independently demonstrated.
