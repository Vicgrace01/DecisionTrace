import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequestJira, mockRequestConfluence, mockKvsEntityGet, mockReviewRecords } = vi.hoisted(() => ({
  mockRequestJira: vi.fn(),
  mockRequestConfluence: vi.fn(),
  mockKvsEntityGet: vi.fn(),
  mockReviewRecords: {},
}));

vi.mock('@forge/resolver', () => ({
  default: class MockResolver {
    define() {}
    getDefinitions() { return {}; }
  },
}));

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({
      requestJira: mockRequestJira,
      requestConfluence: mockRequestConfluence,
    }),
  },
  route: (parts, ...values) => parts.reduce(
    (result, part, index) => result + part + (values[index] ?? ''),
    '',
  ),
}));

vi.mock('@forge/kvs', () => ({
  kvs: { entity: () => ({ get: mockKvsEntityGet }) },
  Filter: class Filter { and() { return this; } },
  FilterConditions: {
    equalTo: (value) => ({ type: 'equalTo', value }),
    notExists: () => ({ type: 'notExists' }),
  },
  Sort: { ASC: 'ASC', DESC: 'DESC' },
}));

import { createHash } from 'node:crypto';
import {
  canonicalizeDecisionSource,
  REVIEWER_INDEPENDENCE_POLICY_V3,
} from '../src/review-governance-v3.js';
import { checkDecisionValidity } from '../../../src/index.js';

const response = (body, status = 200) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
});

const makeIssue = ({
  key = 'AUTH-101',
  summary = 'Migrate login gateway to Vendor B',
  description = 'Authentication integration task',
  comments = [],
  labels = [],
} = {}) => ({
  key,
  fields: {
    summary,
    description,
    labels,
    issuelinks: [],
    subtasks: [],
    status: { name: 'To Do' },
    issuetype: { name: 'Task' },
    comment: {
      comments: comments.map((body, index) => ({ id: String(index + 1), body })),
    },
  },
});

const makeDecisionPage = ({
  id = '5144577',
  status = 'Active',
  selectedOption = 'Vendor B',
  excludedOption = null,
  supersedesId = null,
} = {}) => {
  const statements = [
    `<p>Status: ${status}</p>`,
    `<p>We have decided to use ${selectedOption} for all new authentication integrations.</p>`,
  ];
  if (excludedOption) {
    statements.push(`<p>Exclude ${excludedOption} from all future authentication flows.</p>`);
  }
  if (supersedesId) {
    statements.push(`<p>Supersedes decision: ${supersedesId}</p>`);
  }

  return {
    id,
    title: 'Decision: Authentication Provider',
    authorId: 'source-page-author',
    body: { storage: { value: statements.join('') } },
    version: { number: 7, authorId: 'current-version-author', when: '2026-11-25T10:00:00.000Z' },
    space: { id: 'space-123', key: 'AUTH' },
    _links: { webui: `/spaces/AUTH/pages/${id}` },
  };
};

const configureScenario = ({
  issue = makeIssue(),
  pages = [makeDecisionPage()],
  reviews = { '5144577': { status: 'approved', updatedAt: '2026-11-25T11:00:00.000Z' } },
} = {}) => {
  mockRequestJira.mockResolvedValue(response(issue));
  mockRequestConfluence.mockResolvedValue(response({
    results: pages,
    _links: { base: 'https://example.atlassian.net/wiki' },
  }));
  for (const key of Object.keys(mockReviewRecords)) delete mockReviewRecords[key];
  for (const [decisionId, review] of Object.entries(reviews)) {
    const sourcePage = pages.find((candidate) => String(candidate.id) === String(decisionId));
    if (!sourcePage) throw new Error(`Missing source page fixture for review ${decisionId}`);
    const reviewerAccountId = 'trusted-test-reviewer';
    const pageAuthorAccountId = sourcePage.authorId;
    const currentVersionAuthorAccountId = sourcePage.version?.authorId;
    const sourceVersion = review.sourceVersion ?? sourcePage.version?.number;
    const sourceDigest = createHash('sha256').update(canonicalizeDecisionSource({
      pageId: String(sourcePage.id),
      sourceVersion,
      title: String(sourcePage.title ?? ''),
      spaceId: String(sourcePage.space?.id ?? ''),
      storageBody: sourcePage.body?.storage?.value,
    }), 'utf8').digest('hex');
    mockReviewRecords[decisionId] = {
      schemaVersion: 3,
      decisionId,
      status: review.status,
      reviewerAccountId,
      sourceVersion,
      sourceDigest,
      pageAuthorAccountId,
      currentVersionAuthorAccountId,
      reviewerIndependent: reviewerAccountId !== pageAuthorAccountId && reviewerAccountId !== currentVersionAuthorAccountId,
      independencePolicy: REVIEWER_INDEPENDENCE_POLICY_V3,
      reason: review.reason ?? 'Human review completed against this decision.',
      eventId: review.eventId ?? `test-event-${decisionId}`,
      reviewedAt: review.updatedAt ?? '2026-11-25T11:00:00.000Z',
      revision: review.revision ?? 1,
    };
  }
  mockKvsEntityGet.mockImplementation(async (decisionId) => mockReviewRecords[String(decisionId)]);
};

