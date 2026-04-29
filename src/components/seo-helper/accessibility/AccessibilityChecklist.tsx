'use client';

import type { AccessibilityCheckResult } from './types';

interface AccessibilityChecklistProps {
  checks: AccessibilityCheckResult[];
}

const statusIcon: Record<string, string> = {
  pass: '✅', fail: '❌', warning: '⚠️', na: '—',
};

const levelPillStyle: Record<string, React.CSSProperties> = {
  A: { background: '#fee2e2', color: '#991b1b', padding: '1px 6px', borderRadius: 8, fontSize: '0.6rem', fontWeight: 700 },
  AA: { background: '#ffedd5', color: '#9a3412', padding: '1px 6px', borderRadius: 8, fontSize: '0.6rem', fontWeight: 700 },
  AAA: { background: '#dbeafe', color: '#1e40af', padding: '1px 6px', borderRadius: 8, fontSize: '0.6rem', fontWeight: 700 },
};

export default function AccessibilityChecklist({ checks }: AccessibilityChecklistProps) {
  const levelA = checks.filter(c => c.wcagLevel === 'A');
  const levelAAandAAA = checks.filter(c => c.wcagLevel === 'AA' || c.wcagLevel === 'AAA');

  const renderCheck = (check: AccessibilityCheckResult) => (
    <div key={check.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
      <span style={{ fontSize: '0.85rem', flexShrink: 0, opacity: check.status === 'na' ? 0.4 : 1 }}>
        {statusIcon[check.status]}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#333' }}>{check.label}</div>
        <div style={{ fontSize: '0.68rem', color: '#888', marginTop: 1 }}>{check.description}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
        <span style={levelPillStyle[check.wcagLevel]}>{check.wcagLevel}</span>
        <span style={{ fontSize: '0.58rem', color: '#aaa' }}>{check.wcagCriterion}</span>
      </div>
    </div>
  );

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#991b1b', padding: '6px 0 4px', borderBottom: '2px solid #fee2e2' }}>
        Level A — Required
      </div>
      {levelA.map(renderCheck)}

      {levelAAandAAA.length > 0 && (
        <>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9a3412', padding: '8px 0 4px', borderBottom: '2px solid #ffedd5', marginTop: 4 }}>
            Level AA / AAA — Recommended
          </div>
          {levelAAandAAA.map(renderCheck)}
        </>
      )}
    </div>
  );
}
