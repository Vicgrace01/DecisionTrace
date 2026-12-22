import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs, Filter, FilterConditions, Sort } from '@forge/kvs';
import { createHash, randomUUID } from 'node:crypto';
import { getJiraDecisionReferenceLabels, mapJiraIssueToWorkItem } from '../packages/domain/dist/jira-adapter.js';
import { isValidDecisionReviewRecord } from '../packages/domain/dist/review-governance.js';
import {
  canonicalizeDecisionSource,
  createDecisionReviewRecordV3,
  evaluateDecisionReviewV3,
  isValidDecisionReviewRecordV3,
  REVIEWER_INDEPENDENCE_POLICY_V3,
  validateDecisionReviewCommandV3,
} from '../packages/domain/dist/review-governance-v3.js';
import { resolveDecisionLifecycle } from '../packages/domain/dist/decision-lifecycle.js';
import { extractClaims, detectFlags } from '../packages/domain/dist/supersession.js';
import { extractDeclaredDecisionStatus } from '../packages/domain/dist/declared-status.js';
import { isDecisionCandidate } from '../packages/domain/dist/candidate-filter.js';
import {
  buildDecisionGraph,
  calculateBlastRadius,
} from '../packages/domain/dist/decision-graph.js';

const resolver = new Resolver();
// Resolve the public Jira tenant URL from Jira's Server Info API.
// Do not derive browser links from issue.self: Forge may return an API-gateway URL.
async function getJiraSiteBaseUrl() {
  const response = await api.asUser().requestJira(route`/rest/api/3/serverInfo`);
  if (!response.ok) {
    throw new Error(`Could not resolve the Jira site URL (HTTP ${response.status}).`);
  }

  const serverInfo = await response.json();
  const rawBaseUrl = String(serverInfo.baseUrl ?? '').trim();
  let parsedBaseUrl;
  try {
    parsedBaseUrl = new URL(rawBaseUrl);
  } catch {
    throw new Error('Jira Server Info returned an invalid baseUrl.');
  }
  if (parsedBaseUrl.protocol !== 'https:') {
    throw new Error('Jira Server Info returned a non-HTTPS baseUrl.');
  }
  return parsedBaseUrl.origin;
}
const CURRENT_REVIEW_ENTITY = 'decision-review-current';
const REVIEW_EVENT_ENTITY = 'decision-review-event';
const MAX_REVIEW_HISTORY_PAGE_SIZE = 100;
const JIRA_FIELDS = [
  'summary',
  'description',
  'issuetype',
  'status',
  'priority',
  'assignee',
  'duedate',
  'labels',
  'issuelinks',
  'comment',
  'parent',
  'subtasks',
];
const JIRA_PAGE_SIZE = 100;
const MAX_NEIGHBOUR_WAVES = 2;
const MAX_TOTAL_ISSUES = 300;
const MAX_NEIGHBOURS_PER_WAVE = 100;
const MAX_SEARCH_TERMS = 15;
const MAX_DECISION_REFERENCE_LABELS = 25;

