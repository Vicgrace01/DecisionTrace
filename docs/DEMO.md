# DecisionTrace demo guide

## Demo objective

Show the complete product idea in the right order: a decision has a source, authority depends on an independent current review, and Jira impact must preserve evidence and relationship direction.

The demo should take four minutes or less. Start with the seeded Judge Mode scenario for a deterministic explanation, then move to live tenant evidence. Do not begin with a long search or a tour of every screen.

## Four-minute flow

### 0:00-0:20 â€” State the problem

A Confluence page can remain labelled `Active` after the underlying decision changes. Jira work can continue against an old direction. DecisionTrace checks who reviewed the current source and shows which work may be affected.

### 0:20-1:20 â€” Show Judge Mode

Open the Command Center's **Judge Mode** tab.

- Show the older decision superseded by the current decision.
- Switch between the decisions and compare their direct and indirect work counts.
- Open the connected work items and show the evidence excerpts and dependency paths.
- Point out the mixed/ambiguous item and explain why a remediation mention is not automatically classified as a violation.

State clearly that this is deterministic seeded data. It demonstrates graph behaviour, not live tenant data or the review write path.

### 1:20-2:05 â€” Inspect a live decision source

Open **Decision sources** on the development tenant. Select a real, visible test decision prepared for the demonstration. Show its page version, fingerprint, extracted `USE` / `EXCLUDE` claims and scan coverage. Explain that `Active` is a declared page status, not approval authority.

When a prepared Jira test issue is available, show the explicit association label `decisiontrace-decision-<confluence-page-id>` and the graph's `explicit-reference` evidence classification. Explain that this is an issue-to-decision link, not proof that implementation is complete.

Do not use an arbitrary project page or a fixture labelled as production work.

### 2:05-3:00 â€” Demonstrate independent review and invalidation

Use a dedicated test page whose page author, current-version author and reviewer are known. Use separate author and reviewer accounts.

- Show that the page author/current-version author cannot review their own source.
- Show an independent reviewer submitting a reasoned approval.
- Show the current record and audit history.
- Edit the dedicated source page and refresh the review status to show that the old approval no longer matches the current version/fingerprint.

This segment must be pre-tested on the target tenant. If the second account or prepared fixture is unavailable, omit the live sequence and describe the tested governance contract without pretending it was demonstrated live.

### 3:00-3:40 â€” Show Rovo

Use **DecisionTrace Guardrail** to check a Jira issue or retrieve evidence for the live test decision. Show how the action returns review state and evidence. Explain that the six MCP actions are read-oriented; review submission is separate.

### 3:40-4:00 â€” Close on the product distinction

DecisionTrace does not merely find similar text. It checks current decision authority, binds that review to the current source, and traces potential downstream work through supported directional relationships.

## Demo safeguards

- Keep Judge Mode seeded records visibly labelled as demo data.
- Use a dedicated test page and test accounts for review/source-edit demonstrations.
- Never edit a real project decision to create a demo event.
- Do not present sandbox issue keys, seeded counts or test pages as customer usage.
- Do not claim that phrase matches prove implementation or compliance.
- Do not claim Jira workflow enforcement, source-code diff validation or Marketplace certification.
- If a scan is partial, state that it is partial.
- Keep the recorded public video below five minutes and make sure the install path in the submission is available to an evaluator.
