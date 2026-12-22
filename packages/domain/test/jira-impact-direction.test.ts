import { describe, expect, it } from 'vitest';
import { computeBlastRadius } from '../src/blast-radius.js';
import { buildDecisionGraph, calculateBlastRadius, type DecisionGraphDecision, type DecisionGraphWorkItem } from '../src/decision-graph.js';
import { mapJiraIssueToWorkItem } from '../src/jira-adapter.js';
import type { WorkItem } from '../src/types.js';

const decision: DecisionGraphDecision = {
  id: 'decision-auth-provider',
  title: 'Authentication provider',
  status: 'Active',
  approvalState: 'approved',
  claims: [{ kind: 'USE', text: 'Vendor B' }],
};

function asGraphWorkItem(item: WorkItem): DecisionGraphWorkItem {
  return {
    key: item.key,
    summary: item.summary,
    description: item.description,
    status: item.status,
    issueType: item.type,
    comments: item.comments,
    linkedIssueKeys: item.linkedWorkItemKeys,
    impactLinks: item.impactLinks,
    parentKey: item.parentKey,
  };
}

describe('DecisionTrace Jira impact direction regressions', () => {
  it('propagates impact from an upstream blocker when Jira returns an inward link on the blocked issue', () => {
    const blocker = mapJiraIssueToWorkItem({
      id: '20001',
      key: 'AUTH-1',
      fields: { summary: 'Move authentication service to Vendor B' },
    });

    // The response is for AUTH-2. Jira's inwardIssue identifies AUTH-1,
    // whose outward relationship is "blocks" AUTH-2.
    const blocked = mapJiraIssueToWorkItem({
      id: '20002',
      key: 'AUTH-2',
      fields: {
        summary: 'Implement downstream login integration',
        issuelinks: [{
          type: { name: 'Blocks', outward: 'blocks', inward: 'is blocked by' },
          inwardIssue: { key: 'AUTH-1' },
        }],
      },
    });

    expect(blocked.impactLinks).toEqual([{
      fromKey: 'AUTH-1',
      toKey: 'AUTH-2',
      relationship: 'blocks',
      linkTypeName: 'Blocks',
      outwardDescription: 'blocks',
      inwardDescription: 'is blocked by',
    }]);

    const graph = buildDecisionGraph(
      [decision],
      [asGraphWorkItem(blocker), asGraphWorkItem(blocked)],
    );
    const impact = calculateBlastRadius(graph, decision.id);
    const downstream = impact.affectedItems.find((item) => item.key === 'AUTH-2');

    expect(impact.directCount).toBe(1);
    expect(impact.indirectCount).toBe(1);
    expect(downstream?.depth).toBe(1);
    expect(downstream?.path).toEqual(['AUTH-1', 'AUTH-2']);
  });

  it('normalises whitespace in legacy blocking-link descriptions without corrupting the word blocks', () => {
    const legacyDecision = {
      id: 'decision-legacy',
      sourceType: 'confluence-page' as const,
      sourceUrl: 'https://example.invalid/decision',
      title: 'Legacy decision',
      text: 'Use Vendor B',
      status: 'active' as const,
      claims: [],
      createdAt: '2026-12-01T00:00:00Z',
    };

    const workItems: WorkItem[] = [
      {
        id: 'legacy-1', key: 'LEGACY-1', type: 'task',
        summary: 'Use Vendor B for authentication', description: '', comments: [],
        status: 'in-progress', priority: 'high', linkedDecisionIds: ['decision-legacy'],
        linkedWorkItemKeys: [],
        impactLinks: [{
          fromKey: 'LEGACY-1', toKey: 'LEGACY-2', relationship: 'blocks',
          linkTypeName: 'Blocks', outwardDescription: '  blocks  ',
          inwardDescription: 'is   blocked   by',
        }],
      },
      {
        id: 'legacy-2', key: 'LEGACY-2', type: 'task',
        summary: 'Downstream authentication integration', description: '', comments: [],
        status: 'todo', priority: 'medium', linkedDecisionIds: [], linkedWorkItemKeys: [],
      },
    ];

    const result = computeBlastRadius({ decision: legacyDecision, workItems });
    expect(result.totalItems).toBe(2);
    expect(result.entries.find((entry) => entry.workItemKey === 'LEGACY-2')?.depth).toBe(1);
  });
});