export function storageToText(html = '') {
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[1-6]|li|tr|div|ul|ol)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&mdash;/gi, '\u2014')
    .replace(/&ndash;/gi, '\u2013')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeEvidenceLocatorText(value = '') {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

// Confluence storage is structured HTML/XML, not a line-oriented source file.
// Return a stable block number and heading path instead of inventing line numbers.
function locateConfluenceClaimSource(storageBody = '', claim = {}) {
  const target = String(claim.quotedText ?? claim.value ?? '').trim();
  const targetNormalised = normalizeEvidenceLocatorText(target);
  const blockPattern = /<(h[1-6]|p|li|td|th)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  const headingPath = [];
  let blockIndex = 0;
  let match;

  while ((match = blockPattern.exec(String(storageBody ?? ''))) !== null) {
    blockIndex += 1;
    const element = String(match[1] ?? '').toLowerCase();
    const blockText = storageToText(match[2] ?? '');
    if (!blockText) continue;

    if (/^h[1-6]$/.test(element)) {
      const level = Number(element.slice(1));
      headingPath[level - 1] = blockText;
      headingPath.length = level;
      continue;
    }

    const normalisedBlock = normalizeEvidenceLocatorText(blockText);
    const exactQuoteFound = target && blockText.toLocaleLowerCase().includes(target.toLocaleLowerCase());
    const normalisedQuoteFound = targetNormalised && normalisedBlock.includes(targetNormalised);

    if (exactQuoteFound || normalisedQuoteFound) {
      return {
        found: true,
        element,
        blockIndex,
        sectionPath: headingPath.filter(Boolean).join(' > ') || null,
        matchedQuote: target || null,
        exactBlockText: blockText,
        matchMode: exactQuoteFound ? 'exact' : 'normalised',
      };
    }
  }

  return {
    found: false,
    element: null,
    blockIndex: null,
    sectionPath: null,
    matchedQuote: target || null,
    exactBlockText: null,
    matchMode: 'not-located-in-returned-storage-body',
  };
}

function getJiraEvidenceSourceText(workItem, evidence) {
  if (!workItem || !evidence) return '';
  const field = String(evidence.sourceField ?? '').toLowerCase();
  const claim = String(evidence.claimText ?? '').trim();
  if (field === 'summary') return String(workItem.summary ?? '');
  if (field === 'description') return String(workItem.description ?? '');
  if (field === 'comment') {
    const comments = Array.isArray(workItem.comments) ? workItem.comments : [];
    return comments.find((value) => normalizeEvidenceLocatorText(value).includes(normalizeEvidenceLocatorText(claim))) ?? '';
  }
  if (field === 'label') {
    const labels = Array.isArray(workItem.labels) ? workItem.labels : [];
    return labels.find((value) => normalizeEvidenceLocatorText(value).includes(normalizeEvidenceLocatorText(claim))) ?? '';
  }
  return '';
}

function buildJiraEvidenceProvenance(evidence, workItem) {
  const sourceField = String(evidence?.sourceField ?? 'unknown');
  if (sourceField === 'explicit-reference') {
    return {
      ...evidence,
      exactQuote: null,
      sourceExcerpt: evidence?.excerpt ?? null,
      sourceLocator: {
        type: 'structured-decision-reference',
        sourceField,
        decisionReference: evidence?.referencedDecisionId ?? null,
        jiraLabel: evidence?.referenceLabel ?? null,
      },
    };
  }

  const sourceText = getJiraEvidenceSourceText(workItem, evidence);
  const claimText = String(evidence?.claimText ?? '').trim();
  const rawIndex = claimText ? sourceText.toLocaleLowerCase().indexOf(claimText.toLocaleLowerCase()) : -1;

  if (!sourceText) {
    return {
      ...evidence,
      exactQuote: null,
      sourceExcerpt: evidence?.excerpt ?? null,
      sourceLocator: { type: 'field-match', sourceField, located: false },
    };
  }

  if (rawIndex < 0) {
    return {
      ...evidence,
      exactQuote: null,
      sourceExcerpt: evidence?.excerpt ?? sourceText.slice(0, 500),
      sourceLocator: {
        type: 'field-match',
        sourceField,
        located: true,
        matchMode: 'normalised',
        characterStart: null,
        characterEnd: null,
      },
    };
  }

  const rawEnd = rawIndex + claimText.length;
  const leftBoundaries = [
    sourceText.lastIndexOf('\n', rawIndex),
    sourceText.lastIndexOf('. ', rawIndex),
    sourceText.lastIndexOf('! ', rawIndex),
    sourceText.lastIndexOf('? ', rawIndex),
  ];
  const start = Math.max(0, ...leftBoundaries.map((value) => value < 0 ? 0 : value + 1));
  const rightCandidates = ['\n', '. ', '! ', '? ']
    .map((token) => sourceText.indexOf(token, rawEnd))
    .filter((value) => value >= 0);
  const end = rightCandidates.length ? Math.min(...rightCandidates) + 1 : Math.min(sourceText.length, rawEnd + 320);

  return {
    ...evidence,
    exactQuote: sourceText.slice(rawIndex, rawEnd),
    sourceExcerpt: sourceText.slice(start, Math.max(rawEnd, end)).trim(),
    sourceLocator: {
      type: 'jira-field',
      sourceField,
      located: true,
      matchMode: 'exact',
      characterStart: rawIndex,
      characterEnd: rawEnd,
    },
  };
}

async function searchConfluenceDecisions() {
  const cql = 'type=page AND (title ~ "decision" OR title ~ "ADR" OR text ~ "decision" OR text ~ "ADR" OR text ~ "final decision" OR text ~ "decision owner" OR text ~ "decision date" OR text ~ "decision status" OR text ~ "we have decided" OR text ~ "we decided" OR text ~ "the decision is" OR text ~ "decision was made" OR text ~ "approved approach" OR (title ~ "standard" AND (text ~ "approved" OR text ~ "active" OR text ~ "effective")) OR (title ~ "policy" AND (text ~ "approved" OR text ~ "active" OR text ~ "effective")) OR (title ~ "architecture" AND (text ~ "approved" OR text ~ "active" OR text ~ "effective"))) ORDER BY lastmodified DESC';
  const REQUESTED_LIMIT = 50;
  const MAX_SCANNED = 500;
  const MAX_PAGES = 25;
  const EXPAND = 'body.storage,version,space';
  const SEARCH_PATH = '/wiki/rest/api/content/search';

  const seenPageIds = new Set();
  const seenContinuationKeys = new Set();
  const uniquePages = [];

  let requestPath = route`/wiki/rest/api/content/search?cql=${cql}&limit=${REQUESTED_LIMIT}&expand=${EXPAND}`;
  let baseUrl = '';
  let scannedCount = 0;
  let pageCount = 0;
  let duplicateCount = 0;
  let reportedTotalCount = null;
  let truncationReason = '';

  function getSafeContinuation(nextLink) {
    try {
      if (typeof nextLink !== 'string' || !nextLink.trim() || !baseUrl) {
        return null;
      }

      const base = new URL(baseUrl);
      if (
        base.protocol !== 'https:' ||
        !base.hostname ||
        base.username ||
        base.password ||
        base.search ||
        base.hash
      ) {
        return null;
      }

      const raw = nextLink.trim();
      if (raw.includes('\\') || raw.startsWith('//')) return null;

      const basePath = base.pathname.replace(/\/+$/, '');
      let nextUrl;

      if (/^https:\/\//i.test(raw)) {
        nextUrl = new URL(raw);
      } else if (raw.startsWith('/wiki/rest/api/content/search')) {
        nextUrl = new URL(raw, base.origin);
      } else if (raw.startsWith('/rest/api/content/search')) {
        nextUrl = new URL(`${basePath}${raw}`, base.origin);
      } else if (raw.startsWith('?')) {
        nextUrl = new URL(`${basePath}/rest/api/content/search${raw}`, base.origin);
      } else {
        return null;
      }

      if (
        nextUrl.protocol !== 'https:' ||
        nextUrl.origin !== base.origin ||
        nextUrl.username ||
        nextUrl.password ||
        nextUrl.hash
      ) {
        return null;
      }

      let decodedPath;
      try {
        decodedPath = decodeURIComponent(nextUrl.pathname);
      } catch {
        return null;
      }

      const allowedPaths = new Set([
        SEARCH_PATH,
        '/rest/api/content/search',
        `${basePath}/rest/api/content/search`,
      ]);
      if (!allowedPaths.has(decodedPath)) return null;

      const params = new URLSearchParams(nextUrl.search);
      const allowedParameters = new Set(['cql', 'limit', 'expand', 'start', 'cursor']);
      const parameterCounts = new Map();

      for (const [key] of params) {
        if (!allowedParameters.has(key)) return null;
        parameterCounts.set(key, (parameterCounts.get(key) ?? 0) + 1);
      }

      if ([...parameterCounts.values()].some((count) => count !== 1)) return null;
      if (params.get('cql') !== cql) return null;
      if (params.get('limit') !== String(REQUESTED_LIMIT)) return null;
      if (params.has('expand') && params.get('expand') !== EXPAND) return null;

      const hasCursor = params.has('cursor');
      const hasStart = params.has('start');
      if (hasCursor === hasStart) return null;

      if (hasCursor) {
        const cursor = params.get('cursor');
        if (!cursor || cursor.length > 8192) return null;
        return {
          kind: 'cursor',
          token: cursor,
          key: `${base.origin}|cursor|${cursor}`,
        };
      }

      const startValue = params.get('start');
      if (!/^\d+$/.test(startValue ?? '')) return null;
      const startNumber = Number(startValue);
      if (!Number.isSafeInteger(startNumber) || startNumber < 0) return null;

      return {
        kind: 'start',
        token: String(startNumber),
        key: `${base.origin}|start|${startNumber}`,
      };
    } catch {
      return null;
    }
  }

  function buildContinuationRoute(continuation) {
    if (continuation.kind === 'cursor') {
      return route`/wiki/rest/api/content/search?cql=${cql}&limit=${REQUESTED_LIMIT}&expand=${EXPAND}&cursor=${continuation.token}`;
    }
    return route`/wiki/rest/api/content/search?cql=${cql}&limit=${REQUESTED_LIMIT}&expand=${EXPAND}&start=${continuation.token}`;
  }

  function assertSuccessfulResponse(response) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        'Confluence access denied. Check the current user\'s page permissions and the app scopes.'
      );
    }
    if (response.status === 404) {
      throw new Error(
        'Confluence is unavailable to this installation. Confirm that Confluence is installed on this site.'
      );
    }
    if (response.status === 429) {
      const retryAfter = response.headers?.get?.('Retry-After');
      throw new Error(
        `Confluence search is rate limited (HTTP 429).${retryAfter ? ` Retry-After: ${retryAfter}.` : ' Retry later.'}`
      );
    }
    if (response.status >= 500) {
      throw new Error(`Confluence search is temporarily unavailable (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      throw new Error(`Confluence search failed with HTTP ${response.status}.`);
    }
  }

  while (pageCount < MAX_PAGES && scannedCount < MAX_SCANNED) {
    const response = await api.asUser().requestConfluence(requestPath);
    assertSuccessfulResponse(response);

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('Confluence search returned an unreadable response.');
    }

    if (!data || !Array.isArray(data.results)) {
      throw new Error('Confluence search returned an invalid response: results must be an array.');
    }

    pageCount += 1;
    if (pageCount === 1) {
      baseUrl = data._links?.base ?? '';
      reportedTotalCount = Number.isSafeInteger(data.totalSize) ? data.totalSize : null;
    }

    const remainingCapacity = MAX_SCANNED - scannedCount;
    const batch = data.results.slice(0, remainingCapacity);
    scannedCount += batch.length;

    for (const page of batch) {
      const pageId = String(page?.id ?? '').trim();
      if (!pageId) continue;
      if (seenPageIds.has(pageId)) {
        duplicateCount += 1;
        continue;
      }
      seenPageIds.add(pageId);
      uniquePages.push(page);
    }

    if (data.results.length > batch.length) {
      truncationReason = `the ${MAX_SCANNED}-result safety cap was reached`;
      break;
    }

    const nextLink = data._links?.next;
    if (nextLink === undefined || nextLink === null) break;
    if (nextLink == null || (typeof nextLink === 'string' && !nextLink.trim())) {
      break;
    }
    if (typeof nextLink !== 'string') {
      truncationReason = 'Confluence returned a malformed pagination link';
      break;
    }

    if (scannedCount >= MAX_SCANNED) {
      truncationReason = `the ${MAX_SCANNED}-result safety cap was reached`;
      break;
    }
    if (pageCount >= MAX_PAGES) {
      truncationReason = `the ${MAX_PAGES}-page request safety cap was reached`;
      break;
    }

    const continuation = getSafeContinuation(nextLink);
    if (!continuation) {
      truncationReason = 'Confluence returned an invalid or non-Confluence continuation link';
      break;
    }
    if (seenContinuationKeys.has(continuation.key)) {
      truncationReason = 'Confluence repeated a pagination link, so discovery stopped to prevent a loop';
      break;
    }

    seenContinuationKeys.add(continuation.key);
    requestPath = buildContinuationRoute(continuation);
  }

  const candidates = uniquePages.flatMap((page) => {
    const title = page.title ?? 'Untitled decision page';
    const rawStorageBody =
      typeof page.body?.storage?.value === 'string' ? page.body.storage.value : null;
    const body = storageToText(rawStorageBody ?? '');
    let sourceDigest = null;

    try {
      const canonicalSource = canonicalizeDecisionSource({
        pageId: String(page.id ?? ''),
        sourceVersion: page.version?.number,
        title: String(page.title ?? ''),
        spaceId: String(page.spaceId ?? page.space?.id ?? ''),
        storageBody: rawStorageBody,
      });
      sourceDigest = createHash('sha256').update(canonicalSource, 'utf8').digest('hex');
    } catch {
      // Missing source fields remain explicitly unverified; never hash a preview.
    }

    const text = `${title}\n${body}`.trim();
    const decision = {
      id: `confluence-${page.id}`,
      sourceType: 'confluence-page',
      sourceUrl: page._links?.webui ? `${baseUrl}${page._links.webui}` : '',
      title,
      text,
      status: 'proposed',
      claims: [],
      createdAt: page.version?.when ?? '',
    };

    const claims = extractClaims(decision);
    if (!isDecisionCandidate(title, text, claims)) return [];

    const declaredStatus = extractDeclaredDecisionStatus(text);

    return [{
      id: String(page.id),
      title,
      url: decision.sourceUrl,
      spaceKey: page.space?.key ?? 'Unknown space',
      updatedAt: page.version?.when ?? null,
      sourceVersion: Number.isSafeInteger(page.version?.number) ? page.version.number : null,
      sourceDigest,
      sourceFingerprintAvailable: Boolean(sourceDigest),
      preview: body.slice(0, 600),
      declaredStatus,
      supersedes: [
        ...text.matchAll(
          /(?:^|\n)\s*supersedes(?:\s+decision)?\s*[:#-]\s*(?:page\s*)?(\d+)\b/gim
        ),
      ].map((match) => String(match[1])),
      supersededById:
        text.match(/(?:^|\n)\s*superseded\s+by\s*[:#-]\s*(?:page\s*)?(\d+)\b/im)?.[1] ?? null,
      claims: claims.map((claim) => ({
        id: claim.id,
        kind: claim.kind,
        value: claim.value,
        quotedText: claim.quotedText,
        confidence: claim.confidence,
        sourceLocator: locateConfluenceClaimSource(page.body?.storage?.value ?? '', claim),
      })),
      reviewStatus: 'needs-review',
      reviewedAt: null,
    }];
  });

  const candidateCount = candidates.length;
  const searchTruncated = Boolean(truncationReason);
  const coverageSummary =
    `Scanned ${scannedCount} result records across ${pageCount} request(s), ` +
    `identified ${uniquePages.length} unique pages and ${candidateCount} decision candidates` +
    (duplicateCount ? `; skipped ${duplicateCount} duplicate record(s)` : '');
  const coverageNote = searchTruncated
    ? `${coverageSummary}. Discovery stopped early because ${truncationReason}. More results may exist.`
    : candidateCount === 0
      ? `${coverageSummary}. Search completed; no decision candidates matched the query.`
      : `${coverageSummary}. Search completed without reaching the pagination cap.`;

  return {
    source: 'Confluence',
    query: cql,
    limit: REQUESTED_LIMIT,
    requestedLimit: REQUESTED_LIMIT,
    pageCount,
    scannedCount,
    uniquePageCount: uniquePages.length,
    duplicateCount,
    reportedTotalCount,
    count: candidateCount,
    candidateCount,
    searchTruncated,
    coverageNote,
    pages: candidates,
  };
}

function escapeJqlPhrase(value) {
  const escaped = String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n\t]/g, ' ')
    .trim();
  return `text ~ "\\"${escaped}\\""`;
}

function getSearchTerms(pages) {
  const terms = pages.flatMap((page) => (page.claims ?? []).map((claim) => claim.value));
  return [...new Set(terms.map((term) => String(term ?? '').trim()))]
    .filter((term) => term.length >= 2 && term.length <= 80)
    .slice(0, MAX_SEARCH_TERMS);
}

async function requestJiraJql(jql, nextPageToken = undefined) {
  const body = {
    jql,
    fields: JIRA_FIELDS,
    maxResults: JIRA_PAGE_SIZE,
    ...(nextPageToken ? { nextPageToken } : {}),
  };

  const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error('Jira search was denied. The current user needs Browse Projects access to the relevant Jira issues.');
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Jira enhanced search failed with HTTP ${response.status}${detail ? `: ${detail.slice(0, 500)}` : ''}`);
  }

  return response.json();
}

function collectNeighbourKeys(issues) {
  const keys = new Set();
  for (const issue of issues) {
    const fields = issue.fields ?? {};
    for (const link of fields.issuelinks ?? []) {
      const inward = link.inwardIssue?.key;
      const outward = link.outwardIssue?.key;
      if (inward) keys.add(String(inward).toUpperCase());
      if (outward) keys.add(String(outward).toUpperCase());
    }
    if (fields.parent?.key) keys.add(String(fields.parent.key).toUpperCase());
    for (const subtask of fields.subtasks ?? []) {
      if (subtask?.key) keys.add(String(subtask.key).toUpperCase());
    }
  }
  return [...keys].filter((key) => /^[A-Z][A-Z0-9_]*-\d+$/.test(key));
}

