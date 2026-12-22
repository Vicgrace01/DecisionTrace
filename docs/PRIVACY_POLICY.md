# Privacy Policy

**Product:** DecisionTrace for Atlassian  
**Publisher:** Vicgrace Labs Enterprise  
**Effective date:** 22 December 2026  
**Last updated:** 22 December 2026

This policy explains how DecisionTrace for Atlassian (the app) processes information when installed in an Atlassian Cloud site. It describes the current implementation, not planned capabilities.

> **Before external distribution:** Replace `[PRIVACY CONTACT EMAIL]` with a monitored privacy mailbox. Do not publish a personal or unmonitored address as the privacy contact.

## 1. Publisher and contact

DecisionTrace is published by **Vicgrace Labs Enterprise**, a Nigeria-based technology venture studio. The app runs on Atlassian Forge and integrates with Jira and Confluence. Atlassian provides the underlying cloud products and Forge platform under its own terms and privacy notices.

Privacy requests: **[PRIVACY CONTACT EMAIL]**

## 2. Information processed

**Confluence information:** Depending on the operation, the app may read a page ID, title, space identifier, current version, page-author identifier, current-version-author identifier, and page storage-format body. This is used to identify decision claims, display supporting quotations, and calculate a SHA-256 fingerprint of the observed source.

**Jira information:** Depending on the operation, the app may read issue identifiers and keys, summaries, descriptions and other fields returned by the relevant Jira API request, labels, status, parent-child relationships, and issue-link relationships. This supports association of Jira work with decisions and bounded, directional impact analysis.

**Review information stored by the app:** When a review is submitted, DecisionTrace stores a current review record and corresponding review event using Atlassian Forge app storage. Fields include the Confluence page ID and source version; SHA-256 source fingerprint; review status and reviewer-supplied rationale; reviewer Atlassian account ID; page-author and current-version-author Atlassian account IDs used for independence checks; independence-policy identifier and result; event ID, timestamp and revision number. Atlassian account IDs are identifiers and may constitute personal data under applicable law. The app does not request profile scopes to collect email addresses, display names or avatars.

## 3. Purposes

Information is used to discover decision pages visible to the signed-in user; extract and display decision claims and source quotations; calculate and compare source versions and fingerprints; check reviewer identity, permissions and independence; maintain current review state and review-event history; associate Jira work with decisions and calculate supported dependency paths; return evidence and coverage through the Command Center and read-oriented Rovo/MCP actions; and protect the app against malformed requests and inconsistent review writes.

DecisionTrace supports human review. It does not make final legal, regulatory, safety or compliance determinations.

## 4. Processing and storage

Jira and Confluence requests use the authenticated Atlassian user context and are subject to that user's permissions and the scopes accepted during installation. Persistent review records are stored using Atlassian Forge app storage in the Atlassian environment. The current implementation stores review metadata and source fingerprints; it does not intentionally maintain a separate external Vicgrace Labs database containing full copies of Jira issues or Confluence pages.

The current implementation does not include an external analytics or advertising service or intentionally send Jira/Confluence content to an external AI provider. Atlassian's platform processing, hosting, security and data-residency terms continue to apply.

## 5. Sharing

We do not sell app-user information or use review records for advertising. Information is processed by Atlassian as required to operate Forge and is made available through the app in accordance with relevant Atlassian permissions and app functions. The six Rovo/MCP analysis actions are read-oriented. Review submission writes review metadata to Forge storage and does not edit Jira issues or Confluence page content. Customers remain responsible for their Atlassian access controls and notices to their users.

## 6. Retention and deletion

Review state and review-event records are retained in the site's Forge app storage so current authority and historical review activity can be evaluated. The current app does not provide a tenant-facing retention schedule, bulk export or self-service deletion control for these records. Do not assume uninstalling the app immediately deletes every record or backup. Storage lifecycle and deletion are subject to Atlassian Forge platform behaviour and the applicable Atlassian agreement. For a privacy or deletion request, contact the publisher using the address above. Do not send passwords, API tokens or unrelated tenant content.

## 7. Security

The app uses authenticated Atlassian request context for Jira and Confluence reads. Reviewer identity is derived server-side rather than accepted from a client-supplied account ID. Review validation checks independence against both the page author and current-version author. Current review state and events are written with revision conditions to reduce the risk of silent concurrent overwrites.

A SHA-256 fingerprint binds a review to an observed source; it is not encryption and does not guarantee that the platform or storage is tamper-proof. Review-event history is an application-level audit record, not a certified immutable ledger. Users should apply appropriate Atlassian access controls and avoid placing passwords, access tokens or unnecessary sensitive personal information in review rationales.

## 8. International processing

Vicgrace Labs Enterprise is based in Nigeria. The app operates on Atlassian Forge. The location and handling of data processed by Atlassian are governed by the customer's Atlassian configuration, applicable Atlassian terms and platform data-residency options. We do not independently promise a specific hosting region.

## 9. Children's information

DecisionTrace is a business productivity app and is not designed for children or intended to collect children's personal information.

## 10. Changes and contact

This policy may be updated when app data practices or applicable requirements change. The last-updated date identifies the current version. Material changes should be reflected here before changed processing is introduced. Privacy questions and requests: **[PRIVACY CONTACT EMAIL]**. Do not submit personal information, confidential business content or Atlassian tenant data in public GitHub issues.

---

This policy describes the current app implementation. It is not legal advice and does not replace a customer's own privacy notice or data-protection assessment. Obtain appropriate legal review before commercial or regulated deployment.
