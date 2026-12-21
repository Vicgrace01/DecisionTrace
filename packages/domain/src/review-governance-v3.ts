export type DecisionReviewStatusV3 = 'approved' | 'rejected' | 'needs-review';

export const REVIEWER_INDEPENDENCE_POLICY_V3 = 'different-from-page-and-current-version-author-v1';
const DIGEST_PATTERN = /^[a-f0-9]{64}$/i;
const ACCOUNT_ID_MAX = 255;
const EVENT_ID_MAX = 128;
const MAX_REVISION = 2_147_483_647;

export interface CanonicalDecisionSource {
  pageId: string;
  sourceVersion: number;
  title: string;
  spaceId: string;
  storageBody: string;
}

/**
 * Canonical source bytes are represented as a JSON array with fixed field order.
 * An array avoids ambiguous delimiter concatenation while retaining exact title
 * and raw storage-body content. The resolver hashes this UTF-8 string with SHA-256.
 */
export function canonicalizeDecisionSource(input: CanonicalDecisionSource): string {
  if (!input || typeof input !== 'object') throw new Error('A Confluence source identity is required.');
  const pageId = typeof input.pageId === 'string' ? input.pageId : '';
  const title = typeof input.title === 'string' ? input.title : '';
  const spaceId = typeof input.spaceId === 'string' ? input.spaceId : '';
  const storageBody = typeof input.storageBody === 'string' ? input.storageBody : null;
  const sourceVersion = input.sourceVersion;
  if (!/^\d{1,30}$/.test(pageId)) throw new Error('A valid Confluence page ID is required for source fingerprinting.');
  if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 1 || sourceVersion > MAX_REVISION) {
    throw new Error('A valid Confluence source version is required for source fingerprinting.');
  }
  if (!title.trim()) throw new Error('The Confluence source title is unavailable for fingerprinting.');
  if (!spaceId.trim()) throw new Error('The Confluence space ID is unavailable for fingerprinting.');
  if (storageBody === null) throw new Error('The complete Confluence storage body is unavailable for fingerprinting.');
  return JSON.stringify([pageId, sourceVersion, title, spaceId, storageBody]);
}

export interface DecisionReviewCommandV3 {
  decisionId: string;
  status: DecisionReviewStatusV3;
  reviewerAccountId: string;
  sourceVersion: number;
  sourceDigest: string;
  pageAuthorAccountId: string;
  currentVersionAuthorAccountId: string;
  reviewerIndependent: boolean;
  independencePolicy: typeof REVIEWER_INDEPENDENCE_POLICY_V3;
  reason: string;
}

export interface DecisionReviewRecordV3 extends DecisionReviewCommandV3 {
  schemaVersion: 3;
  eventId: string;
  reviewedAt: string;
  revision: number;
}

const MIN_REASON_LENGTH = 20;
const MAX_REASON_LENGTH = 1000;
const RESET_REASON = 'Review reset to needs-review.';