async function fetchJiraIssuesForDecisions(pages) {
  const searchTerms = getSearchTerms(pages);
  const allReferenceLabels = getJiraDecisionReferenceLabels(
    (pages ?? []).map((page) => page.id)
  );
  const referenceLabels = allReferenceLabels.slice(0, MAX_DECISION_REFERENCE_LABELS);
  const referenceLabelsTruncated = allReferenceLabels.length > referenceLabels.length;

  if (searchTerms.length === 0 && referenceLabels.length === 0) {
    return {
      issues: [],
      matchedIssueCount: 0,
      relatedIssueCount: 0,
      searchTerms: [],
      referenceLabels: [],
      referenceLabelsTruncated: false,
      truncated: false,
      searchMode: 'No extracted claims or structured decision references; Jira search skipped',
    };
  }

  const jqlParts = [
    ...searchTerms.map(escapeJqlPhrase),
    ...referenceLabels.map((label) => `labels = "${label}"`),
  ];
  const jql = `(${jqlParts.join(' OR ')}) ORDER BY updated DESC`;
  const issueByKey = new Map();
  const seenPageTokens = new Set();
  let nextPageToken;
  let truncated = referenceLabelsTruncated;

  // Follow enhanced-search continuation tokens up to the global safety cap.
  // The UI is told when the cap is reached so it never presents partial coverage as complete.
  do {
    const page = await requestJiraJql(jql, nextPageToken);
    for (const issue of page.issues ?? []) {
      if (issue?.key) issueByKey.set(String(issue.key).toUpperCase(), issue);
    }

    const next = page.nextPageToken;
    if (!next || page.isLast === true) {
      if (!next && page.isLast === false) truncated = true;
      nextPageToken = undefined;
      break;
    }
    if (seenPageTokens.has(next)) {
      truncated = true;
      nextPageToken = undefined;
      break;
    }
    seenPageTokens.add(next);
    if (issueByKey.size >= MAX_TOTAL_ISSUES) {
      truncated = true;
      nextPageToken = undefined;
      break;
    }
    nextPageToken = next;
  } while (nextPageToken);

  if (nextPageToken) truncated = true;
  let searchMode = searchTerms.length > 0 && referenceLabels.length > 0
    ? 'Claim text and structured decision-label search + linked-issue expansion'
    : referenceLabels.length > 0
      ? 'Structured decision-label search + linked-issue expansion'
      : 'Claim-targeted Jira enhanced JQL search + linked-issue expansion';

  // Jira enhanced JQL search can temporarily lag immediately after an issue edit.
  // If exact claim search returns nothing, inspect a bounded 30-day recent-activity
  // window and let the graph engine perform the same local evidence matching.
  if (issueByKey.size === 0 && searchTerms.length > 0) {
    const fallbackJql = 'updated >= -30d ORDER BY updated DESC';
    const fallbackTokens = new Set();
    let fallbackToken;

    do {
      const recentPage = await requestJiraJql(fallbackJql, fallbackToken);
      for (const issue of recentPage.issues ?? []) {
        if (issue?.key) issueByKey.set(String(issue.key).toUpperCase(), issue);
      }

      const next = recentPage.nextPageToken;
      if (!next || recentPage.isLast === true) {
        if (!next && recentPage.isLast === false) truncated = true;
        fallbackToken = undefined;
        break;
      }
      if (fallbackTokens.has(next)) {
        truncated = true;
        fallbackToken = undefined;
        break;
      }
      fallbackTokens.add(next);
      if (issueByKey.size >= MAX_TOTAL_ISSUES) {
        truncated = true;
        fallbackToken = undefined;
        break;
      }
      fallbackToken = next;
    } while (fallbackToken);

    searchMode = referenceLabels.length > 0
      ? 'Recent Jira activity fallback (last 30 days) + local evidence and explicit-reference matching + linked-issue expansion'
      : 'Recent Jira activity fallback (last 30 days) + local evidence matching + linked-issue expansion';
  }

  const matchedIssueCount = issueByKey.size;

  // Expand linked issues and parent/sub-task neighbours so the graph can show paths
  // instead of treating only phrase-matching issues as the entire impact radius.
  for (let wave = 0; wave < MAX_NEIGHBOUR_WAVES; wave += 1) {
    if (issueByKey.size >= MAX_TOTAL_ISSUES) {
      truncated = true;
      break;
    }

    const pending = collectNeighbourKeys([...issueByKey.values()])
      .filter((key) => !issueByKey.has(key));
    if (pending.length === 0) break;

    const remaining = MAX_TOTAL_ISSUES - issueByKey.size;
    const batch = pending.slice(0, Math.min(MAX_NEIGHBOURS_PER_WAVE, remaining));
    if (pending.length > batch.length) truncated = true;
    if (batch.length === 0) break;

    const relatedJql = `key in (${batch.join(', ')}) ORDER BY updated DESC`;
    const related = await requestJiraJql(relatedJql);
    for (const issue of related.issues ?? []) {
      if (issue?.key) issueByKey.set(String(issue.key).toUpperCase(), issue);
    }
    if (related.isLast === false || related.nextPageToken) truncated = true;
  }

  const issues = [...issueByKey.values()];
  return {
    issues,
    matchedIssueCount,
    relatedIssueCount: Math.max(0, issues.length - matchedIssueCount),
    searchTerms,
    referenceLabels,
    referenceLabelsTruncated,
    truncated,
    searchMode,
  };
}

async function readCurrentDecisionReview(decisionId) {
  return kvs.entity(CURRENT_REVIEW_ENTITY).get(String(decisionId));
}

/**
 * Attach only the current effective review state to discovered pages. Review
 * details and rationale are exposed only by the access-controlled history API.
 */
async function attachReviewStatuses(pages) {
  return Promise.all(pages.map(async (page) => {
    const decisionId = String(page.id);
    const record = await readCurrentDecisionReview(decisionId);
    const evaluation = evaluateDecisionReviewV3(
      record, page.sourceVersion, page.sourceDigest, decisionId
    );
    const validV3Record = isValidDecisionReviewRecordV3(record, decisionId);
    const validV2Record = isValidDecisionReviewRecord(record, decisionId);
    return {
      ...page,
      reviewStatus: evaluation.status,
      reviewTrustState: evaluation.trustState,
      sourceVersionMatch: evaluation.sourceVersionMatch,
      sourceDigestMatch: evaluation.sourceDigestMatch,
      reviewerIndependenceKnown: evaluation.independenceKnown,
      reviewedAt: validV3Record || validV2Record ? record.reviewedAt : null,
      reviewSourceVersion: validV3Record || validV2Record ? record.sourceVersion : null,
      staleApproval: evaluation.staleApproval,
    };
  }));
}

function requireAuthenticatedAccountId(req) {
  const accountId = typeof req?.context?.accountId === 'string'
    ? req.context.accountId.trim()
    : '';
  const accountType = req?.context?.accountType;

  // Forge represents anonymous users with the shared account ID `unidentified`.
  // That value must never be persisted as an individual reviewer identity.
  if (!accountId || accountId === 'unidentified' || accountType === 'anonymous') {
    throw new Error('An authenticated Atlassian user is required for this operation.');
  }
  return accountId;
}

/**
 * Fetch a page as the interacting user. Editing permission is checked through
 * Confluence's permitted-operations endpoint before any review is accepted.
 */
async function getConfluencePageForCurrentUser(decisionId, { requireEdit = false } = {}) {
  const pageResponse = await api.asUser().requestConfluence(
    route`/wiki/api/v2/pages/${decisionId}?body-format=storage&include-version=true`
  );

  if (pageResponse.status === 401 || pageResponse.status === 403) {
    throw new Error('The current user cannot view this Confluence decision page.');
  }
  if (pageResponse.status === 404) {
    throw new Error('The Confluence decision page does not exist or is not visible to the current user.');
  }
  if (!pageResponse.ok) {
    throw new Error(`Could not verify the Confluence decision page (HTTP ${pageResponse.status}).`);
  }

  const page = await pageResponse.json();
  if (String(page?.id ?? '') !== decisionId) {
    throw new Error('Confluence returned a different page than the requested decision.');
  }
  if (String(page?.status ?? '').toLowerCase() !== 'current') {
    throw new Error('Only a current Confluence page can be reviewed.');
  }

  // The resolver is the trust boundary: do not rely on the Command Center
  // filtering alone. Re-run the same candidate rules used by discovery.
  const title = typeof page?.title === 'string' ? page.title.trim() : '';
  const body = storageToText(page?.body?.storage?.value ?? '');
  const text = `${title}\n${body}`.trim();
  const candidateDecision = {
    id: `confluence-${decisionId}`,
    sourceType: 'confluence-page',
    sourceUrl: '',
    title,
    text,
    status: 'proposed',
    claims: [],
    createdAt: '',
  };
  const claims = extractClaims(candidateDecision);
  if (!title || !isDecisionCandidate(title, text, claims)) {
    throw new Error('Only Confluence pages that qualify as DecisionTrace decision candidates can be reviewed.');
  }

  const sourceVersion = page?.version?.number;
  if (
    typeof sourceVersion !== 'number' ||
    !Number.isSafeInteger(sourceVersion) ||
    sourceVersion < 1
  ) {
    throw new Error('Confluence did not return a verifiable current page version.');
  }

  const rawStorageBody = typeof page?.body?.storage?.value === 'string'
    ? page.body.storage.value
    : null;
  const spaceId = String(page?.spaceId ?? page?.space?.id ?? '').trim();
  const pageAuthorAccountId = typeof page?.authorId === 'string' ? page.authorId.trim() : '';
  const currentVersionAuthorAccountId = typeof page?.version?.authorId === 'string'
    ? page.version.authorId.trim()
    : '';
  let sourceDigest = null;
  try {
    const canonicalSource = canonicalizeDecisionSource({
      pageId: decisionId, sourceVersion, title: String(page?.title ?? ''),
      spaceId, storageBody: rawStorageBody,
    });
    sourceDigest = createHash('sha256').update(canonicalSource, 'utf8').digest('hex');
  } catch {
    // The complete source identity is mandatory for a new review.
  }

  if (requireEdit && (!pageAuthorAccountId || !currentVersionAuthorAccountId)) {
    throw new Error('REVIEWER_INDEPENDENCE_UNVERIFIED: Confluence did not return both the page author and current-version author. Confirm the page response includes authorId and version.authorId.');
  }
  if (requireEdit && !sourceDigest) {
    throw new Error('SOURCE_FINGERPRINT_UNAVAILABLE: Confluence did not return the complete storage body, title, space ID and source version required to fingerprint this page.');
  }

  if (requireEdit) {
    const operationsResponse = await api.asUser().requestConfluence(
      route`/wiki/api/v2/pages/${decisionId}/operations`
    );

    if (operationsResponse.status === 401 || operationsResponse.status === 403) {
            throw new Error(
        `Page edit permission could not be verified because Confluence returned HTTP ${operationsResponse.status}.`
      );
    }
    if (!operationsResponse.ok) {
      throw new Error(`Confluence page-edit permission could not be verified (HTTP ${operationsResponse.status}).`);
    }

    const permissionData = await operationsResponse.json();
    const operations = Array.isArray(permissionData?.operations)
      ? permissionData.operations
      : Array.isArray(permissionData?.operations?.results)
        ? permissionData.operations.results
        : null;

    if (!operations) {
      throw new Error('Confluence did not return a verifiable page permission list.');
    }

    const canUpdatePage = operations.some((item) =>
      String(item?.operation ?? '').toLowerCase() === 'update' &&
      String(item?.targetType ?? '').toLowerCase() === 'page'
    );

    if (!canUpdatePage) {
      throw new Error('You need Confluence edit permission on this decision page to submit a review.');
    }
  }

  return { page, sourceVersion, sourceDigest, pageAuthorAccountId, currentVersionAuthorAccountId };
}

