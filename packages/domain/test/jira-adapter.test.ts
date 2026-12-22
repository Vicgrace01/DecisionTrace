import { describe, expect, test } from 'vitest';
import { getJiraDecisionReferenceLabels, mapJiraIssueToWorkItem } from '../src/jira-adapter.js';
import { buildDecisionGraph } from '../src/decision-graph.js';

describe('Jira issue adapter', () => {
  test('maps issue fields, comments and relationships', () => {
    const issue = {
      id: '10001',
      key: 'PROJ-2',
      fields: {
        summary: 'Integrate Vendor A',
        description: {
          type: 'doc',
          content: [{
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Connect Vendor A' }
            ]
          }]
        },
        issuetype: { name: 'Bug' },
        status: {
          name: 'In Progress',
          statusCategory: { key: 'indeterminate' }
        },
        priority: { name: 'High' },
        assignee: { displayName: 'Project Owner' },
        duedate: '2026-12-01',
        comment: {
          comments: [{
            body: {
              type: 'doc',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Still working on this.' }]
              }]
            }
          }]
        },
        issuelinks: [
          { type: { name: 'Blocks', outward: 'blocks', inward: 'is blocked by' }, outwardIssue: { key: 'PROJ-3' } },
          { type: { name: 'Blocks', outward: 'blocks', inward: 'is blocked by' }, inwardIssue: { key: 'PROJ-1' } },
          { type: { name: 'Relates', outward: 'relates to', inward: 'relates to' }, outwardIssue: { key: 'PROJ-4' } },
          { type: { name: 'Duplicates', outward: 'duplicates', inward: 'is duplicated by' }, outwardIssue: { key: 'PROJ-5' } },
          { type: { name: 'Clones', outward: 'clones', inward: 'is cloned by' }, outwardIssue: { key: 'PROJ-6' } },
          { outwardIssue: { key: 'PROJ-7' } },
          { type: { name: 'Blocks', outward: 'blocks', inward: 'is blocked by' }, outwardIssue: { key: 'PROJ-3' } }
        ]
      }
    };

    const result = mapJiraIssueToWorkItem(issue);

    expect(result.key).toBe('PROJ-2');
    expect(result.type).toBe('bug');
    expect(result.status).toBe('in-progress');
    expect(result.priority).toBe('high');
    expect(result.description).toBe('Connect Vendor A');
    expect(result.comments).toEqual(['Still working on this.']);
    expect(result.linkedWorkItemKeys).toEqual(['PROJ-3', 'PROJ-1', 'PROJ-4', 'PROJ-5', 'PROJ-6', 'PROJ-7']);
    expect(result.impactLinks).toEqual([
      { fromKey: 'PROJ-2', toKey: 'PROJ-3', relationship: 'blocks', linkTypeName: 'Blocks', outwardDescription: 'blocks', inwardDescription: 'is blocked by' },
      { fromKey: 'PROJ-1', toKey: 'PROJ-2', relationship: 'blocks', linkTypeName: 'Blocks', outwardDescription: 'blocks', inwardDescription: 'is blocked by' },
    ]);
    expect(result.linkedDecisionIds).toEqual([]);
  });

  test('maps canonical DecisionTrace labels to explicit Confluence decision IDs', () => {
    const result = mapJiraIssueToWorkItem({
      id: '10005',
      key: 'PROJ-5',
      fields: {
        labels: [
          'decisiontrace-decision-5144577',
          'DecisionTrace-Decision-5144577',
          'decisiontrace-decision-6553601',
          'decisiontrace-decision-0',
          'decisiontrace-decision-0514577',
          'decisiontrace-decision-not-a-page',
          'unrelated-label',
        ],
      },
    });

    expect(result.linkedDecisionIds).toEqual(['5144577', '6553601']);
  });

  test('builds safe, unique Jira reference labels from numeric Confluence page IDs', () => {
    expect(getJiraDecisionReferenceLabels([
      '5144577', 5144577, '6553601', '0', '0514577', 'not-a-page', 9007199254740992,
    ])).toEqual([
      'decisiontrace-decision-5144577',
      'decisiontrace-decision-6553601',
    ]);
  });

  test('carries an explicit Jira label into an explicit decision-graph relationship', () => {
    const mapped = mapJiraIssueToWorkItem({
      key: 'AUTH-9',
      fields: {
        summary: 'Refactor login configuration without repeating the decision wording',
        labels: ['decisiontrace-decision-5144577'],
      },
    });
    const graph = buildDecisionGraph(
      [{
        id: '5144577', title: 'Authentication provider', status: 'Active',
        approvalState: 'approved', claims: [{ kind: 'USE', text: 'Vendor B' }],
      }],
      [{
        key: mapped.key, summary: mapped.summary, description: mapped.description,
        comments: mapped.comments, decisionIds: mapped.linkedDecisionIds,
      }]
    );

    expect(graph.decisionWorkLinks).toHaveLength(1);
    expect(graph.decisionWorkLinks[0].relationship).toBe('explicit-reference');
    expect(graph.decisionWorkLinks[0].evidenceStrength).toBe('explicit');
  });

  test('handles missing optional Jira fields', () => {
    const result = mapJiraIssueToWorkItem({
      id: '10002',
      key: 'PROJ-3',
      fields: {
        summary: 'General task'
      }
    });

    expect(result.key).toBe('PROJ-3');
    expect(result.status).toBe('todo');
    expect(result.priority).toBe('medium');
    expect(result.comments).toEqual([]);
    expect(result.linkedDecisionIds).toEqual([]);
    expect(result.linkedWorkItemKeys).toEqual([]);
    expect(result.impactLinks).toEqual([]);
  });

  test('maps Jira parent hierarchy metadata', () => {
    const result = mapJiraIssueToWorkItem({ id: '10004', key: 'TASK-1', fields: { parent: { key: 'EPIC-1' } } });
    expect(result.parentKey).toBe('EPIC-1');
  });

  test('maps comment arrays returned by enhanced JQL search', () => {
    const result = mapJiraIssueToWorkItem({
      id: '10003',
      key: 'PROJ-4',
      fields: {
        summary: 'Authentication work',
        comment: [{ body: 'We are switching to Vendor B now.' }],
      },
    });

    expect(result.comments).toEqual(['We are switching to Vendor B now.']);
  });
});
