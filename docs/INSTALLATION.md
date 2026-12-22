# Installation and evaluator setup

## Production installation

Open the [Forge Developer Console distribution page](https://developer.atlassian.com/console/myapps/ecf0a216-6e48-49ef-b6d6-f169dd7488ce/manage/distribution) and copy its current signed installation link. A signed URL must be copied exactly; do not reconstruct or shorten it. Installation requires an Atlassian site administrator. Select **Jira** and **Confluence** for the complete feature set.

## Requirements

- Atlassian Cloud site with Jira and Confluence enabled.
- Site administrator to install the shared Forge app.
- Rovo enabled for the DecisionTrace Guardrail agent.
- Separate site or organisation administrator configuration may be needed for external MCP clients.

## First evaluation

1. Install from the current shared link as a site administrator and select Jira + Confluence.
2. Open the **DecisionTrace for Atlassian Command Center** global page in Confluence.
3. Start with seeded Judge Mode. It demonstrates deterministic supersession, claim classification and directional graph behaviour without reading or modifying evaluator tenant records.
4. Open **Decision sources** and run discovery against pages visible to the signed-in user.
5. Inspect source version, SHA-256 fingerprint, extracted claims, evidence quotations, review status and scan coverage.
6. For explicit-reference testing, add `decisiontrace-decision-` + `` + the numeric Confluence page ID. Refresh impact analysis. This association is not proof of implementation.
7. In Rovo, locate **DecisionTrace Guardrail** and enable it if it is not already available.

## Live governance test

Use a dedicated Confluence test page and a separate reviewer account. Never edit a real decision page to create a demo.

1. Attempt review as the page author or current-version author. The resolver should reject it.
2. Attempt review as an independent user with page-update permission and a meaningful rationale.
3. Inspect current review status and review-event history.
4. Edit the dedicated test page and refresh review status.
5. Confirm the prior approval no longer qualifies as current authority for the changed source.

Only report a live approval-to-stale demonstration if every step succeeded on the target site. Automated tests and seeded Judge Mode are separate evidence.

## Permissions and boundaries

Jira and Confluence reads run in the authenticated user context and are limited by that user's permissions. Retrieval is bounded and coverage/truncation must be respected. Six Rovo/MCP analysis actions are read-oriented; review submission is a separate governed operation. The app does not edit Jira issues or Confluence page content.

## Rovo and MCP

Enable **DecisionTrace Guardrail** if Rovo is available. Try: `Check this Jira issue against approved decisions.`, `Show the evidence behind this decision check.`, or `Is this issue tied to a superseded decision?`. External MCP clients may require separate site or organisation administrator configuration. See [MCP Reference](MCP_REFERENCE.md).

## Local development

Requirements: Node.js 24, npm and Atlassian Forge CLI.

```powershell
npm ci
npm ci --prefix packages/domain
npm ci --legacy-peer-deps --prefix static/hello-world
forge whoami
forge deploy -e development
$site = Read-Host "Enter your real Atlassian site hostname (for example, acme.atlassian.net)"
if ([string]::IsNullOrWhiteSpace($site) -or $site -match "YOUR-SITE|your-site|example\\.atlassian\\.net|^https?://|/") { throw "Enter a real site hostname only, without https:// or a path." }
forge install --non-interactive --site $site --product jira -e development
if ($LASTEXITCODE -ne 0) { throw "Jira installation failed. Check site-admin permission and site policy." }
# Confluence is optional; run only if active on the same site.
forge install --non-interactive --site $site --product confluence -e development
if ($LASTEXITCODE -ne 0) { throw "Confluence installation failed. Check product activation and installer permission." }
```

Use a non-production test site. Do not commit credentials, tenant exports or real customer data.

## Troubleshooting

- **No Confluence candidates:** confirm Confluence is installed, the user can view the pages and the scan is not truncated.
- **Rovo agent missing:** confirm Rovo is enabled and permitted by the site or organisation administrator.
- **Review rejected:** check page-update permission, reviewer independence, current source version and the fail-closed reason.
- **History incomplete:** confirm review history index is `ACTIVE`; indexed history may be eventually consistent.
- **`INSTALL_PERMISSION_DENIED`:** use a site administrator or check site policy.
- **`PRODUCT_NOT_ACTIVATED`:** activate the selected product on the target site.