async function attachReviewStatusesToDiscovery(discovery) {
  return {
    ...discovery,
    pages: await attachReviewStatuses(discovery.pages),
  };
}
function toConfluenceCoverage(discovery) {
  const source = discovery && typeof discovery === 'object' ? discovery : {};
  const requestedLimit = Number.isSafeInteger(source.requestedLimit)
    ? source.requestedLimit
    : Number.isSafeInteger(source.limit)
      ? source.limit
      : null;

  return {
    status: source.searchTruncated === true ? 'partial' : 'complete',
    requestedLimit,
    pageCount: Number.isSafeInteger(source.pageCount) ? source.pageCount : 0,
    pagesScanned: Number.isSafeInteger(source.scannedCount) ? source.scannedCount : 0,
    uniquePageCount: Number.isSafeInteger(source.uniquePageCount) ? source.uniquePageCount : null,
    reportedTotalCount: Number.isSafeInteger(source.reportedTotalCount) ? source.reportedTotalCount : null,
    candidateCount: Number.isSafeInteger(source.candidateCount)
      ? source.candidateCount
      : Number.isSafeInteger(source.count)
        ? source.count
        : 0,
    duplicateCount: Number.isSafeInteger(source.duplicateCount) ? source.duplicateCount : 0,
    searchTruncated: source.searchTruncated === true,
    coverageNote: typeof source.coverageNote === 'string'
      ? source.coverageNote
      : 'Confluence coverage metadata is unavailable.',
  };
}

function applySupersessionRelationships(pages) {
  const byId = new Map(pages.map((page) => [String(page.id), page]));

  for (const page of pages) {
    // Direction A: a newer page explicitly says it supersedes an older page ID.
    for (const oldId of (page.supersedes ?? []).map(String)) {
      const oldPage = byId.get(oldId);
      if (!oldPage || oldPage.id === page.id) continue;
      oldPage.derivedStatus = 'superseded';
      oldPage.supersededBy = page.id;
      oldPage.supersededByTitle = page.title;
    }

    // Direction B: an older page explicitly names the page that superseded it.
    if (page.supersededById) {
      const replacement = byId.get(String(page.supersededById));
      if (replacement && replacement.id !== page.id) {
        page.derivedStatus = 'superseded';
        page.supersededBy = replacement.id;
        page.supersededByTitle = replacement.title;
        replacement.supersedes = [...new Set([...(replacement.supersedes ?? []), page.id])];
      }
    }
  }

  return pages;
}

function toGraphDecision(page) {
  const lifecycle = resolveDecisionLifecycle({
    declaredStatus: page.declaredStatus,
    derivedStatus: page.derivedStatus,
    reviewStatus: page.reviewStatus,
  });

  return {
    id: String(page.id),
    title: page.title,
    status: lifecycle.status,
    approvalState: lifecycle.approvalState,
    sourceUrl: page.url,
    supersedes: (page.supersedes ?? []).map(String),
    claims: (page.claims ?? []).map((claim) => ({
      kind: String(claim.kind).toUpperCase() === 'EXCLUDE' ? 'EXCLUDE' : 'USE',
      text: claim.value,
    })),
  };
}

function toGraphWorkItem(issue, siteBase) {
  const fields = issue.fields ?? {};
  const workItem = mapJiraIssueToWorkItem(issue);

  return {
    key: workItem.key,
    summary: workItem.summary,
    description: workItem.description,
    status: fields.status?.name ?? workItem.status,
    issueType: fields.issuetype?.name ?? workItem.type,
    url: siteBase ? `${siteBase}/browse/${workItem.key}` : '',
    labels: Array.isArray(fields.labels) ? fields.labels : [],
    comments: workItem.comments,
    linkedIssueKeys: workItem.linkedWorkItemKeys,
    impactLinks: workItem.impactLinks ?? [],
    parentKey: fields.parent?.key ?? null,
    decisionIds: workItem.linkedDecisionIds ?? [],
  };
}

function toFlagDecision(page) {
  const lifecycle = resolveDecisionLifecycle({
    declaredStatus: page.declaredStatus,
    derivedStatus: page.derivedStatus,
    reviewStatus: page.reviewStatus,
  });
  // Only a current human approval may activate claims in the flag engine.
  const status = lifecycle.status === 'superseded'
    ? 'superseded'
    : lifecycle.authoritative
      ? 'active'
      : 'proposed';

  return {
    id: String(page.id),
    sourceType: 'confluence-page',
    sourceUrl: page.url,
    title: page.title,
    text: page.preview ?? '',
    status,
    supersededBy: page.supersededByTitle ?? page.supersededBy ?? undefined,
    claims: (page.claims ?? []).map((claim) => ({
      id: claim.id,
      decisionId: String(page.id),
      kind: String(claim.kind).toLowerCase() === 'exclude' ? 'exclude' : 'use',
      value: claim.value,
      quotedText: claim.quotedText,
      confidence: claim.confidence,
    })),
    createdAt: page.updatedAt ?? '',
  };
}

resolver.define('scanConfluenceDecisions', async () => {
  const discovery = await searchConfluenceDecisions();
  return attachReviewStatusesToDiscovery(discovery);
});

resolver.define('getDecisionGraph', async () => {
  const discovery = await searchConfluenceDecisions();
  const reviewedDiscovery = await attachReviewStatusesToDiscovery(discovery);
  const pages = applySupersessionRelationships(reviewedDiscovery.pages);

  const jiraSiteBaseUrl = await getJiraSiteBaseUrl();
  const jiraResult = await fetchJiraIssuesForDecisions(pages);
  const decisions = pages.map(toGraphDecision);
  const workItems = jiraResult.issues.map((issue) => toGraphWorkItem(issue, jiraSiteBaseUrl));
  const graph = buildDecisionGraph(decisions, workItems);
  const impacts = decisions.map((decision) => calculateBlastRadius(graph, decision.id));

  const flagDecisions = pages.map(toFlagDecision);
  const flagWorkItems = jiraResult.issues.map(mapJiraIssueToWorkItem);
  const flags = detectFlags({ decisions: flagDecisions, workItems: flagWorkItems });
  const directMatchedIssueCount = new Set(
    graph.decisionWorkLinks.map((link) => link.workItemKey)
  ).size;

  return {
    ...discovery,
    pages,
    sourceCoverage: {
      confluence: toConfluenceCoverage(discovery),
      jira: {
        searchTruncated: jiraResult.truncated === true,
        issueCount: workItems.length,
      },
    },
    jira: {
      issueCount: workItems.length,
      matchedIssueCount: directMatchedIssueCount,
      relatedIssueCount: Math.max(0, workItems.length - directMatchedIssueCount),
      searchTermsCount: jiraResult.searchTerms.length,
      searchTruncated: jiraResult.truncated,
      searchMode: jiraResult.searchMode,
    },
    graph,
    impacts,
    flags,
    generatedAt: new Date().toISOString(),
  };
});