export function validateDecisionReviewCommandV3(input: unknown): DecisionReviewCommandV3 {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('A V3 decision review command is required.');
  const value = input as Record<string, unknown>;
  const decisionId = typeof value.decisionId === 'string' ? value.decisionId.trim() : '';
  const status = typeof value.status === 'string' ? value.status.trim() as DecisionReviewStatusV3 : undefined;
  const reviewerAccountId = typeof value.reviewerAccountId === 'string' ? value.reviewerAccountId.trim() : '';
  const sourceVersion = value.sourceVersion;
  const sourceDigest = typeof value.sourceDigest === 'string' ? value.sourceDigest.trim().toLowerCase() : '';
  const pageAuthorAccountId = typeof value.pageAuthorAccountId === 'string' ? value.pageAuthorAccountId.trim() : '';
  const currentVersionAuthorAccountId = typeof value.currentVersionAuthorAccountId === 'string'
    ? value.currentVersionAuthorAccountId.trim() : '';
  const reviewerIndependent = value.reviewerIndependent;
  const independencePolicy = value.independencePolicy;
  const suppliedReason = typeof value.reason === 'string' ? value.reason.trim() : '';
  const reason = status === 'needs-review' && !suppliedReason ? RESET_REASON : suppliedReason;

  if (!/^\d{1,30}$/.test(decisionId)) throw new Error('A valid Confluence page ID is required.');
  if (!status || !['approved','rejected','needs-review'].includes(status)) throw new Error('Review status must be approved, rejected or needs-review.');
  if (!reviewerAccountId || reviewerAccountId.length > ACCOUNT_ID_MAX) throw new Error('The authenticated reviewer identity is required.');
  if (!Number.isSafeInteger(sourceVersion) || (sourceVersion as number) < 1 || (sourceVersion as number) > MAX_REVISION) {
    throw new Error('A valid current Confluence page version is required.');
  }
  if (!DIGEST_PATTERN.test(sourceDigest)) throw new Error('A valid SHA-256 source digest is required.');
  if (!pageAuthorAccountId || pageAuthorAccountId.length > ACCOUNT_ID_MAX ||
      !currentVersionAuthorAccountId || currentVersionAuthorAccountId.length > ACCOUNT_ID_MAX) {
    throw new Error('REVIEWER_INDEPENDENCE_UNVERIFIED: Confluence did not return both page author and current-version author identities.');
  }
  if (typeof reviewerIndependent !== 'boolean' || independencePolicy !== REVIEWER_INDEPENDENCE_POLICY_V3) {
    throw new Error('REVIEWER_INDEPENDENCE_UNVERIFIED: the required independence policy could not be established.');
  }
  const matchesSourceAuthor = reviewerAccountId === pageAuthorAccountId || reviewerAccountId === currentVersionAuthorAccountId;
  if (matchesSourceAuthor && status !== 'needs-review') {
    throw new Error('REVIEWER_NOT_INDEPENDENT: the reviewer must differ from both the page author and current-version author to approve or reject.');
  }
  if (reviewerIndependent !== !matchesSourceAuthor) {
    throw new Error('REVIEWER_INDEPENDENCE_UNVERIFIED: the independence flag does not match the verified reviewer and source author identities.');
  }
  if (reason.length > MAX_REASON_LENGTH) throw new Error('Review rationale must not exceed ' + MAX_REASON_LENGTH + ' characters.');
  if ((status === 'approved' || status === 'rejected') && reason.length < MIN_REASON_LENGTH) {
    throw new Error('A rationale of at least ' + MIN_REASON_LENGTH + ' characters is required to approve or reject a decision.');
  }
  return {
    decisionId, status, reviewerAccountId, sourceVersion: sourceVersion as number,
    sourceDigest, pageAuthorAccountId, currentVersionAuthorAccountId,
    reviewerIndependent: reviewerIndependent as boolean, independencePolicy: REVIEWER_INDEPENDENCE_POLICY_V3, reason,
  };
}

export function isValidDecisionReviewRecordV3(input: unknown, expectedDecisionId?: string): input is DecisionReviewRecordV3 {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const record = input as Record<string, unknown>;
  if (record.schemaVersion !== 3 || typeof record.reason !== 'string' || !record.reason.trim()) return false;
  try {
    const command = validateDecisionReviewCommandV3(record);
    const eventId = typeof record.eventId === 'string' ? record.eventId.trim() : '';
    const reviewedAt = typeof record.reviewedAt === 'string' ? record.reviewedAt.trim() : '';
    const revision = record.revision;
    if (expectedDecisionId && command.decisionId !== expectedDecisionId) return false;
    if (!eventId || eventId.length > EVENT_ID_MAX || !reviewedAt || !Number.isFinite(Date.parse(reviewedAt))) return false;
    if (!Number.isSafeInteger(revision) || (revision as number) < 1 || (revision as number) > MAX_REVISION) return false;
    return true;
  } catch { return false; }
}

