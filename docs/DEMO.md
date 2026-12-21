# DecisionTrace demo guide

## Demo objective

Show how DecisionTrace preserves the distinction between a decision candidate, a current independently reviewed decision, a Jira text match, and verified implementation.

## Suggested 4-minute flow

### 1. Discover a decision (30 seconds)

Open the DecisionTrace Command Center and show the Confluence decision register. Explain that discovery reports page coverage and candidate counts separately.

### 2. Inspect source evidence (45 seconds)

Open a decision and show its source version, SHA-256 fingerprint, extracted USE and EXCLUDE claims, exact quotations, and source block locators. Explain that a fingerprint binds the review to the exact source content.

### 3. Show review trust (45 seconds)

Show `needs-review` / `legacy-review-unverified` for an unapproved sandbox decision. Explain that an `Active` or `Proposed` label cannot replace an independent, current review.

### 4. Trace Jira impact (60 seconds)

Run Get Decision Impact for page `6553601` and issue `LEO-56`. Show the single direct relationship, `mixed-or-ambiguous` classification, `claim-match` evidence strength, and zero indirect impact. Show the exact Jira description excerpts and source offsets.

Clearly state that `LEO-56` is labelled as a sandbox test and not production work. It demonstrates the analysis path, not a production implementation.

### 5. Demonstrate validity and stale review handling (45 seconds)

Run Check Decision Validity and Find Stale Approvals. Explain why an unreviewed decision is unverified rather than stale, and why absence of stale approvals does not mean approval exists.

### 6. Close on the trust boundary (15 seconds)

DecisionTrace helps teams inspect whether Jira work appears to align with a governed decision. It does not claim that a phrase match proves implementation or compliance.

## Demo safeguards

- Use the DecisionTrace Guardrail agent, not the default Rovo Auto agent.
- Use the development site and sandbox records.
- Do not edit Jira or Confluence during the read-only evidence demonstration.
- Do not claim a production rollout, revenue, or Marketplace certification from this fixture.
- If search reports partial coverage, call that out explicitly.
