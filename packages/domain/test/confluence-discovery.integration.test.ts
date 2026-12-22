import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequestConfluence, mockRequestJira, mockKvsGet, mockState } = vi.hoisted(() => ({
  mockRequestConfluence: vi.fn(),
  mockRequestJira: vi.fn(),
  mockKvsGet: vi.fn(),
  mockState: {
    pages: [],
    pageSize: 50,
    responseStatus: 200,
    malformedResponse: false,
    nextLinkMode: 'start',
    nextLinkOverride: undefined,
    pageTransform: null,
    requestCount: 0,
  },
}));

vi.mock('@forge/resolver', () => ({
  default: class MockResolver {
    define(name, callback) { this.definitions ??= {}; this.definitions[name] = callback; }
    getDefinitions() { return this.definitions ?? {}; }
  },
}));

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({
      requestConfluence: mockRequestConfluence,
      requestJira: mockRequestJira,
    }),
  },
  route: (parts, ...values) => parts.reduce(
    (result, part, index) => result + part + (values[index] ?? ''),
    '',
  ),
}));

vi.mock('@forge/kvs', () => ({
  kvs: { entity: () => ({ get: mockKvsGet }) },
  Filter: class MockFilter { and() { return this; } },
  FilterConditions: {
    equalTo: (value) => ({ type: 'equalTo', value }),
    notExists: () => ({ type: 'notExists' }),
  },
  Sort: { ASC: 'ASC', DESC: 'DESC' },
}));

import { checkDecisionValidity, handler, storageToText } from '../../../src/index.js';

const ORIGIN = 'https://example.atlassian.net';
const BASE_URL = `${ORIGIN}/wiki`;
const QUERY = 'type=page AND (title ~ "decision" OR title ~ "ADR" OR text ~ "decision" OR text ~ "ADR" OR text ~ "final decision" OR text ~ "decision owner" OR text ~ "decision date" OR text ~ "decision status" OR text ~ "we have decided" OR text ~ "we decided" OR text ~ "the decision is" OR text ~ "decision was made" OR text ~ "approved approach" OR (title ~ "standard" AND (text ~ "approved" OR text ~ "active" OR text ~ "effective")) OR (title ~ "policy" AND (text ~ "approved" OR text ~ "active" OR text ~ "effective")) OR (title ~ "architecture" AND (text ~ "approved" OR text ~ "active" OR text ~ "effective"))) ORDER BY lastmodified DESC';
const EXPAND = 'body.storage,version,space';

const response = (body, status = 200, retryAfter = null) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => name.toLowerCase() === 'retry-after' ? retryAfter : null },
  json: async () => body,
});

function makePage(id) {
  return {
    id: String(id),
    title: 'Decision: Authentication Provider',
    body: { storage: { value: '<p>Use Vendor A as the authentication provider.</p>' } },
    version: { number: 1, when: '2026-12-20T10:00:00.000Z' },
    spaceId: 'space-123',
    space: { id: 'space-123', key: 'AUTH' },
    _links: { webui: `/spaces/AUTH/pages/${id}` },
  };
}

function makeIssue() {
  return {
    key: 'AUTH-101',
    fields: {
      summary: 'Use Vendor A for authentication',
      description: 'Authentication provider migration task',
      labels: [],
      issuelinks: [],
      subtasks: [],
      status: { name: 'To Do' },
      issuetype: { name: 'Task' },
      comment: { comments: [] },
    },
  };
}

function makeNextLink(offset, mode = mockState.nextLinkMode) {
  const url = new URL('/wiki/rest/api/content/search', ORIGIN);
  url.searchParams.set('cql', QUERY);
  url.searchParams.set('limit', '50');
  url.searchParams.set('expand', EXPAND);
  if (mode === 'cursor') url.searchParams.set('cursor', `next-${offset}`);
  else url.searchParams.set('start', String(offset));
  return url.toString();
}