resolver.define('diagnoseJiraIssue', async (req) => {
  const issueKey = String(req.payload?.issueKey ?? '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) {
    throw new Error('Enter a valid Jira issue key, for example FS-1.');
  }

  const discovery = await searchConfluenceDecisions();
  const claims = discovery.pages.flatMap((page) =>
    (page.claims ?? []).map((claim) => ({
      decisionId: String(page.id),
      decisionTitle: page.title,
      kind: claim.kind,
      value: claim.value,
      quotedText: claim.quotedText,
    }))
  );

  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,comment,issuelinks,parent,status,issuetype`
  );

  let jqlKeySearchFound = null;
  let jqlKeySearchError = null;
  let jqlFoundIssue = null;
  try {
    const jqlResult = await requestJiraJql(`key = ${issueKey}`);
    jqlFoundIssue = (jqlResult.issues ?? []).find(
      (candidate) => String(candidate.key).toUpperCase() === issueKey
    ) ?? null;
    jqlKeySearchFound = Boolean(jqlFoundIssue);
  } catch (error) {
    jqlKeySearchError = error?.message ?? 'Exact-key Jira search failed.';
  }

  let issue = null;
  let retrievalMode = 'direct-issue-api';
  if (response.ok) {
    issue = await response.json();
  } else if (jqlFoundIssue) {
    // A searchable issue is usable evidence even if the direct issue endpoint failed.
    issue = jqlFoundIssue;
    retrievalMode = 'enhanced-jql-fallback';
  } else {
    let recentIssueSample = [];
    let recentIssueSearchError = null;
    try {
      const recentResult = await requestJiraJql('updated >= -30d ORDER BY updated DESC');
      recentIssueSample = (recentResult.issues ?? []).slice(0, 12).map((candidate) => ({
        key: String(candidate.key ?? ''),
        summary: String(candidate.fields?.summary ?? 'No summary available'),
      })).filter((candidate) => candidate.key);
    } catch (error) {
      recentIssueSearchError = error?.message ?? 'Recent Jira issue search failed.';
    }

    const message = response.status === 404
      ? (jqlKeySearchFound === false
          ? `Neither direct retrieval nor exact-key search could find ${issueKey}. The recent visible Jira issues are listed below to help identify whether the test issue has a different key.`
          : `Direct retrieval returned HTTP ${response.status}, and the exact-key search could not confirm ${issueKey}. Check the search result and recent visible issues below.`)
      : `Jira returned HTTP ${response.status} for direct retrieval, and exact-key search did not return ${issueKey}.`;

    return {
      found: false,
      sourceCoverage: { confluence: toConfluenceCoverage(discovery) },
      issueKey,
      httpStatus: response.status,
      message,
      decisionClaims: claims,
      jqlKeySearchFound,
      jqlKeySearchError,
      recentIssueSample,
      recentIssueSearchError,
      generatedAt: new Date().toISOString(),
    };
  }
  const fields = issue.fields ?? {};
  const mapped = mapJiraIssueToWorkItem(issue);
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  const comments = Array.isArray(mapped.comments) ? mapped.comments : [];
  const haystacks = [
    { field: 'summary', text: mapped.summary ?? '' },
    { field: 'description', text: mapped.description ?? '' },
    ...labels.map((text) => ({ field: 'label', text: String(text) })),
    ...comments.map((text) => ({ field: 'comment', text: String(text) })),
  ];

  const normalize = (value) => String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');

  const containsPhrase = (haystack, phrase) => {
    const h = normalize(haystack);
    const p = normalize(phrase);
    return Boolean(h && p && (` ${h} `).includes(` ${p} `));
  };

  const matches = claims.map((claim) => {
    const matchedIn = haystacks
      .filter((entry) => containsPhrase(entry.text, claim.value))
      .map((entry) => ({
        field: entry.field,
        excerpt: String(entry.text).replace(/\s+/g, ' ').slice(0, 240),
      }));
    return { ...claim, matchedIn, matched: matchedIn.length > 0 };
  });

  // Exact-key query already completed above.

  const siteBase = await getJiraSiteBaseUrl();
  const matchedClaims = matches.filter((claim) => claim.matched);

  return {
    found: true,
      sourceCoverage: { confluence: toConfluenceCoverage(discovery) },
    issueKey,
    httpStatus: response.status,
    retrievalMode,
    jqlKeySearchFound,
    jqlKeySearchError,
    issue: {
      key: mapped.key,
      summary: mapped.summary,
      status: fields.status?.name ?? mapped.status,
      issueType: fields.issuetype?.name ?? mapped.type,
      url: siteBase ? `${siteBase}/browse/${mapped.key}` : '',
      descriptionLength: String(mapped.description ?? '').length,
      descriptionExcerpt: String(mapped.description ?? '').replace(/\s+/g, ' ').slice(0, 600),
      labels,
      commentCount: comments.length,
      linkedIssueKeys: mapped.linkedWorkItemKeys ?? [],
      parentKey: fields.parent?.key ?? null,
    },
    decisionClaimCount: claims.length,
    matchedClaimCount: matchedClaims.length,
    matches,
    generatedAt: new Date().toISOString(),
  };
});
resolver.define('setDecisionReview', async (req) => {
  // Never trust reviewer identity or page version supplied by the client.
  const reviewerAccountId = requireAuthenticatedAccountId(req);
  const payload = req?.payload && typeof req.payload === 'object' && !Array.isArray(req.payload)
    ? req.payload
    : {};
  const decisionId = typeof payload.decisionId === 'string'
    ? payload.decisionId.trim()
    : '';

  if (!/^\d{1,30}$/.test(decisionId)) {
    throw new Error('A valid Confluence page ID is required.');
  }

  const { sourceVersion, sourceDigest, pageAuthorAccountId, currentVersionAuthorAccountId } =
    await getConfluencePageForCurrentUser(decisionId, { requireEdit: true });

  const reviewerIndependent = reviewerAccountId !== pageAuthorAccountId && reviewerAccountId !== currentVersionAuthorAccountId;
  if (!reviewerIndependent && (payload.status === 'approved' || payload.status === 'rejected')) {
    throw new Error('REVIEWER_NOT_INDEPENDENT: The reviewer must be a different Atlassian account from both the page author and the author of the current version.');
  }

  const command = validateDecisionReviewCommandV3({
    decisionId, status: payload.status, reviewerAccountId, sourceVersion, sourceDigest,
    pageAuthorAccountId, currentVersionAuthorAccountId, reviewerIndependent,
    independencePolicy: REVIEWER_INDEPENDENCE_POLICY_V3,
    reason: typeof payload.reason === 'string' ? payload.reason : '',
  });

  const currentEntity = kvs.entity(CURRENT_REVIEW_ENTITY);
  const currentRecord = await currentEntity.get(decisionId);
  if (
    currentRecord !== undefined && currentRecord !== null &&
    !isValidDecisionReviewRecord(currentRecord, decisionId) &&
    !isValidDecisionReviewRecordV3(currentRecord, decisionId)
  ) {
    throw new Error('The current review record is malformed. No new review was saved.');
  }

  const expectedRevision = currentRecord?.revision ?? 0;
  if (
    typeof expectedRevision !== 'number' ||
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0 ||
    expectedRevision >= 2_147_483_647
  ) {
    throw new Error('The review revision is invalid or has reached its storage limit.');
  }

  const record = createDecisionReviewRecordV3(command, {
    eventId: randomUUID(),
    reviewedAt: new Date().toISOString(),
    revision: expectedRevision + 1,
  });

  const currentConditions = currentRecord
    ? new Filter().and('revision', FilterConditions.equalTo(expectedRevision))
    : new Filter().and('revision', FilterConditions.notExists());
  const eventKey = `${decisionId}:${record.eventId}`;

  const successResult = {
    ok: true,
    decisionId,
    status: record.status,
    sourceVersion: record.sourceVersion,
    sourceDigest: record.sourceDigest,
    reviewerIndependent: record.reviewerIndependent,
    reviewedAt: record.reviewedAt,
    revision: record.revision,
    eventId: record.eventId,
  };

  try {
    // The current state update and immutable event append are committed or
    // rolled back together. A competing revision makes the whole write fail.
    await kvs.transact()
      .set(decisionId, record, {
        entityName: CURRENT_REVIEW_ENTITY,
        conditions: currentConditions,
      })
      .set(eventKey, record, {
        entityName: REVIEW_EVENT_ENTITY,
        conditions: new Filter().and('eventId', FilterConditions.notExists()),
      })
      .execute();
  } catch {
    // The event is immutable. Check it directly first because another reviewer
    // may have advanced the current record after this transaction committed.
    const eventRead = await Promise.allSettled([
      kvs.entity(REVIEW_EVENT_ENTITY).get(eventKey),
      currentEntity.get(decisionId),
    ]);
    const persistedEvent = eventRead[0].status === 'fulfilled' ? eventRead[0].value : null;
    const latestRecord = eventRead[1].status === 'fulfilled' ? eventRead[1].value : null;

    if (persistedEvent?.eventId === record.eventId || latestRecord?.eventId === record.eventId) {
      return successResult;
    }
    if (eventRead.every((result) => result.status === 'rejected')) {
      throw new Error('Review storage could not confirm the transaction. No review success is reported.');
    }
    if (eventRead[1].status === 'fulfilled' && (latestRecord?.revision ?? 0) !== expectedRevision) {
      throw new Error('Another reviewer saved a newer review. Reload the decision and submit again.');
    }
    if (eventRead.some((result) => result.status === 'rejected')) {
      throw new Error('Review storage could not fully confirm the transaction. No review success is reported.');
    }
    throw new Error('The review could not be saved. No review success is reported.');
  }

  return successResult;
});

resolver.define('getDecisionReviewHistory', async (req) => {
  requireAuthenticatedAccountId(req);
  const payload = req?.payload && typeof req.payload === 'object' && !Array.isArray(req.payload)
    ? req.payload
    : {};
  const decisionId = typeof payload.decisionId === 'string'
    ? payload.decisionId.trim()
    : '';

  if (!/^\d{1,30}$/.test(decisionId)) {
    throw new Error('A valid Confluence page ID is required.');
  }

  // The source page is fetched as the current user before returning its history.
  const { sourceVersion } = await getConfluencePageForCurrentUser(decisionId);

  const requestedLimit = payload.limit === undefined ? 20 : Number(payload.limit);
  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    throw new Error('History page size must be a positive integer.');
  }
  const limit = Math.min(requestedLimit, MAX_REVIEW_HISTORY_PAGE_SIZE);
  const cursor = payload.cursor === undefined || payload.cursor === null
    ? ''
    : typeof payload.cursor === 'string'
      ? payload.cursor
      : '';
  if (payload.cursor !== undefined && payload.cursor !== null && (!cursor || cursor.length > 4096)) {
    throw new Error('The review-history cursor is invalid.');
  }

  let query = kvs.entity(REVIEW_EVENT_ENTITY)
    .query()
    .index('by-decision-revision', { partition: [decisionId] })
    .sort(Sort.DESC)
    .limit(limit);

  if (cursor) query = query.cursor(cursor);

  const page = await query.getMany();
  const events = (page.results ?? []).flatMap((entry) => {
    const record = entry?.value;
    if (isValidDecisionReviewRecordV3(record, decisionId)) {
      return [{
        decisionId: record.decisionId, status: record.status,
        reviewerLabel: record.reviewerIndependent ? 'Independent reviewer' : 'Authenticated reviewer; not independent', sourceVersion: record.sourceVersion,
        sourceDigest: record.sourceDigest, reviewerIndependent: record.reviewerIndependent,
        reason: record.reason, eventId: record.eventId,
        reviewedAt: record.reviewedAt, revision: record.revision,
      }];
    }
    if (isValidDecisionReviewRecord(record, decisionId)) {
      return [{
        decisionId: record.decisionId, status: 'LEGACY_REVIEW_UNVERIFIED',
        legacyStatus: record.status, reviewerLabel: 'Legacy review; independence unverified',
        sourceVersion: record.sourceVersion, reason: record.reason,
        eventId: record.eventId, reviewedAt: record.reviewedAt, revision: record.revision,
      }];
    }
    return [];
  });

  return {
    ok: true,
    decisionId,
    currentSourceVersion: sourceVersion,
    events,
    nextCursor: page.nextCursor ?? null,
    hasMore: Boolean(page.nextCursor),
  };
});

resolver.define('getIssueSnapshot', async (req) => {
  const issueKey = req.context?.extension?.issue?.key;
  if (typeof issueKey !== 'string' || !/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) {
    throw new Error('Could not determine the current Jira issue.');
  }

  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,issuetype,status,priority,labels,assignee,duedate,issuelinks,comment`
  );

  if (!response.ok) {
    throw new Error(`Jira issue lookup failed (${response.status}). Check your permissions.`);
  }

  const data = await response.json();
  const fields = data.fields ?? {};
  const workItem = mapJiraIssueToWorkItem(data);

  // Use the same deterministic analysis engine as the Rovo action.
  // A Confluence failure must not prevent Jira issue context from loading.
  let decisionIntelligence;

  try {
    decisionIntelligence = await checkDecisionValidity({ issueKey });
  } catch (analysisError) {
    decisionIntelligence = {
      outcome: 'ANALYSIS_UNAVAILABLE',
      message: 'Decision analysis could not complete. Jira issue details remain available.',
      detail: analysisError instanceof Error
        ? analysisError.message
        : String(analysisError),
      decisionMatches: [],
      summary: {},
      sourceCoverage: null,
      safety: {
        readOnly: true,
        jiraModified: false,
        confluenceModified: false,
        humanReviewRequiredForEnforcement: true,
      },
    };
  }

  const sourceCoverage = decisionIntelligence?.sourceCoverage ?? null;
  const analysisAvailable = Boolean(sourceCoverage);

  return {
    issue: {
      key: workItem.key,
      summary: workItem.summary,
      description: workItem.description,
      type: fields.issuetype?.name ?? 'Issue',
      status: fields.status?.name ?? 'Unknown',
      priority: fields.priority?.name ?? 'Unassigned',
      assignee: workItem.assignee ?? 'Unassigned',
      dueDate: workItem.dueDate ?? null,
      labels: Array.isArray(fields.labels) ? fields.labels : [],
      commentCount: Array.isArray(fields.comment)
        ? fields.comment.length
        : fields.comment?.total ?? workItem.comments.length,
      linkedIssues: workItem.linkedWorkItemKeys,
    },
    workItem,
    decisionIntelligence,
    decisionCoverage: {
      jiraConnected: true,
      confluenceConnected: analysisAvailable,
      status: analysisAvailable ? 'analysis_available' : 'analysis_unavailable',
      confluencePagesScanned: sourceCoverage?.confluencePagesScanned ?? null,
      decisionCandidates: sourceCoverage?.decisionCandidates ?? null,
    },
  };
});
resolver.define('getJudgeScenario', async () => {
  // Synthetic, explicitly labelled scenario. It exercises the same deterministic
  // graph engine as live data and does not create or modify Atlassian records.
  const oldDecisionId = 'DEMO-DECISION-V1';
  const currentDecisionId = 'DEMO-DECISION-V2';

  const decisions = [
    {
      id: oldDecisionId,
      title: 'Authentication provider standard — version 1',
      status: 'superseded',
      approvalState: 'approved',
      claims: [{ kind: 'USE', text: 'Vendor A' }],
    },
    {
      id: currentDecisionId,
      title: 'Authentication provider standard — version 2',
      status: 'active',
      approvalState: 'approved',
      supersedes: [oldDecisionId],
      claims: [
        { kind: 'USE', text: 'Vendor B' },
        { kind: 'EXCLUDE', text: 'Vendor A' },
      ],
    },
  ];

  const workItems = [
    {
      key: 'SAMPLE-AUTH-101',
      summary: 'Implement Vendor A OAuth adapter',
      description: 'The login service still requests access tokens from Vendor A for new authentication sessions.',
      status: 'In Progress',
      issueType: 'Task',
      linkedIssueKeys: ['SAMPLE-AUTH-102'],
      impactLinks: [{ fromKey: 'SAMPLE-AUTH-101', toKey: 'SAMPLE-AUTH-102', relationship: 'blocks', linkTypeName: 'Blocks', outwardDescription: 'blocks', inwardDescription: 'is blocked by' }],
    },
    {
      key: 'SAMPLE-AUTH-102',
      summary: 'Keep the refresh-token fallback active',
      description: 'Keep the existing refresh-token path active until the provider migration is complete.',
      status: 'To Do',
      issueType: 'Task',
      linkedIssueKeys: ['SAMPLE-AUTH-103', 'SAMPLE-AUTH-105'],
      impactLinks: [
        { fromKey: 'SAMPLE-AUTH-102', toKey: 'SAMPLE-AUTH-103', relationship: 'blocks', linkTypeName: 'Blocks', outwardDescription: 'blocks', inwardDescription: 'is blocked by' },
        { fromKey: 'SAMPLE-AUTH-102', toKey: 'SAMPLE-AUTH-105', relationship: 'blocks', linkTypeName: 'Blocks', outwardDescription: 'blocks', inwardDescription: 'is blocked by' },
      ],
    },
    {
      key: 'SAMPLE-AUTH-103',
      summary: 'Update authentication deployment runbook',
      description: 'Revise the operational runbook after the authentication provider work is resolved.',
      status: 'To Do',
      issueType: 'Task',
    },
    {
      key: 'SAMPLE-AUTH-104',
      summary: 'Integrate Vendor B authentication provider',
      description: 'Route new authentication flows through Vendor B.',
      status: 'In Progress',
      issueType: 'Task',
    },
    {
      key: 'SAMPLE-AUTH-105',
      summary: 'Remove Vendor A fallback during Vendor B migration',
      description: 'Remove the legacy Vendor A token fallback while migrating new authentication flows to Vendor B.',
      status: 'To Do',
      issueType: 'Task',
    },
  ];

  const graph = buildDecisionGraph(decisions, workItems);
  const impacts = decisions.map((decision) => calculateBlastRadius(graph, decision.id));

  return {
    mode: 'seeded-demo',
    scenarioTitle: 'Authentication provider reversal',
    disclaimer: 'Synthetic demonstration data. The graph engine is real; these sample decisions and work items are not Jira or Confluence records.',
    oldDecisionId,
    currentDecisionId,
    decisions,
    graph,
    impacts,
    generatedAt: new Date().toISOString(),
  };
});
export async function checkDecisionValidity(payload = {}, actionContext = {}) {
  const payloadContext = payload?.context ?? {};
  const jiraContext = payloadContext?.jira ?? actionContext?.jira ?? {};
  const contextUrl = String(jiraContext?.url ?? '');
  const contextKeyFromUrl = contextUrl.match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/i)?.[1] ?? '';
  const candidateKeys = [
    payload?.issueKey,
    payload?.key,
    jiraContext?.issueKey,
    payloadContext?.issueKey,
    actionContext?.issueKey,
    contextKeyFromUrl,
  ];
  const issueKey = candidateKeys
    .map((value) => typeof value === 'string' ? value.trim().toUpperCase() : '')
    .find((value) => /^[A-Z][A-Z0-9_]*-\d+$/.test(value)) ?? '';

  if (!issueKey) {
    return {
      outcome: 'ISSUE_KEY_REQUIRED',
      message: 'No Jira issue key was available. Open a Jira issue or provide its key, for example AUTH-123.',
      readOnly: true,
    };
  }

  const issueResponse = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,issuelinks,parent,subtasks,status,issuetype,comment`
  );

  if (issueResponse.status === 404) {
    return {
      outcome: 'ISSUE_NOT_FOUND_OR_NOT_VISIBLE',
      issueKey,
      message: `Jira could not retrieve ${issueKey}. The issue may not exist on this site or may not be visible to the current user.`,
      readOnly: true,
    };
  }
  if (issueResponse.status === 401 || issueResponse.status === 403) {
    return {
      outcome: 'JIRA_ACCESS_DENIED',
      issueKey,
      message: `The current user cannot read ${issueKey}. Check Jira Browse Projects permissions and the app's read scopes.`,
      readOnly: true,
    };
  }
  if (!issueResponse.ok) {
    throw new Error(`DecisionTrace could not read ${issueKey} (HTTP ${issueResponse.status}).`);
  }

  const issue = await issueResponse.json();
  const discovery = await searchConfluenceDecisions();
  const reviewedDiscovery = await attachReviewStatusesToDiscovery(discovery);
  const pages = applySupersessionRelationships(reviewedDiscovery.pages);

  const decisions = pages.map(toGraphDecision);
  const workItem = mapJiraIssueToWorkItem(issue);
  const fields = issue.fields ?? {};
  const graphWorkItem = {
    key: workItem.key,
    summary: workItem.summary,
    description: workItem.description,
    status: fields.status?.name ?? workItem.status,
    issueType: fields.issuetype?.name ?? workItem.type,
    labels: Array.isArray(fields.labels) ? fields.labels : [],
    comments: workItem.comments ?? [],
    linkedIssueKeys: workItem.linkedWorkItemKeys ?? [],
    impactLinks: workItem.impactLinks ?? [],
    parentKey: fields.parent?.key ?? null,
    decisionIds: workItem.linkedDecisionIds ?? [],
  };
  const graph = buildDecisionGraph(decisions, [graphWorkItem]);
  const pagesById = new Map(pages.map((page) => [String(page.id), page]));

  const unresolvedDecisionReferences = (workItem.linkedDecisionIds ?? [])
    .filter((decisionId) => !pagesById.has(String(decisionId)))
    .map((decisionId) => {
      const expectedLabel = `decisiontrace-decision-${decisionId}`.toLocaleLowerCase();
      const referenceLabel = (fields.labels ?? []).find(
        (label) => String(label).trim().toLocaleLowerCase() === expectedLabel
      ) ?? null;
      return {
        decisionId: String(decisionId),
        issueKey,
        referenceLabel,
        resolution: 'not-resolved-in-current-confluence-scan',
      };
    });

  const evidenceMatches = graph.decisionWorkLinks
    .filter((link) => link.workItemKey === issueKey)
    .map((link) => {
      const page = pagesById.get(String(link.decisionId));
      const decision = graph.decisions.find((item) => item.id === String(link.decisionId));
      const sourceDecisionStatus = String(page?.derivedStatus ?? page?.declaredStatus ?? 'unspecified').toLowerCase();
      const reviewStatus = page?.reviewStatus ?? 'needs-review';
      const lifecycle = resolveDecisionLifecycle({
        declaredStatus: page?.declaredStatus,
        derivedStatus: page?.derivedStatus,
        reviewStatus,
      });
      const superseded = lifecycle.superseded;
      const humanApproved = reviewStatus === 'approved';
      const rejected = lifecycle.rejected;
      const authoritative = lifecycle.authoritative;
      return {
        decisionId: String(link.decisionId),
        decisionTitle: page?.title ?? decision?.title ?? 'Unknown decision',
        decisionStatus: lifecycle.status,
        sourceDecisionStatus,
        reviewerStatus: reviewStatus,
        staleApproval: Boolean(page?.staleApproval),
        priorReviewSourceVersion: page?.reviewSourceVersion ?? null,
        humanApproved,
        rejected,
        authoritative,
        superseded,
        supersededBy: page?.supersededByTitle ?? page?.supersededBy ?? null,
        relationship: link.relationship,
        matchedClaims: link.matchedClaims,
        evidence: link.evidence,
        sourceUrl: page?.url ?? null,
      };
    });

  const activeApproved = evidenceMatches.filter((item) => item.authoritative);
  const explicitReferenceMatches = evidenceMatches.filter((item) =>
    item.evidence.some((evidence) => evidence.evidenceType === 'explicit-reference')
  );
  const approvedExplicitReferenceMatches = explicitReferenceMatches.filter((item) => item.authoritative);
  const unverifiedExplicitReferenceMatches = explicitReferenceMatches.filter((item) =>
    !item.authoritative && !item.rejected && !item.superseded
  );
  const approvedActiveClaimMatches = activeApproved.filter((item) =>
    item.evidence.some((evidence) => evidence.evidenceType === 'claim-match')
  );
  const unverifiedClaimMatches = evidenceMatches.filter((item) =>
    !item.authoritative && !item.rejected && !item.superseded &&
    item.evidence.some((evidence) => evidence.evidenceType === 'claim-match')
  );
  const staleApproved = evidenceMatches.filter((item) => item.humanApproved && item.superseded);
  const staleApprovalMatches = evidenceMatches.filter((item) => item.staleApproval);
  const rejectedMatches = evidenceMatches.filter((item) => item.rejected && !item.superseded);
  const unverified = evidenceMatches.filter((item) =>
    !item.authoritative && !item.rejected && !item.superseded
  );
  const excludedMentions = evidenceMatches.filter((item) =>
    item.relationship === 'mentions-excluded-option' || item.relationship === 'mixed-or-ambiguous'
  );
  const currentExclusionNeedsReview = excludedMentions.some((item) => item.authoritative);

  let outcome = 'NO_DECISION_MATCH';
  if (currentExclusionNeedsReview) outcome = 'HUMAN_REVIEW_REQUIRED';
  else if (staleApproved.length > 0) outcome = 'POTENTIALLY_STALE_DECISION';
  else if (staleApprovalMatches.length > 0) outcome = 'STALE_APPROVAL_REQUIRES_REVIEW';
  else if (rejectedMatches.length > 0) outcome = 'REJECTED_DECISION_MATCH';
  else if (unresolvedDecisionReferences.length > 0 && evidenceMatches.length === 0) outcome = 'EXPLICIT_DECISION_REFERENCE_NOT_RESOLVED';
  else if (activeApproved.some((item) => item.relationship === 'mentions-selected-option')) outcome = 'ALIGNED_WITH_APPROVED_DECISION_SIGNAL';
  else if (approvedExplicitReferenceMatches.length > 0) outcome = 'EXPLICIT_REFERENCE_TO_APPROVED_DECISION';
  else if (unverifiedExplicitReferenceMatches.length > 0) outcome = 'EXPLICIT_REFERENCE_TO_UNVERIFIED_DECISION';
  else if (unverified.length > 0) outcome = 'UNVERIFIED_DECISION_CANDIDATE_MATCH';

  const linkedKeys = workItem.linkedWorkItemKeys ?? [];
  const commentCount = Array.isArray(issue.fields?.comment?.comments)
    ? issue.fields.comment.comments.length
    : 0;

  return {
    outcome,
    issue: {
      key: issueKey,
      summary: workItem.summary,
      status: issue.fields?.status?.name ?? workItem.status ?? 'Unknown',
      issueType: issue.fields?.issuetype?.name ?? workItem.type ?? 'Issue',
      url: null,
      linkedIssueCount: linkedKeys.length,
      commentCount,
    },
    decisionMatches: evidenceMatches,
    unresolvedDecisionReferences,
    summary: {
      approvedActiveMatches: activeApproved.length,
      approvedSupersededMatches: staleApproved.length,
      staleApprovalMatches: staleApprovalMatches.length,
      rejectedMatches: rejectedMatches.length,
      unverifiedCandidateMatches: unverified.length,
      approvedActiveClaimMatches: approvedActiveClaimMatches.length,
      unverifiedClaimMatches: unverifiedClaimMatches.length,
      explicitReferenceMatches: explicitReferenceMatches.length,
      approvedExplicitReferenceMatches: approvedExplicitReferenceMatches.length,
      unverifiedExplicitReferenceMatches: unverifiedExplicitReferenceMatches.length,
      unresolvedExplicitReferences: unresolvedDecisionReferences.length,
      excludedOptionOrAmbiguousMentions: excludedMentions.length,
    },
    interpretation: {
      POTENTIALLY_STALE_DECISION: 'The issue matches a reviewer-approved decision that has been superseded. Treat this as a stale-decision signal and inspect whether the work still implements the old choice.',
      HUMAN_REVIEW_REQUIRED: 'The issue mentions an excluded option or has mixed evidence. This is not proof of a violation; a human must inspect whether the work is remediation, migration or continued implementation.',
      ALIGNED_WITH_APPROVED_DECISION_SIGNAL: 'The issue contains evidence matching an active, reviewer-approved selected option. This is an alignment signal, not proof that implementation is complete or correct.',
      STALE_APPROVAL_REQUIRES_REVIEW: 'The decision page has changed since it was approved. The earlier approval is no longer authoritative; a human must review the current source version.',
      REJECTED_DECISION_MATCH: 'The issue matches a decision that a human reviewer explicitly rejected. Do not treat it as an approved or authoritative decision.',
      UNVERIFIED_DECISION_CANDIDATE_MATCH: 'The issue matches a decision candidate that has not been approved by a human reviewer for its current source version. Do not treat it as authoritative.',
      EXPLICIT_REFERENCE_TO_APPROVED_DECISION: 'A Jira label explicitly associates this issue with a currently approved decision. The association does not prove implementation, correctness, or compliance.',
      EXPLICIT_REFERENCE_TO_UNVERIFIED_DECISION: 'A Jira label explicitly associates this issue with a decision that is not currently authoritative. The reference does not confer approval.',
      EXPLICIT_DECISION_REFERENCE_NOT_RESOLVED: 'A Jira decision-reference label points to a page ID not present in the current Confluence discovery result. Check page visibility, discovery scope, and whether the reference is still valid.',
      NO_DECISION_MATCH: 'No extracted decision claim or resolved structured decision reference matched this issue. This does not prove that the issue is unrelated.',
    },
    safety: {
      readOnly: true,
      jiraModified: false,
      confluenceModified: false,
      humanReviewRequiredForEnforcement: true,
    },
    sourceCoverage: {
      confluencePagesScanned: discovery.scannedCount,
      decisionCandidates: discovery.count,
      confluence: toConfluenceCoverage(discovery),
    },
  };
}