beforeEach(() => {
  vi.clearAllMocks();
  configureScenario();
});

describe('DecisionTrace actual Rovo action handler', () => {
  it('returns ISSUE_KEY_REQUIRED without calling Jira when no key is supplied', async () => {
    const result = await checkDecisionValidity({});

    expect(result.outcome).toBe('ISSUE_KEY_REQUIRED');
    expect(mockRequestJira).not.toHaveBeenCalled();
    expect(mockRequestConfluence).not.toHaveBeenCalled();
  });

  it('extracts the Jira issue key from the Rovo Jira context URL', async () => {
    const result = await checkDecisionValidity({
      context: { jira: { url: 'https://example.atlassian.net/browse/AUTH-101' } },
    });

    expect(result.issue.key).toBe('AUTH-101');
    expect(result.outcome).toBe('ALIGNED_WITH_APPROVED_DECISION_SIGNAL');
  });

  it('recognises a summary match against an active, reviewer-approved decision', async () => {
    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });

    expect(result.outcome).toBe('ALIGNED_WITH_APPROVED_DECISION_SIGNAL');
    expect(result.summary.approvedActiveMatches).toBe(1);
    expect(result.decisionMatches[0].relationship).toBe('mentions-selected-option');
    expect(result.decisionMatches[0].evidence.some((item) => item.sourceField === 'summary')).toBe(true);
  });

  it('uses Jira comment evidence when the issue summary does not contain the selected option', async () => {
    configureScenario({
      issue: makeIssue({
        summary: 'Authentication migration task',
        description: 'Review the login provider migration',
        comments: ['We are switching to Vendor B for the authentication gateway.'],
      }),
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });

    expect(result.outcome).toBe('ALIGNED_WITH_APPROVED_DECISION_SIGNAL');
    expect(result.issue.commentCount).toBe(1);
    expect(result.decisionMatches).toHaveLength(1);
    expect(result.decisionMatches[0].evidence.some((item) => item.sourceField === 'comment')).toBe(true);
  });


  it('reports an approved explicit reference without treating the label as a USE claim', async () => {
    configureScenario({
      issue: makeIssue({
        summary: 'Refactor login configuration',
        description: 'Update the authentication module structure.',
        labels: ['decisiontrace-decision-5144577'],
      }),
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    const referenceEvidence = result.decisionMatches[0].evidence.find(
      (item) => item.evidenceType === 'explicit-reference'
    );

    expect(result.outcome).toBe('EXPLICIT_REFERENCE_TO_APPROVED_DECISION');
    expect(result.summary.approvedExplicitReferenceMatches).toBe(1);
    expect(result.summary.approvedActiveMatches).toBe(1);
    expect(result.summary.approvedActiveClaimMatches).toBe(0);
    expect(result.decisionMatches[0].relationship).toBe('explicit-reference');
    expect(referenceEvidence).toMatchObject({
      referencedDecisionId: '5144577',
      referenceLabel: 'decisiontrace-decision-5144577',
    });
    expect(referenceEvidence).not.toHaveProperty('claimKind');
    expect(referenceEvidence).not.toHaveProperty('claimText');
  });

  it('keeps an explicit reference visible when its approval is stale', async () => {
    configureScenario({
      issue: makeIssue({
        summary: 'Refactor login configuration',
        labels: ['decisiontrace-decision-5144577'],
      }),
      reviews: { '5144577': { status: 'approved', sourceVersion: 6 } },
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    expect(result.outcome).toBe('STALE_APPROVAL_REQUIRES_REVIEW');
    expect(result.decisionMatches[0].staleApproval).toBe(true);
    expect(result.decisionMatches[0].evidence[0].evidenceType).toBe('explicit-reference');
  });

  it('reports a Jira reference absent from the current Confluence scan', async () => {
    configureScenario({
      issue: makeIssue({
        summary: 'Refactor login configuration',
        labels: ['decisiontrace-decision-9999999'],
      }),
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    expect(result.outcome).toBe('EXPLICIT_DECISION_REFERENCE_NOT_RESOLVED');
    expect(result.unresolvedDecisionReferences).toEqual([
      expect.objectContaining({
        decisionId: '9999999',
        issueKey: 'AUTH-101',
        referenceLabel: 'decisiontrace-decision-9999999',
      }),
    ]);
    expect(result.summary.unresolvedExplicitReferences).toBe(1);
  });

  it('does not let an explicit label make an unapproved decision authoritative', async () => {
    configureScenario({
      issue: makeIssue({
        summary: 'Refactor login configuration',
        labels: ['decisiontrace-decision-5144577'],
      }),
      reviews: {},
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    expect(result.outcome).toBe('EXPLICIT_REFERENCE_TO_UNVERIFIED_DECISION');
    expect(result.summary.approvedExplicitReferenceMatches).toBe(0);
    expect(result.decisionMatches[0].authoritative).toBe(false);
  });

  it('flags work matching a reviewer-approved superseded decision as potentially stale', async () => {
    configureScenario({
      issue: makeIssue({ summary: 'Continue Vendor A authentication gateway' }),
      pages: [
        makeDecisionPage({ id: '5144577', selectedOption: 'Vendor A' }),
        makeDecisionPage({ id: '5144578', selectedOption: 'Vendor B', supersedesId: '5144577' }),
      ],
      reviews: {
        '5144577': { status: 'approved', updatedAt: '2026-11-25T11:00:00.000Z' },
        '5144578': { status: 'approved', updatedAt: '2026-11-26T08:00:00.000Z' },
      },
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });

    expect(result.outcome).toBe('POTENTIALLY_STALE_DECISION');
    expect(result.summary.approvedSupersededMatches).toBe(1);
  });

  it('routes an excluded-option mention to human review rather than declaring a violation', async () => {
    configureScenario({
      issue: makeIssue({ summary: 'Continue Vendor A authentication integration' }),
      pages: [makeDecisionPage({ excludedOption: 'Vendor A' })],
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });

    expect(result.outcome).toBe('HUMAN_REVIEW_REQUIRED');
    expect(result.safety.humanReviewRequiredForEnforcement).toBe(true);
    expect(result.decisionMatches[0].relationship).toBe('mentions-excluded-option');
  });

  it('does not treat an unapproved decision candidate as authoritative', async () => {
    configureScenario({ reviews: {} });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });

    expect(result.outcome).toBe('UNVERIFIED_DECISION_CANDIDATE_MATCH');
    expect(result.summary.approvedActiveMatches).toBe(0);
    expect(result.decisionMatches[0].authoritative).toBe(false);
  });

  it('does not promote a rejected Active page into an authoritative decision', async () => {
    configureScenario({
      pages: [makeDecisionPage({ status: 'Active' })],
      reviews: {
        '5144577': {
          status: 'rejected',
          reason: 'Security review has not approved the selected provider.',
        },
      },
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    expect(result.outcome).toBe('REJECTED_DECISION_MATCH');
    expect(result.summary.rejectedMatches).toBe(1);
    expect(result.summary.approvedActiveMatches).toBe(0);
    expect(result.decisionMatches[0].rejected).toBe(true);
    expect(result.decisionMatches[0].authoritative).toBe(false);
    expect(result.decisionMatches[0].decisionStatus).toBe('rejected');
  });

  it('invalidates an approval when the Confluence source version changes', async () => {
    configureScenario({ reviews: { '5144577': { status: 'approved', sourceVersion: 6 } } });
    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    expect(result.outcome).toBe('STALE_APPROVAL_REQUIRES_REVIEW');
    expect(result.summary.staleApprovalMatches).toBe(1);
    expect(result.decisionMatches[0].reviewerStatus).toBe('needs-review');
    expect(result.decisionMatches[0].staleApproval).toBe(true);
    expect(result.decisionMatches[0].authoritative).toBe(false);
  });

  it('classifies an approved but still-proposed page as unverified in Rovo', async () => {
    configureScenario({
      pages: [makeDecisionPage({ status: 'Proposed' })],
      reviews: {
        '5144577': {
          status: 'approved',
          reason: 'The reviewer approved the record but the source remains proposed.',
        },
      },
    });

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });
    expect(result.outcome).toBe('UNVERIFIED_DECISION_CANDIDATE_MATCH');
    expect(result.summary.unverifiedCandidateMatches).toBe(1);
    expect(result.summary.approvedActiveMatches).toBe(0);
    expect(result.decisionMatches[0].humanApproved).toBe(true);
    expect(result.decisionMatches[0].authoritative).toBe(false);
    expect(result.decisionMatches[0].decisionStatus).toBe('proposed');
  });

  it('returns ISSUE_NOT_FOUND_OR_NOT_VISIBLE for a Jira 404', async () => {
    mockRequestJira.mockResolvedValue(response({}, 404));

    const result = await checkDecisionValidity({ issueKey: 'AUTH-404' });

    expect(result.outcome).toBe('ISSUE_NOT_FOUND_OR_NOT_VISIBLE');
    expect(mockRequestConfluence).not.toHaveBeenCalled();
  });

  it('returns JIRA_ACCESS_DENIED for a Jira 403', async () => {
    mockRequestJira.mockResolvedValue(response({}, 403));

    const result = await checkDecisionValidity({ issueKey: 'AUTH-403' });

    expect(result.outcome).toBe('JIRA_ACCESS_DENIED');
    expect(mockRequestConfluence).not.toHaveBeenCalled();
  });
});