export function createDecisionReviewRecordV3(input: unknown, metadata: {
  eventId: string; reviewedAt: string; revision: number;
}): DecisionReviewRecordV3 {
  const command = validateDecisionReviewCommandV3(input);
  const eventId = typeof metadata?.eventId === 'string' ? metadata.eventId.trim() : '';
  const reviewedAt = typeof metadata?.reviewedAt === 'string' ? metadata.reviewedAt.trim() : '';
  const revision = metadata?.revision;
  if (!eventId || eventId.length > EVENT_ID_MAX) throw new Error('A unique review event ID is required.');
  if (!reviewedAt || !Number.isFinite(Date.parse(reviewedAt))) throw new Error('A valid review timestamp is required.');
  if (!Number.isSafeInteger(revision) || revision < 1 || revision > MAX_REVISION) throw new Error('A valid review revision is required.');
  return { schemaVersion: 3, ...command, eventId, reviewedAt, revision };
}

export type ReviewTrustStateV3 =
  | 'unreviewed' | 'independently-verified' | 'stale-source-version'
  | 'stale-source-digest' | 'source-fingerprint-unavailable'
  | 'independence-unknown' | 'reviewer-not-independent' | 'legacy-review-unverified' | 'rejected';

export interface EffectiveDecisionReviewV3 {
  status: DecisionReviewStatusV3;
  trustState: ReviewTrustStateV3;
  staleApproval: boolean;
  sourceVersionMatch: boolean | null;
  sourceDigestMatch: boolean | null;
  independenceKnown: boolean;
}

/** V2 approvals remain visible in history but are never authoritative under V3. */
export function evaluateDecisionReviewV3(
  record: unknown,
  currentSourceVersion: number | null | undefined,
  currentSourceDigest: string | null | undefined,
  expectedDecisionId?: string,
): EffectiveDecisionReviewV3 {
  const unverified = (trustState: ReviewTrustStateV3, versionMatch: boolean | null = null, digestMatch: boolean | null = null, independenceKnown = false, staleApproval = false): EffectiveDecisionReviewV3 => ({
    status: 'needs-review', trustState, staleApproval,
    sourceVersionMatch: versionMatch, sourceDigestMatch: digestMatch, independenceKnown,
  });
  if (!record || typeof record !== 'object') return unverified('unreviewed');
  if ((record as any).schemaVersion === 2) return unverified('legacy-review-unverified');
  if (!isValidDecisionReviewRecordV3(record, expectedDecisionId)) return unverified('independence-unknown');
  if (!record.reviewerIndependent) return unverified('reviewer-not-independent', null, null, true);
  if (!Number.isSafeInteger(currentSourceVersion) || (currentSourceVersion as number) < 1) {
    return unverified('stale-source-version');
  }
  const versionMatch = record.sourceVersion === currentSourceVersion;
  if (!versionMatch) return unverified('stale-source-version', false, null, true, record.status === 'approved');
  if (typeof currentSourceDigest !== 'string' || !DIGEST_PATTERN.test(currentSourceDigest)) {
    return unverified('source-fingerprint-unavailable', true, null, true);
  }
  const digestMatch = record.sourceDigest === currentSourceDigest.toLowerCase();
  if (!digestMatch) return unverified('stale-source-digest', true, false, true, record.status === 'approved');
  if (record.status === 'rejected') return {
    status: 'rejected', trustState: 'rejected', staleApproval: false,
    sourceVersionMatch: true, sourceDigestMatch: true, independenceKnown: true,
  };
  if (record.status === 'needs-review') return {
    status: 'needs-review', trustState: 'independently-verified', staleApproval: false,
    sourceVersionMatch: true, sourceDigestMatch: true, independenceKnown: true,
  };
  return {
    status: 'approved', trustState: 'independently-verified', staleApproval: false,
    sourceVersionMatch: true, sourceDigestMatch: true, independenceKnown: true,
  };
}
