import type { JiraImpactLink, WorkItem } from './types.js';

interface JiraIssueLike {
  id?: string | number;
  key: string;
  fields?: {
    parent?: { key?: string };
    summary?: string;
    description?: unknown;
    issuetype?: { name?: string };
    status?: {
      name?: string;
      statusCategory?: { key?: string };
    };
    priority?: { name?: string };
    assignee?: { displayName?: string };
    duedate?: string;
    labels?: string[];
    comment?: {
      comments?: Array<{ body?: unknown }>;
    } | Array<{ body?: unknown }>;
    issuelinks?: Array<{
      type?: { name?: string; inward?: string; outward?: string };
      inwardIssue?: { key?: string };
      outwardIssue?: { key?: string };
    }>;
  };
}

const DECISION_REFERENCE_LABEL_PREFIX = 'decisiontrace-decision-';
const CONFLUENCE_PAGE_ID_PATTERN = /^[1-9]\d{0,31}$/;

function normalizeJiraLinkDescription(value = ''): string {
  return String(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Build canonical Jira labels for Confluence page IDs. Page IDs remain strings
 * so large IDs are not rounded through JavaScript number precision.
 */
export function getJiraDecisionReferenceLabels(decisionIds: readonly unknown[]): string[] {
  const labels = new Set<string>();

  for (const value of decisionIds) {
    if (typeof value === 'number' && !Number.isSafeInteger(value)) continue;
    const decisionId = String(value ?? '').trim();
    if (!CONFLUENCE_PAGE_ID_PATTERN.test(decisionId)) continue;
    labels.add(`${DECISION_REFERENCE_LABEL_PREFIX}${decisionId}`);
  }

  return [...labels];
}

function mapDecisionReferenceLabels(labels: string[] = []): string[] {
  const decisionIds = new Set<string>();

  for (const label of labels) {
    const match = new RegExp(`^${DECISION_REFERENCE_LABEL_PREFIX}([1-9]\\d{0,31})$`, 'i')
      .exec(String(label ?? '').trim());
    if (match) decisionIds.add(match[1]);
  }

  return [...decisionIds];
}

function mapImpactLinks(issueKey: string, links: NonNullable<NonNullable<JiraIssueLike['fields']>['issuelinks']> = []): JiraImpactLink[] {
  const mapped: JiraImpactLink[] = [];
  const seen = new Set<string>();

  for (const link of links) {
    const type = link.type ?? {};
    const outwardDescription = normalizeJiraLinkDescription(type.outward);
    const inwardDescription = normalizeJiraLinkDescription(type.inward);
    if (outwardDescription !== 'blocks' || inwardDescription !== 'is blocked by') continue;

    const targetKey = link.outwardIssue?.key ?? link.inwardIssue?.key;
    if (!targetKey) continue;
    const fromKey = link.outwardIssue?.key ? issueKey : targetKey;
    const toKey = link.outwardIssue?.key ? targetKey : issueKey;
    const id = fromKey.toUpperCase() + '::blocks::' + toKey.toUpperCase();
    if (seen.has(id)) continue;
    seen.add(id);

    mapped.push({
      fromKey,
      toKey,
      relationship: 'blocks',
      linkTypeName: type.name ?? 'Blocks',
      outwardDescription: type.outward ?? '',
      inwardDescription: type.inward ?? '',
    });
  }

  return mapped;
}

function adfToText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';

  const node = value as {
    type?: string;
    text?: string;
    content?: unknown[];
  };

  if (node.type === 'text') return node.text ?? '';

  const children = (node.content ?? [])
    .map(adfToText)
    .filter(Boolean);

  if (node.type === 'doc') return children.join('\n');
  if (node.type === 'paragraph') return children.join('');

  return children.join(' ');
}

function mapIssueType(name = ''): WorkItem['type'] {
  const value = name.toLowerCase();

  if (value.includes('epic')) return 'epic';
  if (value.includes('bug')) return 'bug';
  if (value.includes('story')) return 'story';

  return 'task';
}

function mapStatus(
  name = '',
  category = ''
): WorkItem['status'] {
  const value = name.toLowerCase();
  const categoryValue = category.toLowerCase();

  if (
    categoryValue === 'done' ||
    /done|closed|resolved|complete/.test(value)
  ) return 'done';

  if (/review|testing|quality assurance|\bqa\b/.test(value)) {
    return 'in-review';
  }

  if (
    categoryValue === 'indeterminate' ||
    /progress|active|development/.test(value)
  ) return 'in-progress';

  return 'todo';
}

function mapPriority(name = ''): WorkItem['priority'] {
  const value = name.toLowerCase();

  if (/highest|blocker|critical/.test(value)) return 'highest';
  if (/high|major/.test(value)) return 'high';
  if (/lowest|trivial/.test(value)) return 'lowest';
  if (/low|minor/.test(value)) return 'low';

  return 'medium';
}

export function mapJiraIssueToWorkItem(
  issue: JiraIssueLike
): WorkItem {
  const fields = issue.fields ?? {};

  const commentEntries = Array.isArray(fields.comment)
    ? fields.comment
    : (fields.comment as { comments?: Array<{ body?: unknown }> } | undefined)?.comments ?? [];

  const comments = commentEntries
    .map((comment) => adfToText(comment.body))
    .filter(Boolean);

  const linkedWorkItemKeys = Array.from(
    new Set(
      (fields.issuelinks ?? [])
        .flatMap((link) => [
          link.inwardIssue?.key,
          link.outwardIssue?.key,
        ])
        .filter((key): key is string => Boolean(key))
    )
  );

  return {
    id: String(issue.id ?? issue.key),
    key: issue.key,
    type: mapIssueType(fields.issuetype?.name),
    summary: fields.summary ?? '',
    description: adfToText(fields.description),
    comments,
    status: mapStatus(
      fields.status?.name,
      fields.status?.statusCategory?.key
    ),
    priority: mapPriority(fields.priority?.name),
    assignee: fields.assignee?.displayName,
    dueDate: fields.duedate,
    linkedDecisionIds: mapDecisionReferenceLabels(fields.labels),
    linkedWorkItemKeys,
    impactLinks: mapImpactLinks(issue.key, fields.issuelinks),
    parentKey: fields.parent?.key,
  };
}