function configureDiscovery() {
  mockRequestConfluence.mockImplementation(async (requestUrl) => {
    mockState.requestCount += 1;
    if (mockState.responseStatus !== 200) {
      return response({}, mockState.responseStatus, mockState.responseStatus === 429 ? '3' : null);
    }

    const url = new URL(String(requestUrl), ORIGIN);
    if (!url.pathname.endsWith('/wiki/rest/api/content/search')) {
      throw new Error(`Unexpected Confluence request in discovery test: ${requestUrl}`);
    }
    if (mockState.malformedResponse) return response({ notResults: [] });

    let offset = Number(url.searchParams.get('start') ?? 0);
    const cursor = url.searchParams.get('cursor');
    if (cursor) {
      const match = cursor.match(/^next-(\d+)$/);
      if (!match) throw new Error(`Unexpected test cursor: ${cursor}`);
      offset = Number(match[1]);
    }

    const rows = mockState.pages.slice(offset, offset + mockState.pageSize);
    const results = typeof mockState.pageTransform === 'function'
      ? mockState.pageTransform(rows, offset)
      : rows;
    const nextOffset = offset + rows.length;

    let nextLink;
    if (mockState.nextLinkOverride !== undefined) {
      nextLink = typeof mockState.nextLinkOverride === 'function'
        ? mockState.nextLinkOverride({ offset, nextOffset, requestUrl })
        : mockState.nextLinkOverride;
    } else if (nextOffset < mockState.pages.length) {
      nextLink = makeNextLink(nextOffset);
    }

    return response({
      results,
      totalSize: mockState.pages.length,
      _links: {
        base: BASE_URL,
        ...(nextLink !== undefined ? { next: nextLink } : {}),
      },
    });
  });

  mockRequestJira.mockImplementation(async (requestUrl) => {
    const value = String(requestUrl);
    if (value.includes('/serverInfo')) return response({ baseUrl: ORIGIN });
    if (value.includes('/search/jql')) return response({ issues: [], isLast: true });
    if (value.includes('/issue/AUTH-101')) return response(makeIssue());
    throw new Error(`Unexpected Jira request in pagination test: ${value}`);
  });
}

async function scan() {
  return handler.scanConfluenceDecisions();
}

beforeEach(() => {
  vi.clearAllMocks();
  mockState.pages = [];
  mockState.pageSize = 50;
  mockState.responseStatus = 200;
  mockState.malformedResponse = false;
  mockState.nextLinkMode = 'start';
  mockState.nextLinkOverride = undefined;
  mockState.pageTransform = null;
  mockState.requestCount = 0;
  mockKvsGet.mockResolvedValue(undefined);
  configureDiscovery();
});


describe('Confluence source text normalization', () => {
  it('decodes em dash, en dash, and ampersand entities without mojibake', () => {
    expect(storageToText('<p>Decision &mdash; rationale &ndash; evidence &amp; audit</p>')).toBe('Decision — rationale – evidence & audit');
  });
});

describe('Confluence candidate discovery query', () => {
  it('searches ADR titles and governed standard, policy, and architecture pages', async () => {
    mockState.pages = [];
    await scan();
    const requestUrl = new URL(String(mockRequestConfluence.mock.calls[0][0]), ORIGIN);
    const cql = requestUrl.searchParams.get('cql') ?? '';
    expect(cql).toContain('title ~ "ADR"');
    expect(cql).toContain('text ~ "approved approach"');
    expect(cql).toContain('title ~ "standard"');
    expect(cql).toContain('title ~ "policy"');
    expect(cql).toContain('title ~ "architecture"');
  });
});

