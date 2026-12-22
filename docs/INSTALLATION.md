# Installation and evaluator setup

## Requirements

- An Atlassian Cloud site with Jira and Confluence for the complete feature set. The app manifest requires Jira; Confluence features are unavailable when Confluence is not installed or the current user cannot access the source pages.
- A site administrator to install the shared Forge app.
- Rovo enabled on the site for the custom Rovo agent experience. Availability of external MCP clients is a separate site/organisation-admin configuration.

## Install the shared app

1. Open the installation link supplied by the app publisher. The link is generated from the Forge Developer Console after the app has been deployed to production and its distribution mode is set to **Sharing**.
2. Sign in as an Atlassian site administrator.
3. Select the Jira and Confluence products when prompted so that all product surfaces are available.
4. Review and accept the requested Forge scopes.
5. Complete the installation, then open Jira and Confluence on the target site.
6. Open the DecisionTrace Command Center and confirm the expected data is visible to the signed-in user.
7. In Rovo, locate **DecisionTrace Guardrail** and enable it if it is not already available. Rovo agent availability can be controlled separately by the site or organisation administrator.

## Permissions and visibility

DecisionTrace reads Jira and Confluence using the interacting user's permissions. The app cannot display source pages or Jira issues that the user is not allowed to read. Review submission additionally requires the reviewer to have permission to update the Confluence page and to be independent of both the page author and the current-version author.

## Local development

```powershell
npm ci
npm ci --prefix packages/domain
npm ci --legacy-peer-deps --prefix static/hello-world

# Run this only if `forge whoami` shows that the CLI is not authenticated.
# Create an Atlassian API token with scopes for the Forge app before logging in.
forge whoami
# forge login

# Jira is the required app in manifest.yml. Deploy before installing.
forge deploy -e development

$site = Read-Host "Enter your REAL Atlassian site hostname (for example, acme.atlassian.net)"
if ([string]::IsNullOrWhiteSpace($site) -or $site -match "YOUR-SITE|your-site|example\.atlassian\.net|^https?://|/") {
    throw "Enter your real site hostname only, without https:// or a path. Do not use the example placeholder."
}

# Install the required Jira context first.
forge install --non-interactive --site $site --product jira -e development
if ($LASTEXITCODE -ne 0) { throw "Jira installation failed. Resolve site-admin permission or site-policy restrictions before continuing." }

# Confluence is optional. Install only if Confluence is active on the same site.
forge install --non-interactive --site $site --product confluence -e development
if ($LASTEXITCODE -ne 0) { throw "Confluence installation failed. Check that Confluence is active on this site and that the installer has permission." }
```

Use a non-production test site for development and seeded demo scenarios. Do not share credentials or tenant data in the public repository.

## Troubleshooting

- **No Confluence candidates:** confirm Confluence is installed, the user has page access, and discovery coverage is not truncated.
- **Rovo agent missing:** confirm Rovo is enabled and the site administrator has allowed the agent.
- **Review submission rejected:** check page update permission, current source version, reviewer independence, and the returned fail-closed reason.
- **History incomplete immediately after deployment:** confirm the review history index is `ACTIVE`; indexed history may be eventually consistent.

- **`INSTALL_PERMISSION_DENIED`:** the account running `forge install` cannot install the app on that site, or site/organisation policy blocks the installation. Ask a site administrator to install it or use the installation link provided by the Developer Console.
- **`PRODUCT_NOT_ACTIVATED`:** the selected Atlassian product is not active on that exact site. Activate the product first; install the required Jira context before optional Confluence.