// -----------------------------------------------------------------------------
// Read-only Rovo/MCP action surface. All actions reuse the same permission,
// source-fingerprint, review-trust and graph logic as the Command Center.
// -----------------------------------------------------------------------------
function requireMcpDecisionId(value, actionName) {
  const decisionId = typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  if (!/^\d{1,30}$/.test(decisionId)) {
    throw new Error(`${actionName} requires a numeric Confluence decision page ID.`);
  }
  return decisionId;
}

function toMcpSourceCoverage(discovery) {
  return {
    scannedCount: discovery.scannedCount ?? 0,
    uniquePageCount: discovery.uniquePageCount ?? 0,
    candidateCount: discovery.candidateCount ?? discovery.count ?? 0,
    pageCount: discovery.pageCount ?? 0,
    duplicateCount: discovery.duplicateCount ?? 0,
    reportedTotalCount: discovery.reportedTotalCount ?? null,
    searchTruncated: Boolean(discovery.searchTruncated),
    coverageNote: discovery.coverageNote ?? 'Confluence coverage metadata is unavailable.',
  };
}

async function loadMcpDecisionSource(decisionId) {
  const source = await getConfluencePageForCurrentUser(decisionId);
  const page = source.page;
  const rawStorageBody = typeof page?.body?.storage?.value === 'string'
    ? page.body.storage.value
    : null;
  if (rawStorageBody === null) {
    throw new Error('The complete Confluence storage body is unavailable; source evidence cannot be fingerprinted.');
  }

  const title = String(page?.title ?? '').trim();
  const body = storageToText(rawStorageBody);
  const decision = {
    id: `confluence-${decisionId}`,
    sourceType: 'confluence-page',
    sourceUrl: '',
    title,
    text: `${title}\n${body}`.trim(),
    status: 'proposed',
    claims: [],
    createdAt: page?.version?.when ?? '',
  };
  const claims = extractClaims(decision);
  const record = await readCurrentDecisionReview(decisionId);
  const evaluation = evaluateDecisionReviewV3(
    record,
    source.sourceVersion,
    source.sourceDigest,
    decisionId
  );

  return { source, page, title, body, claims, record, evaluation };
}

