# Terms of Service

**Product:** DecisionTrace for Atlassian  
**Publisher:** Vicgrace Labs Enterprise  
**Effective date:** 22 December 2026  
**Last updated:** 22 December 2026

These Terms govern access to and use of the DecisionTrace for Atlassian Forge app (DecisionTrace or the app). By installing or using the app, you agree to these Terms on behalf of yourself and, where applicable, the organisation whose Atlassian site you administer.

> **Before external distribution:** Replace `[SUPPORT CONTACT EMAIL]` with a monitored support address.

## 1. Publisher and contact

DecisionTrace is published by **Vicgrace Labs Enterprise**, a Nigeria-based technology venture studio. Support: **[SUPPORT CONTACT EMAIL]**. Privacy practices are described in [Privacy Policy](PRIVACY_POLICY.md).

## 2. What the app does

Depending on permissions and site configuration, DecisionTrace can discover visible Confluence decision candidates and extract quoted claims; calculate a SHA-256 fingerprint for the current Confluence source; record whether a review was made by an independent reviewer against that source version; identify Jira issues associated with a decision through phrase evidence or an explicit decision-reference label; trace bounded impact through supported Jira blocking relationships and parent-to-child hierarchy; and expose read-oriented analysis actions through Rovo and the Atlassian MCP surface.

The current app does not block Jira workflow transitions, verify source-code changes, certify deployed behaviour or make automatic legal or regulatory compliance decisions.

## 3. Installation and permissions

Installation must be performed by an Atlassian site administrator or another person authorised by that administrator. The installer is responsible for reviewing the scopes requested by the app. The app reads Jira and Confluence in the authenticated user's context and is limited by that user's access. Some functions require Jira and Confluence to be active on the same site. Rovo and external MCP availability may depend on separate site or organisation settings.

You are responsible for ensuring your use of the app is permitted by your organisation's policies, applicable law and the terms governing your Atlassian products.

## 4. Acceptable use

You must not use the app to access information you are not authorised to access; attempt to bypass Atlassian permissions, site controls or app safeguards; submit unlawful, infringing, malicious or misleading material; use the app as the sole basis for a safety-critical, legal, employment, financial, regulatory or other high-impact decision; misrepresent a phrase match, explicit Jira reference, source fingerprint, review status or dependency path as proof of implementation or compliance; or interfere with the app, its storage or another user's access. You remain responsible for content and review rationale you submit.

## 5. Evidence and decision responsibility

DecisionTrace provides evidence to support human review. A Confluence label such as `Active` is not proof of approval. A phrase match is a signal for inspection, not proof that work implements a decision. An explicit Jira reference establishes an association, not implementation. A dependency path indicates a supported relationship, not compliance or causation. Discovery is permission-scoped and bounded. A partial or truncated result must not be treated as a complete search of an Atlassian site. You are responsible for checking returned source, coverage and review status before acting.

Review-event history is an application-level audit trail. It is not represented as a cryptographically immutable or independently certified ledger.

## 6. Customer content

You and your organisation retain the rights you hold in Jira issues, Confluence pages, review rationales and other content you submit or make available to the app. You authorise the app to process that content only as necessary to provide the functions described in these Terms and the Privacy Policy. You represent that you have the rights and permissions required to make the content available for that purpose.

## 7. Intellectual property

The app, its code, design, documentation, names and related materials are owned by or licensed to Vicgrace Labs Enterprise, except for third-party materials and Atlassian marks. These Terms do not grant a right to reproduce, distribute, modify, sublicense or commercially exploit the app.

The public GitHub repository currently has no root `LICENSE` file. Public visibility of source code is not, by itself, permission to reuse it. Any future repository licence will govern source-code reuse separately. Atlassian, Jira, Confluence, Forge and Rovo are trademarks or product names of their respective owners. DecisionTrace is an independent app and is not sponsored, endorsed or certified by Atlassian.

## 8. Availability and changes

The app is provided on an early-access basis. Features, interfaces, integrations and availability may change. We may suspend or withdraw access where necessary for security, maintenance, legal compliance or protection of users and the service. We do not guarantee uninterrupted availability, error-free operation, compatibility with every Atlassian configuration, or discovery of every candidate or dependency.

## 9. Disclaimers

To the maximum extent permitted by applicable law, the app is provided `as is` and `as available`, without warranties or conditions that can lawfully be excluded. We do not warrant that app output is complete or suitable as a substitute for professional legal, security, engineering, regulatory or compliance review. You must independently verify important evidence and decisions against original Jira and Confluence sources and your organisation's processes.

## 10. Limitation of liability

To the maximum extent permitted by applicable law, Vicgrace Labs Enterprise will not be liable for indirect, incidental, special, punitive or consequential loss, loss of profits, loss of business, loss of data or decisions made in reliance on app output. Nothing in these Terms excludes or limits liability that cannot lawfully be excluded or limited. Where liability cannot be excluded, it is limited to the minimum extent permitted by applicable law.

## 11. Suspension and termination

You may stop using the app and ask an Atlassian site administrator to uninstall it. We may suspend access if use breaches these Terms, creates a security risk or is otherwise harmful. Handling of stored Forge records after uninstallation is subject to Atlassian platform behaviour and the Privacy Policy; do not assume immediate deletion.

## 12. Changes and governing law

These Terms may be updated as the app changes. The last-updated date above identifies the current version. Continued use after a revised version takes effect constitutes acceptance where permitted by applicable law. These Terms are subject to applicable law. Mandatory statutory rights that cannot lawfully be excluded remain unaffected.

---

These Terms are a product-use notice, not a negotiated enterprise agreement or legal advice. Obtain appropriate legal review before relying on them for commercial or regulated deployments.
