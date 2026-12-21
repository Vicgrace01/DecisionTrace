import { describe, expect, it } from 'vitest';
import { extractDeclaredDecisionStatus } from '../src/declared-status.js';

describe('Confluence declared decision status extraction', () => {
  it('recognises the existing Status label', () => {
    expect(extractDeclaredDecisionStatus('Status: Proposed')).toBe('proposed');
  });

  it('recognises Decision status labels used in real decision pages', () => {
    expect(extractDeclaredDecisionStatus('Decision status: Proposed')).toBe('proposed');
  });

  it('normalises case and accepts a hyphen separator', () => {
    expect(extractDeclaredDecisionStatus('DECISION STATUS - ACTIVE')).toBe('active');
  });

  it('supports every allowed declared lifecycle status', () => {
    const values = ['active', 'approved', 'proposed', 'superseded', 'retired', 'revoked', 'reversed'];
    for (const value of values) {
      expect(extractDeclaredDecisionStatus(`Decision status: ${value}`)).toBe(value);
    }
  });

  it('does not infer status from inline prose', () => {
    expect(extractDeclaredDecisionStatus('The decision status: proposed should be reviewed.')).toBe('unspecified');
  });

  it('returns unspecified for blank, absent or unsupported declarations', () => {
    expect(extractDeclaredDecisionStatus('')).toBe('unspecified');
    expect(extractDeclaredDecisionStatus('   ')).toBe('unspecified');
    expect(extractDeclaredDecisionStatus('Decision status: draft')).toBe('unspecified');
    expect(extractDeclaredDecisionStatus('No status provided')).toBe('unspecified');
  });
});