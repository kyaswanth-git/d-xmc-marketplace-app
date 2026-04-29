'use client';

import type { AccessibilityIssue } from './types';

interface AccessibilitySuggestionsProps {
  issues: AccessibilityIssue[];
}

const severityConfig = {
  high: { label: '🔴 High Priority', color: '#ef4444', bg: '#fef2f2' },
  medium: { label: '🟠 Medium Priority', color: '#f97316', bg: '#fff7ed' },
  low: { label: '🟡 Low Priority', color: '#eab308', bg: '#fefce8' },
};

export default function AccessibilitySuggestions({ issues }: AccessibilitySuggestionsProps) {
  if (issues.length === 0) {
    return (
      <div style={{ background: '#dcfce7', border: '1px solid #bbf7d0', borderRadius: 4, padding: 10, fontSize: '0.78rem', color: '#166534', fontWeight: 600, marginBottom: 10, textAlign: 'center' }}>
        ✅ No accessibility issues found!
      </div>
    );
  }

  const grouped = {
    high: issues.filter(i => i.severity === 'high'),
    medium: issues.filter(i => i.severity === 'medium'),
    low: issues.filter(i => i.severity === 'low'),
  };

  return (
    <div style={{ marginBottom: 10 }}>
      {(['high', 'medium', 'low'] as const).map(severity => {
        const items = grouped[severity];
        if (items.length === 0) return null;
        const cfg = severityConfig[severity];

        return (
          <div key={severity} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: cfg.color, marginBottom: 4 }}>
              {cfg.label}
            </div>
            {items.map((issue, i) => (
              <div key={i} style={{ background: cfg.bg, border: `1px solid ${cfg.color}22`, borderRadius: 4, padding: 8, marginBottom: 4, fontSize: '0.72rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <span style={{ background: cfg.color + '20', color: cfg.color, padding: '1px 6px', borderRadius: 8, fontSize: '0.6rem', fontWeight: 700 }}>
                    {issue.category}
                  </span>
                  {issue.fieldName && (
                    <span style={{ fontSize: '0.6rem', color: '#888' }}>Field: {issue.fieldName}</span>
                  )}
                </div>
                <div style={{ color: '#333', marginBottom: 2 }}>{issue.description}</div>
                <div style={{ color: '#666', fontStyle: 'italic', fontSize: '0.68rem' }}>{issue.suggestion}</div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
