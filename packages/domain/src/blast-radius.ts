import type { Decision, WorkItem, BlastRadiusEntry, BlastRadiusResult } from './types.js';

export interface BlastRadiusInput {
  decision: Decision;
  workItems: WorkItem[];
}

export function computeBlastRadius(input: BlastRadiusInput): BlastRadiusResult {
  const normalizeKey = (value: string) => value.trim().toUpperCase();
  const byKey = new Map<string, WorkItem>();
  for (const wi of input.workItems) byKey.set(normalizeKey(wi.key), wi);

  const outgoingByKey = new Map<string, Set<string>>();
  for (const item of input.workItems) {
    for (const link of item.impactLinks ?? []) {
      const outward = String(link.outwardDescription ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
      const inward = String(link.inwardDescription ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
      if (link.relationship !== 'blocks' || outward !== 'blocks' || inward !== 'is blocked by') continue;
      const fromKey = normalizeKey(link.fromKey);
      const toKey = normalizeKey(link.toKey);
      if (!byKey.has(fromKey) || !byKey.has(toKey) || fromKey === toKey) continue;
      const outgoing = outgoingByKey.get(fromKey) ?? new Set<string>();
      outgoing.add(toKey);
      outgoingByKey.set(fromKey, outgoing);
    }
    // Build a canonical parent -> child edge from Jira hierarchy metadata.
    const parentKey = item.parentKey ? normalizeKey(item.parentKey) : "";
    const childKey = normalizeKey(item.key);
    if (parentKey && parentKey !== childKey && byKey.has(parentKey)) {
      const children = outgoingByKey.get(parentKey) ?? new Set<string>();
      children.add(childKey);
      outgoingByKey.set(parentKey, children);
    }
  }

  const visited = new Set<string>();
  const entries: BlastRadiusEntry[] = [];

  const roots = input.workItems.filter((wi) => wi.linkedDecisionIds.includes(input.decision.id));
  const queue: Array<{ item: WorkItem; depth: number; path: string[] }> =
    roots.map((r) => ({ item: r, depth: 0, path: [r.key] }));

  while (queue.length > 0) {
    const { item, depth, path } = queue.shift()!;
    if (visited.has(normalizeKey(item.key))) continue;
    visited.add(normalizeKey(item.key));
    entries.push({
      workItemKey: item.key,
      summary: item.summary,
      status: item.status,
      priority: item.priority,
      storyPoints: item.storyPoints ?? 0,
      estimatedHours: item.estimatedHours ?? 0,
      assignee: item.assignee,
      dueDate: item.dueDate,
      depth,
      path,
    });
    for (const childKey of outgoingByKey.get(normalizeKey(item.key)) ?? []) {
      const child = byKey.get(childKey);
      if (child && !visited.has(normalizeKey(child.key))) {
        queue.push({ item: child, depth: depth + 1, path: [...path, child.key] });
      }
    }
  }

  const rank: Record<string, number> = { highest: 5, high: 4, medium: 3, low: 2, lowest: 1 };
  entries.sort((a, b) => (rank[b.priority] ?? 0) - (rank[a.priority] ?? 0) || a.depth - b.depth);

  return {
    decisionId: input.decision.id,
    totalItems: entries.length,
    totalStoryPoints: entries.reduce((sum, e) => sum + e.storyPoints, 0),
    totalEstimatedHours: entries.reduce((sum, e) => sum + e.estimatedHours, 0),
    entries,
  };
}
