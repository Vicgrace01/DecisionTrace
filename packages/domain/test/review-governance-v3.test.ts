import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createDecisionReviewRecord } from '../src/review-governance.js';
import {
  canonicalizeDecisionSource,
  createDecisionReviewRecordV3,
  evaluateDecisionReviewV3,
  isValidDecisionReviewRecordV3,
  REVIEWER_INDEPENDENCE_POLICY_V3,
} from '../src/review-governance-v3.js';

const source = {
  pageId: '5144577', sourceVersion: 7,
  title: 'Decision: Authentication Provider', spaceId: 'space-123',
  storageBody: '<p>Use Vendor A as the authentication provider.</p>',
};
const digest = (value) => createHash('sha256').update(canonicalizeDecisionSource(value), 'utf8').digest('hex');
const command = {
  decisionId: source.pageId, status: 'approved', reviewerAccountId: 'independent-reviewer',
  sourceVersion: 7, sourceDigest: digest(source), pageAuthorAccountId: 'page-author',
  currentVersionAuthorAccountId: 'version-author', reviewerIndependent: true,
  independencePolicy: REVIEWER_INDEPENDENCE_POLICY_V3,
  reason: 'Architecture review completed and the selected provider is accepted.',
};
const metadata = { eventId: 'evt-v3-001', reviewedAt: '2026-12-20T12:00:00.000Z', revision: 1 };

describe('V3 decision source fingerprint', () => {
  it('is deterministic for the same exact source fields', () => {
    expect(digest(source)).toBe(digest({ ...source }));
  });
  it('changes when the page ID changes', () => expect(digest({ ...source, pageId: '5144578' })).not.toBe(digest(source)));
  it('changes when the source version changes', () => expect(digest({ ...source, sourceVersion: 8 })).not.toBe(digest(source)));
  it('changes when the title changes', () => expect(digest({ ...source, title: 'Decision: Another Provider' })).not.toBe(digest(source)));
  it('changes when the space ID changes', () => expect(digest({ ...source, spaceId: 'space-456' })).not.toBe(digest(source)));
  it('changes when the full storage body changes', () => expect(digest({ ...source, storageBody: '<p>Use Vendor B instead.</p>' })).not.toBe(digest(source)));
  it('does not accept a missing or partial source body', () => {
    expect(() => canonicalizeDecisionSource({ ...source, storageBody: null as never })).toThrow(/complete Confluence storage body/);
  });
});

describe('V3 independent review record', () => {
  it('creates and validates a complete V3 record', () => {
    const record = createDecisionReviewRecordV3(command, metadata);
    expect(record).toMatchObject({ schemaVersion: 3, sourceDigest: digest(source), reviewerIndependent: true });
    expect(isValidDecisionReviewRecordV3(record, source.pageId)).toBe(true);
  });
  it('rejects a reviewer matching either source author', () => {
    expect(() => createDecisionReviewRecordV3({ ...command, reviewerAccountId: 'page-author' }, metadata)).toThrow(/REVIEWER_NOT_INDEPENDENT/);
    expect(() => createDecisionReviewRecordV3({ ...command, reviewerAccountId: 'version-author' }, metadata)).toThrow(/REVIEWER_NOT_INDEPENDENT/);
  });
  it('rejects unknown author identity and invalid digest', () => {
    expect(() => createDecisionReviewRecordV3({ ...command, pageAuthorAccountId: '' }, metadata)).toThrow(/REVIEWER_INDEPENDENCE_UNVERIFIED/);
    expect(() => createDecisionReviewRecordV3({ ...command, sourceDigest: 'not-a-digest' }, metadata)).toThrow(/SHA-256/);
  });
  it('allows a source author to reopen as needs-review but never to approve or reject', () => {
    const reset = createDecisionReviewRecordV3({
      ...command, status: 'needs-review', reviewerAccountId: 'page-author',
      reviewerIndependent: false, reason: '',
    }, metadata);
    expect(reset.reviewerIndependent).toBe(false);
    expect(evaluateDecisionReviewV3(reset, 7, digest(source), source.pageId).trustState).toBe('reviewer-not-independent');
    expect(() => createDecisionReviewRecordV3({ ...command, reviewerAccountId: 'page-author' }, metadata)).toThrow(/REVIEWER_NOT_INDEPENDENT/);
  });
  it('accepts approval only when both source version and digest still match', () => {
    const record = createDecisionReviewRecordV3(command, metadata);
    expect(evaluateDecisionReviewV3(record, 7, digest(source), source.pageId).trustState).toBe('independently-verified');
    expect(evaluateDecisionReviewV3(record, 8, digest(source), source.pageId).trustState).toBe('stale-source-version');
    expect(evaluateDecisionReviewV3(record, 7, digest({ ...source, storageBody: '<p>Changed</p>' }), source.pageId).trustState).toBe('stale-source-digest');
  });
  it('keeps V2 approval visible as legacy but never authoritative', () => {
    const legacy = createDecisionReviewRecord({
      decisionId: source.pageId, status: 'approved', reviewerAccountId: 'legacy-reviewer',
      sourceVersion: 7, reason: 'Legacy approval retained for audit history only.',
    }, metadata);
    const result = evaluateDecisionReviewV3(legacy, 7, digest(source), source.pageId);
    expect(result.status).toBe('needs-review');
    expect(result.trustState).toBe('legacy-review-unverified');
    expect(result.staleApproval).toBe(false);
  });
});