describe('Confluence discovery pagination', () => {
  it.each([0, 1, 49, 50, 51, 99, 100, 101])(
    'scans %i results and reports terminal coverage correctly',
    async (total) => {
      mockState.pages = Array.from({ length: total }, (_, index) => makePage(index + 1));

      const result = await scan();

      expect(result.scannedCount).toBe(total);
      expect(result.uniquePageCount).toBe(total);
      expect(result.candidateCount).toBe(total);
      expect(result.searchTruncated).toBe(false);
      expect(result.pageCount).toBe(Math.max(1, Math.ceil(total / 50)));
      expect(mockState.requestCount).toBe(result.pageCount);
    },
  );

  it('follows cursor-based continuation links returned by Confluence', async () => {
    mockState.pages = Array.from({ length: 51 }, (_, index) => makePage(index + 1));
    mockState.nextLinkMode = 'cursor';

    const result = await scan();

    expect(result.scannedCount).toBe(51);
    expect(result.pageCount).toBe(2);
    expect(result.searchTruncated).toBe(false);
    expect(mockRequestConfluence.mock.calls[1][0]).toContain('cursor=next-50');
  });

  it('deduplicates page IDs across result pages without hiding scanned records', async () => {
    mockState.pages = Array.from({ length: 100 }, (_, index) => makePage(index + 1));
    mockState.pageTransform = (rows, offset) => offset === 50
      ? [mockState.pages[0], ...rows.slice(1)]
      : rows;

    const result = await scan();

    expect(result.scannedCount).toBe(100);
    expect(result.uniquePageCount).toBe(99);
    expect(result.duplicateCount).toBe(1);
    expect(result.candidateCount).toBe(99);
    expect(result.searchTruncated).toBe(false);
  });

  it('stops and marks coverage partial when Confluence repeats a continuation link', async () => {
    mockState.pages = Array.from({ length: 120 }, (_, index) => makePage(index + 1));
    mockState.nextLinkOverride = () => makeNextLink(50, 'start');

    const result = await scan();

    expect(result.pageCount).toBe(2);
    expect(result.scannedCount).toBe(100);
    expect(result.searchTruncated).toBe(true);
    expect(result.coverageNote).toMatch(/repeated a pagination link/i);
  });

  it.each([
    ['cross-origin', 'https://attacker.example/wiki/rest/api/content/search?cql=bad'],
    ['wrong endpoint', 'https://example.atlassian.net/wiki/rest/api/content/123'],
    ['javascript scheme', 'javascript:alert(1)'],
  ])('fails closed for a %s continuation link', async (_label, nextLink) => {
    mockState.pages = Array.from({ length: 51 }, (_, index) => makePage(index + 1));
    mockState.nextLinkOverride = nextLink;

    const result = await scan();

    expect(result.pageCount).toBe(1);
    expect(result.searchTruncated).toBe(true);
    expect(result.coverageNote).toMatch(/invalid or non-Confluence continuation/i);
    expect(mockRequestConfluence).toHaveBeenCalledTimes(1);
  });

  it('treats a missing or empty next link as successful completion', async () => {
    mockState.pages = Array.from({ length: 50 }, (_, index) => makePage(index + 1));
    mockState.nextLinkOverride = '';

    const result = await scan();

    expect(result.scannedCount).toBe(50);
    expect(result.searchTruncated).toBe(false);
    expect(result.pageCount).toBe(1);
  });

  it('completes exactly at the 500-result cap when no further link exists', async () => {
    mockState.pages = Array.from({ length: 500 }, (_, index) => makePage(index + 1));

    const result = await scan();

    expect(result.scannedCount).toBe(500);
    expect(result.pageCount).toBe(10);
    expect(result.searchTruncated).toBe(false);
  });

  it('marks coverage partial when more than 500 results are available', async () => {
    mockState.pages = Array.from({ length: 501 }, (_, index) => makePage(index + 1));

    const result = await scan();

    expect(result.scannedCount).toBe(500);
    expect(result.pageCount).toBe(10);
    expect(result.searchTruncated).toBe(true);
    expect(result.coverageNote).toMatch(/500-result safety cap/i);
  });

  it('honours the 25-page safety cap when a server returns smaller pages', async () => {
    mockState.pages = Array.from({ length: 300 }, (_, index) => makePage(index + 1));
    mockState.pageSize = 10;

    const result = await scan();

    expect(result.scannedCount).toBe(250);
    expect(result.pageCount).toBe(25);
    expect(result.searchTruncated).toBe(true);
    expect(result.coverageNote).toMatch(/25-page request safety cap/i);
  });

  it.each([
    [401, /access denied/i],
    [403, /access denied/i],
    [404, /unavailable to this installation/i],
    [429, /rate limited.*Retry-After: 3/i],
    [500, /temporarily unavailable.*500/i],
    [503, /temporarily unavailable.*503/i],
  ])('distinguishes Confluence HTTP %i from an empty search', async (status, message) => {
    mockState.responseStatus = status;

    await expect(scan()).rejects.toThrow(message);
  });

  it('rejects a response without a results array', async () => {
    mockState.malformedResponse = true;

    await expect(scan()).rejects.toThrow(/invalid response.*results must be an array/i);
  });
});

describe('Confluence coverage propagation', () => {
  it('includes the same completeness metadata in the graph response', async () => {
    mockState.pages = Array.from({ length: 51 }, (_, index) => makePage(index + 1));

    const result = await handler.getDecisionGraph();

    expect(result.sourceCoverage.confluence).toMatchObject({
      status: 'complete',
      pagesScanned: 51,
      uniquePageCount: 51,
      candidateCount: 51,
      searchTruncated: false,
    });
  });

  it('includes Confluence coverage in the Rovo validity response', async () => {
    mockState.pages = [makePage(1)];

    const result = await checkDecisionValidity({ issueKey: 'AUTH-101' });

    expect(result.sourceCoverage.confluence).toMatchObject({
      status: 'complete',
      pagesScanned: 1,
      candidateCount: 1,
      searchTruncated: false,
    });
  });
});