export async function searchDecisionRegister(payload = {}) {
  const discovery = await searchConfluenceDecisions();
  const reviewed = await attachReviewStatusesToDiscovery(discovery);
  const query = String(payload?.query ?? '').trim().toLocaleLowerCase();
  const requestedLimit = Number(payload?.limit);
  const limit = Number.isSafeInteger(requestedLimit)
    ? Math.max(1, Math.min(25, requestedLimit))
    : 10;
  const matches = reviewed.pages.filter((page) => {
    if (!query) return true;
    const searchable = [
      page.title,
      page.spaceKey,
      page.preview,
      ...(page.claims ?? []).map((claim) => claim.value),
    ].join(' ').toLocaleLowerCase();
    return searchable.includes(query);
  });

  return {
    outcome: matches.length ? 'DECISIONS_FOUND' : 'NO_DECISIONS_FOUND',
    query,
    count: matches.length,
    returnedCount: Math.min(matches.length, limit),
    results: matches.slice(0, limit).map((page) => ({
      decisionId: String(page.id),
      title: page.title,
      spaceKey: page.spaceKey,
      declaredStatus: page.declaredStatus,
      reviewStatus: page.reviewStatus,
      reviewTrustState: page.reviewTrustState,
      sourceVersion: page.sourceVersion,
      sourceFingerprintAvailable: Boolean(page.sourceFingerprintAvailable),
      staleApproval: Boolean(page.staleApproval),
      claims: (page.claims ?? []).map((claim) => ({ kind: claim.kind, value: claim.value })),
      sourceUrl: page.url,
    })),
    sourceCoverage: toMcpSourceCoverage(discovery),
    readOnly: true,
  };
}

