export type DeclaredDecisionStatus =
  | 'active'
  | 'approved'
  | 'proposed'
  | 'superseded'
  | 'retired'
  | 'revoked'
  | 'reversed'
  | 'unspecified';

const DECLARED_STATUS_PATTERN =
  /(?:^|\n)[ \t]*(?:decision[ \t]+)?status[ \t]*[:\-][ \t]*(active|approved|proposed|superseded|retired|revoked|reversed)\b/im;

/**
 * Extract an explicit, line-leading decision status from Confluence source text.
 * Does not infer values from ordinary prose or unsupported labels.
 */
export function extractDeclaredDecisionStatus(text: string): DeclaredDecisionStatus {
  if (typeof text !== 'string' || text.trim().length === 0) return 'unspecified';
  const match = text.match(DECLARED_STATUS_PATTERN);
  return match ? (match[1].toLowerCase() as DeclaredDecisionStatus) : 'unspecified';
}