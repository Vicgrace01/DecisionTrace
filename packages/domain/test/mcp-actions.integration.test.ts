import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequestJira, mockRequestConfluence, mockKvsGet, mockDefinitions, mockReviews } = vi.hoisted(() => ({
  mockRequestJira: vi.fn(),
  mockRequestConfluence: vi.fn(),
  mockKvsGet: vi.fn(),
  mockDefinitions: {},
  mockReviews: new Map(),
}));

vi.mock('@forge/resolver', () => ({
  default: class MockResolver {
    define(name, callback) { mockDefinitions[name] = callback; }
    getDefinitions() { return mockDefinitions; }
  },
}));

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({ requestJira: mockRequestJira, requestConfluence: mockRequestConfluence }),
  },
  route: (parts, ...values) => parts.reduce(
    (result, part, index) => result + part + (values[index] ?? ''), '',
  ),
}));

vi.mock('@forge/kvs', () => ({
  kvs: { entity: () => ({ get: mockKvsGet }) },
  Filter: class Filter { and() { return this; } },
  FilterConditions: {
    equalTo: (value) => ({ type: 'equalTo', value }),
    notExists: () => ({ type: 'notExists' }),
  },
  Sort: { ASC: 'ASC', DESC: 'DESC' },
}));

import { createHash } from 'node:crypto';
import {
  findStaleDecisionApprovals,
  getDecisionEvidence,
  getDecisionImpact,
  getDecisionReviewStatus,
  searchDecisionRegister,
} from '../../../src/index.js';
import {
  canonicalizeDecisionSource,
  REVIEWER_INDEPENDENCE_POLICY_V3,
} from '../src/review-governance-v3.js';

const PAGE_ID = '5144577';
const PAGE_TITLE = 'Decision: Authentication Provider';
const PAGE_BODY = [
  '<p>Status: Active</p>',
  '<p>We have decided to use Vendor B for all new authentication integrations.</p>',
  '<p>Exclude Vendor A from future authentication flows.</p>',
].join('');

const pageFixture = () => ({
  id: PAGE_ID,
  status: 'current',
  title: PAGE_TITLE,
  authorId: 'source-page-author',
  spaceId: 'space-123',
  body: { storage: { value: PAGE_BODY } },
  version: { number: 7, authorId: 'current-version-author', when: '2026-12-20T10:00:00.000Z' },
  space: { id: 'space-123', key: 'AUTH' },
  _links: { webui: `/spaces/AUTH/pages/${PAGE_ID}` },
});

const issueFixture = () => ({
  key: 'AUTH-101',
  fields: {
    summary: 'Migrate authentication gateway to Vendor B',
    description: 'Use Vendor B for new authentication integrations.',
    labels: [],
    issuelinks: [],
    subtasks: [],
    status: { name: 'To Do' },
    issuetype: { name: 'Task' },
    comment: { comments: [] },
  },
});

const response = (body, status = 200) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockReviews.clear();
  const page = pageFixture();
  const issue = issueFixture();

  mockRequestConfluence.mockImplementation(async (url) => {
    if (url.includes('/wiki/api/v2/pages/')) return response(page);
    if (url.includes('/wiki/rest/api/content/search')) {
      return response({
        results: [page],
        totalSize: 1,
        _links: { base: 'https://example.atlassian.net/wiki' },
      });
    }
    throw new Error(`Unexpected Confluence request: ${url}`);
  });

  mockRequestJira.mockImplementation(async (url) => {
    if (url.includes('/rest/api/3/serverInfo')) {
      return response({ baseUrl: 'https://example.atlassian.net' });
    }
    if (url.includes('/rest/api/3/search/jql')) {
      return response({ issues: [issue], isLast: true });
    }
    if (url.includes('/rest/api/3/issue/')) return response(issue);
    throw new Error(`Unexpected Jira request: ${url}`);
  });

  mockKvsGet.mockImplementation(async (key) => mockReviews.get(String(key)));
});

describe('DecisionTrace Rovo MCP action handlers', () => {
  it('searches the visible decision register and includes explicit coverage', async () => {
    const result = await searchDecisionRegister({ query: 'Vendor B', limit: 5 });
    expect(result.outcome).toBe('DECISIONS_FOUND');
    expect(result.results).toHaveLength(1);
    expect(result.results[0].decisionId).toBe(PAGE_ID);
    expect(result.sourceCoverage).toMatchObject({ scannedCount: 1, candidateCount: 1, searchTruncated: false });
  });

  it('returns the current source fingerprint and extracted evidence', async () => {
    const result = await getDecisionEvidence({ decisionId: PAGE_ID });
    expect(result.outcome).toBe('DECISION_EVIDENCE_RETRIEVED');
    expect(result.sourceDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(result.sourceVersion).toBe(7);
    expect(result.claims.some((claim) => claim.value.includes('Vendor B'))).toBe(true);
    expect(result).not.toHaveProperty('reviewerAccountId');
  });

  it('returns an unreviewed status without promoting the Confluence Active label', async () => {
    const result = await getDecisionReviewStatus({ decisionId: PAGE_ID });
    expect(result.outcome).toBe('DECISION_REVIEW_STATUS_RETRIEVED');
    expect(result.trustState).toBe('unreviewed');
    expect(result.status).toBe('needs-review');
  });

  it('returns Jira impact evidence for a visible decision', async () => {
    const result = await getDecisionImpact({ decisionId: PAGE_ID });
    expect(result.outcome).toBe('DECISION_IMPACT_RETRIEVED');
    expect(result.decision.decisionId).toBe(PAGE_ID);
    expect(result.relationshipCount).toBeGreaterThanOrEqual(1);
    expect(result.confluenceCoverage.searchTruncated).toBe(false);
  });

  it('finds a V3 approval whose source version is no longer current', async () => {
    const oldCanonical = canonicalizeDecisionSource({
      pageId: PAGE_ID,
      sourceVersion: 6,
      title: PAGE_TITLE,
      spaceId: 'space-123',
      storageBody: PAGE_BODY,
    });
    const oldDigest = createHash('sha256').update(oldCanonical, 'utf8').digest('hex');
    mockReviews.set(PAGE_ID, {
      schemaVersion: 3,
      decisionId: PAGE_ID,
      status: 'approved',
      reviewerAccountId: 'independent-reviewer',
      sourceVersion: 6,
      sourceDigest: oldDigest,
      pageAuthorAccountId: 'source-page-author',
      currentVersionAuthorAccountId: 'current-version-author',
      reviewerIndependent: true,
      independencePolicy: REVIEWER_INDEPENDENCE_POLICY_V3,
      reason: 'Independent approval recorded for the previous source version.',
      eventId: 'mcp-stale-review-event',
      reviewedAt: '2026-12-19T10:00:00.000Z',
      revision: 1,
    });

    const result = await findStaleDecisionApprovals();
    expect(result.outcome).toBe('STALE_APPROVALS_FOUND');
    expect(result.count).toBe(1);
    expect(result.staleApprovals[0]).toMatchObject({
      decisionId: PAGE_ID,
      reviewedSourceVersion: 6,
      currentSourceVersion: 7,
    });
  });
});