export async function getDecisionEvidence(payload = {}) {
  const decisionId = requireMcpDecisionId(payload?.decisionId, 'Get decision evidence');
  const item = await loadMcpDecisionSource(decisionId);
  return {
    outcome: 'DECISION_EVIDENCE_RETRIEVED',
    decisionId,
    title: item.title,
    spaceId: String(item.page?.spaceId ?? item.page?.space?.id ?? ''),
    sourceVersion: item.source.sourceVersion,
    sourceDigest: item.source.sourceDigest,
    sourceFingerprintAvailable: Boolean(item.source.sourceDigest),
    reviewStatus: item.evaluation.status,
    reviewTrustState: item.evaluation.trustState,
    sourceVersionMatch: item.evaluation.sourceVersionMatch,
    sourceDigestMatch: item.evaluation.sourceDigestMatch,
    reviewerIndependenceKnown: item.evaluation.independenceKnown,
    staleApproval: item.evaluation.staleApproval,
    claims: item.claims.map((claim) => ({
      kind: claim.kind,
      value: claim.value,
      quotedText: claim.quotedText,
      confidence: claim.confidence,
    })),
    sourceExcerpt: item.body.slice(0, 1800),
    excerptTruncated: item.body.length > 1800,
    readOnly: true,
  };
}

export async function getDecisionReviewStatus(payload = {}) {
  const decisionId = requireMcpDecisionId(payload?.decisionId, 'Get decision review status');
  const item = await loadMcpDecisionSource(decisionId);
  return {
    outcome: 'DECISION_REVIEW_STATUS_RETRIEVED',
    decisionId,
    title: item.title,
    status: item.evaluation.status,
    trustState: item.evaluation.trustState,
    sourceVersion: item.source.sourceVersion,
    sourceVersionMatch: item.evaluation.sourceVersionMatch,
    sourceDigestMatch: item.evaluation.sourceDigestMatch,
    reviewerIndependenceKnown: item.evaluation.independenceKnown,
    staleApproval: item.evaluation.staleApproval,
    readOnly: true,
    interpretation: 'A review is authoritative only when reviewer independence and the current source version and fingerprint are verified. Legacy or stale records are not authoritative.',
  };
}

export async function getDecisionImpact(payload = {}, actionContext = {}) {
  const requestedDecisionId = String(
    payload?.decisionId ?? payload?.decisionPageId ?? payload?.pageId ?? payload?.confluencePageId ?? ''
  ).trim();
  if (!/^\d{1,30}$/.test(requestedDecisionId)) {
    throw new Error('A valid Confluence decision page ID is required.');
  }

  const jiraContext = payload?.context?.jira ?? actionContext?.jira ?? actionContext?.context?.jira ?? {};
  const contextUrl = String(jiraContext?.url ?? '');
  const issueKeyFromUrl = contextUrl.match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/i)?.[1] ?? '';
  const requestedIssueKey = String(
    payload?.issueKey ?? payload?.jiraIssueKey ?? payload?.context?.issueKey ??
    jiraContext?.issueKey ?? actionContext?.issueKey ?? issueKeyFromUrl ?? ''
  ).trim().toUpperCase();

  if (requestedIssueKey && !/^[A-Z][A-Z0-9_]*-\d+$/.test(requestedIssueKey)) {
    throw new Error('The supplied Jira issue key is invalid.');
  }

  let snapshot;

  // Test harnesses may provide a callable graph function. A real Forge
  // resolver.getDefinitions() result does not expose resolver names as methods,
  // so production must build the graph from the same existing backend helpers.
  if (typeof handler !== 'undefined' && typeof handler?.getDecisionGraph === 'function') {
    snapshot = await handler.getDecisionGraph(payload, actionContext);
  } else {
    const discovery = await searchConfluenceDecisions();
    const reviewedDiscovery = await attachReviewStatusesToDiscovery(discovery);
    const pages = applySupersessionRelationships(reviewedDiscovery.pages ?? []);

    const jiraSiteBaseUrl = await getJiraSiteBaseUrl();
    const jiraResult = await fetchJiraIssuesForDecisions(pages);
    const decisions = pages.map(toGraphDecision);
    const workItems = (jiraResult.issues ?? []).map((issue) =>
      toGraphWorkItem(issue, jiraSiteBaseUrl)
    );
    const graph = buildDecisionGraph(decisions, workItems);
    const impacts = decisions.map((decision) =>
      calculateBlastRadius(graph, decision.id)
    );
    const directlyMatchedIssueCount = new Set(
      graph.decisionWorkLinks.map((link) => link.workItemKey)
    ).size;

    snapshot = {
      ...reviewedDiscovery,
      pages,
      jira: {
        issueCount: workItems.length,
        matchedIssueCount: directlyMatchedIssueCount,
        relatedIssueCount: Math.max(0, workItems.length - directlyMatchedIssueCount),
        searchTermsCount: (jiraResult.searchTerms ?? []).length,
        searchTruncated: Boolean(jiraResult.truncated),
        searchMode: jiraResult.searchMode ?? 'Decision-claim Jira search and linked-issue expansion',
      },
      graph,
      impacts,
      generatedAt: new Date().toISOString(),
    };
  }

  const pages = Array.isArray(snapshot?.pages) ? snapshot.pages : [];
  const page = pages.find((item) => String(item?.id ?? '') === requestedDecisionId) ?? null;
  const graph = snapshot?.graph ?? null;
  const graphDecision = graph?.decisions?.find(
    (item) => String(item?.id ?? '') === requestedDecisionId
  ) ?? null;

  if (!page && !graphDecision) {
    return {
      outcome: 'DECISION_NOT_FOUND_IN_VISIBLE_REGISTER',
      decisionId: requestedDecisionId,
      sourceCoverage: snapshot?.sourceCoverage ?? null,
      confluenceCoverage: toConfluenceCoverage(snapshot),
      message: 'The requested decision page was not found among the current user-visible decision candidates.',
      safety: { readOnly: true, jiraModified: false, confluenceModified: false },
    };
  }

  if (!graph) {
    throw new Error('DecisionTrace built no relationship graph for the requested decision.');
  }

  const allRelationships = (graph.decisionWorkLinks ?? []).filter(
    (link) => String(link?.decisionId ?? '') === requestedDecisionId
  );
  const relationships = requestedIssueKey
    ? allRelationships.filter(
        (link) => String(link?.workItemKey ?? '').toUpperCase() === requestedIssueKey
      )
    : allRelationships;

  const impact = (snapshot?.impacts ?? []).find(
    (item) => String(item?.decisionId ?? '') === requestedDecisionId
  ) ?? calculateBlastRadius(graph, requestedDecisionId);

  const confluenceCoverage =
    snapshot?.confluenceCoverage ??
    snapshot?.sourceCoverage?.confluence ??
    toConfluenceCoverage(snapshot);
  const sourceCoverage = snapshot?.sourceCoverage ?? {
    confluence: confluenceCoverage,
    jira: snapshot?.jira ?? null,
  };
  const sourceVersion = Number.isSafeInteger(page?.sourceVersion)
    ? page.sourceVersion
    : null;
  const workItemsByKey = new Map(
    (graph.workItems ?? []).map((item) => [String(item?.key ?? '').toUpperCase(), item])
  );
  const relationshipsWithEvidence = relationships.map((link) => {
    const workItem = workItemsByKey.get(String(link?.workItemKey ?? '').toUpperCase());
    return {
      ...link,
      evidence: (link.evidence ?? []).map((evidence) =>
        buildJiraEvidenceProvenance(evidence, workItem)
      ),
    };
  });

  return {
    outcome: 'DECISION_IMPACT_RETRIEVED',
    decisionId: requestedDecisionId,
    decisionTitle: page?.title ?? graphDecision?.title ?? 'Untitled decision',
    decision: {
      decisionId: requestedDecisionId,
      id: requestedDecisionId,
      title: page?.title ?? graphDecision?.title ?? 'Untitled decision',
      declaredStatus: page?.declaredStatus ?? null,
      derivedStatus: page?.derivedStatus ?? null,
      approvalState: graphDecision?.approvalState ?? null,
      reviewStatus: page?.reviewStatus ?? null,
      sourceVersion,
      sourceFingerprint: page?.sourceFingerprint ?? page?.sourceDigest ?? page?.fingerprint ?? null,
      sourceUrl: page?.url ?? graphDecision?.sourceUrl ?? null,
      claims: (page?.claims ?? []).map((claim) => ({
        id: claim.id ?? null,
        kind: claim.kind ?? null,
        value: claim.value ?? null,
        quotedText: claim.quotedText ?? null,
        confidence: claim.confidence ?? null,
        sourceLocator: claim.sourceLocator ?? null,
      })),
    },
    issueKey: requestedIssueKey || null,
    impact,
    relationships: relationshipsWithEvidence,
    relationshipCount: relationships.length,
    issueInImpact: requestedIssueKey
      ? (impact?.affectedItems ?? []).find(
          (item) => String(item?.key ?? '').toUpperCase() === requestedIssueKey
        ) ?? null
      : null,
    jira: snapshot?.jira ?? null,
    sourceCoverage,
    confluenceCoverage,
    searchTruncated: Boolean(
      snapshot?.jira?.searchTruncated ||
      sourceCoverage?.jira?.searchTruncated ||
      sourceCoverage?.confluence?.searchTruncated ||
      sourceCoverage?.searchTruncated ||
      confluenceCoverage?.searchTruncated
    ),
    generatedAt: snapshot?.generatedAt ?? new Date().toISOString(),
    safety: {
      readOnly: true,
      jiraModified: false,
      confluenceModified: false,
      phraseMatchesAreSignalsNotProof: true,
      humanReviewRequiredForEnforcement: true,
    },
  };
}

export async function findStaleDecisionApprovals() {
  const discovery = await searchConfluenceDecisions();
  const reviewed = await attachReviewStatusesToDiscovery(discovery);
  const staleStates = new Set(['stale-source-version', 'stale-source-digest']);
  const staleApprovals = reviewed.pages
    .filter((page) => Boolean(page.staleApproval) || staleStates.has(page.reviewTrustState))
    .map((page) => ({
      decisionId: String(page.id),
      title: page.title,
      reviewStatus: page.reviewStatus,
      reviewTrustState: page.reviewTrustState,
      reviewedSourceVersion: page.reviewSourceVersion ?? null,
      currentSourceVersion: page.sourceVersion ?? null,
      sourceVersionMatch: page.sourceVersionMatch,
      sourceDigestMatch: page.sourceDigestMatch,
      staleApproval: Boolean(page.staleApproval),
      sourceUrl: page.url,
    }));

  return {
    outcome: staleApprovals.length ? 'STALE_APPROVALS_FOUND' : 'NO_STALE_APPROVALS_FOUND',
    count: staleApprovals.length,
    staleApprovals,
    sourceCoverage: toMcpSourceCoverage(discovery),
    readOnly: true,
    interpretation: 'A source-version or source-digest mismatch invalidates the earlier approval for current decision authority. Review the current source before relying on it.',
  };
}

export const handler = resolver.getDefinitions();